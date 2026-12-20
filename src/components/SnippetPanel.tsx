import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { ModalOverlay } from './common/ModalOverlay'
import { ApiCreditBadge } from './ApiCreditBadge'
import { isLocalBatWindow } from '../lib/agy-plugin-install'
import { isInteractiveClaudeSnippet, SNIPPET_API_TAB_EVENT, type SnippetApiTabRequest } from '../lib/credit-mode'

// Snippet interface (matches backend)
type SnippetFormat = 'plaintext' | 'markdown'
// PLAN-078 W3 / T1154: 'api-tab' = run in a new API credit tab
type SnippetAction = 'clipboard' | 'terminal' | 'agent' | 'edit' | 'api-tab'

/**
 * What double-click does for a snippet whose action is `action`: none (an old snippet) → paste to the terminal,
 * a known action → that action, anything else → the editor (🔴 this fallback is what an older BAT does with
 * 'api-tab', so it never sends such a snippet anywhere; pinned by src/components/__tests__/snippet-api-tab.test.tsx).
 */
export function snippetDoubleClickAction(action: unknown): SnippetAction {
    const value = action || 'terminal'
    return value === 'clipboard' || value === 'terminal' || value === 'agent' || value === 'api-tab' ? value : 'edit'
}

/**
 * PLAN-078 W3 / T1154: asks the workspace view of `workspaceId` (this window) to open a new API credit tab and run
 * `content` in it (`SNIPPET_API_TAB_EVENT`). The panel itself never writes to a PTY for an 'api-tab' snippet.
 */
export function requestSnippetApiTab(workspaceId: string, content: string): void {
    const detail: SnippetApiTabRequest = { workspaceId, content }
    window.dispatchEvent(new CustomEvent(SNIPPET_API_TAB_EVENT, { detail }))
}

interface Snippet {
    id: number
    title: string
    content: string
    format: SnippetFormat
    action: SnippetAction
    category?: string
    tags?: string
    workspaceId?: string
    isFavorite: boolean
    createdAt: number
    updatedAt: number
}

interface SnippetSidebarProps {
    isVisible: boolean
    width?: number
    collapsed?: boolean
    workspaceId?: string
    onCollapse?: () => void
    onPasteToClipboard?: (content: string) => void
    onPasteToTerminal?: (content: string) => void
    onSendToAgent?: (content: string) => void
}

interface EditDialogProps {
    snippet: Snippet | null
    isNew: boolean
    workspaceId?: string
    /** PLAN-078 W3 / T1154: why an 'api-tab' snippet cannot run in this window (a remote window), shown under the action. */
    apiTabDisabledReason?: string
    onSave: (snippet: Partial<Snippet> & { title: string; content: string; format: SnippetFormat; action: SnippetAction; workspaceId?: string }) => void
    onClose: () => void
}

