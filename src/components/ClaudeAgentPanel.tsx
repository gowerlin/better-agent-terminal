import { useState, useEffect, useRef, useCallback, useMemo, Fragment, cloneElement, isValidElement } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { ClaudeMessage, ClaudeQueuedMessage, ClaudeToolCall } from '../types/claude-agent'
import { isToolCall, keepsStreamingAfterResult, placeQueuedMessages, queuedNoteKey } from '../types/claude-agent'
import type { EffortLevel } from '../types'
import { EFFORT_LEVELS } from '../types'
import { settingsStore } from '../stores/settings-store'
import { workspaceStore } from '../stores/workspace-store'
import { forgetPanelWaiting, setPanelWaiting } from '../stores/terminal-attention-store'
import { claudePanelWaitingReason } from '../lib/terminal-attention'
import type { AgentPresetId } from '../types/agent-presets'
import { LinkedText, FilePreviewModal } from './PathLinker'
import { useVoicePopover } from '../hooks/useVoicePopover'
import { MicButton } from './voice/MicButton'
import { VoicePreviewPopover } from './voice/VoicePreviewPopover'
import { extractInterruptedContinuation } from '../utils/interrupted-prompt'
import { renderChatMarkdown, openChatMarkdownLink } from '../utils/chat-markdown'
import { classifyClaudeError } from '../lib/claude-error-classify'
import { backgroundAgentResultLabel, isBackgroundAgentCall } from '../lib/agent-task-label'
import { EMPTY_TASK_LIST, isTaskListToolName, replayTaskList, taskListProgress, type ClaudeTaskList } from '../lib/claude-task-list'
import { remoteUnsupportedMessage } from '../lib/remote-unsupported'
import { checkRemoteImageBudget, forkPendingBlockedLog, planForkPendingSend, remoteImageBudgetMessage, remoteSendFailureMessage, restoredAttachments, restoredInputText } from '../lib/remote-image-budget'
import { buildSnippetContextPrompt, type SnippetForContext } from '../lib/snippet-context'
import { droppedImageKey, pastedDiskFiles, readFileAsDataUrl } from '../lib/image-attachment'
import { attachmentRefusalText, resolveAttachmentsForSend } from '../lib/client-paths'
import { findClientPathsInPrompt, resolvePromptPathSuggestions, type PromptPathHintItem } from '../lib/prompt-client-paths'
import { useIsRemoteWindow } from '../hooks/useIsRemoteWindow'
import { CtToast, useCtToast } from './CtToast'
import { type ModelUsageTokens } from '../lib/model-pricing'
import { applyStatusToCacheHistory, cacheHistoryApiTotal, cacheHistoryGrandTotal, cacheHistoryRealCost, cacheHistoryRowCosts, freshUsageBaseline, unknownUsageBaseline, type CacheHistoryEntry, type CacheHistoryUsageBaseline, type LastCallUsage } from '../lib/cache-history'
import {
  CLAUDE_OPEN_LOGIN_TERMINAL_EVENT,
  getClaudeAuthStatus,
  shouldShowClaudeLoginGuide,
  type ClaudeOpenLoginTerminalDetail,
} from '../lib/claude-login-guide'
import { ClaudeLoginGuideCard } from './ClaudeLoginGuideCard'
import { ModalOverlay } from './common/ModalOverlay'
import { PANEL_TOWER_ANSWER_EVENT, type PanelTowerAnswerDetail } from '../lib/inbox-answer'
import {
  apiCreditTerminalTitle, creditModeCreateFields, isApiCreditTerminal, isPanelCreditRefusal, panelApiKeySourceLabel,
  panelCreditRefusalCodeOf, panelCreditResumeArgs, panelCreditStartFields,
} from '../lib/credit-mode'
import { reportPanelCreditRefused } from './apiCreditPanel'
import { ApiCreditBadge } from './ApiCreditBadge'

interface SessionMeta {
  model?: string
  sdkSessionId?: string
  cwd?: string
  totalCost: number
  inputTokens: number
  outputTokens: number
  durationMs: number
  numTurns: number
  contextWindow: number
  maxOutputTokens?: number
  contextTokens?: number
  cacheReadTokens?: number
  cacheCreationTokens?: number
  callCacheRead?: number
  callCacheWrite?: number
  lastQueryCalls?: number
  lastRequestDurationMs?: number
  permissionMode?: string
  modelUsage?: Record<string, ModelUsageTokens & { costUSD: number }>
  cacheWrite5mTokens?: number
  cacheWrite1hTokens?: number
  lastCall?: LastCallUsage | null
}

interface ModelInfo {
  value: string
  displayName: string
  description: string
  source?: 'builtin' | 'sdk'
}

interface PendingPermission {
  toolUseId: string
  toolName: string
  input: Record<string, unknown>
  suggestions?: unknown[]
  decisionReason?: string
}

interface SlashCommandInfo {
  name: string
  description: string
  argumentHint: string
}

interface AskUserQuestion {
  question: string
  header: string
  options: Array<{ label: string; description: string; markdown?: string }>
  multiSelect: boolean
}

interface PendingAskUser {
  toolUseId: string
  questions: AskUserQuestion[]
}

interface SessionSummary {
  sdkSessionId: string
  timestamp: number
  preview: string
  messageCount: number
  customTitle?: string
  firstPrompt?: string
  gitBranch?: string
  createdAt?: number
  summary?: string
}

interface ClaudeAgentPanelProps {
  sessionId: string
  cwd: string
  isActive: boolean
  workspaceId?: string
  isRemoteConnected?: boolean
  showUserMsg?: boolean
  showAssistantMsg?: boolean
  showToolMsg?: boolean
  showThinkingMsg?: boolean
}

interface AttachedImage {
  path: string
  dataUrl: string
}

interface AttachedFile {
  path: string
  name: string
  /** T0834: the dropped / pasted File, uploaded when the host cannot read `path` (dialog files have none). */
  file?: File
}

type MessageItem = ClaudeMessage | ClaudeToolCall

// Track sessions that have been started to prevent duplicate calls across StrictMode remounts
const startedSessions = new Set<string>()