// Edit/Create Dialog Component
function EditDialog({ snippet, isNew, workspaceId, apiTabDisabledReason, onSave, onClose }: Readonly<EditDialogProps>) {
    const { t } = useTranslation()
    const [title, setTitle] = useState(snippet?.title || '')
    const [content, setContent] = useState(snippet?.content || '')
    const [format, setFormat] = useState<SnippetFormat>(snippet?.format || 'plaintext')
    const [action, setAction] = useState<SnippetAction>(snippet?.action || 'terminal')
    const [scopeToWorkspace, setScopeToWorkspace] = useState(!!snippet?.workspaceId)

    const handleSave = () => {
        if (!title.trim() || !content.trim()) return
        onSave({
            title: title.trim(),
            content: content.trim(),
            format,
            action,
            workspaceId: scopeToWorkspace && workspaceId ? workspaceId : undefined,
        })
        onClose()
    }

    return (
        <ModalOverlay className="snippet-edit-overlay" onEscape={onClose}>
            <div className="snippet-edit-dialog" onClick={e => e.stopPropagation()}>
                <div className="snippet-edit-header">
                    <h3>{isNew ? t('snippets.newSnippet') : t('snippets.editSnippet')}</h3>
                    <button className="close-btn" aria-label={t('common.close')} onClick={onClose}>×</button>
                </div>
                <div className="snippet-edit-body">
                    <div className="form-group">
                        <label>{t('snippets.titleLabel')}</label>
                        <input
                            type="text"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            placeholder={t('snippets.enterSnippetName')}
                            autoFocus
                        />
                    </div>
                    <div className="form-group">
                        <label>{t('snippets.format')}</label>
                        <select value={format} onChange={e => setFormat(e.target.value as SnippetFormat)}>
                            <option value="plaintext">{t('snippets.plaintext')}</option>
                            <option value="markdown">{t('snippets.markdown')}</option>
                        </select>
                    </div>
                    <div className="form-group">
                        <label>{t('snippets.doubleClick')}</label>
                        <select value={action} onChange={e => setAction(e.target.value as SnippetAction)}>
                            <option value="terminal">{t('snippets.pasteToTerminal')}</option>
                            <option value="agent">{t('snippets.sendToAgent')}</option>
                            <option value="clipboard">{t('snippets.copyToClipboard')}</option>
                            <option value="edit">{t('snippets.openEditor')}</option>
                            <option value="api-tab">{t('snippets.runInApiTab')}</option>
                        </select>
                        {action === 'api-tab' && (
                            <div className="snippet-edit-note" data-snippet-api-tab-note="help">{t('snippets.runInApiTabHint')}</div>
                        )}
                        {action === 'api-tab' && apiTabDisabledReason && (
                            <div className="snippet-edit-note warning" data-snippet-api-tab-note="disabled">{apiTabDisabledReason}</div>
                        )}
                        {action === 'api-tab' && isInteractiveClaudeSnippet(content) && (
                            <div className="snippet-edit-note warning" data-snippet-api-tab-note="interactive-claude">{t('snippets.apiTabInteractiveClaudeHint')}</div>
                        )}
                    </div>
                    {workspaceId && (
                        <div className="form-group form-group-inline">
                            <input
                                type="checkbox"
                                id="scope-workspace"
                                checked={scopeToWorkspace}
                                onChange={e => setScopeToWorkspace(e.target.checked)}
                            />
                            <label htmlFor="scope-workspace">{t('snippets.scopeToWorkspace')}</label>
                        </div>
                    )}
                    <div className="form-group">
                        <label>{t('snippets.content')}</label>
                        <textarea
                            value={content}
                            onChange={e => setContent(e.target.value)}
                            placeholder={t('snippets.enterSnippetContent')}
                            rows={12}
                        />
                    </div>
                </div>
                <div className="snippet-edit-footer">
                    <button className="btn-secondary" onClick={onClose}>{t('common.cancel')}</button>
                    <button
                        className="btn-primary"
                        onClick={handleSave}
                        disabled={!title.trim() || !content.trim()}
                    >
                        {t('common.save')}
                    </button>
                </div>
            </div>
        </ModalOverlay>
    )
}

type ScopeFilter = 'all' | 'global' | 'workspace'

export function SnippetSidebar({
    isVisible,
    width = 280,
    collapsed = false,
    workspaceId,
    onCollapse,
    onPasteToClipboard,
    onPasteToTerminal,
    onSendToAgent
}: Readonly<SnippetSidebarProps>) {
    const { t } = useTranslation()
    const [snippets, setSnippets] = useState<Snippet[]>([])
    const [searchQuery, setSearchQuery] = useState('')
    const [editingSnippet, setEditingSnippet] = useState<Snippet | null>(null)
    const [isCreating, setIsCreating] = useState(false)
    // Auto-execute: automatically press Enter after pasting to terminal
    const [autoExecute, setAutoExecute] = useState(true)
    // Scope filter
    const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all')
    // PLAN-078 W3 / T1154: an 'api-tab' snippet runs only in a local window (API credit tabs are local only, W2)
    const [localWindow, setLocalWindow] = useState<boolean | null>(null)
    useEffect(() => {
        let alive = true
        void isLocalBatWindow().then(local => { if (alive) setLocalWindow(local) })
        return () => { alive = false }
    }, [])
    const apiTabDisabledReason = localWindow === false ? t('apiCreditTab.disabledRemote') : undefined

    const loadSnippets = useCallback(async () => {
        try {
            let data: Snippet[]
            if (searchQuery) {
                data = (await window.electronAPI.snippet.search(searchQuery)) as Snippet[]
            } else {
                data = (await window.electronAPI.snippet.getByWorkspace(workspaceId)) as Snippet[]
            }
            // Apply scope filter
            if (scopeFilter === 'global') {
                data = data.filter(s => !s.workspaceId)
            } else if (scopeFilter === 'workspace' && workspaceId) {
                data = data.filter(s => s.workspaceId === workspaceId)
            }
            setSnippets(data)
        } catch (error) {
            console.error('Failed to load snippets:', error)
        }
    }, [searchQuery, workspaceId, scopeFilter])

    useEffect(() => {
        if (isVisible) {
            loadSnippets()
        }
    }, [isVisible, loadSnippets])

    const handleCreate = async (data: { title: string; content: string; format: SnippetFormat; action?: SnippetAction; workspaceId?: string }) => {
        try {
            await window.electronAPI.snippet.create(data)
            loadSnippets()
        } catch (error) {
            console.error('Failed to create snippet:', error)
        }
    }

    const handleUpdate = async (id: number, data: Partial<{ title: string; content: string; format: SnippetFormat; action: SnippetAction; workspaceId?: string }>) => {
        try {
            await window.electronAPI.snippet.update(id, data)
            loadSnippets()
        } catch (error) {
            console.error('Failed to update snippet:', error)
        }
    }

    const handleDelete = async (id: number) => {
        if (!confirm(t('snippets.deleteConfirm'))) return
        try {
            await window.electronAPI.snippet.delete(id)
            loadSnippets()
        } catch (error) {
            console.error('Failed to delete snippet:', error)
        }
    }

    const handleCopyToClipboard = (content: string) => {
        if (onPasteToClipboard) {
            onPasteToClipboard(content)
        } else {
            navigator.clipboard.writeText(content)
        }
    }

    const handlePasteToTerminal = (content: string) => {
        if (onPasteToTerminal) {
            // Add carriage return to auto-execute if enabled (use \r for terminal)
            const finalContent = autoExecute ? content + '\r' : content
            onPasteToTerminal(finalContent)
        }
    }

    const handleSendToAgent = (content: string) => {
        if (onSendToAgent) {
            onSendToAgent(content)
        }
    }

    const handleDoubleClick = (snippet: Snippet) => {
        const action = snippetDoubleClickAction(snippet.action)
        if (action === 'clipboard') {
            handleCopyToClipboard(snippet.content)
        } else if (action === 'terminal') {
            handlePasteToTerminal(snippet.content)
        } else if (action === 'agent') {
            handleSendToAgent(snippet.content)
        } else if (action === 'api-tab' && workspaceId) {
            // PLAN-078 W3 / T1154: a new API credit tab of this workspace (never the current tab; the workspace view
            // checks, toasts a refusal — a remote window included — and creates / sends nothing then)
            requestSnippetApiTab(workspaceId, snippet.content)
        } else {
            setEditingSnippet(snippet)
        }
    }

    const actionLabel = (action: SnippetAction): string =>
        action === 'terminal' ? t('snippets.pasteToTerminal')
        : action === 'agent' ? t('snippets.sendToAgent')
        : action === 'clipboard' ? t('snippets.copyToClipboard')
        : action === 'api-tab' ? t('snippets.runInApiTab')
        : t('snippets.openEditor')

    if (!isVisible) return null

    // Collapsed state - show icon bar
    if (collapsed) {
        return (
            <div
                className="collapsed-bar collapsed-bar-right"
                onClick={onCollapse}
                title={t('snippets.expandSnippets')}
            >
                <div className="collapsed-bar-icon">📝</div>
            </div>
        )
    }

    return (
        <>
            <aside className="snippet-sidebar" style={{ width: `${width}px`, minWidth: `${width}px` }}>
                <div className="snippet-sidebar-header">
                    <h3>📝 {t('snippets.title')}</h3>
                    <div className="snippet-header-actions">
                        <button className="snippet-add-btn" onClick={() => setIsCreating(true)} title={t('snippets.newSnippet')}>
                            +
                        </button>
                        {onCollapse && (
                            <button className="snippet-collapse-btn" onClick={onCollapse} title={t('terminal.collapsePanel')}>
                                »
                            </button>
                        )}
                    </div>
                </div>

                <div className="snippet-sidebar-search">
                    <input
                        type="text"
                        placeholder={t('snippets.searchSnippets')}
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                    />
                </div>

                {workspaceId && (
                    <div className="snippet-sidebar-scope">
                        <button
                            className={`snippet-scope-btn ${scopeFilter === 'all' ? 'active' : ''}`}
                            onClick={() => setScopeFilter('all')}
                        >
                            {t('snippets.scopeAll')}
                        </button>
                        <button
                            className={`snippet-scope-btn ${scopeFilter === 'global' ? 'active' : ''}`}
                            onClick={() => setScopeFilter('global')}
                        >
                            {t('snippets.scopeGlobal')}
                        </button>
                        <button
                            className={`snippet-scope-btn ${scopeFilter === 'workspace' ? 'active' : ''}`}
                            onClick={() => setScopeFilter('workspace')}
                        >
                            {t('snippets.scopeWorkspace')}
                        </button>
                    </div>
                )}

                <div className="snippet-sidebar-options">
                    <label>{t('snippets.autoExecute')}</label>
                    <input
                        type="checkbox"
                        checked={autoExecute}
                        onChange={e => setAutoExecute(e.target.checked)}
                        title={t('snippets.autoExecuteHint')}
                    />
                    <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                        {t('snippets.pressEnter')}
                    </span>
                </div>

                <div className="snippet-sidebar-list">
                    {snippets.length === 0 ? (
                        <div className="snippet-empty">
                            {searchQuery ? t('snippets.noMatchingSnippets') : t('snippets.noSnippetsYet')}
                        </div>
                    ) : (
                        snippets.map(snippet => {
                            const itemAction = snippetDoubleClickAction(snippet.action)
                            const apiTabDisabled = itemAction === 'api-tab' && !!apiTabDisabledReason
                            return (
                            <div
                                key={snippet.id}
                                className={`snippet-sidebar-item ${searchQuery ? 'search-match' : ''}${apiTabDisabled ? ' snippet-api-tab-disabled' : ''}`}
                                data-snippet-action={itemAction}
                                title={apiTabDisabled ? apiTabDisabledReason : undefined}
                                onDoubleClick={() => handleDoubleClick(snippet)}
                            >
                                <div className="snippet-item-main">
                                    <span className="snippet-item-title">{snippet.title}</span>
                                    <div className="snippet-item-badges">
                                        {snippet.workspaceId && (
                                            <span className="snippet-item-scope workspace" title={t('snippets.scopeWorkspace')}>W</span>
                                        )}
                                        <span className={`snippet-item-format ${snippet.format}`}>
                                            {snippet.format === 'markdown' ? t('snippets.md') : t('snippets.text')}
                                        </span>
                                        {itemAction === 'api-tab' ? (
                                            <span
                                                className="snippet-item-action-badge api-tab"
                                                title={t('snippets.doubleClick') + ': ' + actionLabel(itemAction) + (apiTabDisabledReason ? ` (${apiTabDisabledReason})` : '')}
                                            >
                                                <ApiCreditBadge />
                                            </span>
                                        ) : (
                                        <span
                                            className="snippet-item-action-badge"
                                            title={t('snippets.doubleClick') + ': ' + actionLabel(itemAction)}
                                        >
                                            {itemAction === 'terminal' ? '▶'
                                              : itemAction === 'agent' ? '✦'
                                              : itemAction === 'clipboard' ? '📋' : '✏'}
                                        </span>
                                        )}
                                    </div>
                                </div>
                                <div className="snippet-item-preview">
                                    {snippet.content.substring(0, 50)}
                                    {snippet.content.length > 50 ? '...' : ''}
                                </div>
                                <div className="snippet-item-actions">
                                    <button
                                        className="snippet-action-btn"
                                        onClick={() => handlePasteToTerminal(snippet.content)}
                                        title={t('snippets.pasteToTerminal')}
                                    >
                                        ▶️
                                    </button>
                                    <button
                                        className="snippet-action-btn"
                                        onClick={() => handleCopyToClipboard(snippet.content)}
                                        title={t('snippets.copyToClipboard')}
                                    >
                                        📋
                                    </button>
                                    <button
                                        className="snippet-action-btn"
                                        onClick={() => setEditingSnippet(snippet)}
                                        title={t('snippets.edit')}
                                    >
                                        ✏️
                                    </button>
                                    <button
                                        className="snippet-action-btn danger"
                                        onClick={() => handleDelete(snippet.id)}
                                        title={t('common.delete')}
                                    >
                                        🗑️
                                    </button>
                                </div>
                            </div>
                            )
                        })
                    )}
                </div>
            </aside>

            {/* Edit Dialog */}
            {(editingSnippet || isCreating) && (
                <EditDialog
                    snippet={editingSnippet}
                    isNew={isCreating}
                    workspaceId={workspaceId}
                    apiTabDisabledReason={apiTabDisabledReason}
                    onSave={async (data) => {
                        if (isCreating) {
                            await handleCreate(data)
                            setIsCreating(false)
                        } else if (editingSnippet) {
                            await handleUpdate(editingSnippet.id, data)
                            setEditingSnippet(null)
                        }
                    }}
                    onClose={() => {
                        setEditingSnippet(null)
                        setIsCreating(false)
                    }}
                />
            )}
        </>
    )
}