export function ClaudeAgentPanel({ sessionId, cwd, isActive, workspaceId, isRemoteConnected, showUserMsg = true, showAssistantMsg = true, showToolMsg = true, showThinkingMsg = true }: Readonly<ClaudeAgentPanelProps>) {
  const { t } = useTranslation()
  const { messages: noticeToasts, addToast: addNoticeToast, dismissToast: dismissNoticeToast } = useCtToast()
  const isRemoteConnectedRef = useRef(!!isRemoteConnected)
  const terminal = workspaceStore.getState().terminals.find(t => t.id === sessionId)
  const isWorktreeSession = terminal?.agentPreset === 'claude-code-worktree'
  // PLAN-078 W5 / T1157: an API credit panel (the flag only; main puts the key into its SDK spawn env)
  const isApiPanel = isApiCreditTerminal(terminal)
  const [messages, setMessages] = useState<MessageItem[]>([])
  const inputValueRef = useRef('')
  const [isStreaming, setIsStreaming] = useState(false)
  // T0769 / BUG-192: messages waiting for the open query to end (they could not be injected)
  const [queuedMessages, setQueuedMessages] = useState<ClaudeQueuedMessage[]>([])
  const [isInterrupted, setIsInterrupted] = useState(false)
  const lastEscRef = useRef(0)
  const [streamingText, setStreamingText] = useState('')
  const [streamingThinking, setStreamingThinking] = useState('')
  const [showThinking, setShowThinking] = useState(false)
  const [expandedTools, setExpandedTools] = useState<Set<string>>(new Set())
  const [autoExpandThinking, setAutoExpandThinking] = useState(false)
  const [sessionMeta, setSessionMeta] = useState<SessionMeta | null>(() => {
    // Restore persisted session metadata for status line on resume
    const t = workspaceStore.getState().terminals.find(t => t.id === sessionId)
    if (t?.sessionMeta) {
      return {
        ...t.sessionMeta,
        model: t.model,
        sdkSessionId: t.sdkSessionId,
      }
    }
    return null
  })
  const [hasSdkSession, setHasSdkSession] = useState(() => {
    const t = workspaceStore.getState().terminals.find(t => t.id === sessionId)
    return !!t?.sdkSessionId
  })
  const [permissionMode, setPermissionMode] = useState<string>('bypassPermissions')
  const [currentModel, setCurrentModel] = useState<string>(() => {
    const t = workspaceStore.getState().terminals.find(t => t.id === sessionId)
    return t?.model || settingsStore.getSettings().defaultModel || ''
  })
  const [effortLevel, setEffortLevel] = useState<string>(() => {
    return settingsStore.getSettings().defaultEffort || 'medium'
  })
  const [_claudeUsage, setClaudeUsage] = useState(workspaceStore.claudeUsage)
  const [_usageAccount, setUsageAccount] = useState(workspaceStore.usageAccount)
  const [rateLimits, setRateLimits] = useState<Record<string, { resetsAt: number; utilization: number | null; isUsingOverage: boolean }>>({})
  const [availableModels, setAvailableModels] = useState<ModelInfo[]>([])
  const [pendingPermission, setPendingPermission] = useState<PendingPermission | null>(null)
  const [planFileContent, setPlanFileContent] = useState<string | null>(null)
  const [permissionFocus, setPermissionFocus] = useState(0) // 0=Yes, 1=Yes always, 2=No, 3=custom text
  const [permissionCustomText, setPermissionCustomText] = useState('')
  const [pendingQuestion, setPendingQuestion] = useState<PendingAskUser | null>(null)
  // T0762: the query failed or was stopped (error / stop / interrupt / abort) after the latest permission /
  // AskUserQuestion request — a card still shown then no longer waits for the user (no ⚠️).
  const [waitTurnEnded, setWaitTurnEnded] = useState(false)
  const [askAnswers, setAskAnswers] = useState<Record<string, string>>({})
  const [askOtherText, setAskOtherText] = useState<Record<string, string>>({})
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([])
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([])
  // T0834 (PLAN-038): attachments being uploaded when the message is sent (path → 0–1); null = none.
  const [uploadProgress, setUploadProgress] = useState<Record<string, number> | null>(null)
  const uploadAbortRef = useRef<AbortController | null>(null)
  const isUploading = uploadProgress !== null
  // An upload can outlast the turn that was running when Send was pressed (read after it only).
  const isStreamingRef = useRef(isStreaming)
  isStreamingRef.current = isStreaming
  const isInterruptedRef = useRef(isInterrupted)
  isInterruptedRef.current = isInterrupted
  useEffect(() => () => uploadAbortRef.current?.abort(), [])
  const [isDragOver, setIsDragOver] = useState(false)
  const [gitBranch, setGitBranch] = useState<string | null>(null)
  const [showResumeList, setShowResumeList] = useState(false)
  const [resumeSessions, setResumeSessions] = useState<SessionSummary[]>([])
  const [resumeLoading, setResumeLoading] = useState(false)
  const [showModelList, setShowModelList] = useState(false)
  const [contentModal, setContentModal] = useState<{ title: string; content: string; markdown?: boolean } | null>(null)
  // Subagent message storage (keyed by parent Task tool_use_id)
  const subagentMessagesRef = useRef<Map<string, MessageItem[]>>(new Map())
  const [subagentStreamingText, setSubagentStreamingText] = useState<Map<string, string>>(new Map())
  const [subagentStreamingThinking, setSubagentStreamingThinking] = useState<Map<string, string>>(new Map())
  const [taskModal, setTaskModal] = useState<{ taskId: string; label: string; subagentType?: string } | null>(null)
  const [taskModalTick, setTaskModalTick] = useState(0)
  const [showPromptHistory, setShowPromptHistory] = useState(false)
  const [worktreeInfo, setWorktreeInfo] = useState<{ branchName: string; worktreePath: string; sourceBranch: string; gitRoot?: string } | null>(() => {
    // Restore from persisted terminal state
    if (terminal?.worktreePath && terminal?.worktreeBranch) {
      return { branchName: terminal.worktreeBranch, worktreePath: terminal.worktreePath, sourceBranch: '' }
    }
    return null
  })
  const [promptSuggestion, setPromptSuggestion] = useState<string | null>(null)
  // Cache efficiency history — last 20 readings for smoothed display
  const cacheHistoryRef = useRef<CacheHistoryEntry[]>([])
  // T0744 / BUG-181: the CLI's running totals of the last result, subtracted from the next one.
  // Unknown until this panel starts a fresh session (resume / fork / remount: the first R row is R*).
  const cacheUsageBaselineRef = useRef<CacheHistoryUsageBaseline>(unknownUsageBaseline())
  // Track last result for cache expiry warning (timestamp + total input tokens)
  const lastResultRef = useRef<{ timestamp: number; totalInput: number } | null>(null)
  const [showCacheHistory, setShowCacheHistory] = useState(false)
  const [cacheEntryModal, setCacheEntryModal] = useState<number | null>(null)
  const [cacheCountdown, setCacheCountdown] = useState<{ m5: number; h1: number } | null>(null)
  const [cacheAlarmEnabled, setCacheAlarmEnabled] = useState(settingsStore.getSettings().cacheAlarmTimer === true)
  const [statuslineConfig, setStatuslineConfig] = useState(settingsStore.getStatuslineItems())
  const [contextUsagePopup, setContextUsagePopup] = useState<{
    categories: { name: string; tokens: number; color: string; isDeferred?: boolean }[]
    totalTokens: number
    maxTokens: number
    percentage: number
    model: string
    memoryFiles?: { path: string; type: string; tokens: number }[]
    mcpTools?: { name: string; serverName: string; tokens: number; isLoaded?: boolean }[]
  } | null>(null)
  const [accountInfo, setAccountInfo] = useState<{ email?: string; organization?: string; subscriptionType?: string; apiKeySource?: string } | null>(null)
  const [statuslineExtras, setStatuslineExtras] = useState<{ accountLabel?: string; planLabel?: string; memsync?: { status: string; queueSize: number; age: string }; rateLimits?: { five_hour?: { used_percentage: number; resets_at: number }; seven_day?: { used_percentage: number; resets_at: number } } }>({})
  const [slashCommands, setSlashCommands] = useState<SlashCommandInfo[]>([])
  const [fsSkills, setFsSkills] = useState<SlashCommandInfo[]>([])
  const [showSlashMenu, setShowSlashMenu] = useState(false)
  const showSlashMenuRef = useRef(false)
  const [slashFilter, setSlashFilter] = useState('')
  const [slashMenuIndex, setSlashMenuIndex] = useState(0)
  // Star (*) command menu state
  const [starCommands, setStarCommands] = useState<{ name: string; description: string; prefix: 'ct' | 'gsd' }[]>([])
  const [showStarMenu, setShowStarMenu] = useState(false)
  const showStarMenuRef = useRef(false)
  const [starFilter, setStarFilter] = useState('')
  const [starMenuIndex, setStarMenuIndex] = useState(0)
  // Ctrl+P file picker
  const [showFilePicker, setShowFilePicker] = useState(false)
  const [filePickerQuery, setFilePickerQuery] = useState('')
  const [filePickerResults, setFilePickerResults] = useState<{ name: string; path: string; isDirectory: boolean }[]>([])
  const [filePickerIndex, setFilePickerIndex] = useState(0)
  const [filePickerPreview, setFilePickerPreview] = useState<string | null>(null)
  const filePickerInputRef = useRef<HTMLInputElement>(null)
  // Message archiving — keep renderer memory bounded
  const [loadedArchive, setLoadedArchive] = useState<MessageItem[]>([])
  // T0725: task list (TaskCreate / TaskUpdate / TaskList) replayed from messages that were archived
  // out of `messages`, so archiving does not lose tasks. Reset together with the archive.
  const [taskListBase, setTaskListBase] = useState<ClaudeTaskList>(EMPTY_TASK_LIST)
  const [hasMoreArchived, setHasMoreArchived] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [cliCommandWarning, setCliCommandWarning] = useState<string | null>(null)
  // T0440 (BUG-105): client-form paths typed into a prompt of a remote window — pointed out, never rewritten
  const isRemoteWindow = useIsRemoteWindow()
  // T0884: the history listener is registered once per session; it reads the latest values here.
  const forkBudgetRef = useRef({ isRemoteWindow, t })
  forkBudgetRef.current = { isRemoteWindow, t }
  const [promptPathHint, setPromptPathHint] = useState<PromptPathHintItem[] | null>(null)
  const promptPathHintSeqRef = useRef(0)
  const archivedCountRef = useRef(0)
  const loadedFromArchiveRef = useRef(0)
  const archivingRef = useRef(false)
  const VISIBLE_LIMIT = 200
  const ARCHIVE_TRIGGER = 300 // archive when exceeding this
  const LOAD_BATCH = 50
  const historyLoadedRef = useRef(false)
  const sessionStartedRef = useRef(false)
  const inputHistoryRef = useRef<string[]>([])
  const inputHistoryIndexRef = useRef(-1)
  const inputDraftRef = useRef('')
  const pendingPromptSentRef = useRef(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const streamingThinkingRef = useRef<HTMLPreElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const permissionCardRef = useRef<HTMLDivElement>(null)
  const [userScrolledUp, setUserScrolledUp] = useState(false)
  const isNearBottomRef = useRef(true)
  const followOutputRef = useRef(true)
  const lastScrollTopRef = useRef(0)
  const userScrollIntentUntilRef = useRef(0)
  const [aboveViewportUserMsgIds, setAboveViewportUserMsgIds] = useState<Set<string>>(new Set())
  const [claudeFontSize, setClaudeFontSize] = useState(settingsStore.getSettings().fontSize)
  const userMsgRefsMap = useRef<Map<string, HTMLDivElement>>(new Map())
  const observerRef = useRef<IntersectionObserver | null>(null)
  // T0402: "not logged in" guide — only on auth-status `loggedIn: false`; null (cannot
  // tell) keeps the plain error display.
  const [loginGuide, setLoginGuide] = useState<{ checking: boolean; stillLoggedOut: boolean } | null>(null)
  const loginGuideShownRef = useRef(false)

  useEffect(() => {
    isRemoteConnectedRef.current = !!isRemoteConnected
  }, [isRemoteConnected])

  const refreshLoginGuide = useCallback(async (force: boolean) => {
    // PLAN-078 W5 / T1157: an API credit panel authenticates with the key, not the claude.ai login — the guide (which
    // reads `claude auth status`) does not apply; its auth errors are the key's (shown as they are)
    if (isApiCreditTerminal(workspaceStore.getState().terminals.find(t => t.id === sessionId))) {
      loginGuideShownRef.current = false
      setLoginGuide(null)
      return
    }
    const status = await getClaudeAuthStatus(() => window.electronAPI.claude.authStatus(), { force })
    const show = shouldShowClaudeLoginGuide(status)
    loginGuideShownRef.current = show
    setLoginGuide(show ? { checking: false, stillLoggedOut: false } : null)
  }, [sessionId])

  // Before the first message: a fresh panel checks once (shared across panels, see getClaudeAuthStatus).
  useEffect(() => {
    void refreshLoginGuide(false)
  }, [sessionId, refreshLoginGuide])

  const handleLoginRecheck = useCallback(async () => {
    setLoginGuide(prev => prev && { ...prev, checking: true })
    const status = await getClaudeAuthStatus(() => window.electronAPI.claude.authStatus(), { force: true })
    const show = shouldShowClaudeLoginGuide(status)
    loginGuideShownRef.current = show
    setLoginGuide(show ? { checking: false, stillLoggedOut: true } : null)
  }, [])

  const handleOpenLoginTerminal = useCallback(() => {
    const targetWorkspaceId = workspaceId ?? workspaceStore.getState().terminals.find(t => t.id === sessionId)?.workspaceId
    if (!targetWorkspaceId) return
    window.dispatchEvent(new CustomEvent<ClaudeOpenLoginTerminalDetail>(CLAUDE_OPEN_LOGIN_TERMINAL_EVENT, {
      detail: { workspaceId: targetWorkspaceId },
    }))
  }, [workspaceId, sessionId])

  // Check if scrolled near bottom (within 80px)
  const checkIfNearBottom = useCallback(() => {
    const el = messagesContainerRef.current
    if (!el) return true
    return el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }, [])

  // Auto-scroll to bottom — use instant scroll to avoid layout thrashing with rapid updates
  const scrollToBottom = useCallback(() => {
    const el = messagesContainerRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
      lastScrollTopRef.current = el.scrollTop
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'instant' as ScrollBehavior })
    setUserScrolledUp(false)
    isNearBottomRef.current = true
    followOutputRef.current = true
  }, [])

  const scrollToBottomAfterRender = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scrollToBottom()
      })
    })
  }, [scrollToBottom])

  // Handle user scroll events on messages container
  const handleMessagesScroll = useCallback(() => {
    const el = messagesContainerRef.current
    if (!el) return
    const nearBottom = checkIfNearBottom()
    const delta = el.scrollTop - lastScrollTopRef.current
    lastScrollTopRef.current = el.scrollTop
    isNearBottomRef.current = nearBottom
    if (nearBottom) {
      followOutputRef.current = true
      setUserScrolledUp(false)
      return
    }
    if (performance.now() < userScrollIntentUntilRef.current && delta < -1) {
      followOutputRef.current = false
      setUserScrolledUp(true)
      return
    }
    if (!followOutputRef.current) setUserScrolledUp(true)
  }, [checkIfNearBottom])

  const markUserScrollIntent = useCallback(() => {
    userScrollIntentUntilRef.current = performance.now() + 1500
  }, [])

  const handleMessagesWheel = useCallback((e: React.WheelEvent) => {
    markUserScrollIntent()
    if (e.deltaY < 0) {
      followOutputRef.current = false
      isNearBottomRef.current = false
      setUserScrolledUp(true)
    }
  }, [markUserScrollIntent])

  const handleMessagesMouseDown = useCallback(() => {
    markUserScrollIntent()
  }, [markUserScrollIntent])

  const handleMessagesMouseUp = useCallback(() => {
    userScrollIntentUntilRef.current = performance.now() + 300
  }, [])


  useEffect(() => {
    const handler = (e: Event) => {
      const { path } = (e as CustomEvent).detail as { path: string }
      setFilePickerPreview(path)
    }
    window.addEventListener('preview-file', handler)
    return () => window.removeEventListener('preview-file', handler)
  }, [])

  // Only auto-scroll if user hasn't scrolled up
  useEffect(() => {
    if (followOutputRef.current) {
      scrollToBottomAfterRender()
    }
  }, [messages, scrollToBottomAfterRender, streamingText, streamingThinking])

  // Auto-scroll streaming thinking <pre> to bottom so latest content is visible
  useEffect(() => {
    const el = streamingThinkingRef.current
    if (el && showThinking) {
      el.scrollTop = el.scrollHeight
    }
  }, [streamingThinking, showThinking])

  // Combine archived + live messages for rendering and scanning
  const allMessages = useMemo(() => [...loadedArchive, ...messages], [loadedArchive, messages])
  const queuedPlacement = useMemo(() => placeQueuedMessages(allMessages, queuedMessages), [allMessages, queuedMessages])

  // T0725: task list replayed from the live timeline on top of the archived part. Task* are list
  // tools, not sub-agents: no activeTasks, no flushSync (CLAUDE.md "Sub-agent / Active Tasks Tracking").
  // The checklist is drawn on the last Task* card of each run of consecutive Task* calls.
  const taskListView = useMemo(() => {
    const { snapshots } = replayTaskList(messages, taskListBase)
    const checklistAt = new Set<string>()
    messages.forEach((m, i) => {
      if (!isToolCall(m) || !isTaskListToolName(m.toolName)) return
      const next = messages[i + 1]
      if (!next || !isToolCall(next) || !isTaskListToolName(next.toolName)) checklistAt.add(m.id)
    })
    return { snapshots, checklistAt }
  }, [messages, taskListBase])
  const messageCountRef = useRef(0)
  const currentTurnMsgIdRef = useRef<string | null>(null)
  // T0815: user messages sent while a turn ran — each starts a later turn (Cache History anchor)
  const queuedTurnMsgIdsRef = useRef<string[]>([])
  messageCountRef.current = allMessages.length

  // Active tasks (running Task/Agent tool calls) for the indicator bar
  const activeTasks = useMemo(() => {
    const tasks = allMessages.filter(m => isToolCall(m) && (m.toolName === 'Task' || m.toolName === 'Agent') && m.status === 'running') as ClaudeToolCall[]
    const allTaskTools = allMessages.filter(m => isToolCall(m) && (m.toolName === 'Task' || m.toolName === 'Agent')) as ClaudeToolCall[]
    if (allTaskTools.length > 0) {
      window.electronAPI.debug.log(`[renderer] activeTasks: ${tasks.length} running / ${allTaskTools.length} total Task/Agent tools (statuses: ${allTaskTools.map(t => `${t.id?.slice(0,8)}=${t.status}`).join(', ')})`)
    }
    return tasks
  }, [allMessages])

  // Tick counter to force re-render for elapsed time display
  const [, setElapsedTick] = useState(0)
  useEffect(() => {
    if (activeTasks.length === 0) return
    const interval = setInterval(() => setElapsedTick(t => t + 1), 1000)
    return () => clearInterval(interval)
  }, [activeTasks.length])

  // Compute pinned user messages (last 3 user messages that scrolled above viewport)
  // Show regardless of scroll position — the point is to always show context
  const pinnedMessages = useMemo(() => {
    if (aboveViewportUserMsgIds.size === 0) return []
    const userMsgs = allMessages.filter(m => !isToolCall(m) && (m as ClaudeMessage).role === 'user') as ClaudeMessage[]
    return userMsgs.filter(m => aboveViewportUserMsgIds.has(m.id)).slice(-3)
  }, [allMessages, aboveViewportUserMsgIds])

  // IntersectionObserver to detect user messages scrolled above viewport
  useEffect(() => {
    const container = messagesContainerRef.current
    if (!container) return

    observerRef.current?.disconnect()
    const obs = new IntersectionObserver(
      (entries) => {
        setAboveViewportUserMsgIds(prev => {
          const next = new Set(prev)
          let changed = false
          for (const entry of entries) {
            const msgId = (entry.target as HTMLElement).dataset.userMsgId
            if (!msgId) continue
            if (!entry.isIntersecting && entry.boundingClientRect.bottom < (entry.rootBounds?.top ?? 0)) {
              if (!next.has(msgId)) { next.add(msgId); changed = true }
            } else if (entry.isIntersecting) {
              if (next.has(msgId)) { next.delete(msgId); changed = true }
            }
          }
          return changed ? next : prev
        })
      },
      { root: container, threshold: 0 }
    )
    observerRef.current = obs

    // Observe all user message elements
    userMsgRefsMap.current.forEach((el) => obs.observe(el))

    return () => obs.disconnect()
  }, [allMessages])

  // Callback ref to register user message elements for IntersectionObserver
  const setUserMsgRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) {
      userMsgRefsMap.current.set(id, el)
      observerRef.current?.observe(el)
    } else {
      const prev = userMsgRefsMap.current.get(id)
      if (prev) observerRef.current?.unobserve(prev)
      userMsgRefsMap.current.delete(id)
    }
  }, [])

  // Scroll to a specific user message when clicking a pinned item
  const scrollToUserMsg = useCallback((msgId: string) => {
    const el = userMsgRefsMap.current.get(msgId)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  // Archive excess messages to disk when threshold is exceeded
  useEffect(() => {
    if (archivingRef.current || messages.length <= ARCHIVE_TRIGGER) return
    archivingRef.current = true
    const excess = messages.length - VISIBLE_LIMIT
    const toArchive = messages.slice(0, excess)
    window.electronAPI.claude.archiveMessages(sessionId, toArchive).then(() => {
      archivedCountRef.current += excess
      setTaskListBase(prev => replayTaskList(toArchive, prev).list)
      setHasMoreArchived(true)
      setMessages(prev => prev.slice(excess))
      archivingRef.current = false
    }).catch(() => { archivingRef.current = false })
  }, [messages.length, sessionId])

  // Load more archived messages when scrolling to top
  const loadMoreArchived = useCallback(async () => {
    if (isLoadingMore || !hasMoreArchived) return
    setIsLoadingMore(true)
    const container = messagesContainerRef.current
    const prevScrollHeight = container?.scrollHeight ?? 0
    try {
      const result = await window.electronAPI.claude.loadArchived(sessionId, loadedFromArchiveRef.current, LOAD_BATCH)
      if (result.messages.length > 0) {
        loadedFromArchiveRef.current += result.messages.length
        setLoadedArchive(prev => [...(result.messages as MessageItem[]), ...prev])
        setHasMoreArchived(result.hasMore)
        // Preserve scroll position after prepending
        requestAnimationFrame(() => {
          if (container) {
            const newScrollHeight = container.scrollHeight
            container.scrollTop += newScrollHeight - prevScrollHeight
          }
        })
      } else {
        setHasMoreArchived(false)
      }
    } catch {
      setHasMoreArchived(false)
    }
    setIsLoadingMore(false)
  }, [sessionId, isLoadingMore, hasMoreArchived])

  // Sync pending action state to workspace store for breathing light indicator
  useEffect(() => {
    const hasPending = !!(pendingPermission || pendingQuestion)
    workspaceStore.setTerminalPendingAction(sessionId, hasPending)
  }, [sessionId, pendingPermission, pendingQuestion])

  // T0762 (D200 / D203): the permission / AskUserQuestion card → the tab's ⚠️ (thumbnail, workspace
  // list, faded when it ends unseen) through the attention store; the rule is claudePanelWaitingReason.
  const panelWaitOwnerRef = useRef<object>({})
  useEffect(() => {
    setPanelWaiting(sessionId, panelWaitOwnerRef.current, claudePanelWaitingReason({
      permission: !!pendingPermission,
      question: !!pendingQuestion,
      turnEnded: waitTurnEnded,
    }))
  }, [sessionId, pendingPermission, pendingQuestion, waitTurnEnded])
  useEffect(() => {
    const owner = panelWaitOwnerRef.current
    return () => forgetPanelWaiting(sessionId, owner)
  }, [sessionId])

  // Keep breathing light active (yellow) while streaming/thinking/executing tools
  useEffect(() => {
    if (!isStreaming) return
    workspaceStore.updateTerminalActivity(sessionId)
    const interval = setInterval(() => {
      workspaceStore.updateTerminalActivity(sessionId)
    }, 5000)
    return () => clearInterval(interval)
  }, [isStreaming, sessionId])

  // Subscribe to IPC events
  useEffect(() => {
    const api = window.electronAPI.claude
    const tag = `[Claude:${sessionId.slice(0, 8)}]`
    window.electronAPI?.debug?.log(`${tag} subscribing to IPC events`)

    // BUG-084: actionable hint when the API rejects the model because the Claude Code CLI is too old.
    // The raw error can surface as assistant text ("API Error: 400 ...") and/or on `claude:error`.
    const cliTooOldHint = (text: string): string => {
      const { kind, currentVersion, requiredVersion } = classifyClaudeError(text)
      if (kind !== 'cli-too-old') return ''
      return currentVersion && requiredVersion
        ? t('claude.claudeErrorHintCliTooOld', { current: currentVersion, required: requiredVersion })
        : t('claude.claudeErrorHintCliTooOldGeneric')
    }

    const unsubs = [
      api.onMessage((sid: string, msg: unknown) => {
        if (sid !== sessionId) {
          console.log(`${tag} SKIP onMessage sid=${sid.slice(0, 8)} (mine=${sessionId.slice(0, 8)})`)
          return
        }
        console.log(`${tag} onMessage`, (msg as ClaudeMessage).id)
        workspaceStore.updateTerminalActivity(sessionId)
        const message = msg as ClaudeMessage
        // On restart, sys-init message arrives again — reset messages
        // But skip reset if history will be loaded (resume flow)
        if (message.id === `sys-init-${sessionId}`) {
          window.electronAPI?.debug?.log(`${tag} sys-init historyLoaded=${historyLoadedRef.current}`)
          if (!historyLoadedRef.current) {
            setMessages([message])
            // Clear archive on fresh session start
            setLoadedArchive([])
            setTaskListBase(EMPTY_TASK_LIST)
            archivedCountRef.current = 0
            loadedFromArchiveRef.current = 0
            setHasMoreArchived(false)
            window.electronAPI.claude.clearArchive(sessionId).catch(() => {})
          }
          setStreamingText('')
          setStreamingThinking('')
          setIsStreaming(false)
          // Restore persisted metadata instead of resetting to null (preserves status line on resume)
          const savedTerminal = workspaceStore.getState().terminals.find(t => t.id === sessionId)
          if (savedTerminal?.sessionMeta) {
            setSessionMeta({
              ...savedTerminal.sessionMeta,
              model: savedTerminal.model,
              sdkSessionId: savedTerminal.sdkSessionId,
            })
          } else {
            setSessionMeta(null)
          }
          return
        }
        // Route subagent messages to separate bucket
        if (message.parentToolUseId) {
          const bucket = subagentMessagesRef.current.get(message.parentToolUseId) || []
          if (!bucket.some(m => m.id === message.id)) {
            bucket.push(message)
            subagentMessagesRef.current.set(message.parentToolUseId, bucket)
            if (taskModal?.taskId === message.parentToolUseId) setTaskModalTick(t => t + 1)
          }
          setSubagentStreamingText(prev => { const n = new Map(prev); n.delete(message.parentToolUseId!); return n })
          setSubagentStreamingThinking(prev => { const n = new Map(prev); n.delete(message.parentToolUseId!); return n })
          return
        }
        const tooOldHint = message.role === 'assistant' ? cliTooOldHint(message.content) : ''
        const shownMsg = tooOldHint ? { ...message, content: `${message.content}\n\n💡 ${tooOldHint}` } : message
        // Deduplicate by id; for user messages also dedup by content+timestamp proximity
        // (the sender already adds the message locally, backend broadcasts it for other windows)
        setStreamingThinking(prevThinking => {
          const finalMsg = (!shownMsg.thinking && prevThinking && shownMsg.role === 'assistant')
            ? { ...shownMsg, thinking: prevThinking }
            : shownMsg
          setMessages(prev => {
            let nextPrev = prev
            const interruptedContinuation = finalMsg.role === 'user'
              ? extractInterruptedContinuation(finalMsg.content)
              : null
            const normalizedFinalMsg = interruptedContinuation
              ? { ...finalMsg, content: interruptedContinuation }
              : finalMsg
            if (interruptedContinuation) {
              nextPrev = nextPrev.filter(m =>
                !isToolCall(m) &&
                (m as ClaudeMessage).role === 'user' &&
                (m as ClaudeMessage).content === interruptedContinuation &&
                Math.abs((m as ClaudeMessage).timestamp - normalizedFinalMsg.timestamp) < 10_000
              )
            }
            if (nextPrev.some(m => m.id === normalizedFinalMsg.id)) return nextPrev
            if (normalizedFinalMsg.role === 'user' && nextPrev.some(m =>
              !isToolCall(m) && (m as ClaudeMessage).role === 'user' &&
              (m as ClaudeMessage).content === normalizedFinalMsg.content &&
              Math.abs((m as ClaudeMessage).timestamp - normalizedFinalMsg.timestamp) < 5000
            )) return nextPrev
            return [...nextPrev, normalizedFinalMsg]
          })
          return ''
        })
        setStreamingText('')
      }),

      api.onToolUse((sid: string, tool: unknown) => {
        if (sid !== sessionId) return
        workspaceStore.updateTerminalActivity(sessionId)
        const toolCall = tool as ClaudeToolCall
        window.electronAPI.debug.log(`[renderer] onToolUse name=${toolCall.toolName} id=${toolCall.id?.slice(0, 12)} status=${toolCall.status} parentToolUseId=${toolCall.parentToolUseId || 'none'}`)
        // Route subagent tool calls to separate bucket
        if (toolCall.parentToolUseId) {
          const bucket = subagentMessagesRef.current.get(toolCall.parentToolUseId) || []
          if (!bucket.some(m => 'toolName' in m && m.id === toolCall.id)) {
            bucket.push(toolCall)
            subagentMessagesRef.current.set(toolCall.parentToolUseId, bucket)
            if (taskModal?.taskId === toolCall.parentToolUseId) setTaskModalTick(t => t + 1)
          }
          return
        }
        // Use flushSync for Agent/Task tools to ensure the active tasks bar renders immediately
        const isAgentTool = toolCall.toolName === 'Agent' || toolCall.toolName === 'Task'
        const doUpdate = () => setMessages(prev => {
          if (prev.some(m => 'toolName' in m && m.id === toolCall.id)) return prev
          return [...prev, toolCall]
        })
        if (isAgentTool) { flushSync(doUpdate) } else { doUpdate() }
      }),

      api.onToolResult((sid: string, result: unknown) => {
        if (sid !== sessionId) return
        workspaceStore.updateTerminalActivity(sessionId)
        const { id, ...updates } = result as { id: string; status: string; result?: string; description?: string }
        if ((updates as { description?: string }).description) {
          window.electronAPI.debug.log(`[renderer] onToolResult description update id=${id} desc=${(updates as { description?: string }).description}`)
        }
        // Check if tool exists in any subagent bucket
        let foundInSubagent = false
        for (const [parentId, bucket] of subagentMessagesRef.current.entries()) {
          const idx = bucket.findIndex(m => 'toolName' in m && m.id === id)
          if (idx !== -1) {
            bucket[idx] = { ...bucket[idx], ...updates } as ClaudeToolCall
            foundInSubagent = true
            if (taskModal?.taskId === parentId) setTaskModalTick(t => t + 1)
            break
          }
        }
        if (foundInSubagent) return
        // Check if this is an Agent/Task status change (needs immediate render for active tasks bar)
        const isAgentStatusChange = updates.status && updates.status !== 'running'
        const doResultUpdate = () => setMessages(prev => prev.map(m => {
          if ('toolName' in m && m.id === id) {
            // When a Task tool completes, clear its subagent streaming state
            if (m.toolName === 'Task') {
              setSubagentStreamingText(p => { const n = new Map(p); n.delete(id); return n })
              setSubagentStreamingThinking(p => { const n = new Map(p); n.delete(id); return n })
            }
            return { ...m, ...updates } as ClaudeToolCall
          }
          return m
        }))
        if (isAgentStatusChange) { flushSync(doResultUpdate) } else { doResultUpdate() }
      }),

      api.onResult((sid: string, resultData: unknown) => {
        if (sid !== sessionId) return
        // T0815: messages sent during the turn still need their turn → keep showing "running"
        if (keepsStreamingAfterResult(resultData)) {
          const nextTurnMsgId = queuedTurnMsgIdsRef.current.shift()
          if (nextTurnMsgId) currentTurnMsgIdRef.current = nextTurnMsgId
        } else {
          queuedTurnMsgIdsRef.current = []
          setIsStreaming(false)
        }
        setIsInterrupted(false)
        setStreamingText('')
        setStreamingThinking('')
        // Refresh usage after agent activity (usage likely changed)
        workspaceStore.refreshUsageNow()
        // Show result text only for slash commands that don't produce assistant messages
        const rd = resultData as { result?: string; subtype?: string } | undefined
        if (rd?.result && rd.subtype === 'success') {
          setMessages(prev => {
            // Skip if any assistant message contains the result text (already shown via onMessage)
            const resultText = rd.result!
            const alreadyShown = prev.some(m =>
              'role' in m && m.role === 'assistant' && typeof m.content === 'string' &&
              (m.content === resultText || m.content.includes(resultText) || resultText.includes(m.content))
            )
            if (alreadyShown) return prev
            return [...prev, {
              id: `result-${Date.now()}`,
              sessionId,
              role: 'assistant' as const,
              content: resultText,
              timestamp: Date.now(),
            }]
          })
        }
      }),

      api.onError((sid: string, error: string) => {
        if (sid !== sessionId) return
        // PLAN-078 W5 / T1157: an API credit panel's message that main did not send (no key / an AUTH_TOKEN)
        const creditCode = panelCreditRefusalCodeOf(error)
        if (creditCode) error = t(`apiCreditPanel.notSent.${creditCode}`)
        const hint = cliTooOldHint(error)
        setMessages(prev => {
          // Skip the hint if this turn's assistant text already carries it (same API error)
          let lastUser = prev.length - 1
          while (lastUser >= 0 && !(!isToolCall(prev[lastUser]) && (prev[lastUser] as ClaudeMessage).role === 'user')) lastUser--
          const hintShown = !!hint && prev.slice(lastUser + 1).some(m =>
            !isToolCall(m) && (m as ClaudeMessage).content.includes(hint))
          return [...prev, {
            id: `err-${Date.now()}`,
            sessionId: sid,
            role: 'system' as const,
            content: hint && !hintShown ? `Error: ${error}\n\n💡 ${hint}` : `Error: ${error}`,
            timestamp: Date.now(),
          }]
        })
        setIsStreaming(false)
        setIsInterrupted(false)
        setWaitTurnEnded(true) // T0762: the query failed — a leftover card no longer waits
        // T0402: a failed message may mean "not logged in" — re-check unless already guiding.
        if (!loginGuideShownRef.current) void refreshLoginGuide(true)
      }),

      api.onStream((sid: string, data: unknown) => {
        if (sid !== sessionId) return
        workspaceStore.updateTerminalActivity(sessionId)
        const d = data as { text?: string; thinking?: string; parentToolUseId?: string }
        if (d.parentToolUseId) {
          // Route to per-subagent streaming state
          if (d.text) {
            setSubagentStreamingText(prev => {
              const n = new Map(prev)
              n.set(d.parentToolUseId!, (prev.get(d.parentToolUseId!) || '') + d.text)
              return n
            })
          }
          if (d.thinking) {
            setSubagentStreamingThinking(prev => {
              const n = new Map(prev)
              n.set(d.parentToolUseId!, (prev.get(d.parentToolUseId!) || '') + d.thinking)
              return n
            })
          }
        } else {
          if (d.text) setStreamingText(prev => prev + d.text)
          if (d.thinking) setStreamingThinking(prev => prev + d.thinking)
        }
      }),

      // T0769 / BUG-192 (D214 P-1): the whole list on every change; optional for older hosts / mocks
      api.onQueuedMessages?.((sid: string, items: ClaudeQueuedMessage[]) => {
        if (sid !== sessionId) return
        setQueuedMessages(Array.isArray(items) ? items : [])
      }) ?? (() => {}),

      api.onStatus((sid: string, meta: unknown) => {
        const dlog = (...args: unknown[]) => window.electronAPI?.debug?.log(...args)
        if (sid !== sessionId) {
          dlog(`${tag} SKIP onStatus sid=${sid.slice(0, 8)} (mine=${sessionId.slice(0, 8)})`)
          return
        }
        dlog(`${tag} onStatus sdkSessionId=${((meta as SessionMeta).sdkSessionId || '').slice(0, 8)}`)
        const m = meta as SessionMeta
        setSessionMeta(m)
        // Track cache efficiency history (T0498: one row per main-agent call, one R row per result)
        const histKind = applyStatusToCacheHistory(cacheHistoryRef.current, m, { timestamp: Date.now(), messageCount: messageCountRef.current, turnStartMsgId: currentTurnMsgIdRef.current }, cacheUsageBaselineRef.current)
        if (histKind === 'result') {
          const basis = cacheHistoryRef.current[cacheHistoryRef.current.length - 1]?.usageBasis
          if (basis && basis !== 'turn') dlog(`${tag} cache history R row usageBasis=${basis}`)
        }
        // Update last result ref for cache expiry warning
        if (histKind === 'result') {
          lastResultRef.current = { timestamp: Date.now(), totalInput: m.inputTokens }
        }
        if (m.model) setCurrentModel(prev => prev || m.model!)
        // Persist session metadata for status line restoration on next app launch
        if (m.contextWindow > 0 || m.totalCost > 0 || m.inputTokens > 0) {
          workspaceStore.setTerminalSessionMeta(sessionId, {
            totalCost: m.totalCost,
            inputTokens: m.inputTokens,
            outputTokens: m.outputTokens,
            durationMs: m.durationMs,
            numTurns: m.numTurns,
            contextWindow: m.contextWindow,
          })
        }
        // Sync UI with backend's current permission mode
        if (m.permissionMode) {
          setPermissionMode(m.permissionMode)
        }
        // Persist SDK session ID per-terminal so /resume and auto-resume can find it
        if (m.sdkSessionId) {
          setHasSdkSession(true)
          workspaceStore.setTerminalSdkSessionId(sessionId, m.sdkSessionId)
        }
      }),

      api.onPermissionRequest((sid: string, data: unknown) => {
        if (sid !== sessionId) return
        setPendingPermission(data as PendingPermission)
        setWaitTurnEnded(false) // T0762
        setPermissionFocus(0)
        setPermissionCustomText('')
      }),

      api.onAskUser((sid: string, data: unknown) => {
        if (sid !== sessionId) return
        setPendingQuestion(data as PendingAskUser)
        setWaitTurnEnded(false) // T0762
        setAskAnswers({})
        setAskOtherText({})
      }),

      api.onAskUserResolved((sid: string, _toolUseId: string) => {
        if (sid !== sessionId) return
        setPendingQuestion(null)
        setAskAnswers({})
        setAskOtherText({})
      }),

      api.onPermissionResolved((sid: string, _toolUseId: string) => {
        if (sid !== sessionId) return
        setPendingPermission(null)
      }),

      api.onSessionReset((sid: string) => {
        if (sid !== sessionId) return
        setMessages([])
        setStreamingText('')
        setStreamingThinking('')
        setPendingPermission(null)
        setPendingQuestion(null)
        setAskAnswers({})
        setAskOtherText({})
        setSessionMeta(null)
        setHasSdkSession(false)
        cacheUsageBaselineRef.current = freshUsageBaseline()
        // Do not clear worktreeInfo — resetSession preserves the worktree
        // and startSession re-emits claude:worktree-info before this event fires.
        workspaceStore.setTerminalSdkSessionId(sessionId, undefined)
      }),

      api.onHistory((sid: string, items: unknown[]) => {
        if (sid !== sessionId) {
          console.log(`${tag} SKIP onHistory sid=${sid.slice(0, 8)} items=${(items as unknown[]).length} (mine=${sessionId.slice(0, 8)})`)
          return
        }
        const dlog2 = (...args: unknown[]) => window.electronAPI?.debug?.log(...args)
        dlog2(`${tag} onHistory items=${(items as unknown[]).length} pendingPromptSent=${pendingPromptSentRef.current}`)
        historyLoadedRef.current = true
        // Partition history items: main timeline vs subagent buckets
        const mainItems: MessageItem[] = []
        const subagentBuckets = new Map<string, MessageItem[]>()
        for (const item of items as MessageItem[]) {
          const parentId = (item as { parentToolUseId?: string }).parentToolUseId
          if (parentId) {
            const bucket = subagentBuckets.get(parentId) || []
            bucket.push(item)
            subagentBuckets.set(parentId, bucket)
          } else {
            mainItems.push(item)
          }
        }
        subagentMessagesRef.current = subagentBuckets
        const historyItems = mainItems
        setLoadedArchive([])
        setTaskListBase(EMPTY_TASK_LIST)
        archivedCountRef.current = 0
        loadedFromArchiveRef.current = 0
        setHasMoreArchived(false)
        window.electronAPI.claude.clearArchive(sessionId).catch(() => {})
        setStreamingText('')
        setStreamingThinking('')

        // Auto-send pending prompt from fork AFTER history is loaded
        const t = workspaceStore.getState().terminals.find(t => t.id === sessionId)
        if (!pendingPromptSentRef.current && (t?.pendingPrompt || t?.pendingImages?.length)) {
          pendingPromptSentRef.current = true
          const prompt = t.pendingPrompt || ''
          const images = t.pendingImages
          workspaceStore.setTerminalPendingPrompt(sessionId, '')
          // T0884 (BUG-211): a remote window with fork images over the budget → not sent; the same
          // notice as a normal send, history loaded, prompt and images back in the input.
          const forkPlan = planForkPendingSend(images, forkBudgetRef.current.isRemoteWindow)
          if (forkPlan.action === 'restore') {
            window.electronAPI?.debug?.log(forkPendingBlockedLog(forkPlan))
            setMessages(historyItems)
            addNoticeToast(remoteImageBudgetMessage(forkPlan.exceeded, forkBudgetRef.current.t), 'warning', 10000)
            setInputValue(restoredInputText(prompt, inputValueRef.current))
            setAttachedImages(prev => restoredAttachments(forkPlan.attachments, prev, MAX_IMAGES))
            return
          }
          window.electronAPI?.debug?.log(`${tag} onHistory AUTO-SENDING pending prompt: "${prompt}" images=${images?.length ?? 0}`)
          // Set history + user message together so it doesn't get overwritten
          setMessages([...historyItems, {
            id: `user-fork-${Date.now()}`,
            sessionId,
            role: 'user' as const,
            content: prompt,
            timestamp: Date.now(),
          }])
          setIsStreaming(true)
          window.electronAPI.claude.sendMessage(sessionId, prompt, images)
        } else {
          dlog2(`${tag} onHistory setting messages (history only, no pending prompt)`)
          setMessages(historyItems)
        }
      }),

      api.onModeChange((sid: string, mode: string) => {
        if (sid !== sessionId) return
        setPermissionMode(mode)
      }),

      api.onPromptSuggestion((sid: string, suggestion: string) => {
        if (sid !== sessionId) return
        setPromptSuggestion(suggestion)
      }),

      api.onWorktreeInfo((sid: string, info: { branchName: string; worktreePath: string; sourceBranch: string; gitRoot?: string } | null) => {
        if (sid !== sessionId) return
        setWorktreeInfo(info)
        // Persist to terminal state for workspace save/load
        workspaceStore.setTerminalWorktreeInfo(sessionId, info?.worktreePath, info?.branchName)
      }),

      api.onRateLimit((sid: string, info: { rateLimitType: string; resetsAt: number; utilization: number | null; isUsingOverage: boolean }) => {
        if (sid !== sessionId) return
        setRateLimits(prev => ({ ...prev, [info.rateLimitType]: { resetsAt: info.resetsAt, utilization: info.utilization, isUsingOverage: info.isUsingOverage } }))
      }),
    ]

    return () => {
      console.log(`${tag} unsubscribing IPC events`)
      unsubs.forEach(unsub => unsub())
    }
  }, [sessionId])

  // T0401: a remote bat-server without a handler for a channel → readable system message instead
  // of a silent unhandled rejection. Any other failure is rethrown (unchanged behaviour).
  const showRemoteUnsupported = (err: unknown): void => {
    const text = remoteUnsupportedMessage(err, t)
    if (!text) throw err
    setMessages(prev => [...prev, {
      id: `remote-unsupported-${Date.now()}`,
      sessionId,
      role: 'system' as const,
      content: text,
      timestamp: Date.now(),
    }])
    setIsStreaming(false)
  }

  // PLAN-078 W5 / T1157: main refused this API credit panel's start / resume (`{ ok: false, code }`). One that never had
  // a conversation is removed (reportPanelCreditRefused); one with a conversation stays, not started, with the reason.
  // 🔴 Never started again as a plain panel. Any other answer: nothing happens.
  const showPanelCreditRefusal = (result: unknown): void => {
    if (!isPanelCreditRefusal(result)) return
    const event = reportPanelCreditRefused(sessionId, result.code)
    if (event.removed) return
    setMessages(prev => [...prev, {
      id: `credit-refused-${Date.now()}`,
      sessionId,
      role: 'system' as const,
      content: t(`apiCreditPanel.refused.${result.code}`),
      timestamp: Date.now(),
    }])
    setIsStreaming(false)
  }

  // Start session on mount (guarded against StrictMode double-mount)
  // If a saved sdkSessionId exists (from a previous /resume), auto-resume that session
  useEffect(() => {
    const stag = `[Claude:${sessionId.slice(0, 8)}]`
    const dlog = (...args: unknown[]) => window.electronAPI?.debug?.log(...args)
    dlog(`${stag} mount effect: startedRef=${sessionStartedRef.current} inSet=${startedSessions.has(sessionId)}`)
    if (!sessionStartedRef.current && !startedSessions.has(sessionId)) {
      sessionStartedRef.current = true
      startedSessions.add(sessionId)

      const terminal = workspaceStore.getState().terminals.find(t => t.id === sessionId)
      const savedSdkSessionId = terminal?.sdkSessionId
      const savedModel = terminal?.model
      const useWorktree = terminal?.agentPreset === 'claude-code-worktree'
      const globalSettings = settingsStore.getSettings()
      dlog(`${stag} sdkSessionId=${savedSdkSessionId?.slice(0, 8)} pendingPrompt="${terminal?.pendingPrompt || ''}"`)

      // Restore saved model to UI, or use global default
      const effectiveModel = savedModel || globalSettings.defaultModel
      if (effectiveModel) setCurrentModel(effectiveModel)

      // Use global default effort
      const effectiveEffort = globalSettings.defaultEffort || 'medium'
      setEffortLevel(effectiveEffort)

      if (savedSdkSessionId) {
        dlog(`${stag} AUTO-RESUME sdkSessionId=${savedSdkSessionId.slice(0, 8)}`)
        historyLoadedRef.current = true
        window.electronAPI.claude.resumeSession(sessionId, savedSdkSessionId, cwd, savedModel, undefined,
          useWorktree ? true : undefined, terminal?.worktreePath, terminal?.worktreeBranch,
          // PLAN-078 W5 / T1157: an API credit panel's flag (a plain panel: no extra argument)
          undefined, undefined, undefined, undefined, undefined, ...panelCreditResumeArgs(terminal))
          .then(showPanelCreditRefusal)
          .catch(showRemoteUnsupported)
      } else {
        dlog(`${stag} FRESH startSession`)
        cacheUsageBaselineRef.current = freshUsageBaseline()
        window.electronAPI.claude.startSession(sessionId, {
          cwd, permissionMode, model: effectiveModel,
          effort: effectiveEffort as EffortLevel,
          ...(useWorktree ? { useWorktree: true, worktreePath: terminal?.worktreePath, worktreeBranch: terminal?.worktreeBranch } : {}),
          ...panelCreditStartFields(terminal), // PLAN-078 W5 / T1157: an API credit panel's flag (nothing for a plain one)
        }).then(showPanelCreditRefusal).catch(showRemoteUnsupported)
      }
    }
    return () => {
      // Don't remove from startedSessions on unmount — StrictMode will remount
    }
  }, [sessionId, cwd])

  // Refresh session metadata when panel becomes active (fixes stale display after window switch)
  useEffect(() => {
    if (isActive) {
      window.electronAPI.claude.getSessionMeta(sessionId).then(meta => {
        if (meta) {
          const m = meta as unknown as SessionMeta
          setSessionMeta(m)
          if (m.model) setCurrentModel(prev => prev || m.model!)
        }
      }).catch(() => {})
    }
  }, [isActive, sessionId])

  // Fetch supported models on demand when model list is opened (no session required)
  useEffect(() => {
    if (showModelList && availableModels.length === 0) {
      window.electronAPI.claude.getSupportedModels(sessionId).then((raw) => {
        const models = raw as ModelInfo[] | null | undefined
        if (models && models.length > 0) setAvailableModels(models)
      }).catch(() => {})
    }
  }, [showModelList])  // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch account info and slash commands once session metadata arrives
  useEffect(() => {
    if (sessionMeta?.sdkSessionId && availableModels.length === 0) {
      window.electronAPI.claude.getSupportedModels(sessionId).then((raw) => {
        const models = raw as ModelInfo[] | null | undefined
        if (models && models.length > 0) {
          setAvailableModels(models)
        }
      }).catch(() => {})
      window.electronAPI.claude.getAccountInfo(sessionId).then(info => {
        if (info) setAccountInfo(info)
      }).catch(() => {})
      window.electronAPI.claude.getSupportedCommands(sessionId).then((cmds: SlashCommandInfo[]) => {
        if (cmds && cmds.length > 0) {
          setSlashCommands(cmds)
          // Broadcast for SkillsPanel (in case it mounted before commands were fetched)
          window.dispatchEvent(new CustomEvent('claude-skills-updated', { detail: { sessionId, commands: cmds } }))
        }
      }).catch(() => {})
      window.electronAPI.claude.getSupportedAgents(sessionId).then((agentList) => {
        if (agentList && agentList.length > 0) {
          // Broadcast for AgentsPanel (in case it mounted before agents were fetched)
          window.dispatchEvent(new CustomEvent('claude-agents-updated', { detail: { sessionId, agents: agentList } }))
        }
      }).catch(() => {})
    }
  }, [sessionId, sessionMeta?.sdkSessionId, availableModels.length])

  // Fetch git branch on mount and when cwd changes
  useEffect(() => {
    window.electronAPI.git.getBranch(cwd).then(branch => setGitBranch(branch)).catch(() => setGitBranch(null))
  }, [cwd])

  // Scan filesystem skills (.claude/commands/) for slash command menu
  useEffect(() => {
    if (!cwd) return
    window.electronAPI.claude.scanSkills(cwd).then(results => {
      setFsSkills(results.map(r => ({ name: r.name, description: r.description, argumentHint: '' })))
    }).catch(() => setFsSkills([]))
  }, [cwd])

  // Scan star commands (ct-*, gsd-*) once on mount
  useEffect(() => {
    window.electronAPI.claude.scanStarCommands().then(results => {
      setStarCommands(results)
    }).catch(() => setStarCommands([]))
  }, [])

  // Poll statusline extras (account label, memsync) every 30s
  useEffect(() => {
    const fetch = () => window.electronAPI.claude.getStatuslineExtras().then(d => {
      window.electronAPI?.debug?.log?.(`[statusline-extras] ${JSON.stringify(d)}`)
      setStatuslineExtras(d)
    }).catch(() => {})
    fetch()
    const timer = setInterval(fetch, 30000)
    return () => clearInterval(timer)
  }, [])

  // Fetch subagent messages from SDK when task modal opens (for completed tasks with no streamed messages)
  useEffect(() => {
    if (!taskModal) return
    const existing = subagentMessagesRef.current.get(taskModal.taskId)
    if (existing && existing.length > 0) return // already have streamed messages
    const parentTask = allMessages.find(m => isToolCall(m) && m.id === taskModal.taskId) as ClaudeToolCall | undefined
    if (parentTask?.status === 'running') return // still streaming, don't fetch
    window.electronAPI.claude.fetchSubagentMessages(sessionId, taskModal.taskId).then((msgs: unknown[]) => {
      if (msgs && msgs.length > 0) {
        subagentMessagesRef.current.set(taskModal.taskId, msgs as MessageItem[])
        setTaskModalTick(t => t + 1)
      }
    }).catch(() => {})
  }, [taskModal?.taskId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Subscribe to settings changes (font size, statusline config, cache alarm)
  useEffect(() => {
    return settingsStore.subscribe(() => {
      setClaudeFontSize(settingsStore.getSettings().fontSize)
      setStatuslineConfig(settingsStore.getStatuslineItems())
      setCacheAlarmEnabled(settingsStore.getSettings().cacheAlarmTimer === true)
    })
  }, [])

  // Cache alarm timer — update every 30s, only show after 1min idle
  useEffect(() => {
    if (!cacheAlarmEnabled) {
      setCacheCountdown(null)
      return
    }
    const tick = () => {
      if (!lastResultRef.current) { setCacheCountdown(null); return }
      const elapsed = Date.now() - lastResultRef.current.timestamp
      if (elapsed < 60_000) { setCacheCountdown(null); return } // hide until 1min idle
      const h1 = 60 * 60 * 1000 - elapsed
      if (h1 <= 0) { setCacheCountdown(null); return }
      const m5 = 5 * 60 * 1000 - elapsed
      setCacheCountdown({ m5: Math.max(0, m5), h1 })
    }
    tick()
    const id = setInterval(tick, 30_000)
    return () => clearInterval(id)
  }, [cacheAlarmEnabled])

  // Subscribe to global Claude usage from workspace store
  useEffect(() => {
    workspaceStore.startUsagePolling()
    return workspaceStore.subscribe(() => {
      const u = workspaceStore.claudeUsage
      if (u) setClaudeUsage(u)
      const a = workspaceStore.usageAccount
      if (a) setUsageAccount(a)
    })
  }, [])

  // File picker: debounced search
  useEffect(() => {
    if (!showFilePicker) return
    if (!filePickerQuery.trim()) {
      setFilePickerResults([])
      setFilePickerIndex(0)
      return
    }
    const timer = setTimeout(() => {
      window.electronAPI.fs.search(cwd, filePickerQuery.trim()).then((results: { name: string; path: string; isDirectory: boolean }[]) => {
        setFilePickerResults(results || [])
        setFilePickerIndex(0)
      }).catch(() => {
        setFilePickerResults([])
      })
    }, 150)
    return () => clearTimeout(timer)
  }, [filePickerQuery, showFilePicker, cwd])

  // Focus textarea when active
  useEffect(() => {
    if (isActive) {
      textareaRef.current?.focus()
    }
  }, [isActive])

  const handleModelSelect = useCallback(async (modelValue: string) => {
    // Warn about 1M model cache inefficiency
    if (modelValue.includes('[1m]') && modelValue !== currentModel) {
      const ok = await window.electronAPI.dialog.confirm(t('claude.v1Model1mWarning'))
      if (!ok) return
    }
    setShowModelList(false)
    setCurrentModel(modelValue)
    setTimeout(() => textareaRef.current?.focus(), 0)
    await window.electronAPI.claude.setModel(sessionId, modelValue)
    workspaceStore.updateTerminalModel(sessionId, modelValue)
  }, [sessionId, currentModel, t])

  const handleResumeSelect = useCallback(async (sdkSessionId: string) => {
    console.log(`[Claude:${sessionId.slice(0, 8)}] handleResumeSelect sdkSessionId=${sdkSessionId.slice(0, 8)}`)
    setShowResumeList(false)
    setResumeSessions([])
    // Clear UI immediately so user sees the switch
    setMessages([])
    setLoadedArchive([])
    setTaskListBase(EMPTY_TASK_LIST)
    archivedCountRef.current = 0
    loadedFromArchiveRef.current = 0
    setHasMoreArchived(false)
    setStreamingText('')
    setStreamingThinking('')
    setIsStreaming(false)
    setSessionMeta(null)
    // T0744: another session's running totals — its first result here is R* (includes earlier turns)
    cacheUsageBaselineRef.current = unknownUsageBaseline()
    // Reset the started guard so the new session can start
    startedSessions.delete(sessionId)
    sessionStartedRef.current = false
    // Mark that history will be loaded — prevents sys-init from wiping messages
    historyLoadedRef.current = true
    // PLAN-078 W5 / T1157: an API credit panel stays one (a plain panel: the call is unchanged)
    const creditArgs = panelCreditResumeArgs(workspaceStore.getState().terminals.find(t => t.id === sessionId))
    const resumed = creditArgs.length > 0
      ? await window.electronAPI.claude.resumeSession(sessionId, sdkSessionId, cwd, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, ...creditArgs)
      : await window.electronAPI.claude.resumeSession(sessionId, sdkSessionId, cwd)
    if (isPanelCreditRefusal(resumed)) {
      showPanelCreditRefusal(resumed)
      return
    }
    workspaceStore.setTerminalSdkSessionId(sessionId, sdkSessionId)
  }, [sessionId, cwd])

  const handleForkSession = useCallback(async () => {
    const dlog = (...args: unknown[]) => window.electronAPI?.debug?.log(...args)
    const tag = `[Fork:${sessionId.slice(0, 8)}]`
    dlog(`${tag} start hasSdkSession=${hasSdkSession} workspaceId=${workspaceId}`)
    if (!hasSdkSession || !workspaceId) return
    let result: { newSdkSessionId: string } | null = null
    try {
      result = await window.electronAPI.claude.forkSession(sessionId)
    } catch (e) {
      dlog(`${tag} forkSession threw:`, e)
      alert('Fork failed: ' + (e instanceof Error ? e.message : String(e)))
      return
    }
    dlog(`${tag} forkSession result=`, result)
    if (!result?.newSdkSessionId) {
      dlog(`${tag} fork returned null — check main process logs`)
      alert('Fork failed: backend returned no session ID. Check that Claude session is active.')
      return
    }

    const prompt = inputValueRef.current.trim()
    const images = attachedImages.map(img => img.dataUrl)
    dlog(`${tag} prompt="${prompt}" images=${images.length}`)
    if (prompt || images.length > 0) {
      inputValueRef.current = ''
      if (textareaRef.current) textareaRef.current.value = ''
      setAttachedImages([])
    }

    // PLAN-078 W5 / T1157: a fork of an API credit panel is one too (the flag and the " · API" title)
    const sourceTerminal = workspaceStore.getState().terminals.find(t => t.id === sessionId)
    const newTerminal = workspaceStore.addTerminal(workspaceId, 'claude-code' as AgentPresetId, creditModeCreateFields(sourceTerminal))
    if (isApiCreditTerminal(newTerminal)) workspaceStore.setAutoTitle(newTerminal.id, apiCreditTerminalTitle(newTerminal.title))
    dlog(`${tag} newTerminal=${newTerminal.id.slice(0, 8)}`)
    workspaceStore.setTerminalSdkSessionId(newTerminal.id, result.newSdkSessionId)
    if (currentModel) {
      workspaceStore.updateTerminalModel(newTerminal.id, currentModel)
    }
    if (prompt || images.length > 0) {
      workspaceStore.setTerminalPendingPrompt(newTerminal.id, prompt, images.length > 0 ? images : undefined)
      dlog(`${tag} set pendingPrompt on ${newTerminal.id.slice(0, 8)}: "${prompt}" images=${images.length}`)
    }
    workspaceStore.setFocusedTerminal(newTerminal.id)
    workspaceStore.save()

    // Verify store state
    const stored = workspaceStore.getState().terminals.find(t => t.id === newTerminal.id)
    dlog(`${tag} stored terminal: sdkSessionId=${stored?.sdkSessionId?.slice(0, 8)} pendingPrompt="${stored?.pendingPrompt}" pendingImages=${stored?.pendingImages?.length ?? 0}`)
  }, [sessionId, workspaceId, hasSdkSession, currentModel, attachedImages])

  const clearInput = useCallback(() => {
    inputValueRef.current = ''
    if (textareaRef.current) {
      textareaRef.current.value = ''
      textareaRef.current.style.height = 'auto'
    }
  }, [])

  const setInputValue = useCallback((val: string) => {
    inputValueRef.current = val
    if (textareaRef.current) {
      textareaRef.current.value = val
      // Auto-resize after setting value
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px'
    }
  }, [])

  const { voice, popoverState, transcriptionMeta, handleConfirm: handleVoiceConfirm, handleCancel: handleVoiceCancel } = useVoicePopover({
    onConfirm: (text) => {
      const cur = inputValueRef.current
      setInputValue(cur ? cur + ' ' + text : text)
      textareaRef.current?.focus()
    },
  })

  // Listen for skill insertion from SkillsPanel
  useEffect(() => {
    const handler = (e: Event) => {
      if (!isActive) return
      const { name } = (e as CustomEvent).detail as { name: string }
      setInputValue('/' + name + ' ')
      textareaRef.current?.focus()
    }
    window.addEventListener('claude-insert-command', handler)
    return () => window.removeEventListener('claude-insert-command', handler)
  }, [isActive, setInputValue])

  const handleSend = useCallback(async () => {
    // T0834: Send is disabled while this panel uploads attachments
    if (uploadAbortRef.current) return
    const trimmed = inputValueRef.current.trim()
    if (!trimmed && attachedImages.length === 0 && attachedFiles.length === 0) return

    // Save to input history
    if (trimmed) {
      inputHistoryRef.current.push(trimmed)
    }
    inputHistoryIndexRef.current = -1
    inputDraftRef.current = ''

    // Intercept CLI-only commands — these must be run in the terminal, not in Agent prompt
    const CLI_ONLY_COMMANDS = ['/login']
    if (CLI_ONLY_COMMANDS.some(cmd => trimmed.toLowerCase() === cmd)) {
      setCliCommandWarning(
        `${trimmed} 需在 Claude Code CLI 模式下執行。\n請關閉 Agent 模式後，在終端直接輸入 ${trimmed}。`
      )
      return
    }

    // Intercept /resume command (only when not streaming)
    if (!isStreaming && trimmed === '/resume') {
      clearInput()
      setResumeLoading(true)
      setShowResumeList(true)
      try {
        const sessions = await window.electronAPI.claude.listSessions(cwd) as SessionSummary[] | null
        setResumeSessions(sessions || [])
      } catch {
        setResumeSessions([])
      } finally {
        setResumeLoading(false)
      }
      return
    }

    // Intercept /model command
    if (trimmed === '/model') {
      clearInput()
      setShowModelList(true)
      return
    }

    // Intercept /abort command — force stop current operation
    if (trimmed === '/abort') {
      clearInput()
      window.electronAPI.claude.abortSession(sessionId)
      setIsStreaming(false)
      setIsInterrupted(false)
      setStreamingText('')
      setStreamingThinking('')
      setPendingPermission(null)
      setWaitTurnEnded(true) // T0762: stopped — a leftover AskUserQuestion card no longer waits
      setMessages(prev => {
        const updated = prev.map(m => {
          if ('toolName' in m && (m as ClaudeToolCall).status === 'running') {
            return { ...m, status: 'error', denied: true } as ClaudeToolCall
          }
          return m
        })
        return [...updated, {
          id: `sys-abort-${Date.now()}`,
          sessionId,
          role: 'system' as const,
          content: 'Session aborted.',
          timestamp: Date.now(),
        }]
      })
      return
    }

    // Intercept /new or /clear command — reset session (clear conversation, fresh start)
    if (!isStreaming && (trimmed === '/new' || trimmed === '/clear')) {
      clearInput()
      setMessages([])
      setStreamingText('')
      setStreamingThinking('')
      cacheHistoryRef.current = []
      cacheUsageBaselineRef.current = freshUsageBaseline()
      lastResultRef.current = null
      setCacheCountdown(null)
      await window.electronAPI.claude.resetSession(sessionId)
      return
    }

    // Intercept /logout command
    if (trimmed === '/logout') {
      clearInput()
      const result = await window.electronAPI.claude.authLogout()
      setMessages(prev => [...prev, {
        id: `sys-logout-${Date.now()}`, sessionId, role: 'system' as const,
        content: result.success ? 'Logged out.' : `Logout failed: ${result.error || 'unknown error'}`,
        timestamp: Date.now(),
      }])
      return
    }

    // Intercept /whoami command — show current auth status
    if (trimmed === '/whoami') {
      clearInput()
      const status = await window.electronAPI.claude.authStatus()
      setMessages(prev => [...prev, {
        id: `sys-whoami-${Date.now()}`, sessionId, role: 'system' as const,
        content: status?.loggedIn
          ? `${status.email || 'unknown'} (${status.authMethod || ''}, ${status.subscriptionType || ''})`
          : 'Not logged in.',
        timestamp: Date.now(),
      }])
      return
    }

    // Intercept /snippet command — inject snippet context into Claude session
    if (trimmed === '/snippet' || trimmed.startsWith('/snippet ')) {
      const query = trimmed.slice('/snippet'.length).trim()
      clearInput()
      try {
        const snippets = (query
          ? await window.electronAPI.snippet.search(query)
          : await window.electronAPI.snippet.getByWorkspace(workspaceId)) as SnippetForContext[]
        // T0441 / BUG-109: snippets travel inside the prompt (snippet:* is local-only); no file path.
        const contextPrompt = buildSnippetContextPrompt({ snippets, query, workspaceId })
        // Show clean user message only for local sessions; remote sessions mirror from host.
        if (!isRemoteConnectedRef.current) {
          setMessages(prev => [...prev, {
            id: `user-${Date.now()}`,
            sessionId,
            role: 'user' as const,
            content: trimmed,
            timestamp: Date.now(),
          }])
        }
        setIsStreaming(true)
        setIsInterrupted(false)
        setStreamingText('')
        setStreamingThinking('')
        await window.electronAPI.claude.sendMessage(sessionId, contextPrompt)
      } catch {
        setMessages(prev => [...prev, {
          id: `error-${Date.now()}`,
          sessionId,
          role: 'system' as const,
          content: 'Failed to load snippets.',
          timestamp: Date.now(),
        }])
      }
      return
    }

    // T0842 (BUG-211): a remote window sends every image in one WebSocket frame; over the budget →
    // tell the user and keep the input and attachments (nothing is cleared, nothing is sent).
    const imageBudget = checkRemoteImageBudget(attachedImages.map(i => i.dataUrl), isRemoteWindow)
    if (imageBudget) {
      addNoticeToast(remoteImageBudgetMessage(imageBudget, t), 'warning', 10000)
      return
    }

    // T0437 (BUG-105): attachments go out in the agent host's form. T0834 (PLAN-038): files the
    // host cannot read (SSH: every local file; WSL / Docker: outside the distro / mounts) are
    // uploaded to it first; when that fails they are dropped with a notice, as before.
    const uploadAbort = new AbortController()
    const upload = { started: false }
    const attachments = await resolveAttachmentsForSend(attachedFiles, {
      sessionKey: sessionId,
      signal: uploadAbort.signal,
      onUploadStart: paths => {
        upload.started = true
        uploadAbortRef.current = uploadAbort
        setUploadProgress(Object.fromEntries(paths.map(p => [p, 0])))
      },
      onUploadProgress: (path, fraction) => setUploadProgress(prev => (prev ? { ...prev, [path]: fraction } : prev)),
    })
    if (upload.started) {
      if (uploadAbortRef.current === uploadAbort) uploadAbortRef.current = null
      setUploadProgress(null)
    }
    if (attachments.cancelled) {
      addNoticeToast(t('claude.attachmentUploadCancelled'), 'info', 5000)
      return
    }
    const filePaths = attachments.serverPaths
    const refusal = attachmentRefusalText(attachments, t)
    if (refusal) {
      addNoticeToast(refusal, 'warning', attachments.uploadFailed.length > 0 ? 10000 : 8000)
      if (!trimmed && attachedImages.length === 0 && filePaths.length === 0) {
        const refused = new Set([...attachments.rejected, ...attachments.uploadFailed.map(f => f.path)])
        setAttachedFiles(prev => prev.filter(f => !refused.has(f.path)))
        return
      }
    }
    // T0834: the turn may have started or ended while the files were uploading
    const streaming = upload.started ? isStreamingRef.current : isStreaming
    const interrupted = upload.started ? isInterruptedRef.current : isInterrupted
    // T0440: the prompt goes out as typed; the notice (with the host form when known) follows it
    const hintSeq = ++promptPathHintSeqRef.current
    const typedClientPaths = isRemoteWindow && settingsStore.getSettings().promptClientPathHint !== false
      ? findClientPathsInPrompt(trimmed)
      : []
    setPromptPathHint(null)
    if (typedClientPaths.length > 0) {
      void resolvePromptPathSuggestions(typedClientPaths).then(items => {
        if (promptPathHintSeqRef.current === hintSeq) setPromptPathHint(items)
      })
    }
    const imageDataUrls = attachedImages.map(i => i.dataUrl)
    // T0842: what this send clears, so a failed remote send can put it back
    const sentDraft = {
      text: inputValueRef.current,
      images: attachedImages,
      files: attachedFiles,
      wasStreaming: streaming,
      wasInterrupted: interrupted,
      prevTurnMsgId: currentTurnMsgIdRef.current,
    }
    clearInput()
    setAttachedImages([])
    setAttachedFiles([])
    setPromptSuggestion(null)
    setShowSlashMenu(false)
    if (!streaming || interrupted) {
      setIsStreaming(true)
      setIsInterrupted(false)
      setStreamingText('')
      setStreamingThinking('')
    }

    // Build prompt with file paths prepended
    let promptToSend = trimmed
    if (filePaths.length > 0) {
      const filePrefix = filePaths.map(p => `@${p}`).join('\n')
      promptToSend = filePrefix + (trimmed ? '\n\n' + trimmed : '')
    }

    // Add user message locally only for non-remote sessions.
    const imageNote = imageDataUrls.length > 0
      ? `\n[${imageDataUrls.length} image${imageDataUrls.length > 1 ? 's' : ''} attached]`
      : ''
    const fileNames = attachments.displayNames.join(', ')
    const fileNote = filePaths.length > 0
      ? `\n[${filePaths.length} file${filePaths.length > 1 ? 's' : ''} attached: ${fileNames}]`
      : ''
    const displayContent = (trimmed + imageNote + fileNote).replace(/^\n/, '')
    const userMsgId = `user-${Date.now()}`
    // T0815: sent while a turn runs → it is queued (its turn comes after this one)
    if (streaming && !interrupted) queuedTurnMsgIdsRef.current.push(userMsgId)
    else {
      queuedTurnMsgIdsRef.current = []
      currentTurnMsgIdRef.current = userMsgId
    }
    if (!isRemoteConnectedRef.current) {
      setMessages(prev => [...prev, {
        id: userMsgId,
        sessionId,
        role: 'user' as const,
        content: displayContent,
        timestamp: Date.now(),
      }])
    }

    await window.electronAPI.claude.sendMessage(sessionId, promptToSend, imageDataUrls.length > 0 ? imageDataUrls : undefined)
      .catch((err: unknown) => {
        // A local window, or a remote "no handler": unchanged (T0401).
        if (!isRemoteWindow || remoteUnsupportedMessage(err, t)) {
          showRemoteUnsupported(err)
          return
        }
        // T0842 (BUG-211): a remote send failed (FRAME_TOO_LARGE, connection closed, timeout, …) →
        // say so, put the draft back and undo the "running" state this send started.
        window.electronAPI.debug.log(`[Claude:${sessionId.slice(0, 8)}] remote send failed: ${err instanceof Error ? err.message : String(err)}`)
        setInputValue(restoredInputText(sentDraft.text, inputValueRef.current))
        setAttachedImages(prev => restoredAttachments(sentDraft.images, prev, MAX_IMAGES))
        setAttachedFiles(prev => restoredAttachments(sentDraft.files, prev, MAX_FILES))
        queuedTurnMsgIdsRef.current = queuedTurnMsgIdsRef.current.filter(id => id !== userMsgId)
        if (currentTurnMsgIdRef.current === userMsgId) currentTurnMsgIdRef.current = sentDraft.prevTurnMsgId
        if (!sentDraft.wasStreaming || sentDraft.wasInterrupted) {
          setIsStreaming(sentDraft.wasStreaming)
          setIsInterrupted(sentDraft.wasInterrupted)
        }
        setMessages(prev => [...prev, {
          id: `remote-send-failed-${Date.now()}`,
          sessionId,
          role: 'system' as const,
          content: remoteSendFailureMessage(err, t),
          timestamp: Date.now(),
        }])
      })
  }, [isStreaming, isInterrupted, sessionId, attachedImages, attachedFiles, clearInput, setInputValue, t, addNoticeToast, isRemoteWindow])

  // PLAN-068 W5 / T0908 (T0902 §4): an Inbox answer for this panel Tower goes through the panel's own
  // send (a running turn queues it, T0815). The draft protection is the input box itself: while it
  // has text or attachments the answer is refused (`draft`) and nothing is touched.
  const handleSendRef = useRef(handleSend)
  handleSendRef.current = handleSend
  const hasDraftRef = useRef(false)
  hasDraftRef.current = attachedImages.length > 0 || attachedFiles.length > 0
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<PanelTowerAnswerDetail>).detail
      if (!detail || detail.sessionId !== sessionId) return
      if (inputValueRef.current.trim() !== '' || hasDraftRef.current || uploadAbortRef.current) {
        detail.respond('draft')
        return
      }
      setInputValue(detail.text)
      detail.respond('sent')
      void handleSendRef.current()
    }
    window.addEventListener(PANEL_TOWER_ANSWER_EVENT, handler)
    return () => window.removeEventListener(PANEL_TOWER_ANSWER_EVENT, handler)
  }, [sessionId, setInputValue])

  const disablePromptPathHint = useCallback(() => {
    settingsStore.setPromptClientPathHint(false)
    setPromptPathHint(null)
  }, [])

  // T0769 / D214 P-1: cancel a message that waits for the open query to end
  // T0815: also one sent during a turn ("待送"); `cancelled: false` = it already started
  const cancelQueuedMessage = useCallback(async (queuedId: string) => {
    const res = await window.electronAPI.claude.cancelQueuedMessage(sessionId, queuedId).catch(() => undefined)
    if (!res) return
    setQueuedMessages(prev => prev.filter(q => q.id !== queuedId))
    if (res.cancelled) {
      if (res.idle) {
        // nothing else will answer: the turn shown as running ends here
        queuedTurnMsgIdsRef.current = []
        setIsStreaming(false)
        setIsInterrupted(false)
        setStreamingText('')
        setStreamingThinking('')
      }
    } else {
      addNoticeToast(t('claude.queuedMessageAlreadyStarted'), 'info', 5000)
    }
  }, [sessionId, addNoticeToast, t])

  const queuedCardWaiting = !!(pendingPermission || pendingQuestion)
  const renderQueuedNote = (q: ClaudeQueuedMessage) => (
    <div key={`queued-${q.id}`} className="tl-item claude-queued-note" data-queued-id={q.id} data-waits-for={q.waitsFor ?? 'query'}>
      <div className="tl-dot dot-system" />
      <div className="tl-content claude-message-system">
        {t(`claude.${queuedNoteKey(q, queuedCardWaiting)}`)}
        {' '}
        <button className="claude-task-stop-btn claude-queued-cancel-btn" onClick={() => { void cancelQueuedMessage(q.id) }}>
          {t('claude.cancelQueuedMessage')}
        </button>
      </div>
    </div>
  )

  const handleInterrupt = useCallback(() => {
    if (!isStreaming) return
    window.electronAPI.claude.stopSession(sessionId) // T0815: also cancels the waiting ("待送") messages
    queuedTurnMsgIdsRef.current = []
    setIsInterrupted(true)
    setStreamingText('')
    setStreamingThinking('')
    setPendingPermission(null)
    setWaitTurnEnded(true) // T0762: stopped — a leftover AskUserQuestion card no longer waits
    textareaRef.current?.focus()
  }, [sessionId, isStreaming])

  const handleStop = useCallback(() => {
    if (!isStreaming && !isInterrupted) return
    // Hard abort — immediately kill the query loop
    window.electronAPI.claude.abortSession(sessionId)
    setIsStreaming(false)
    setIsInterrupted(false)
    setStreamingText('')
    setStreamingThinking('')
    setPendingPermission(null)
    setWaitTurnEnded(true) // T0762: stopped — a leftover AskUserQuestion card no longer waits
    setMessages(prev => {
      // Mark any running tool calls as interrupted (red dot)
      const updated = prev.map(m => {
        if ('toolName' in m && (m as ClaudeToolCall).status === 'running') {
          return { ...m, status: 'error', denied: true } as ClaudeToolCall
        }
        return m
      })
      return [...updated, {
        id: `sys-stop-${Date.now()}`,
        sessionId,
        role: 'system' as const,
        content: 'Interrupted by user. You can continue typing.',
        timestamp: Date.now(),
      }]
    })
    // Focus textarea so user can type immediately
    textareaRef.current?.focus()
  }, [sessionId, isStreaming, isInterrupted])

  const permissionModes = ['default', 'acceptEdits', 'bypassPermissions', 'bypassPlan', 'plan'] as const
  const permissionModeLabels: Record<string, string> = {
    default: '\u270F Ask before edits',
    acceptEdits: '\u270F Auto-accept edits',
    bypassPermissions: '\u26A0 Bypass permissions',
    bypassPlan: '\uD83D\uDCCB Plan (auto-approve)',
    plan: '\uD83D\uDCCB Plan mode',
  }

  const handlePermissionModeCycle = useCallback(async () => {
    const allowBypass = settingsStore.getSettings().allowBypassPermissions
    type AgentPermissionMode = typeof permissionModes[number]
    const availableModes: ReadonlyArray<AgentPermissionMode> = allowBypass
      ? permissionModes
      : permissionModes.filter(m => m !== 'bypassPermissions' && m !== 'bypassPlan')
    const idx = availableModes.indexOf(permissionMode as AgentPermissionMode)
    const nextMode = availableModes[(idx + 1) % availableModes.length]
    setPermissionMode(nextMode)
    await window.electronAPI.claude.setPermissionMode(sessionId, nextMode)
  }, [sessionId, permissionMode])

  useEffect(() => { showSlashMenuRef.current = showSlashMenu }, [showSlashMenu])

  // Filtered slash commands based on current input
  const filteredSlashCommands = useMemo(() => {
    if (!showSlashMenu) return []
    const q = slashFilter.toLowerCase()
    // Include our custom commands plus SDK commands plus filesystem skills
    const builtIn: SlashCommandInfo[] = [
      { name: 'new', description: 'Reset session (clear conversation)', argumentHint: '' },
      { name: 'clear', description: 'Reset session (same as /new)', argumentHint: '' },
      { name: 'snippet', description: 'Show snippets to Claude for management', argumentHint: '' },
      { name: 'resume', description: 'Resume a previous session', argumentHint: '' },
      { name: 'model', description: 'Select model', argumentHint: '' },
      { name: 'login', description: 'Sign in to Claude (switch account)', argumentHint: '' },
      { name: 'abort', description: 'Force stop current operation immediately', argumentHint: '' },
      { name: 'logout', description: 'Sign out of Claude', argumentHint: '' },
      { name: 'whoami', description: 'Show current account info', argumentHint: '' },
    ]
    // Deduplicate: builtIn → fsSkills (SKILL.md has real descriptions) → SDK fallback
    const seen = new Set(builtIn.map(c => c.name))
    const fsFiltered = fsSkills.filter(c => { if (seen.has(c.name)) return false; seen.add(c.name); return true })
    const sdkFiltered = slashCommands.filter(c => { if (seen.has(c.name)) return false; seen.add(c.name); return true })
    const all = [...builtIn, ...fsFiltered, ...sdkFiltered]
    if (!q) return all
    // Partition: prefix matches first, then fuzzy (contains but not prefix)
    const prefix: SlashCommandInfo[] = []
    const fuzzy: SlashCommandInfo[] = []
    for (const c of all) {
      const lower = c.name.toLowerCase()
      if (lower.startsWith(q)) prefix.push(c)
      else if (lower.includes(q)) fuzzy.push(c)
    }
    return [...prefix, ...fuzzy]
  }, [showSlashMenu, slashFilter, slashCommands, fsSkills])

  useEffect(() => { showStarMenuRef.current = showStarMenu }, [showStarMenu])

  // Filtered star commands based on current input
  const filteredStarCommands = useMemo(() => {
    if (!showStarMenu) return []
    const q = starFilter.toLowerCase()
    if (!q) return starCommands
    const prefix = starCommands.filter(c => c.name.toLowerCase().startsWith(q))
    const fuzzy = starCommands.filter(c => !c.name.toLowerCase().startsWith(q) && c.name.toLowerCase().includes(q))
    return [...prefix, ...fuzzy]
  }, [showStarMenu, starFilter, starCommands])

  // Auto-resize textarea to fit content
  const autoResizeTextarea = useCallback(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 200) + 'px'
  }, [])

  const handleInputChange = useCallback((e: React.FormEvent<HTMLTextAreaElement>) => {
    const val = (e.target as HTMLTextAreaElement).value
    inputValueRef.current = val
    autoResizeTextarea()
    // Clear CLI command warning when user modifies input
    setCliCommandWarning(null)
    // Show slash command menu when typing / at the start
    if (val.startsWith('/') && !val.includes(' ')) {
      setShowSlashMenu(true)
      setSlashFilter(val.slice(1))
      setSlashMenuIndex(0)
      if (showStarMenuRef.current) setShowStarMenu(false)
    } else if (showSlashMenuRef.current) {
      setShowSlashMenu(false)
    }
    // Show star command menu when typing * at the start
    if (val.startsWith('*') && !val.includes(' ')) {
      setShowStarMenu(true)
      setStarFilter(val.slice(1))
      setStarMenuIndex(0)
      if (showSlashMenuRef.current) setShowSlashMenu(false)
    } else if (showStarMenuRef.current) {
      setShowStarMenu(false)
    }
  }, [])

  const handleSlashSelect = useCallback((cmd: SlashCommandInfo) => {
    setInputValue('/' + cmd.name)
    setShowSlashMenu(false)
    textareaRef.current?.focus()
  }, [setInputValue])

  const handleStarSelect = useCallback((cmd: { name: string; prefix: 'ct' | 'gsd' }) => {
    setInputValue('*' + cmd.name)
    setShowStarMenu(false)
    textareaRef.current?.focus()
  }, [setInputValue])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    // T0834: Esc in the input while attachments upload cancels the upload (instead of clearing the draft)
    if (e.key === 'Escape' && uploadAbortRef.current) {
      e.preventDefault()
      e.stopPropagation()
      uploadAbortRef.current.abort()
      return
    }
    // Slash command menu navigation
    if (showSlashMenu && filteredSlashCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSlashMenuIndex(prev => Math.min(prev + 1, filteredSlashCommands.length - 1))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSlashMenuIndex(prev => Math.max(prev - 1, 0))
        return
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault()
        handleSlashSelect(filteredSlashCommands[slashMenuIndex])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setShowSlashMenu(false)
        return
      }
    }
    // Star command menu navigation
    if (showStarMenu && filteredStarCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setStarMenuIndex(prev => Math.min(prev + 1, filteredStarCommands.length - 1))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setStarMenuIndex(prev => Math.max(prev - 1, 0))
        return
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault()
        handleStarSelect(filteredStarCommands[starMenuIndex])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setShowStarMenu(false)
        return
      }
    }
    if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault()
      handlePermissionModeCycle()
      return
    }
    // Alt+Enter: insert newline
    if (e.key === 'Enter' && e.altKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      const ta = textareaRef.current
      if (ta) {
        const { selectionStart, selectionEnd } = ta
        const cur = inputValueRef.current
        const newVal = cur.slice(0, selectionStart) + '\n' + cur.slice(selectionEnd)
        setInputValue(newVal)
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = selectionStart + 1
        })
      }
      return
    }
    // Esc: clear input (when not streaming / not interrupted)
    if (e.key === 'Escape' && !isStreaming && !isInterrupted) {
      e.preventDefault()
      clearInput()
      setAttachedImages([])
      inputHistoryIndexRef.current = -1
      inputDraftRef.current = ''
      return
    }
    // Tab with empty input + prompt suggestion → auto-fill suggestion
    if (e.key === 'Tab' && !e.shiftKey && promptSuggestion && !inputValueRef.current.trim()) {
      e.preventDefault()
      setInputValue(promptSuggestion)
      setPromptSuggestion(null)
      return
    }
    if (e.key === 'ArrowUp' && !e.shiftKey && !e.nativeEvent.isComposing) {
      const history = inputHistoryRef.current
      if (history.length === 0) return
      e.preventDefault()
      if (inputHistoryIndexRef.current === -1) {
        inputDraftRef.current = inputValueRef.current
        inputHistoryIndexRef.current = history.length - 1
      } else if (inputHistoryIndexRef.current > 0) {
        inputHistoryIndexRef.current--
      }
      setInputValue(history[inputHistoryIndexRef.current])
      return
    }
    if (e.key === 'ArrowDown' && !e.shiftKey && !e.nativeEvent.isComposing) {
      if (inputHistoryIndexRef.current === -1) return
      e.preventDefault()
      const history = inputHistoryRef.current
      if (inputHistoryIndexRef.current < history.length - 1) {
        inputHistoryIndexRef.current++
        setInputValue(history[inputHistoryIndexRef.current])
      } else {
        inputHistoryIndexRef.current = -1
        setInputValue(inputDraftRef.current)
      }
      return
    }
    // Cmd/Ctrl+PageUp: scroll messages up by 85% viewport height
    if ((e.metaKey || e.ctrlKey) && e.key === 'PageUp') {
      e.preventDefault()
      const container = messagesContainerRef.current
      if (container) container.scrollTop -= container.clientHeight * 0.85
      return
    }
    // Cmd/Ctrl+PageDown: scroll messages down by 85% viewport height
    if ((e.metaKey || e.ctrlKey) && e.key === 'PageDown') {
      e.preventDefault()
      const container = messagesContainerRef.current
      if (container) container.scrollTop += container.clientHeight * 0.85
      return
    }
    // Cmd/Ctrl+Home: scroll to top of messages
    if ((e.metaKey || e.ctrlKey) && e.key === 'Home') {
      e.preventDefault()
      const container = messagesContainerRef.current
      if (container) container.scrollTop = 0
      return
    }
    // Cmd/Ctrl+End: scroll to bottom of messages
    if ((e.metaKey || e.ctrlKey) && e.key === 'End') {
      e.preventDefault()
      const container = messagesContainerRef.current
      if (container) container.scrollTop = container.scrollHeight
      return
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      handleSend()
    }
  }, [handleSend, handlePermissionModeCycle, setInputValue, clearInput, setAttachedImages, showSlashMenu, filteredSlashCommands, slashMenuIndex, handleSlashSelect, showStarMenu, filteredStarCommands, starMenuIndex, handleStarSelect, promptSuggestion, isStreaming, isInterrupted])

  const handleEffortChange = useCallback(async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value
    setEffortLevel(next)
    await window.electronAPI.claude.setEffort(sessionId, next)
  }, [sessionId])

  const showDontAskAgain = (pendingPermission?.suggestions?.length ?? 0) > 0
    || pendingPermission?.toolName === 'ExitPlanMode'

  const dontAskAgainLabel = useMemo(() => {
    if (!pendingPermission?.suggestions?.length) return t('claude.yesDontAskAgain')
    const suggestion = pendingPermission.suggestions[0] as { type?: string; rules?: { toolName?: string; ruleContent?: string }[] }
    if (suggestion.type === 'addRules' && suggestion.rules?.length) {
      const descriptions = suggestion.rules.map(r => {
        const cmd = r.ruleContent?.split(':')[0] ?? r.ruleContent
        return cmd
      })
      return t('claude.yesDontAskAgainForCommands', { commands: descriptions.join(' and ') })
    }
    return t('claude.yesDontAskAgain')
  }, [pendingPermission, t])

  const PERMISSION_OPTION_COUNT = showDontAskAgain ? 4 : 3

  const handlePermissionSelect = useCallback((index?: number) => {
    if (!pendingPermission) return
    const choice = index ?? permissionFocus
    // Map index to action based on whether "don't ask again" is shown
    // With don't-ask-again:    0=Yes, 1=Don't ask again, 2=No, 3=Custom
    // Without don't-ask-again: 0=Yes, 1=No, 2=Custom
    const action = showDontAskAgain
      ? (['yes', 'dontAskAgain', 'no', 'custom'] as const)[choice]
      : (['yes', 'no', 'custom'] as const)[choice]

    if (action === 'yes') {
      window.electronAPI.claude.resolvePermission(sessionId, pendingPermission.toolUseId, {
        behavior: 'allow',
        updatedInput: pendingPermission.input,
      })
      setPendingPermission(null)
    } else if (action === 'dontAskAgain') {
      if (pendingPermission.toolName === 'ExitPlanMode') {
        window.electronAPI.claude.resolvePermission(sessionId, pendingPermission.toolUseId, {
          behavior: 'allow',
          updatedInput: pendingPermission.input,
          dontAskAgain: true,
        })
      } else {
        window.electronAPI.claude.resolvePermission(sessionId, pendingPermission.toolUseId, {
          behavior: 'allow',
          updatedInput: pendingPermission.input,
          updatedPermissions: pendingPermission.suggestions,
        })
      }
      setPendingPermission(null)
    } else if (action === 'no') {
      const toolId = pendingPermission.toolUseId
      setMessages(prev => prev.map(m => {
        if ('toolName' in m && m.id === toolId) {
          return { ...m, denied: true } as ClaudeToolCall
        }
        return m
      }))
      window.electronAPI.claude.resolvePermission(sessionId, pendingPermission.toolUseId, {
        behavior: 'deny',
        message: "The user doesn't want to proceed with this tool use. The tool use was rejected (eg. if it was a file edit, the new_string was NOT written to the file). STOP what you are doing and wait for the user to tell you how to proceed.",
      })
      setPendingPermission(null)
    } else if (action === 'custom') {
      const msg = permissionCustomText.trim()
      if (!msg) return // don't submit empty
      const toolId = pendingPermission.toolUseId
      setMessages(prev => prev.map(m => {
        if ('toolName' in m && m.id === toolId) {
          return { ...m, denyReason: msg, denied: true } as ClaudeToolCall
        }
        return m
      }))
      window.electronAPI.claude.resolvePermission(sessionId, pendingPermission.toolUseId, {
        behavior: 'deny',
        message: msg,
      })
      setPendingPermission(null)
      setPermissionCustomText('')
    }
  }, [sessionId, pendingPermission, permissionFocus, permissionCustomText, showDontAskAgain])

  // Read plan file content when ExitPlanMode permission appears
  useEffect(() => {
    if (pendingPermission?.toolName === 'ExitPlanMode' && pendingPermission.input.planFilePath) {
      window.electronAPI.fs.readFile(String(pendingPermission.input.planFilePath)).then(r => {
        if (r.content) setPlanFileContent(r.content)
      }).catch(() => {})
    } else {
      setPlanFileContent(null)
    }
  }, [pendingPermission])

  // Auto-focus permission card when it appears or when panel becomes active again
  useEffect(() => {
    if (isActive && pendingPermission && permissionCardRef.current) {
      permissionCardRef.current.focus()
    }
  }, [isActive, pendingPermission])

  const permissionCustomRef = useRef<HTMLInputElement>(null)

  // Auto-focus custom text input when option 3 is selected
  useEffect(() => {
    if (permissionFocus === 3 && permissionCustomRef.current) {
      permissionCustomRef.current.focus()
    }
  }, [permissionFocus])

  // Global keyboard listener
  useEffect(() => {
    if (!isActive) return
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Ctrl+= / Ctrl+NumpadAdd for zoom in
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === '=' || e.key === '+' || e.key === 'Add')) {
        e.preventDefault()
        settingsStore.zoomIn()
        return
      }
      // Ctrl+- / Ctrl+NumpadSubtract for zoom out
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === '-' || e.key === 'Subtract')) {
        e.preventDefault()
        settingsStore.zoomOut()
        return
      }
      // Ctrl+0 / Ctrl+Numpad0 for reset zoom
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key === '0') {
        e.preventDefault()
        settingsStore.resetZoom()
        return
      }
      // Ctrl+P: open file picker
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault()
        setShowFilePicker(true)
        setFilePickerQuery('')
        setFilePickerResults([])
        setFilePickerIndex(0)
        setTimeout(() => filePickerInputRef.current?.focus(), 50)
        return
      }
      if (e.key === 'Escape') {
        if (filePickerPreview) {
          e.preventDefault()
          setFilePickerPreview(null)
          return
        }
        if (showFilePicker) {
          e.preventDefault()
          setShowFilePicker(false)
          return
        }
        if (showPromptHistory) {
          e.preventDefault()
          setShowPromptHistory(false)
          return
        }
        if (taskModal) {
          e.preventDefault()
          setTaskModal(null)
          return
        }
        if (contentModal) {
          e.preventDefault()
          setContentModal(null)
          return
        }
        if (showModelList) {
          e.preventDefault()
          setShowModelList(false)
          setTimeout(() => textareaRef.current?.focus(), 0)
          return
        }
        if (showResumeList) {
          e.preventDefault()
          setShowResumeList(false)
          setResumeSessions([])
          return
        }
        if (pendingPermission) {
          e.preventDefault()
          handlePermissionSelect(2) // Deny
          return
        }
        if (isStreaming || isInterrupted) {
          e.preventDefault()
          const now = Date.now()
          if (isInterrupted || now - lastEscRef.current < 500) {
            // Second Esc (or already interrupted) → full stop
            handleStop()
          } else {
            // First Esc → interrupt (pause), user can type to continue
            handleInterrupt()
          }
          lastEscRef.current = now
          return
        }
      }
      if (pendingPermission) {
        // If typing in custom text input, only handle Enter/Escape/ArrowUp
        if (permissionFocus === 3) {
          if (e.key === 'Enter') {
            e.preventDefault()
            handlePermissionSelect(3)
            return
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            setPermissionFocus(2)
            return
          }
          return // let other keys go to the input
        }
        // Number key shortcuts
        if (e.key === '1') { e.preventDefault(); handlePermissionSelect(0); return }
        if (e.key === '2') { e.preventDefault(); handlePermissionSelect(1); return }
        if (e.key === '3') { e.preventDefault(); handlePermissionSelect(2); return }
        // Arrow up/down navigation
        if (e.key === 'ArrowUp') {
          e.preventDefault()
          setPermissionFocus(prev => Math.max(0, prev - 1))
          return
        }
        if (e.key === 'ArrowDown' || e.key === 'Tab') {
          e.preventDefault()
          setPermissionFocus(prev => Math.min(PERMISSION_OPTION_COUNT - 1, prev + 1))
          return
        }
        if (e.key === 'Enter') {
          e.preventDefault()
          handlePermissionSelect()
          return
        }
        // Legacy shortcuts
        if (e.key === 'y' || e.key === 'Y') { e.preventDefault(); handlePermissionSelect(0); return }
        if (e.key === 'n' || e.key === 'N') { e.preventDefault(); handlePermissionSelect(2); return }
      }
    }
    // Ctrl+Mouse Wheel zoom (font size)
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        if (e.deltaY < 0) {
          settingsStore.zoomIn()
        } else if (e.deltaY > 0) {
          settingsStore.zoomOut()
        }
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    window.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown)
      window.removeEventListener('wheel', handleWheel)
    }
  }, [isActive, isStreaming, handleStop, pendingPermission, permissionFocus, handlePermissionSelect, showResumeList, showModelList, taskModal, contentModal, showFilePicker, filePickerPreview])

  const handleAskUserSubmit = useCallback(() => {
    if (!pendingQuestion) return
    // Merge selected answers with "Other" text inputs
    const finalAnswers = { ...askAnswers }
    for (const [key, text] of Object.entries(askOtherText)) {
      if (text.trim()) {
        finalAnswers[key] = text.trim()
      }
    }
    window.electronAPI.claude.resolveAskUser(sessionId, pendingQuestion.toolUseId, finalAnswers)
    setPendingQuestion(null)
    setAskAnswers({})
    setAskOtherText({})
  }, [sessionId, pendingQuestion, askAnswers, askOtherText])

  const MAX_IMAGES = 5
  const MAX_FILES = 10

  // T0436 / BUG-108: image attachments arrive as data URLs read on the client (dropped
  // File / main's clipboard / main's dialog), never via the proxied image:read-as-data-url.
  const addImage = useCallback((key: string, dataUrl: string) => {
    if (uploadAbortRef.current) return // T0834: attachments are locked while they upload
    setAttachedImages(prev => {
      if (prev.length >= MAX_IMAGES) return prev
      if (prev.some(img => img.path === key)) return prev
      return [...prev, { path: key, dataUrl }]
    })
  }, [])

  // T0834: `file` (drop / Finder paste) is kept so a remote window can upload it; a dialog path has none.
  const addFileByPath = useCallback((filePath: string, file?: File) => {
    if (uploadAbortRef.current) return // T0834: attachments are locked while they upload
    setAttachedFiles(prev => {
      if (prev.length >= MAX_FILES) return prev
      if (prev.some(f => f.path === filePath)) return prev
      const name = filePath.split(/[\\/]/).pop() || filePath
      return [...prev, file ? { path: filePath, name, file } : { path: filePath, name }]
    })
  }, [])

  // A dropped (or Finder-pasted, T0522) file: images by data URL, other files by path (+ the File, T0834).
  const attachFile = useCallback(async (file: File, filePath: string) => {
    if (file.type.startsWith('image/')) {
      try {
        addImage(droppedImageKey(file, filePath), await readFileAsDataUrl(file))
      } catch (err) {
        console.error('Failed to read image:', err)
      }
    } else if (filePath) {
      addFileByPath(filePath, file)
    }
  }, [addImage, addFileByPath])

  const handlePaste = useCallback(async (e: React.ClipboardEvent) => {
    // T0522 / BUG-128: Finder-copied items (macOS) attach like a drop instead of pasting
    // nothing / the file's icon.
    if (window.electronAPI.platform === 'darwin') {
      const diskFiles = pastedDiskFiles(e.clipboardData)
      if (diskFiles.length > 0) {
        e.preventDefault()
        for (const { file, path } of diskFiles) await attachFile(file, path)
        return
      }
    }
    const items = e.clipboardData?.items
    if (!items) return
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault()
        try {
          const dataUrl = await window.electronAPI.clipboard.readImageDataUrl()
          if (dataUrl) addImage(`clipboard:${Date.now()}`, dataUrl)
        } catch (err) {
          console.error('Failed to read clipboard image:', err)
        }
        return
      }
    }
  }, [addImage, attachFile])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
    for (const file of e.dataTransfer.files) {
      await attachFile(file, window.electronAPI.shell.getPathForFile(file))
    }
  }, [attachFile])

  const handleSelectAttachments = useCallback(async () => {
    const { files, images } = await window.electronAPI.dialog.selectAttachments()
    for (const img of images) addImage(img.path, img.dataUrl)
    for (const p of files) addFileByPath(p)
  }, [addImage, addFileByPath])

  const removeImage = useCallback((filePath: string) => {
    setAttachedImages(prev => prev.filter(img => img.path !== filePath))
  }, [])

  const removeFile = useCallback((filePath: string) => {
    setAttachedFiles(prev => prev.filter(f => f.path !== filePath))
  }, [])

  // T0834: cancels the whole upload of this send; nothing is sent, the draft stays.
  const cancelUpload = useCallback(() => {
    uploadAbortRef.current?.abort()
  }, [])

  const toggleTool = useCallback((id: string, isThinking?: boolean) => {
    setExpandedTools(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
        // Once the user expands any thinking block, auto-expand all future ones
        if (isThinking) setAutoExpandThinking(true)
      }
      return next
    })
  }, [])

  const toolInputSummary = (_toolName: string, input: Record<string, unknown>): string => {
    // Show a compact one-line summary of tool input
    if (input.command) return String(input.command).slice(0, 80)
    if (input.file_path) return String(input.file_path)
    if (input.pattern) return String(input.pattern)
    if (input.query) return String(input.query).slice(0, 80)
    if (input.url) return String(input.url).slice(0, 80)
    if (input.prompt) return String(input.prompt).slice(0, 80)
    const keys = Object.keys(input)
    if (keys.length === 0) return ''
    return keys.slice(0, 2).map(k => `${k}: ${String(input[k]).slice(0, 40)}`).join(', ')
  }

  // Extract main content string for the IN block display
  const toolInputContent = (input: Record<string, unknown>): string => {
    if (input.command) return String(input.command)
    if (input.file_path) return String(input.file_path)
    if (input.pattern) return String(input.pattern)
    if (input.query) return String(input.query)
    if (input.url) return String(input.url)
    if (input.prompt) return String(input.prompt)
    return JSON.stringify(input, null, 2)
  }

  const toolDescription = (input: Record<string, unknown>): string | null => {
    if (input.description) return String(input.description)
    return null
  }

  const [copiedId, setCopiedId] = useState<string | null>(null)
  const handleCopyBlock = useCallback((text: string, blockId: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(blockId)
      setTimeout(() => setCopiedId(null), 1500)
    })
  }, [])

  // Extract <system-reminder> and <tool_use_error> blocks from text
  const splitSystemReminders = (text: string): { content: string; reminders: string[]; errors: string[] } => {
    const reminders: string[] = []
    const errors: string[] = []
    let content = text.replace(/<system-reminder>\s*([\s\S]*?)\s*<\/system-reminder>/g, (_match, inner) => {
      reminders.push(inner.trim())
      return ''
    })
    content = content.replace(/<tool_use_error>\s*([\s\S]*?)\s*<\/tool_use_error>/g, (_match, inner) => {
      errors.push(inner.trim())
      return ''
    }).trim()
    return { content, reminders, errors }
  }

  const renderTodoChecklist = (input: Record<string, unknown>) => {
    const todos = input.todos as Array<{ content: string; status: string; activeForm?: string }> | undefined
    if (!todos || !Array.isArray(todos)) return null
    return (
      <div className="claude-todo-checklist">
        {todos.map((todo, i) => (
          <div key={i} className={`claude-todo-item claude-todo-${todo.status}`}>
            <span className="claude-todo-check">
              {todo.status === 'completed' ? '\u2611' : todo.status === 'in_progress' ? '\u25B6' : '\u2610'}
            </span>
            <span className="claude-todo-text">{todo.content}</span>
          </div>
        ))}
      </div>
    )
  }

  // T0725: same look as the TodoWrite checklist (`claude-todo-*` classes).
  const renderTaskChecklist = (list: ClaudeTaskList) => (
    <div className="claude-todo-checklist">
      {list.items.map(task => (
        <div key={task.key} className={`claude-todo-item claude-todo-${task.status}`} title={task.activeForm || undefined}>
          <span className="claude-todo-check">
            {task.status === 'completed' ? '☑' : task.status === 'in_progress' ? '▶' : '☐'}
          </span>
          <span className="claude-todo-text">{task.subject}</span>
        </div>
      ))}
    </div>
  )

  const taskStatusLabel = (status: unknown): string => {
    switch (status) {
      case 'pending': return t('claude.taskStatusPending')
      case 'in_progress': return t('claude.taskStatusInProgress')
      case 'completed': return t('claude.taskStatusCompleted')
      case 'deleted': return t('claude.taskStatusDeleted')
      default: return typeof status === 'string' ? status : ''
    }
  }

  const taskCallSummary = (item: ClaudeToolCall): string => {
    const input = item.input || {}
    if (item.toolName === 'TaskCreate') return input.subject ? t('claude.taskCreated', { subject: String(input.subject) }) : ''
    if (item.toolName === 'TaskUpdate') {
      const id = input.taskId !== undefined ? `#${String(input.taskId)}` : ''
      if (input.status !== undefined) return t('claude.taskUpdated', { id, status: taskStatusLabel(input.status) })
      return input.subject ? `${id} ${String(input.subject)}`.trim() : id
    }
    return t('claude.taskListSynced')
  }

  const formatTimestamp = (ts: number): string => {
    const d = new Date(ts)
    const now = new Date()
    const isToday = d.toDateString() === now.toDateString()
    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    if (isToday) return time
    // Not today — show full date + time
    return d.toLocaleString([], { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  }

  const formatFullTimestamp = (ts: number): string => {
    return new Date(ts).toLocaleString([], { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  const formatElapsed = (ts: number): string => {
    const secs = Math.floor((Date.now() - ts) / 1000)
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${String(s).padStart(2, '0')}`
  }

  const shouldShowTimeDivider = (current: MessageItem, prevItem: MessageItem | undefined): boolean => {
    if (!prevItem) return false
    const curTs = current.timestamp || 0
    const prevTs = prevItem.timestamp || 0
    if (!curTs || !prevTs) return false
    // Show divider if gap > 30 minutes
    return (curTs - prevTs) > 30 * 60 * 1000
  }

  const renderMessage = (item: MessageItem, index: number) => {
    if (isToolCall(item) && !showToolMsg) return null
    if (!isToolCall(item)) {
      const msg = item as ClaudeMessage
      if (msg.role === 'user' && !showUserMsg) return null
      if (msg.role === 'assistant' && !showAssistantMsg) return null
    }
    if (isToolCall(item)) {
      // TodoWrite: render as a visual checklist
      if (item.toolName === 'TodoWrite') {
        return (
          <div key={item.id || index} className="tl-item">
            <div className={`tl-dot ${item.status === 'running' ? 'dot-running' : 'dot-success'}`} />
            <div className="tl-content">
              <div className="claude-tool-header" onClick={() => toggleTool(item.id)}>
                <span className="claude-tool-name">{t('claude.checklist')}</span>
              </div>
              {renderTodoChecklist(item.input)}
            </div>
          </div>
        )
      }

      const dotClass = item.denied ? 'dot-denied' : item.isDeferred ? 'dot-deferred' : item.status === 'running' ? 'dot-running' : item.status === 'completed' ? 'dot-success' : 'dot-error'
      const desc = toolDescription(item.input)

      // T0725: TaskCreate / TaskUpdate / TaskList — what this call did, plus the accumulated
      // checklist on the last card of a run of Task* calls (cards loaded back from the archive or
      // shown in sub-agent views have no snapshot and show the summary line only).
      if (isTaskListToolName(item.toolName)) {
        const snapshot = taskListView.checklistAt.has(item.id) ? taskListView.snapshots.get(item.id) : undefined
        const progress = snapshot ? taskListProgress(snapshot) : null
        return (
          <div key={item.id || index} className="tl-item" data-tool-id={item.id}>
            <div className={`tl-dot ${dotClass}`} />
            <div className="tl-content">
              <div className="claude-tool-header" onClick={() => toggleTool(item.id)}>
                <span className="claude-tool-name">{t('claude.taskList')}</span>
                <span className="claude-tool-desc">{taskCallSummary(item)}</span>
                {progress && progress.total > 0 && <span className="claude-tool-desc">{t('claude.taskListProgress', { completed: progress.completed, total: progress.total })}</span>}
                {item.timestamp > 0 && <span className="claude-tool-time" title={formatFullTimestamp(item.timestamp)}>{formatTimestamp(item.timestamp)}</span>}
              </div>
              {snapshot && (snapshot.items.length > 0 ? renderTaskChecklist(snapshot) : <div className="claude-todo-checklist"><div className="claude-todo-item claude-todo-pending"><span className="claude-todo-text">{t('claude.taskListEmpty')}</span></div></div>)}
              {expandedTools.has(item.id) && (
                <div className="claude-tool-body">
                  <div className="claude-tool-input">
                    <div className="claude-tool-label">{t('claude.fullInput')}</div>
                    <pre>{JSON.stringify(item.input, null, 2)}</pre>
                  </div>
                  {item.result && (
                    <div className="claude-tool-input">
                      <div className="claude-tool-label">{t('claude.out')}</div>
                      <pre>{item.result}</pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      }

      // ExitPlanMode / EnterPlanMode: show plan content in readable view
      if (item.toolName === 'ExitPlanMode' || item.toolName === 'EnterPlanMode') {
        const resultRaw = item.result ? (typeof item.result === 'string' ? item.result : String(item.result)) : ''
        const { content: resultText, errors: resultErrors } = splitSystemReminders(resultRaw)
        const planPath = item.input.planFilePath ? String(item.input.planFilePath) : ''
        return (
          <div key={item.id || index} className="tl-item">
            <div className={`tl-dot ${dotClass}`} />
            <div className="tl-content">
              <div className="claude-tool-header" onClick={() => toggleTool(item.id)}>
                <span className="claude-tool-name">{item.toolName === 'ExitPlanMode' ? 'Exit Plan' : 'Enter Plan'}</span>
                {item.timestamp > 0 && <span className="claude-tool-time" title={formatFullTimestamp(item.timestamp)}>{formatTimestamp(item.timestamp)}</span>}
              </div>
              {planPath && (
                <div className="claude-plan-block">
                  <div className="claude-plan-open-btn" onClick={() => {
                    window.electronAPI.fs.readFile(planPath).then(r => {
                      if (r.content) setContentModal({ title: 'Plan', content: r.content, markdown: true })
                    }).catch(() => {})
                  }}>
                    View plan
                  </div>
                </div>
              )}
              {resultErrors.length > 0 && resultErrors.map((err, i) => (
                <div key={`err${i}`} className="claude-tool-blocks"><div className="claude-tool-row claude-tool-error-row">
                  <span className="claude-tool-row-label claude-error-label">{t('claude.err')}</span>
                  <span className="claude-tool-row-content">{err}</span>
                </div></div>
              ))}
              {resultText && (
                <div className="claude-tool-blocks">
                  <div className="claude-tool-row">
                    <span className="claude-tool-row-label">{t('claude.out')}</span>
                    <span className="claude-tool-row-content"><LinkedText text={resultText} /></span>
                  </div>
                </div>
              )}
              {expandedTools.has(item.id) && (
                <div className="claude-tool-body">
                  <div className="claude-tool-input">
                    <div className="claude-tool-label">{t('claude.fullInput')}</div>
                    <pre>{JSON.stringify(item.input, null, 2)}</pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      }

      // Task / Agent tool: custom structured renderer
      if (item.toolName === 'Task' || item.toolName === 'Agent') {
        const prompt = String(item.input.prompt || '')
        const isPromptExpanded = expandedTools.has(`task-prompt-${item.id}`)
        const isResultExpanded = expandedTools.has(`task-result-${item.id}`)
        const promptLines = prompt.split('\n')
        const isLongPrompt = promptLines.length > 3 || prompt.length > 200
        const truncatedPrompt = isLongPrompt
          ? promptLines.slice(0, 3).join('\n').slice(0, 200) + '...'
          : prompt
        const model = item.input.model ? String(item.input.model) : null
        const maxTurns = item.input.max_turns ? String(item.input.max_turns) : null
        const runBg = isBackgroundAgentCall(item)
        const bgResultLabel = backgroundAgentResultLabel(item)
        const resultRaw = item.result ? (typeof item.result === 'string' ? item.result : String(item.result)) : ''
        const { content: resultText, reminders: resultReminders, errors: resultErrors } = splitSystemReminders(resultRaw)
        const resultLines = resultText.split('\n')
        const isLongResult = resultLines.length > 6 || resultText.length > 400
        const progressDesc = item.description || ''
        const isStalled = progressDesc.startsWith('[stalled]')
        const isStopped = progressDesc.startsWith('[stopped')
        const progressLabel = isStalled ? progressDesc.slice(10) : isStopped ? progressDesc : progressDesc.startsWith('[completed]') || progressDesc.startsWith('[failed]') ? progressDesc : progressDesc
        return (
          <div key={item.id || index} className="tl-item" data-tool-id={item.id}>
            <div className={`tl-dot ${dotClass}`} />
            <div className="tl-content">
              <div className="claude-tool-header" onClick={() => toggleTool(item.id)}>
                <span className="claude-tool-name">{item.toolName === 'Agent' ? 'Agent' : 'Task'}</span>
                {!!item.input.subagent_type && <span className="claude-tool-badge">{String(item.input.subagent_type)}</span>}
                {desc && <span className="claude-tool-desc">{desc}</span>}
                {item.status === 'running' && item.timestamp > 0 && (
                  <span className="claude-task-tag claude-task-elapsed">{formatElapsed(item.timestamp)}</span>
                )}
                <button className="claude-subagent-log-btn" onClick={(e) => {
                  e.stopPropagation()
                  const taskLabel = item.input.description
                    ? String(item.input.description).slice(0, 60)
                    : item.input.subagent_type ? String(item.input.subagent_type) : 'Task'
                  setTaskModal({ taskId: item.id, label: taskLabel, subagentType: item.input.subagent_type ? String(item.input.subagent_type) : undefined })
                }}>{t('claude.log')}</button>
                {item.timestamp > 0 && <span className="claude-tool-time" title={formatFullTimestamp(item.timestamp)}>{formatTimestamp(item.timestamp)}</span>}
              </div>
              {item.status === 'running' && progressDesc && (
                <div className={`claude-task-progress ${isStalled ? 'stalled' : ''}`}>
                  <span className="claude-task-progress-text">{progressLabel}</span>
                  {isStalled && <span className="claude-task-stall-warn">{t('claude.agentMayBeStalled')}</span>}
                </div>
              )}
              {bgResultLabel && (
                <div className="claude-task-progress claude-task-end-label">
                  <span className="claude-task-progress-text">{bgResultLabel}</span>
                </div>
              )}
              {item.status === 'running' && (
                <div className="claude-task-actions">
                  <button className="claude-task-stop-btn" onClick={(e) => {
                    e.stopPropagation()
                    window.electronAPI.claude.stopTask(sessionId, item.id)
                  }}>{t('claude.stop')}</button>
                </div>
              )}
              {(model || maxTurns || runBg) && (
                <div className="claude-task-meta">
                  {model && <span className="claude-task-tag">model: {model}</span>}
                  {maxTurns && <span className="claude-task-tag">max_turns: {maxTurns}</span>}
                  {runBg && <span className="claude-task-tag">{t('claude.background')}</span>}
                </div>
              )}
              <div className="claude-task-prompt">
                <div className="claude-task-section-header" onClick={() => toggleTool(`task-prompt-${item.id}`)}>
                  <span className="claude-task-section-label">{t('claude.prompt')}</span>
                  <span className={`claude-tool-chevron ${isPromptExpanded ? 'expanded' : ''}`}>&#9654;</span>
                </div>
                <pre className="claude-task-prompt-text">{isPromptExpanded || !isLongPrompt ? prompt : truncatedPrompt}</pre>
                {isLongPrompt && !isPromptExpanded && (
                  <div className="claude-plan-open-btn" onClick={() => setContentModal({ title: 'Task Prompt', content: prompt })}>
                    View prompt ({promptLines.length} lines)
                  </div>
                )}
              </div>
              {resultErrors.length > 0 && resultErrors.map((err, i) => (
                <div key={`err${i}`} className="claude-tool-blocks"><div className="claude-tool-row claude-tool-error-row">
                  <span className="claude-tool-row-label claude-error-label">{t('claude.err')}</span>
                  <span className="claude-tool-row-content">{err}</span>
                </div></div>
              ))}
              {resultText && (
                <div className="claude-task-result">
                  <div className="claude-task-section-header" onClick={() => toggleTool(`task-result-${item.id}`)}>
                    <span className="claude-task-section-label">{t('claude.result')}</span>
                    <span className={`claude-tool-chevron ${isResultExpanded ? 'expanded' : ''}`}>&#9654;</span>
                  </div>
                  {isResultExpanded && (
                    <div className="claude-task-result-text"><LinkedText text={resultText} /></div>
                  )}
                  {!isResultExpanded && isLongResult && (
                    <div className="claude-plan-open-btn" onClick={() => setContentModal({ title: 'Task Result', content: resultText, markdown: true })}>
                      View result ({resultLines.length} lines)
                    </div>
                  )}
                </div>
              )}
              {resultReminders.length > 0 && (
                <div className="claude-task-result">
                  <div className="claude-task-section-header claude-system-reminder-row" onClick={() => toggleTool(`reminder-${item.id}`)}>
                    <span className="claude-task-section-label claude-reminder-label">{t('claude.sys')}</span>
                    <span className={`claude-tool-chevron ${expandedTools.has(`reminder-${item.id}`) ? 'expanded' : ''}`}>&#9654;</span>
                  </div>
                  {expandedTools.has(`reminder-${item.id}`) && (
                    <div className="claude-task-result-text" style={{ opacity: 0.6 }}>{resultReminders.join('\n\n')}</div>
                  )}
                </div>
              )}
              {expandedTools.has(item.id) && (
                <div className="claude-tool-body">
                  <div className="claude-tool-input">
                    <div className="claude-tool-label">{t('claude.fullInput')}</div>
                    <pre>{JSON.stringify(item.input, null, 2)}</pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      }

      // Edit tool: show diff view
      if (item.toolName === 'Edit' && item.input.old_string !== undefined) {
        const filePath = String(item.input.file_path || '')
        const oldStr = String(item.input.old_string || '')
        const newStr = String(item.input.new_string || '')
        const isDiffExpanded = expandedTools.has(`diff-${item.id}`)
        const oldLines = oldStr.split('\n')
        const newLines = newStr.split('\n')
        const totalLines = oldLines.length + newLines.length
        const isLongDiff = totalLines > 12
        const resultRaw = item.result ? (typeof item.result === 'string' ? item.result : String(item.result)) : ''
        const { content: resultText, errors: resultErrors } = splitSystemReminders(resultRaw)
        return (
          <div key={item.id || index} className="tl-item">
            <div className={`tl-dot ${dotClass}`} />
            <div className="tl-content">
              <div className="claude-tool-header" onClick={() => toggleTool(item.id)}>
                <span className="claude-tool-name">Edit</span>
                <span className="claude-tool-desc"><LinkedText text={filePath} /></span>
                {item.timestamp > 0 && <span className="claude-tool-time" title={formatFullTimestamp(item.timestamp)}>{formatTimestamp(item.timestamp)}</span>}
              </div>
              <div className="claude-diff-block">
                {(isDiffExpanded || !isLongDiff ? oldLines : oldLines.slice(0, 3)).map((line, i) => (
                  <div key={`o${i}`} className="claude-diff-line claude-diff-del">
                    <span className="claude-diff-sign">-</span>
                    <span className="claude-diff-text">{line}</span>
                  </div>
                ))}
                {(isDiffExpanded || !isLongDiff ? newLines : newLines.slice(0, 3)).map((line, i) => (
                  <div key={`n${i}`} className="claude-diff-line claude-diff-add">
                    <span className="claude-diff-sign">+</span>
                    <span className="claude-diff-text">{line}</span>
                  </div>
                ))}
                {isLongDiff && (
                  <div className="claude-diff-toggle" onClick={() => toggleTool(`diff-${item.id}`)}>
                    {isDiffExpanded ? 'Collapse' : `Show all ${totalLines} lines...`}
                  </div>
                )}
              </div>
              {resultErrors.length > 0 && resultErrors.map((err, i) => (
                <div key={`err${i}`} className="claude-tool-blocks"><div className="claude-tool-row claude-tool-error-row">
                  <span className="claude-tool-row-label claude-error-label">{t('claude.err')}</span>
                  <span className="claude-tool-row-content">{err}</span>
                </div></div>
              ))}
              {resultText && (
                <div className="claude-tool-blocks">
                  <div className="claude-tool-row">
                    <span className="claude-tool-row-label">{t('claude.out')}</span>
                    <span className="claude-tool-row-content"><LinkedText text={resultText} /></span>
                  </div>
                </div>
              )}
              {expandedTools.has(item.id) && (
                <div className="claude-tool-body">
                  <div className="claude-tool-input">
                    <div className="claude-tool-label">{t('claude.fullInput')}</div>
                    <pre>{JSON.stringify(item.input, null, 2)}</pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      }

      // Write tool: show content preview
      if (item.toolName === 'Write' && item.input.content !== undefined) {
        const filePath = String(item.input.file_path || '')
        const content = String(item.input.content || '')
        const isContentExpanded = expandedTools.has(`write-${item.id}`)
        const contentLines = content.split('\n')
        const isLong = contentLines.length > 8
        const resultRaw = item.result ? (typeof item.result === 'string' ? item.result : String(item.result)) : ''
        const { content: resultText, errors: resultErrors } = splitSystemReminders(resultRaw)
        return (
          <div key={item.id || index} className="tl-item">
            <div className={`tl-dot ${dotClass}`} />
            <div className="tl-content">
              <div className="claude-tool-header" onClick={() => toggleTool(item.id)}>
                <span className="claude-tool-name">Write</span>
                <span className="claude-tool-desc"><LinkedText text={filePath} /></span>
                {item.timestamp > 0 && <span className="claude-tool-time" title={formatFullTimestamp(item.timestamp)}>{formatTimestamp(item.timestamp)}</span>}
              </div>
              <div className="claude-diff-block">
                {(isContentExpanded || !isLong ? contentLines : contentLines.slice(0, 8)).map((line, i) => (
                  <div key={i} className="claude-diff-line claude-diff-add">
                    <span className="claude-diff-sign">+</span>
                    <span className="claude-diff-text">{line}</span>
                  </div>
                ))}
                {isLong && (
                  <div className="claude-diff-toggle" onClick={() => toggleTool(`write-${item.id}`)}>
                    {isContentExpanded ? 'Collapse' : `Show all ${contentLines.length} lines...`}
                  </div>
                )}
              </div>
              {resultErrors.length > 0 && resultErrors.map((err, i) => (
                <div key={`err${i}`} className="claude-tool-blocks"><div className="claude-tool-row claude-tool-error-row">
                  <span className="claude-tool-row-label claude-error-label">{t('claude.err')}</span>
                  <span className="claude-tool-row-content">{err}</span>
                </div></div>
              ))}
              {resultText && (
                <div className="claude-tool-blocks">
                  <div className="claude-tool-row">
                    <span className="claude-tool-row-label">{t('claude.out')}</span>
                    <span className="claude-tool-row-content"><LinkedText text={resultText} /></span>
                  </div>
                </div>
              )}
              {expandedTools.has(item.id) && (
                <div className="claude-tool-body">
                  <div className="claude-tool-input">
                    <div className="claude-tool-label">{t('claude.fullInput')}</div>
                    <pre>{JSON.stringify(item.input, null, 2)}</pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      }

      // TaskOutput: link back to parent Task
      if (item.toolName === 'TaskOutput') {
        const taskId = item.input.task_id ? String(item.input.task_id) : null
        const parentTask = taskId
          ? allMessages.find(m => isToolCall(m) && m.toolName === 'Task' && m.id === taskId) as ClaudeToolCall | undefined
          : null
        const resultRaw = item.result ? (typeof item.result === 'string' ? item.result : String(item.result)) : ''
        const { content: resultText, errors: resultErrors } = splitSystemReminders(resultRaw)
        const resultLines = resultText.split('\n')
        const isLongResult = resultLines.length > 6 || resultText.length > 400
        const isResultExpanded = expandedTools.has(`taskout-result-${item.id}`)
        return (
          <div key={item.id || index} className="tl-item" data-tool-id={item.id}>
            <div className={`tl-dot ${dotClass}`} />
            <div className="tl-content">
              <div className="claude-tool-header" onClick={() => toggleTool(item.id)}>
                <span className="claude-tool-name">TaskOutput</span>
                {!!parentTask?.input.subagent_type && (
                  <span className="claude-tool-badge">{String(parentTask.input.subagent_type)}</span>
                )}
                {parentTask && (
                  <span
                    className="claude-taskout-link"
                    onClick={(e) => {
                      e.stopPropagation()
                      const el = document.querySelector(`[data-tool-id="${parentTask.id}"]`)
                      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    }}
                  >
                    from Task
                  </span>
                )}
                {item.timestamp > 0 && <span className="claude-tool-time" title={formatFullTimestamp(item.timestamp)}>{formatTimestamp(item.timestamp)}</span>}
              </div>
              {resultErrors.length > 0 && resultErrors.map((err, i) => (
                <div key={`err${i}`} className="claude-tool-blocks"><div className="claude-tool-row claude-tool-error-row">
                  <span className="claude-tool-row-label claude-error-label">{t('claude.err')}</span>
                  <span className="claude-tool-row-content">{err}</span>
                </div></div>
              ))}
              {resultText && (
                <div className="claude-task-result">
                  <div className="claude-task-section-header" onClick={() => toggleTool(`taskout-result-${item.id}`)}>
                    <span className="claude-task-section-label">{t('claude.result')}</span>
                    <span className={`claude-tool-chevron ${isResultExpanded ? 'expanded' : ''}`}>&#9654;</span>
                  </div>
                  {(isResultExpanded || !isLongResult) && (
                    <div className="claude-task-result-text"><LinkedText text={resultText} /></div>
                  )}
                  {!isResultExpanded && isLongResult && (
                    <div className="claude-plan-open-btn" onClick={() => setContentModal({ title: 'TaskOutput Result', content: resultText, markdown: true })}>
                      View result ({resultLines.length} lines)
                    </div>
                  )}
                </div>
              )}
              {expandedTools.has(item.id) && (
                <div className="claude-tool-body">
                  <div className="claude-tool-input">
                    <div className="claude-tool-label">{t('claude.fullInput')}</div>
                    <pre>{JSON.stringify(item.input, null, 2)}</pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      }

      const inContent = toolInputContent(item.input)
      const inBlockId = `in-${item.id}`
      const outBlockId = `out-${item.id}`
      const inLines = inContent.split('\n')
      const isInLong = inLines.length > 3
      const isInExpanded = expandedTools.has(`in-expand-${item.id}`)
      return (
        <div key={item.id || index} className="tl-item" data-tool-id={item.id}>
          <div className={`tl-dot ${dotClass}`} />
          <div className="tl-content">
            <div className="claude-tool-header" onClick={() => toggleTool(item.id)}>
              <span className="claude-tool-name">{item.toolName}</span>
              {item.isDeferred && <span className="claude-tool-badge claude-deferred-badge">deferred</span>}
              {desc && <span className="claude-tool-desc">{desc}</span>}
              {!desc && <span className="claude-tool-summary">{toolInputSummary(item.toolName, item.input)}</span>}
              {item.timestamp > 0 && <span className="claude-tool-time" title={formatFullTimestamp(item.timestamp)}>{formatTimestamp(item.timestamp)}</span>}
            </div>
            {item.denyReason && (
              <div className="claude-tool-reason">Reason: {item.denyReason}</div>
            )}
            <div className="claude-tool-blocks">
              <div
                className="claude-tool-row"
                onClick={() => handleCopyBlock(inContent, inBlockId)}
                title={t('claude.clickToCopy')}
              >
                <span className="claude-tool-row-label">IN</span>
                <span className="claude-tool-row-content">
                  <LinkedText text={isInLong && !isInExpanded ? inLines.slice(0, 3).join('\n') : inContent} />
                  {isInLong && (
                    <span
                      className="claude-in-toggle"
                      onClick={(e) => { e.stopPropagation(); toggleTool(`in-expand-${item.id}`) }}
                    >
                      {isInExpanded ? ' [collapse]' : ` ... [+${inLines.length - 3} lines]`}
                    </span>
                  )}
                </span>
                <span className={`claude-tool-row-copy ${copiedId === inBlockId ? 'copied' : ''}`}>
                  {copiedId === inBlockId ? '✓' : '⧉'}
                </span>
              </div>
              {item.result && (() => {
                const raw = typeof item.result === 'string' ? item.result : String(item.result)
                const { content: outText, reminders, errors } = splitSystemReminders(raw)
                // Collapse by default for read-only tools; collapse all if setting enabled
                const isReadOnlyTool = ['Read', 'Glob', 'Grep', 'LS', 'NotebookRead'].includes(item.toolName)
                const shouldCollapse = isReadOnlyTool || settingsStore.getSettings().collapseToolOutputs
                const isOutExpanded = expandedTools.has(outBlockId)
                return (
                  <>
                    {errors.length > 0 && errors.map((err, i) => (
                      <div key={`err${i}`} className="claude-tool-row claude-tool-error-row">
                        <span className="claude-tool-row-label claude-error-label">{t('claude.err')}</span>
                        <span className="claude-tool-row-content">{err}</span>
                      </div>
                    ))}
                    {outText && shouldCollapse && (
                      <div
                        className="claude-tool-row"
                        onClick={() => toggleTool(outBlockId)}
                      >
                        <span className="claude-tool-row-label">{t('claude.out')}</span>
                        <span className="claude-tool-row-content">
                          {isOutExpanded
                            ? <LinkedText text={outText} />
                            : <span className="claude-tool-collapsed-hint">{outText.split('\n').length} lines</span>
                          }
                        </span>
                        <span className={`claude-tool-chevron ${isOutExpanded ? 'expanded' : ''}`}>&#9654;</span>
                      </div>
                    )}
                    {outText && !shouldCollapse && (
                      <div
                        className="claude-tool-row"
                        onClick={() => handleCopyBlock(outText, outBlockId)}
                        title={t('claude.clickToCopy')}
                      >
                        <span className="claude-tool-row-label">{t('claude.out')}</span>
                        <span className="claude-tool-row-content"><LinkedText text={outText} /></span>
                        <span className={`claude-tool-row-copy ${copiedId === outBlockId ? 'copied' : ''}`}>
                          {copiedId === outBlockId ? '✓' : '⧉'}
                        </span>
                      </div>
                    )}
                    {reminders.length > 0 && (
                      <div
                        className="claude-tool-row claude-system-reminder-row"
                        onClick={() => toggleTool(`reminder-${item.id}`)}
                      >
                        <span className="claude-tool-row-label claude-reminder-label">{t('claude.sys')}</span>
                        <span className="claude-tool-row-content">
                          {expandedTools.has(`reminder-${item.id}`)
                            ? reminders.join('\n\n')
                            : `system-reminder (${reminders.length})`
                          }
                        </span>
                        <span className={`claude-tool-chevron ${expandedTools.has(`reminder-${item.id}`) ? 'expanded' : ''}`}>&#9654;</span>
                      </div>
                    )}
                  </>
                )
              })()}
            </div>
            {item.denied && (
              <div className="claude-tool-interrupted">{t('claude.toolInterrupted')}</div>
            )}
            {expandedTools.has(item.id) && (
              <div className="claude-tool-body">
                <div className="claude-tool-input">
                  <div className="claude-tool-label">Full Input</div>
                  <pre>{JSON.stringify(item.input, null, 2)}</pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )
    }

    const msg = item as ClaudeMessage
    if (msg.role === 'system') {
      return (
        <div key={msg.id || index} className="tl-item tl-item-system">
          <div className="tl-dot dot-system" />
          <div className="tl-content claude-message-system">
            {msg.content}
            {msg.timestamp > 0 && (
              <span className="claude-msg-time" title={formatFullTimestamp(msg.timestamp)}>{formatTimestamp(msg.timestamp)}</span>
            )}
          </div>
        </div>
      )
    }
    if (msg.role === 'user') {
      return (
        <div
          key={msg.id || index}
          className="tl-item tl-item-user"
          data-user-msg-id={msg.id}
          ref={(el) => setUserMsgRef(msg.id, el)}
        >
          <div className="tl-dot dot-user" />
          <div className="tl-content claude-message-user">
            {msg.content}
            {msg.timestamp > 0 && (
              <span className="claude-msg-time" title={formatFullTimestamp(msg.timestamp)}>{formatTimestamp(msg.timestamp)}</span>
            )}
          </div>
        </div>
      )
    }
    // assistant — if only thinking and thinking is hidden, skip entirely
    if (!showThinkingMsg && !msg.content) return null
    return (
      <div key={msg.id || index} className="tl-item">
        <div className="tl-dot dot-assistant" />
        <div className="tl-content claude-message-assistant">
          {msg.thinking && showThinkingMsg && (() => {
            const isExpanded = expandedTools.has(msg.id) || (autoExpandThinking && !expandedTools.has(`${msg.id}-collapsed`))
            return (
              <div className="claude-thinking-block">
                <div
                  className="claude-thinking-toggle"
                  onClick={() => {
                    if (isExpanded && autoExpandThinking) {
                      // If auto-expanded, clicking collapses by marking it explicitly collapsed
                      setExpandedTools(prev => { const next = new Set(prev); next.add(`${msg.id}-collapsed`); return next })
                    } else {
                      toggleTool(msg.id, true)
                    }
                  }}
                >
                  <span className={`claude-tool-chevron ${isExpanded ? 'expanded' : ''}`}>&#9654;</span>
                  <span className="claude-thinking-label">{t('claude.thinking')}</span>
                </div>
                {isExpanded && (
                  <pre className="claude-thinking-content">{msg.thinking}</pre>
                )}
              </div>
            )
          })()}
          {msg.content && (
            <div
              className="claude-markdown"
              dangerouslySetInnerHTML={{ __html: renderChatMarkdown(msg.content, cwd) }}
              onClick={(e) => {
                const target = e.target as HTMLElement
                const link = target.closest('a') as HTMLAnchorElement | null
                if (link?.href) {
                  e.preventDefault()
                  openChatMarkdownLink(link.href)
                }
              }}
            />
          )}
          {msg.timestamp > 0 && (
            <span className="claude-msg-time" title={formatFullTimestamp(msg.timestamp)}>{formatTimestamp(msg.timestamp)}</span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className="claude-agent-panel"
      style={{ '--claude-font-size': `${claudeFontSize}px` } as React.CSSProperties}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <CtToast messages={noticeToasts} onDismiss={dismissNoticeToast} />
      {cacheCountdown && (() => {
        const fmtMin = (ms: number) => {
          if (ms <= 0) return t('settings.cacheAlarmExpired') || 'expired'
          const m = Math.ceil(ms / 60_000)
          return m >= 60 ? `${Math.floor(m / 60)}h${m % 60}m` : `${m}m`
        }
        const m5Color = cacheCountdown.m5 <= 0 ? '#e05252' : cacheCountdown.m5 <= 60_000 ? '#e6a700' : '#89ca78'
        const h1Color = cacheCountdown.h1 <= 5 * 60_000 ? '#e05252' : cacheCountdown.h1 <= 20 * 60_000 ? '#e6a700' : '#89ca78'
        return (
          <div className="claude-cache-alarm">
            <span style={{ color: m5Color }}>5m: {fmtMin(cacheCountdown.m5)}</span>
            <span style={{ color: h1Color }}>1h: {fmtMin(cacheCountdown.h1)}</span>
          </div>
        )
      })()}
      {pinnedMessages.length > 0 && (
        <div className="claude-pinned-messages">
          {pinnedMessages.map(msg => (
            <div key={msg.id} className="claude-pinned-item" onClick={() => scrollToUserMsg(msg.id)}>
              <span className="claude-pinned-dot" />
              <span className="claude-pinned-text">{msg.content}</span>
            </div>
          ))}
        </div>
      )}
      {activeTasks.length > 0 && (
        <div className="claude-active-tasks">
          {activeTasks.map(task => {
            const label = task.input.description
              ? String(task.input.description).slice(0, 60)
              : task.input.subagent_type
                ? String(task.input.subagent_type)
                : 'Task'
            const progressDesc = task.description || ''
            const isStalled = progressDesc.startsWith('[stalled]')
            return (
              <div
                key={task.id}
                className="claude-active-task-item"
                onClick={() => setTaskModal({ taskId: task.id, label, subagentType: task.input.subagent_type ? String(task.input.subagent_type) : undefined })}
              >
                <span className="claude-active-task-dot" />
                <span className="claude-active-task-label">{label}</span>
                {progressDesc && !isStalled && <span className="claude-active-task-progress">{progressDesc}</span>}
                {isStalled && <span className="claude-active-task-stalled">{t('claude.stalled')}</span>}
                <span className="claude-active-task-time">{formatElapsed(task.timestamp)}</span>
                {isBackgroundAgentCall(task) && <span className="claude-task-tag">{t('claude.bg')}</span>}
                <button className="claude-task-stop-btn" onClick={(e) => {
                  e.stopPropagation()
                  window.electronAPI.claude.stopTask(sessionId, task.id)
                }}>Stop</button>
              </div>
            )
          })}
        </div>
      )}
      <div
        className="claude-messages claude-timeline"
        ref={messagesContainerRef}
        onScroll={handleMessagesScroll}
        onWheel={handleMessagesWheel}
        onMouseDown={handleMessagesMouseDown}
        onMouseUp={handleMessagesMouseUp}
      >
        {(hasMoreArchived || isLoadingMore) && (
          <div className="claude-load-more">
            <button
              className="claude-load-more-btn"
              onClick={loadMoreArchived}
              disabled={isLoadingMore}
            >
              {isLoadingMore ? t('common.loading') : t('claude.loadOlderMessages', { count: archivedCountRef.current - loadedFromArchiveRef.current })}
            </button>
          </div>
        )}
        {allMessages.map((item, i) => {
          const divider = shouldShowTimeDivider(item, allMessages[i - 1]) ? (
            <div key={`divider-${i}`} className="claude-time-divider">
              <span>{formatTimestamp(item.timestamp || 0)}</span>
            </div>
          ) : null
          const queuedHere = item.id ? queuedPlacement.byMessageId.get(item.id) : undefined
          return <Fragment key={item.id || `msg-${i}`}>{divider}{renderMessage(item, i)}{queuedHere?.map(renderQueuedNote)}</Fragment>
        })}
        {queuedPlacement.unplaced.map(renderQueuedNote)}
        {isStreaming && !streamingText && !streamingThinking && showThinkingMsg && (
          <div className="tl-item">
            <div className="tl-dot dot-thinking" />
            <div className="tl-content claude-thinking">
              <span className="claude-thinking-text">{t('claude.thinking')}</span>
              <span className="claude-thinking-dots"><span>.</span><span>.</span><span>.</span></span>
            </div>
          </div>
        )}
        {streamingThinking && showThinkingMsg && (
          <div className="tl-item">
            <div className="tl-dot dot-thinking" />
            <div className="tl-content claude-thinking-block">
              <div
                className="claude-thinking-toggle"
                onClick={() => setShowThinking(prev => !prev)}
              >
                <span className={`claude-tool-chevron ${showThinking ? 'expanded' : ''}`}>&#9654;</span>
                <span className="claude-thinking-label">{t('claude.thinking')}{isStreaming && streamingThinking && !streamingText ? '...' : ''}</span>
              </div>
              {showThinking && (
                <pre ref={streamingThinkingRef} className="claude-thinking-content">{streamingThinking}</pre>
              )}
            </div>
          </div>
        )}
        {streamingText && (
          <div className="tl-item">
            <div className="tl-dot dot-assistant" />
            <div className="tl-content claude-message-assistant">
              <div className="claude-markdown"><LinkedText text={streamingText} /><span className="claude-cursor">|</span></div>
            </div>
          </div>
        )}
        {loginGuide && (
          <ClaudeLoginGuideCard
            isRemote={!!isRemoteConnected}
            checking={loginGuide.checking}
            stillLoggedOut={loginGuide.stillLoggedOut}
            onOpenTerminal={handleOpenLoginTerminal}
            onRecheck={handleLoginRecheck}
          />
        )}
        <div ref={messagesEndRef} />
        {userScrolledUp && (
          <button className="scroll-to-bottom-btn" onClick={scrollToBottom} title={t('claude.scrollToBottom')}>
            &#x2193;
          </button>
        )}
      </div>

      {/* Permission Request Card — vertical list */}
      {pendingPermission && (() => {
        const planContent = planFileContent
        return (
        <div
          ref={permissionCardRef}
          tabIndex={-1}
          className={`claude-permission-card ${
            ['Bash', 'Write', 'NotebookEdit'].includes(pendingPermission.toolName) ? 'danger'
            : ['Edit', 'TaskCreate', 'TaskUpdate'].includes(pendingPermission.toolName) ? 'warning'
            : 'safe'
          }`}
        >
          <div className="claude-permission-title" dangerouslySetInnerHTML={{ __html: t('claude.allowThisCall', { toolName: pendingPermission.toolName }) }} />
          <div className="claude-permission-command">
            {toolInputSummary(pendingPermission.toolName, pendingPermission.input)}
          </div>
          {planContent && (
            <div className="claude-plan-block">
              <pre className="claude-plan-content">{planContent.split('\n').slice(0, 3).join('\n')}{planContent.split('\n').length > 3 ? '\n...' : ''}</pre>
              <div className="claude-plan-open-btn" onClick={() => setContentModal({ title: 'Plan', content: planContent, markdown: true })}>
                {t('claude.viewFullPlan', { count: planContent.split('\n').length })}
              </div>
            </div>
          )}
          {pendingPermission.decisionReason && !planContent && (
            <div className="claude-permission-reason">
              {pendingPermission.decisionReason}
            </div>
          )}
          {!!pendingPermission.input.description && (
            <div className="claude-permission-desc">
              {String(pendingPermission.input.description)}
            </div>
          )}
          <div className="claude-permission-options">
            <div
              className={`claude-permission-option ${permissionFocus === 0 ? 'focused' : ''}`}
              onClick={() => handlePermissionSelect(0)}
              onMouseEnter={() => setPermissionFocus(0)}
            >
              <span className="claude-permission-option-num">1</span>
              <span className="claude-permission-option-label">{t('claude.yes')}</span>
            </div>
            {showDontAskAgain && (
              <div
                className={`claude-permission-option ${permissionFocus === 1 ? 'focused' : ''}`}
                onClick={() => handlePermissionSelect(1)}
                onMouseEnter={() => setPermissionFocus(1)}
              >
                <span className="claude-permission-option-num">2</span>
                <span className="claude-permission-option-label">{dontAskAgainLabel}</span>
              </div>
            )}
            <div
              className={`claude-permission-option ${permissionFocus === (showDontAskAgain ? 2 : 1) ? 'focused' : ''}`}
              onClick={() => handlePermissionSelect(showDontAskAgain ? 2 : 1)}
              onMouseEnter={() => setPermissionFocus(showDontAskAgain ? 2 : 1)}
            >
              <span className="claude-permission-option-num">{showDontAskAgain ? 3 : 2}</span>
              <span className="claude-permission-option-label">{t('claude.no')}</span>
            </div>
            <div
              className={`claude-permission-option custom ${permissionFocus === (showDontAskAgain ? 3 : 2) ? 'focused' : ''}`}
              onClick={() => { setPermissionFocus(showDontAskAgain ? 3 : 2); permissionCustomRef.current?.focus() }}
              onMouseEnter={() => setPermissionFocus(showDontAskAgain ? 3 : 2)}
            >
              <input
                ref={permissionCustomRef}
                className="claude-permission-custom-input"
                type="text"
                placeholder={t('claude.tellClaudeInstead')}
                value={permissionCustomText}
                onChange={e => setPermissionCustomText(e.target.value)}
                onFocus={() => setPermissionFocus(3)}
              />
            </div>
          </div>
          <div className="claude-permission-hint">{t('claude.escToCancel')}</div>
        </div>
        )
      })()}

      {/* AskUserQuestion Card */}
      {pendingQuestion && (
        <div className="claude-ask-card">
          {pendingQuestion.questions.map((q, qi) => {
            const hasPreview = q.options.some(opt => opt.markdown)
            const selectedLabel = askAnswers[String(qi)]
            const selectedPreview = selectedLabel
              ? q.options.find(opt => opt.label === selectedLabel)?.markdown
              : undefined
            return (
              <div key={qi} className={`claude-ask-question ${hasPreview ? 'claude-ask-with-preview' : ''}`}>
                <div className="claude-ask-main">
                  <div className="claude-ask-header">{q.header}</div>
                  <div className="claude-ask-text">{q.question}</div>
                  <div className="claude-ask-options">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        className={`claude-ask-option ${askAnswers[String(qi)] === opt.label ? 'selected' : ''}`}
                        onClick={() => setAskAnswers(prev => ({ ...prev, [String(qi)]: opt.label }))}
                        title={opt.description}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="claude-ask-other">
                    <input
                      type="text"
                      placeholder={t('claude.other')}
                      value={askOtherText[String(qi)] || ''}
                      onChange={e => setAskOtherText(prev => ({ ...prev, [String(qi)]: e.target.value }))}
                    />
                  </div>
                </div>
                {hasPreview && selectedPreview && (
                  <div className="claude-ask-preview">
                    <iframe
                      sandbox="allow-same-origin"
                      srcDoc={selectedPreview}
                      style={{ width: '100%', border: 'none', minHeight: 120, background: 'var(--bg-primary)' }}
                      title={t('claude.optionPreview')}
                    />
                  </div>
                )}
              </div>
            )
          })}
          <div className="claude-ask-actions">
            <button className="claude-permission-btn allow" onClick={handleAskUserSubmit}>{t('claude.submit')}</button>
          </div>
        </div>
      )}

      {/* Resume Session List */}
      {showResumeList && (
        <div className="claude-resume-card">
          <div className="claude-permission-title">{t('claude.resumeSession')}</div>
          {resumeLoading ? (
            <div className="claude-resume-empty">Loading sessions...</div>
          ) : resumeSessions.length === 0 ? (
            <div className="claude-resume-empty">No sessions found</div>
          ) : (
            <div className="claude-resume-list">
              {resumeSessions.map(s => (
                <div
                  key={s.sdkSessionId}
                  className="claude-resume-item"
                  onClick={() => handleResumeSelect(s.sdkSessionId)}
                >
                  <div className="claude-resume-item-header">
                    <span className="claude-resume-item-id">{s.sdkSessionId.slice(0, 8)}</span>
                    {s.gitBranch && <span className="claude-resume-item-branch">{s.gitBranch}</span>}
                    <span className="claude-resume-item-time">
                      {new Date(s.createdAt || s.timestamp).toLocaleString()}
                    </span>
                  </div>
                  {s.customTitle && <div className="claude-resume-item-title">{s.customTitle}</div>}
                  {s.summary && s.summary !== s.customTitle && <div className="claude-resume-item-preview">{s.summary}</div>}
                </div>
              ))}
            </div>
          )}
          <div className="claude-permission-hint">{t('claude.escToCancel')}</div>
        </div>
      )}

      {/* Model Selection List */}
      {showModelList && (
        <div className="claude-resume-card">
          <div className="claude-permission-title">Select a model</div>
          {availableModels.length === 0 ? (
            <div className="claude-resume-empty">No models available</div>
          ) : (
            <div className="claude-resume-list">
              {(() => {
                const builtins = availableModels.filter(m => m.source !== 'sdk')
                const sdkModels = availableModels.filter(m => m.source === 'sdk')
                const renderItem = (m: ModelInfo) => (
                  <div
                    key={m.value}
                    className={`claude-resume-item${m.value === currentModel ? ' active' : ''}`}
                    onClick={() => handleModelSelect(m.value)}
                  >
                    <div className="claude-resume-item-header">
                      <span className="claude-resume-item-id">{m.displayName}</span>
                    </div>
                    <div className="claude-resume-item-preview">{m.description}</div>
                  </div>
                )
                return (
                  <>
                    {builtins.length > 0 && (
                      <>
                        <div className="claude-model-group-label">Better Agent Terminal</div>
                        {builtins.map(renderItem)}
                      </>
                    )}
                    {sdkModels.length > 0 && (
                      <>
                        <div className="claude-model-group-label">Claude Agent</div>
                        {sdkModels.map(renderItem)}
                      </>
                    )}
                  </>
                )
              })()}
            </div>
          )}
          <div className="claude-model-1m-hint">{t('claude.v1Model1mHint')}</div>
          <div className="claude-permission-hint">{t('claude.escToCancel')}</div>
        </div>
      )}

      {/* Ctrl+P File Picker */}
      {showFilePicker && (
        <div className="claude-file-picker" onClick={() => setShowFilePicker(false)}>
          <div className="claude-file-picker-box" onClick={e => e.stopPropagation()}>
            <input
              ref={filePickerInputRef}
              className="claude-file-picker-input"
              type="text"
              placeholder="Search files by name..."
              value={filePickerQuery}
              onChange={e => setFilePickerQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setFilePickerIndex(prev => Math.min(prev + 1, filePickerResults.length - 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setFilePickerIndex(prev => Math.max(prev - 1, 0))
                } else if (e.key === 'Enter' && filePickerResults.length > 0) {
                  e.preventDefault()
                  const selected = filePickerResults[filePickerIndex]
                  if (selected && !selected.isDirectory) {
                    setShowFilePicker(false)
                    setFilePickerPreview(selected.path)
                  }
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  setShowFilePicker(false)
                }
              }}
            />
            <div className="claude-file-picker-list">
              {!filePickerQuery.trim() && (
                <div className="claude-file-picker-empty">Type to search files...</div>
              )}
              {filePickerQuery.trim() && filePickerResults.length === 0 && (
                <div className="claude-file-picker-empty">No files found</div>
              )}
              {filePickerResults.slice(0, 20).map((item, i) => {
                const relPath = item.path.startsWith(cwd)
                  ? item.path.slice(cwd.length).replace(/^[\\/]/, '')
                  : item.path
                return (
                  <div
                    key={item.path}
                    className={`claude-file-picker-item${i === filePickerIndex ? ' selected' : ''}${item.isDirectory ? ' is-dir' : ''}`}
                    onClick={() => {
                      if (!item.isDirectory) {
                        setShowFilePicker(false)
                        setFilePickerPreview(item.path)
                      }
                    }}
                    onMouseEnter={() => setFilePickerIndex(i)}
                  >
                    <span className="claude-file-picker-name">{item.isDirectory ? '\uD83D\uDCC1' : '\uD83D\uDCC4'} {item.name}</span>
                    <span className="claude-file-picker-path">{relPath}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* File Preview from Picker */}
      {filePickerPreview && (
        <FilePreviewModal
          filePath={filePickerPreview}
          onClose={() => setFilePickerPreview(null)}
        />
      )}

      {/* Worktree action bar — always visible when worktree is active, buttons hidden during streaming */}
      {isWorktreeSession && worktreeInfo && (
        <div className="claude-worktree-bar">
          <span className="claude-worktree-label">🌳 {worktreeInfo.branchName}</span>
          {!isStreaming && <div className="claude-worktree-actions">
            <button
              className="claude-worktree-btn"
              onClick={async () => {
                const status = await window.electronAPI.claude.getWorktreeStatus(sessionId)
                if (status?.diff) {
                  // Show diff as a system message
                  setMessages(prev => [...prev, {
                    id: `sys-diff-${Date.now()}`,
                    sessionId,
                    role: 'system' as const,
                    content: `\`\`\`diff\n${status.diff}\n\`\`\``,
                    timestamp: Date.now(),
                  }])
                } else {
                  setMessages(prev => [...prev, {
                    id: `sys-diff-${Date.now()}`,
                    sessionId,
                    role: 'system' as const,
                    content: 'No changes detected in worktree.',
                    timestamp: Date.now(),
                  }])
                }
              }}
              title="View diff between worktree and source branch"
            >Diff</button>
            <button
              className="claude-worktree-btn"
              onClick={async () => {
                if (!await window.electronAPI.dialog.confirm(`Merge ${worktreeInfo.branchName} into ${worktreeInfo.sourceBranch}?`)) return
                const cmd = `use host folder (${worktreeInfo.gitRoot}) to merge worktree folder (${worktreeInfo.worktreePath})`
                await window.electronAPI.claude.sendMessage(sessionId, cmd)
              }}
              title="Fill merge command for Claude to execute on host repo"
            >Merge</button>
            <button
              className="claude-worktree-btn claude-worktree-btn-danger"
              onClick={async () => {
                if (!await window.electronAPI.dialog.confirm('Discard worktree and all its changes?')) return
                await window.electronAPI.claude.cleanupWorktree(sessionId, true)
                setWorktreeInfo(null)
                workspaceStore.setTerminalWorktreeInfo(sessionId, undefined, undefined)
                setMessages(prev => [...prev, {
                  id: `sys-discard-${Date.now()}`,
                  sessionId,
                  role: 'system' as const,
                  content: '🗑️ Worktree discarded.',
                  timestamp: Date.now(),
                }])
              }}
              title="Discard worktree and delete branch"
            >Discard</button>
          </div>}
        </div>
      )}

      {/* Input area — hidden when permission card, ask-user card, or resume/model list is visible */}
      <div
        className={`claude-input-area${isDragOver ? ' drag-over' : ''}${popoverState !== 'hidden' ? ' voice-popover-active' : ''}`}
        style={pendingPermission || pendingQuestion || showResumeList || showModelList ? { display: 'none' } : undefined}
      >
        {/* Prompt suggestion chip */}
        {promptSuggestion && !isStreaming && (
          <div className="claude-prompt-suggestion" onClick={() => {
            setInputValue(promptSuggestion)
            setPromptSuggestion(null)
            textareaRef.current?.focus()
          }}>
            <span className="claude-prompt-suggestion-label">Suggested <kbd>Tab</kbd>:</span>
            <span className="claude-prompt-suggestion-text">{promptSuggestion}</span>
          </div>
        )}
        {/* Slash command autocomplete menu */}
        {showSlashMenu && filteredSlashCommands.length > 0 && (
          <div className="claude-slash-menu">
            {filteredSlashCommands.slice(0, 10).map((cmd, i) => (
              <div
                key={cmd.name}
                className={`claude-slash-item${i === slashMenuIndex ? ' selected' : ''}`}
                onClick={() => handleSlashSelect(cmd)}
                onMouseEnter={() => setSlashMenuIndex(i)}
              >
                <span className="claude-slash-name">/{cmd.name}</span>
                <span className="claude-slash-desc">{cmd.description}</span>
              </div>
            ))}
          </div>
        )}
        {/* Star command autocomplete menu */}
        {showStarMenu && filteredStarCommands.length > 0 && (
          <div className="claude-slash-menu claude-star-menu">
            {filteredStarCommands.slice(0, 10).map((cmd, i) => (
              <div
                key={`${cmd.prefix}-${cmd.name}`}
                className={`claude-slash-item${i === starMenuIndex ? ' selected' : ''}`}
                onClick={() => handleStarSelect(cmd)}
                onMouseEnter={() => setStarMenuIndex(i)}
              >
                <span className="claude-slash-name">*{cmd.name}</span>
                <span className="claude-slash-prefix">{cmd.prefix}</span>
                <span className="claude-slash-desc">{cmd.description}</span>
              </div>
            ))}
          </div>
        )}
        <textarea
          ref={textareaRef}
          className="claude-input"
          defaultValue=""
          onInput={handleInputChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={isInterrupted ? 'Type to continue, Esc to stop...' : isStreaming ? 'Press Esc to pause, double-Esc to stop...' : 'Type a message... (Enter to send, Alt+Enter newline, Esc clear)'}
          disabled={false}
          readOnly={isUploading}
          rows={1}
        />
        {cliCommandWarning && (
          <div className="claude-cli-warning">
            {cliCommandWarning}
          </div>
        )}
        {promptPathHint && (
          <div className="claude-cli-warning claude-path-hint" role="status">
            <div className="claude-path-hint-body">
              <div>{t('claude.promptClientPathHint')}</div>
              {promptPathHint.slice(0, 3).map(item => (
                <div key={item.path} className="claude-path-hint-item">
                  <code>{item.path}</code>
                  {item.serverPath && <> — {t('claude.promptClientPathHintRemote', { path: item.serverPath })}</>}
                </div>
              ))}
              {promptPathHint.length > 3 && <div className="claude-path-hint-item">…(+{promptPathHint.length - 3})</div>}
            </div>
            <button type="button" className="claude-path-hint-action" onClick={disablePromptPathHint}>
              {t('claude.promptClientPathHintDisable')}
            </button>
            <button
              type="button"
              className="claude-path-hint-close"
              onClick={() => setPromptPathHint(null)}
              title={t('claude.promptClientPathHintDismiss')}
              aria-label={t('claude.promptClientPathHintDismiss')}
            >
              &times;
            </button>
          </div>
        )}
        {(attachedImages.length > 0 || attachedFiles.length > 0) && (
          <div className="claude-attachments">
            {attachedImages.map(img => (
              <div key={img.path} className="claude-attachment">
                <img src={img.dataUrl} className="claude-attachment-thumb" alt="attached" />
                <button
                  className="claude-attachment-remove"
                  onClick={() => removeImage(img.path)}
                  disabled={isUploading}
                  title={t('claude.removeImage')}
                >
                  &times;
                </button>
              </div>
            ))}
            {attachedFiles.map(file => {
              const progress = uploadProgress?.[file.path]
              return (
                <div key={file.path} className={`claude-attachment-file${progress !== undefined ? ' claude-attachment-uploading' : ''}`} title={file.path}>
                  <span className="claude-attachment-file-icon">&#128196;</span>
                  <span className="claude-attachment-file-name">{file.name}</span>
                  {progress !== undefined && (
                    <span className="claude-attachment-upload-progress" role="status" style={{ marginLeft: 4, opacity: 0.75, fontVariantNumeric: 'tabular-nums' }}>
                      {t('claude.attachmentUploading', { percent: Math.floor(progress * 100) })}
                    </span>
                  )}
                  <button
                    className="claude-attachment-remove"
                    onClick={isUploading ? cancelUpload : () => removeFile(file.path)}
                    title={isUploading ? t('claude.cancelAttachmentUpload') : t('claude.removeFile')}
                    aria-label={isUploading ? t('claude.cancelAttachmentUpload') : t('claude.removeFile')}
                  >
                    &times;
                  </button>
                </div>
              )
            })}
            {!isUploading && (attachedImages.length < MAX_IMAGES || attachedFiles.length < MAX_FILES) && (
              <button
                className="claude-add-image-btn"
                onClick={handleSelectAttachments}
                title={t('claude.addImage')}
              >
                +
              </button>
            )}
          </div>
        )}
        <div className="claude-input-footer">
          <div className="claude-input-controls">
            <span
              className={`claude-status-btn claude-mode-${permissionMode}`}
              onClick={handlePermissionModeCycle}
              title={`Permission: ${permissionMode} (click to cycle)`}
            >
              {permissionModeLabels[permissionMode] || permissionMode}
            </span>

            {currentModel && (
              <span
                className="claude-status-btn"
                onClick={() => setShowModelList(true)}
                title={`Model: ${currentModel} (click to select)`}
              >
                {'</>'} {currentModel}{sessionMeta && sessionMeta.contextWindow > 0 ? ` (${sessionMeta.contextWindow >= 1000000 ? `${Math.round(sessionMeta.contextWindow / 1000000)}M` : `${Math.round(sessionMeta.contextWindow / 1000)}k`})` : ''}
              </span>
            )}
            <select
              className="claude-effort-select"
              value={effortLevel}
              onChange={handleEffortChange}
              title={t('claude.effortLevel')}
            >
              {EFFORT_LEVELS.map(level => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
            {/* PLAN-078 W5 / T1157: an API credit panel — the badge, the key source the SDK reports (none → nothing
                shown, never guessed) and the cost hint; a plain panel shows none of these */}
            {isApiPanel && <ApiCreditBadge />}
            {isApiPanel && panelApiKeySourceLabel(accountInfo?.apiKeySource) && (
              <span className="claude-status-btn api-credit-key-source" data-api-key-source title={t('apiCreditPanel.keySourceTooltip')}>
                {t('apiCreditPanel.keySource', { source: panelApiKeySourceLabel(accountInfo?.apiKeySource) })}
              </span>
            )}
            {isApiPanel && (
              <span className="api-credit-cost-hint" data-api-credit-cost-hint>{t('apiCreditPanel.costHint')}</span>
            )}
            {accountInfo?.organization && (
              <span className="claude-status-btn claude-account-info" title={`${accountInfo.email || ''} (${accountInfo.subscriptionType || 'unknown'})`}>
                {accountInfo.organization}
              </span>
            )}
          </div>

          <div className="claude-input-actions">
            {hasSdkSession && (
              <button
                className="claude-fork-btn"
                onClick={handleForkSession}
                title={t('claude.forkSession')}
              >
                {t('claude.forkButton')} <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" style={{verticalAlign: '-1px', marginLeft: '2px'}}><circle cx="5" cy="3" r="1.5"/><circle cx="11" cy="3" r="1.5"/><circle cx="5" cy="13" r="1.5"/><path d="M5 4.5V11.5M5 7C5 7 5 5 8 5S11 4.5 11 4.5" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>
              </button>
            )}
            <span
              className="claude-status-btn"
              onClick={handleSelectAttachments}
              title={t('claude.attachImages')}
            >
              &#128206;
            </span>
            <div className="claude-agent-voice-wrap">
              <MicButton
                state={voice.state}
                onClick={voice.toggle}
                disabled={voice.state === 'disabled'}
                disabledTooltip={voice.error ?? '請先在 Settings 下載語音模型'}
              />
              <VoicePreviewPopover
                state={popoverState}
                text={voice.lastTranscription ?? undefined}
                errorMessage={voice.error ?? undefined}
                detectedLanguage={transcriptionMeta.detectedLanguage}
                inferenceTimeMs={transcriptionMeta.inferenceTimeMs}
                onConfirm={handleVoiceConfirm}
                onCancel={handleVoiceCancel}
              />
            </div>
            {isStreaming ? (
              <button
                className="claude-send-btn claude-stop-btn"
                onClick={handleStop}
                title={t('claude.stopEsc')}
              >
                ■
              </button>
            ) : (
              <button
                className="claude-send-btn"
                onClick={handleSend}
                disabled={isUploading}
                title={isUploading ? t('claude.sendDisabledWhileUploading') : t('claude.sendMessage')}
              >
                ▶
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Plan Modal */}
      {contentModal && (
        <ModalOverlay className="claude-plan-overlay" onEscape={() => setContentModal(null)}>
          <div className="claude-plan-modal" onClick={e => e.stopPropagation()}>
            <div className="claude-plan-modal-header">
              <span className="claude-plan-modal-title">{contentModal.title}</span>
              <button className="claude-plan-modal-close" aria-label={t('common.close')} onClick={() => setContentModal(null)}>&times;</button>
            </div>
            {contentModal.markdown ? (
              <div
                className="claude-plan-modal-body claude-plan-modal-markdown claude-markdown"
                dangerouslySetInnerHTML={{ __html: renderChatMarkdown(contentModal.content, cwd) }}
                onClick={(e) => {
                  const link = (e.target as HTMLElement).closest('a') as HTMLAnchorElement | null
                  if (link?.href) { e.preventDefault(); openChatMarkdownLink(link.href) }
                }}
              />
            ) : (
              <pre className="claude-plan-modal-body">{contentModal.content}</pre>
            )}
          </div>
        </ModalOverlay>
      )}

      {/* Context Usage Popup */}
      {contextUsagePopup && (
        <ModalOverlay className="claude-plan-overlay" onEscape={() => setContextUsagePopup(null)}>
          <div className="claude-plan-modal claude-context-usage-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="claude-plan-modal-header">
              <span className="claude-plan-modal-title">Context Usage — {contextUsagePopup.model}</span>
              <button className="claude-plan-modal-close" aria-label={t('common.close')} onClick={() => setContextUsagePopup(null)}>&times;</button>
            </div>
            <div className="claude-plan-modal-body" style={{ padding: '12px 16px', whiteSpace: 'normal', fontFamily: 'inherit' }}>
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 13 }}>
                  <span>{contextUsagePopup.totalTokens.toLocaleString()} / {contextUsagePopup.maxTokens.toLocaleString()} tokens</span>
                  <span style={{ color: contextUsagePopup.percentage >= 80 ? '#e05252' : contextUsagePopup.percentage >= 50 ? '#e6a700' : '#89ca78' }}>
                    {contextUsagePopup.percentage}%
                  </span>
                </div>
                <div style={{ height: 8, background: '#333', borderRadius: 4, overflow: 'hidden', display: 'flex' }}>
                  {contextUsagePopup.categories.filter(c => c.tokens > 0).map((cat, i) => (
                    <div key={i} style={{ width: `${(cat.tokens / contextUsagePopup!.maxTokens) * 100}%`, background: cat.color, height: '100%' }} title={`${cat.name}: ${cat.tokens.toLocaleString()}`} />
                  ))}
                </div>
              </div>
              <div style={{ fontSize: 12 }}>
                {contextUsagePopup.categories.filter(c => c.tokens > 0).map((cat, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', opacity: cat.isDeferred ? 0.5 : 1 }}>
                    <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: cat.color, marginRight: 6, verticalAlign: 'middle' }} />{cat.name}{cat.isDeferred ? ' (deferred)' : ''}</span>
                    <span style={{ color: '#999' }}>{cat.tokens.toLocaleString()}</span>
                  </div>
                ))}
              </div>
              {contextUsagePopup.memoryFiles && contextUsagePopup.memoryFiles.length > 0 && (
                <div style={{ marginTop: 10, borderTop: '1px solid #333', paddingTop: 8, fontSize: 11 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4, color: '#bbb' }}>Memory Files</div>
                  {contextUsagePopup.memoryFiles.map((f, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}>
                      <span style={{ color: '#999', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.path.split('/').pop()}</span>
                      <span style={{ color: '#666' }}>{f.tokens.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
              {contextUsagePopup.mcpTools && contextUsagePopup.mcpTools.length > 0 && (
                <div style={{ marginTop: 10, borderTop: '1px solid #333', paddingTop: 8, fontSize: 11 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4, color: '#bbb' }}>MCP Tools</div>
                  {contextUsagePopup.mcpTools.filter(t => t.tokens > 0).slice(0, 20).map((t, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}>
                      <span style={{ color: '#999' }}>{t.serverName}:{t.name}{t.isLoaded === false ? ' (deferred)' : ''}</span>
                      <span style={{ color: '#666' }}>{t.tokens.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Cache History Modal */}
      {showCacheHistory && (() => {
        const hist = cacheHistoryRef.current
        const significant = hist.filter(h => h.totalInput >= 50000)
        const belowCount = significant.filter(h => h.pct < 50).length
        const fmtCost = (v: number | null) => v === null ? '—' : `$${v.toFixed(4)}`
        // T0498: a result row already includes its query's per-call rows, so they are not added again
        const { total: grandTotal, hasAnyCost } = cacheHistoryGrandTotal(hist)
        return (
          <ModalOverlay className="claude-plan-overlay" onEscape={() => setShowCacheHistory(false)}>
            <div className="claude-plan-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 1060 }}>
              <div className="claude-plan-modal-header">
                <span className="claude-plan-modal-title">Cache Efficiency History (last {hist.length})</span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button className="claude-plan-modal-close" title="Clear history" style={{ fontSize: 14, opacity: 0.6 }} onClick={() => { cacheHistoryRef.current = []; setShowCacheHistory(false) }}>Clear</button>
                  <button className="claude-plan-modal-close" aria-label={t('common.close')} onClick={() => setShowCacheHistory(false)}>&times;</button>
                </div>
              </div>
              <div className="claude-plan-modal-body" style={{ padding: '12px 16px', fontFamily: 'inherit' }}>
                {significant.length > 0 && (
                  <div style={{ fontSize: 12, marginBottom: 10, color: '#999' }}>
                    &lt;50%: {belowCount}/{significant.length} significant readings ({'>='}50k input)
                  </div>
                )}
                <div style={{ fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #333', fontWeight: 600, color: '#bbb' }}>
                    <span style={{ width: 24 }}>#</span>
                    <span style={{ width: 36, textAlign: 'right' }} title="Turn cache efficiency: turn c.read / turn total">%</span>
                    <span style={{ width: 36, textAlign: 'right' }} title="Number of API calls in this turn">calls</span>
                    <span style={{ width: 76, textAlign: 'right' }} title="Last API call's cache read tokens">call c.read</span>
                    <span style={{ width: 76, textAlign: 'right' }} title="Last API call's cache write tokens">call c.write</span>
                    <span style={{ width: 76, textAlign: 'right' }} title="Sum of cache read tokens across all API calls in this turn">turn c.read</span>
                    <span style={{ width: 76, textAlign: 'right' }} title="Sum of cache write tokens across all API calls in this turn">turn c.write</span>
                    <span style={{ width: 76, textAlign: 'right' }} title="Total input tokens consumed in this turn">turn total</span>
                    <span style={{ width: 56, textAlign: 'right' }} title="Output tokens (result rows only)">output</span>
                    <span style={{ width: 64, textAlign: 'right' }} title="Estimated cache read cost">c.read $</span>
                    <span style={{ width: 64, textAlign: 'right' }} title="Estimated cache write cost (weighted 5m/1h)">c.write $</span>
                    <span style={{ width: 64, textAlign: 'right' }} title="Estimated total cost (cache read + write + uncached input + output)">est. $</span>
                    <span style={{ width: 64, textAlign: 'right' }} title="Actual turn cost from API (result rows only)">real $</span>
                    <span style={{ width: 110, textAlign: 'right' }}>time</span>
                  </div>
                  {(() => { let callNum = 0; return hist.map((h, i) => {
                    if (!h.isResult) callNum++
                    const isSkip = h.totalInput < 50000
                    const pctColor = h.pct >= 70 ? '#89ca78' : h.pct >= 40 ? '#e6a700' : '#e05252'
                    const realTurnCost = cacheHistoryRealCost(h)
                    const includesPrior = h.isResult && h.usageBasis === 'includes-prior'
                    const rowTitle = !h.isResult ? undefined
                      : includesPrior ? 'View turn conversation. R*: first result this panel saw in a resumed session — includes the earlier turns of the session'
                      : h.usageBasis === 'reset' ? 'View turn conversation. The CLI reset its running totals here (e.g. /clear): this row is the new running total'
                      : 'View turn conversation'
                    const models = cacheHistoryRowCosts(h)
                    const turnReadCost = models?.reduce((s, m) => m.readCost !== null ? s + m.readCost : s, 0) ?? null
                    const turnWriteCost = models?.reduce((s, m) => m.writeCost !== null ? s + m.writeCost : s, 0) ?? null
                    const turnTotalCost = models?.reduce((s, m) => m.totalCost !== null ? s + m.totalCost : s, 0) ?? null
                    const hasMultiModel = models && models.length > 1
                    return (
                      <div key={i}>
                        <div className="claude-cache-history-row" data-row-kind={h.isResult ? 'result' : 'call'} data-usage-basis={h.usageBasis} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: hasMultiModel ? 'none' : '1px solid #222', ...(h.isResult ? { borderTop: '1px solid #444', background: '#1a1a2e' } : {}) }}>
                          <span style={{ width: 24, color: h.isResult ? '#c678dd' : isSkip ? '#666' : '#eee', cursor: h.isResult ? 'pointer' : 'default', textDecoration: h.isResult ? 'underline' : 'none' }} onClick={() => h.isResult && setCacheEntryModal(i)} title={rowTitle}>{h.isResult ? (includesPrior ? 'R*' : 'R') : callNum}</span>
                          <span style={{ width: 36, textAlign: 'right', color: isSkip ? '#eee' : pctColor }}>{h.pct}%</span>
                          <span style={{ width: 36, textAlign: 'right', color: isSkip ? '#666' : '#d19a66' }}>{h.isResult ? h.calls : 1}</span>
                          <span style={{ width: 76, textAlign: 'right', color: isSkip ? '#666' : '#8be9fd' }}>{h.callCacheRead ? h.callCacheRead.toLocaleString() : '—'}</span>
                          <span style={{ width: 76, textAlign: 'right', color: isSkip ? '#666' : '#8be9fd' }}>{h.callCacheWrite ? h.callCacheWrite.toLocaleString() : '—'}</span>
                          <span style={{ width: 76, textAlign: 'right', color: isSkip ? '#666' : '#eee' }}>{h.cacheRead.toLocaleString()}</span>
                          <span style={{ width: 76, textAlign: 'right', color: isSkip ? '#666' : '#eee' }}>{h.cacheCreate.toLocaleString()}</span>
                          <span style={{ width: 76, textAlign: 'right', color: isSkip ? '#666' : '#888' }}>{h.totalInput.toLocaleString()}</span>
                          <span style={{ width: 56, textAlign: 'right', color: isSkip ? '#666' : '#d19a66' }}>{h.isResult && h.outputTokens ? h.outputTokens.toLocaleString() : ''}</span>
                          <span style={{ width: 64, textAlign: 'right', color: isSkip ? '#666' : '#89ca78' }}>{fmtCost(turnReadCost)}</span>
                          <span style={{ width: 64, textAlign: 'right', color: isSkip ? '#666' : '#e6a700' }}>{fmtCost(turnWriteCost)}</span>
                          <span style={{ width: 64, textAlign: 'right', color: isSkip ? '#666' : '#eee' }}>{fmtCost(turnTotalCost)}</span>
                          <span style={{ width: 64, textAlign: 'right', color: realTurnCost !== null ? '#50fa7b' : '#333' }}>{realTurnCost !== null ? fmtCost(realTurnCost) : ''}</span>
                          <span style={{ width: 110, textAlign: 'right', color: '#555', fontSize: 11 }}>{h.timestamp ? new Date(h.timestamp).toLocaleString(undefined, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}</span>
                        </div>
                        {models && models.map(m => (
                          <div key={m.model} style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0', fontSize: 11, borderBottom: '1px solid #1a1a1a' }}>
                            <span style={{ width: 24 }} />
                            <span style={{ width: 36 }} />
                            <span style={{ width: 36 }} />
                            <span style={{ width: 76, color: '#666', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingLeft: 4 }}>{m.model}</span>
                            <span style={{ width: 76 }} />
                            <span style={{ width: 76, textAlign: 'right', color: '#555' }}>{m.cacheRead.toLocaleString()}</span>
                            <span style={{ width: 76, textAlign: 'right', color: '#555' }}>{m.cacheWrite.toLocaleString()}</span>
                            <span style={{ width: 76 }} />
                            <span style={{ width: 56, textAlign: 'right', color: '#555' }}>{m.output.toLocaleString()}</span>
                            <span style={{ width: 64, textAlign: 'right', color: m.readCost !== null ? '#557a56' : '#555' }}>{fmtCost(m.readCost)}</span>
                            <span style={{ width: 64, textAlign: 'right', color: m.writeCost !== null ? '#8a7030' : '#555' }}>{fmtCost(m.writeCost)}</span>
                            <span style={{ width: 64, textAlign: 'right', color: m.totalCost !== null ? '#999' : '#555' }}>{fmtCost(m.totalCost)}</span>
                            <span style={{ width: 64 }} />
                            <span style={{ width: 110 }} />
                          </div>
                        ))}
                      </div>
                    )
                  }) })()}
                  {hist.length > 0 && (() => {
                    // T0744 / BUG-181: each R row is its turn's share of the CLI's running total
                    const { total: apiTotal, hasApiCost } = cacheHistoryApiTotal(hist)
                    return (
                      <div className="claude-cache-history-total" style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderTop: '1px solid #444', fontWeight: 600 }}>
                        <span style={{ flex: 1, color: '#bbb' }}>Total</span>
                        <span style={{ width: 64, textAlign: 'right', color: hasAnyCost ? '#eee' : '#666' }}>{hasAnyCost ? `$${grandTotal.toFixed(4)}` : '—'}</span>
                        <span style={{ width: 64, textAlign: 'right', color: hasApiCost ? '#50fa7b' : '#666' }}>{hasApiCost ? `$${apiTotal.toFixed(4)}` : '—'}</span>
                        <span style={{ width: 110 }} />
                      </div>
                    )
                  })()}
                  {hist.length === 0 && <div style={{ color: '#666', padding: '8px 0' }}>No readings yet.</div>}
                </div>
                <div style={{ fontSize: 12, color: '#e05252', marginTop: 8, lineHeight: 1.5 }}>
                  ⚠ Experimental: cost is estimated from built-in pricing table. Result (R) rows include sub-agent costs and per-model token breakdown — use these as more accurate estimates. The real $ column shows exact API billing (costUSD). R rows are the turn's share of the session's running totals (calls between turns, such as prompt suggestions, count toward the next turn); R* includes the earlier turns of a resumed session. Verify independently.
                </div>
              </div>
            </div>
          </ModalOverlay>
        )
      })()}

      {/* Cache Entry Turn Detail Modal */}
      {cacheEntryModal !== null && (() => {
        const hist = cacheHistoryRef.current
        const entry = hist[cacheEntryModal]
        if (!entry) return null
        let startIdx = 0
        let endIdx = allMessages.length
        if (entry.turnStartMsgId) {
          const turnStart = allMessages.findIndex(m => m.id === entry.turnStartMsgId)
          if (turnStart >= 0) {
            startIdx = turnStart
            for (let k = turnStart + 1; k < allMessages.length; k++) {
              const msg = allMessages[k]
              if (!isToolCall(msg) && msg.role === 'user') { endIdx = k; break }
            }
          }
        } else if (entry.messageCount !== undefined) {
          endIdx = entry.messageCount
          for (let j = cacheEntryModal - 1; j >= 0; j--) {
            if (hist[j].isResult && hist[j].messageCount !== undefined) {
              startIdx = hist[j].messageCount!
              break
            }
          }
        }
        const turnMsgs = allMessages.slice(startIdx, endIdx).filter(m => !('parentToolUseId' in m && m.parentToolUseId))
        const callNum = hist.slice(0, cacheEntryModal + 1).filter(h => !h.isResult).length
        const fmtTokens = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
        return (
          <ModalOverlay className="claude-plan-overlay" onEscape={() => setCacheEntryModal(null)}>
            <div className="claude-plan-modal claude-subagent-modal" onClick={e => e.stopPropagation()}>
              <div className="claude-plan-modal-header">
                <span className="claude-tool-name" style={{ marginRight: 4 }}>Turn {callNum}</span>
                <span className="claude-tool-badge" style={{ marginRight: 6 }}>{entry.calls} calls</span>
                <span className="claude-plan-modal-title" style={{ fontSize: 12, color: '#999' }}>
                  {entry.pct}% cache · {fmtTokens(entry.totalInput)} input · {fmtTokens(entry.outputTokens || 0)} output
                </span>
                <span className="claude-subagent-meta">
                  {turnMsgs.length} messages
                  {entry.timestamp ? ` · ${new Date(entry.timestamp).toLocaleTimeString()}` : ''}
                </span>
                <button className="claude-plan-modal-close" aria-label={t('common.close')} onClick={() => setCacheEntryModal(null)}>&times;</button>
              </div>
              <div className="claude-subagent-body">
                <div className="claude-messages claude-timeline">
                  {turnMsgs.length === 0 ? (
                    <div style={{ color: '#666', padding: '16px', textAlign: 'center' }}>
                      No messages captured for this turn (messages may have been archived).
                    </div>
                  ) : turnMsgs.map((item, i) => renderMessage(item, i))}
                </div>
              </div>
            </div>
          </ModalOverlay>
        )
      })()}

      {/* Subagent Modal */}
      {taskModal && (() => {
        const existingMsgs = subagentMessagesRef.current.get(taskModal.taskId) || []
        const taskMsgs = existingMsgs
        const streamText = subagentStreamingText.get(taskModal.taskId) || ''
        const streamThink = subagentStreamingThinking.get(taskModal.taskId) || ''
        const parentTask = allMessages.find(m => isToolCall(m) && m.id === taskModal.taskId) as ClaudeToolCall | undefined
        const isRunning = parentTask?.status === 'running'
        // Force re-render dependency
        void taskModalTick

        return (
          <ModalOverlay className="claude-plan-overlay" onEscape={() => setTaskModal(null)}>
            <div className="claude-plan-modal claude-subagent-modal" onClick={e => e.stopPropagation()}>
              <div className="claude-plan-modal-header">
                {isRunning && <span className="claude-active-task-dot" />}
                <span className="claude-tool-name" style={{ marginRight: 4 }}>Task</span>
                {taskModal.subagentType && <span className="claude-tool-badge" style={{ marginRight: 6 }}>{taskModal.subagentType}</span>}
                <span className="claude-plan-modal-title">{taskModal.label}</span>
                <span className="claude-subagent-meta">
                  {taskMsgs.length} messages
                  {parentTask && parentTask.timestamp > 0 ? ` · ${formatElapsed(parentTask.timestamp)}` : ''}
                </span>
                <button className="claude-plan-modal-close" aria-label={t('common.close')} onClick={() => setTaskModal(null)}>&times;</button>
              </div>
              <div className="claude-subagent-body" ref={el => {
                if (!el) return
                const body = el
                // Auto-scroll to bottom when content updates
                const isNearBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 80
                if (isNearBottom) {
                  requestAnimationFrame(() => { body.scrollTop = body.scrollHeight })
                }
              }}>
                <div className="claude-messages claude-timeline">
                  {taskMsgs.map((item, i) => renderMessage(item, i))}
                  {isRunning && streamThink && (
                    <div className="tl-item">
                      <div className="tl-dot dot-thinking" />
                      <div className="tl-content">
                        <pre className="claude-thinking-block">{streamThink}</pre>
                      </div>
                    </div>
                  )}
                  {isRunning && streamText && (
                    <div className="tl-item">
                      <div className="tl-dot dot-running" />
                      <div className="tl-content">
                        <div className="claude-assistant-text"><LinkedText text={streamText} /></div>
                      </div>
                    </div>
                  )}
                  {isRunning && !streamText && !streamThink && taskMsgs.length === 0 && (
                    <div className="tl-item">
                      <div className="tl-dot dot-thinking" />
                      <div className="tl-content claude-thinking">
                        <span className="claude-thinking-text">{t('claude.thinking')}</span>
                        <span className="claude-thinking-dots"><span>.</span><span>.</span><span>.</span></span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </ModalOverlay>
        )
      })()}

      {/* Prompt History Modal */}
      {showPromptHistory && (() => {
        const userPrompts = allMessages
          .filter(m => !isToolCall(m) && (m as ClaudeMessage).role === 'user') as ClaudeMessage[]
        return (
          <ModalOverlay className="claude-plan-overlay" onEscape={() => setShowPromptHistory(false)}>
            <div className="claude-plan-modal claude-prompt-history-modal" onClick={e => e.stopPropagation()}>
              <div className="claude-plan-modal-header">
                <span className="claude-plan-modal-title">Prompt History ({userPrompts.length})</span>
                <button
                  className="claude-prompt-history-copy"
                  onClick={() => {
                    const text = userPrompts.map((m, i) => `--- Prompt ${i + 1} ---\n${m.content}`).join('\n\n')
                    navigator.clipboard.writeText(text)
                  }}
                  title={t('claude.copyAllPrompts')}
                >copy all</button>
                <button className="claude-plan-modal-close" aria-label={t('common.close')} onClick={() => setShowPromptHistory(false)}>&times;</button>
              </div>
              <div className="claude-prompt-history-list">
                {userPrompts.length === 0 ? (
                  <div className="claude-prompt-history-empty">No prompts yet</div>
                ) : userPrompts.map((m, i) => (
                  <div key={m.id} className="claude-prompt-history-item">
                    <div className="claude-prompt-history-header">
                      <span className="claude-prompt-history-index">#{i + 1}</span>
                      {m.timestamp > 0 && <span className="claude-prompt-history-time">{formatFullTimestamp(m.timestamp)}</span>}
                      <button
                        className="claude-prompt-history-copy-one"
                        onClick={() => navigator.clipboard.writeText(m.content)}
                        title={t('claude.copyThisPrompt')}
                      >copy</button>
                    </div>
                    <pre className="claude-prompt-history-content">{m.content}</pre>
                  </div>
                ))}
              </div>
            </div>
          </ModalOverlay>
        )
      })()}

      {/* Status line — always visible, visually attached to input-area when present */}
      {(() => {
        const fmtRemaining = (d: Date) => {
          const ms = d.getTime() - Date.now()
          if (ms <= 0) return '0m'
          const h = Math.floor(ms / 3600000)
          const m = Math.floor((ms % 3600000) / 60000)
          return h > 24 ? `${Math.floor(h / 24)}d${h % 24}h` : h > 0 ? `${h}h${m}m` : `${m}m`
        }

        const renderers: Record<string, () => React.ReactNode | null> = {
          sessionId: () => (
            <span key="sessionId" className="claude-statusline-item claude-statusline-clickable"
              onClick={async () => {
                setResumeLoading(true); setShowResumeList(true)
                try { setResumeSessions((await window.electronAPI.claude.listSessions(cwd) as SessionSummary[] | null) || []) }
                catch { setResumeSessions([]) }
                finally { setResumeLoading(false) }
              }}
              title={sessionMeta?.sdkSessionId
                ? `SDK Session: ${sessionMeta.sdkSessionId}\nPanel: ${sessionId}\nClick to resume`
                : `Panel: ${sessionId}\nClick to resume`}
            >
              {sessionMeta?.sdkSessionId ? sessionMeta.sdkSessionId.slice(0, 8) : sessionId.slice(0, 8)}
            </span>
          ),
          gitBranch: () => !gitBranch ? null : (
            <span key="gitBranch" className="claude-statusline-item">[{gitBranch}]</span>
          ),
          tokens: () => !sessionMeta ? null : (
            <span key="tokens" className="claude-statusline-item claude-statusline-clickable" title={`in: ${sessionMeta.inputTokens.toLocaleString()} / out: ${sessionMeta.outputTokens.toLocaleString()}\nclick to show context breakdown`}
              onClick={() => { window.electronAPI.claude.getContextUsage(sessionId).then(u => { if (u) setContextUsagePopup(u) }).catch(() => {}) }}>
              {(sessionMeta.inputTokens + sessionMeta.outputTokens).toLocaleString()} tok
            </span>
          ),
          turns: () => !sessionMeta || sessionMeta.numTurns <= 0 ? null : (
            <span key="turns" className="claude-statusline-item">{sessionMeta.numTurns} turns</span>
          ),
          duration: () => !sessionMeta || sessionMeta.durationMs <= 0 ? null : (
            <span key="duration" className="claude-statusline-item" title="Total session duration (sum of all requests)">{(sessionMeta.durationMs / 1000).toFixed(1)}s</span>
          ),
          lastReqDuration: () => {
            if (!sessionMeta || !sessionMeta.lastRequestDurationMs) return null
            const sec = sessionMeta.lastRequestDurationMs / 1000
            return <span key="lastReqDuration" className="claude-statusline-item" title="Last request/response duration">last {sec >= 60 ? `${Math.floor(sec / 60)}m${Math.round(sec % 60)}s` : `${sec.toFixed(1)}s`}</span>
          },
          contextPct: () => {
            if (!sessionMeta || sessionMeta.contextWindow <= 0) return null
            const ctxTokens = sessionMeta.contextTokens || (sessionMeta.inputTokens + sessionMeta.outputTokens)
            const pct = Math.round((ctxTokens / sessionMeta.contextWindow) * 100)
            const ctxColor = pct >= 80 ? '#e05252' : pct >= 50 ? '#e6a700' : '#89ca78'
            const capLabel = sessionMeta.contextWindow >= 1_000_000 ? `(${(sessionMeta.contextWindow / 1_000_000).toFixed(sessionMeta.contextWindow % 1_000_000 === 0 ? 0 : 1)}M)` : `(${Math.round(sessionMeta.contextWindow / 1000)}k)`
            return (
              <span key="contextPct" className="claude-statusline-item claude-statusline-clickable" style={{ color: ctxColor }} title={`context: ${ctxTokens.toLocaleString()} / ${sessionMeta.contextWindow.toLocaleString()} tokens\ntotal: ${(sessionMeta.inputTokens + sessionMeta.outputTokens).toLocaleString()} tok\nclick to show context breakdown`}
                onClick={() => { window.electronAPI.claude.getContextUsage(sessionId).then(u => { if (u) setContextUsagePopup(u) }).catch(() => {}) }}>
                ctx {pct}%{capLabel}
              </span>
            )
          },
          cost: () => !sessionMeta || sessionMeta.totalCost <= 0 ? null : (
            <span key="cost" className="claude-statusline-item">${sessionMeta.totalCost.toFixed(4)}</span>
          ),
          workspace: () => {
            const ws = workspaceId ? workspaceStore.getState().workspaces.find(w => w.id === workspaceId) : null
            return ws ? <span key="workspace" className="claude-statusline-item">{ws.alias || ws.name}</span> : null
          },
          usage5h: () => {
            const rl = rateLimits['five_hour']
            const cached = statuslineExtras.rateLimits?.five_hour
            const pct = rl?.utilization != null ? Math.round(rl.utilization * 100) : cached ? Math.round(cached.used_percentage) : null
            if (pct == null) return null
            const color = pct >= 80 ? '#e05252' : pct >= 50 ? '#e6a700' : '#89ca78'
            return <span key="usage5h" className="claude-statusline-item" style={{ color }} title={`5h usage: ${pct}%`}>5h:{pct}%</span>
          },
          usage5hReset: () => {
            const rl = rateLimits['five_hour']
            const cached = statuslineExtras.rateLimits?.five_hour
            const resetsAt = rl?.resetsAt ?? (cached ? cached.resets_at * 1000 : null)
            if (resetsAt == null) return null
            return <span key="usage5hReset" className="claude-statusline-item" title="5h rate limit resets at">↻{fmtRemaining(new Date(resetsAt))}</span>
          },
          usage7d: () => {
            const rl = rateLimits['seven_day']
            const cached = statuslineExtras.rateLimits?.seven_day
            const pct = rl?.utilization != null ? Math.round(rl.utilization * 100) : cached ? Math.round(cached.used_percentage) : null
            if (pct == null) return null
            const color = pct >= 80 ? '#e05252' : pct >= 50 ? '#e6a700' : '#89ca78'
            return <span key="usage7d" className="claude-statusline-item" style={{ color }} title={`7d usage: ${pct}%`}>7d:{pct}%</span>
          },
          usage7dReset: () => {
            const rl = rateLimits['seven_day']
            const cached = statuslineExtras.rateLimits?.seven_day
            const resetsAt = rl?.resetsAt ?? (cached ? cached.resets_at * 1000 : null)
            if (resetsAt == null) return null
            return <span key="usage7dReset" className="claude-statusline-item" title="7d rate limit resets at">↻{fmtRemaining(new Date(resetsAt))}</span>
          },
          maxOut: () => !sessionMeta || !sessionMeta.maxOutputTokens ? null : (
            <span key="maxOut" className="claude-statusline-item" title={`Max output: ${sessionMeta.maxOutputTokens.toLocaleString()} tokens`}>
              maxOut:{(sessionMeta.maxOutputTokens / 1000).toFixed(0)}k
            </span>
          ),
          cacheEff: () => {
            if (!sessionMeta || sessionMeta.inputTokens <= 0) return null
            const cacheRead = sessionMeta.cacheReadTokens || 0
            const totalInput = sessionMeta.inputTokens
            const currentPct = Math.round((cacheRead / totalInput) * 100)
            // Color is determined by the lowest reading >= 50k in last 20
            const hist = cacheHistoryRef.current
            const significant = hist.filter(h => h.totalInput >= 50000)
            const lowest = significant.length > 0
              ? significant.reduce((min, h) => h.pct < min.pct ? h : min, significant[0])
              : null
            const colorPct = lowest ? lowest.pct : currentPct
            const color = colorPct >= 70 ? '#89ca78' : colorPct >= 40 ? '#e6a700' : '#e05252'
            const belowCount = significant.filter(h => h.pct < 50).length
            const lowestTip = lowest ? `\nlowest: ${lowest.pct}% (read:${lowest.cacheRead.toLocaleString()} write:${lowest.cacheCreate.toLocaleString()})` : ''
            const belowTip = significant.length > 0 ? `\n<50%: ${belowCount}/${significant.length}` : ''
            return (
              <span key="cacheEff" className="claude-statusline-item claude-statusline-clickable" style={{ color }}
                title={`current: ${currentPct}% (read:${cacheRead.toLocaleString()} write:${(sessionMeta.cacheCreationTokens || 0).toLocaleString()})${lowestTip}${belowTip}\nclick for history`}
                onClick={() => setShowCacheHistory(true)}>
                cache:{currentPct}%
              </span>
            )
          },
          prompts: () => (
            <span key="prompts" className="claude-statusline-item claude-statusline-clickable"
              onClick={() => setShowPromptHistory(true)} title={t('claude.viewPromptHistory')}>{t('claude.prompts')}</span>
          ),
          accountLabel: () => {
            const label = statuslineExtras.accountLabel
            window.electronAPI?.debug?.log?.(`[statusline-render] accountLabel="${label}" planLabel="${statuslineExtras.planLabel}"`)
            if (!label) return null
            const plan = statuslineExtras.planLabel
            return <span key="accountLabel" className="claude-statusline-item" title={accountInfo?.email || ''}>{label}{plan ? ` - ${plan}` : ''}</span>
          },
          memsync: () => {
            const ms = statuslineExtras.memsync
            if (!ms || (!ms.status && ms.queueSize === 0)) return null
            const ageStr = ms.age ? ` ${ms.age}` : ''
            if (ms.status === 'ok' && ms.queueSize === 0) {
              return <span key="memsync" className="claude-statusline-item" style={{ color: '#89ca78' }}>[sync✓{ageStr}]</span>
            } else if (ms.status === 'offline') {
              return <span key="memsync" className="claude-statusline-item" style={{ color: '#e6a700' }}>[offline q:{ms.queueSize}{ageStr}]</span>
            } else if (ms.queueSize > 0) {
              return <span key="memsync" className="claude-statusline-item" style={{ color: '#e6a700' }}>[queue:{ms.queueSize}{ageStr}]</span>
            }
            return <span key="memsync" className="claude-statusline-item" style={{ opacity: 0.6 }}>[{ms.status}{ageStr}]</span>
          },
        }

        const renderZone = (align: 'left' | 'center' | 'right') => {
          const items = statuslineConfig.filter(c => c.visible && (c.align || 'left') === align)
          const nodes: React.ReactNode[] = []
          for (const item of items) {
            let node = renderers[item.id]?.()
            if (!node) continue
            // Apply color directly on the element via cloneElement to override class-based colors
            if (item.color && isValidElement(node)) {
              node = cloneElement(node, { style: { ...(node.props.style || {}), color: item.color } })
            }
            nodes.push(node)
            if (item.separatorAfter) nodes.push(<span key={`sep-${item.id}`} className="claude-statusline-sep">&middot;</span>)
          }
          return nodes
        }

        const hasCenter = statuslineConfig.some(c => c.visible && c.align === 'center')
        const hasRight = statuslineConfig.some(c => c.visible && c.align === 'right')

        return (
          <div className={`claude-statusline-bar${!pendingPermission && !pendingQuestion && !showResumeList && !showModelList ? ' attached' : ''}`}>
            <div className="claude-statusline">
              <div className="claude-statusline-left">{renderZone('left')}</div>
              {hasCenter && <div className="claude-statusline-center">{renderZone('center')}</div>}
              {hasRight && <div className="claude-statusline-right">{renderZone('right')}</div>}
            </div>
          </div>
        )
      })()}
    </div>
  )
}
