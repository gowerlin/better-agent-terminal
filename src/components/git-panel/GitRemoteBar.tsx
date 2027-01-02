/**
 * T1212 (PLAN-081): the Git panel's fetch / pull / push bar — branch and upstream (↑ahead ↓behind), the three
 * buttons, the progress of the running one with "Cancel", and what to do when it fails (T1209 §7.2):
 * an explanation, git's own words (stderr, first 600 characters) and "Open in terminal" with the command
 * typed in (not run). Pull on divergent branches asks this once (merge / rebase / fast-forward only,
 * "remember" off by default); a branch without an upstream is published (`push -u`, the remote picked when
 * there are several); a detached HEAD has no push; a merge / rebase in progress offers "Abort".
 * docs/agent-guide/git-write-operations.md「fetch / pull / push」
 *
 * 🔴 No force push, no automatic fetch, no password box: secrets never pass through BAT (the host's git
 *    children get a refusing askpass and fail at once when they would ask).
 * Progress: the window polls `git:remote-progress` with the id it gave the operation (400 ms).
 * A host without the channels (a bat-server older than T1212: `No handler`) → one line saying so.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isWriteUnsupported } from './git-changes-model'
import {
  aheadBehindText, failureAction, failureHowToKey, failureTextKey, newGitOpId, remoteButtons, terminalCommandFor,
} from './git-remote-model'
import { openGitTerminal } from './openGitTerminal'
import type { GitPullMode, GitRemoteOp, GitRemoteOpResult, GitSyncState, GitWriteFailure } from './git-write-types'

export const GIT_PROGRESS_POLL_MS = 400

interface GitRemoteBarProps {
  /** The repository folder the panel shows (workspace folder or a worktree). */
  cwd: string
  /** The workspace folder (the new terminal tab goes into that workspace). */
  workspaceFolderPath: string
  /** After an operation changed the repository: reload the log, the status and the changes column. */
  onSynced: () => void
  /** Changes when something else (a commit) changed the repository: re-read the state. */
  refreshSignal?: number
}

interface Running {
  op: GitRemoteOp
  opId: string
}

interface Failed {
  op: GitRemoteOp
  failure: GitWriteFailure
  publishRemote?: string
}

type Support = 'checking' | 'ready' | 'unsupported'

export function GitRemoteBar({ cwd, workspaceFolderPath, onSynced, refreshSignal }: Readonly<GitRemoteBarProps>) {
  const { t } = useTranslation()
  const [support, setSupport] = useState<Support>('checking')
  const [state, setState] = useState<GitSyncState | null>(null)
  const [running, setRunning] = useState<Running | null>(null)
  const [progress, setProgress] = useState<{ phase: string | null; percent: number | null } | null>(null)
  const [failed, setFailed] = useState<Failed | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pullChoice, setPullChoice] = useState<{ mode: GitPullMode; remember: boolean } | null>(null)
  const [publishChoice, setPublishChoice] = useState<string | null>(null)
  const [terminalError, setTerminalError] = useState<string | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const readState = useCallback(async () => {
    try {
      const result = await window.electronAPI.git.getSyncState(cwd)
      if (!alive.current) return
      setSupport('ready')
      if (result.ok) {
        const { ok: _ok, ...next } = result
        setState(next)
      } else {
        setState(null)
      }
    } catch (err) {
      if (!alive.current) return
      if (isWriteUnsupported(err)) setSupport('unsupported')
      else { setSupport('ready'); setState(null) }
    }
  }, [cwd])

  useEffect(() => {
    setSupport('checking')
    setState(null)
    setFailed(null)
    setNotice(null)
    setPullChoice(null)
    setPublishChoice(null)
    void readState()
  }, [readState])

  useEffect(() => {
    if (refreshSignal !== undefined) void readState()
  }, [refreshSignal, readState])

  // Progress of the running operation (polled; the host keeps only the latest phase / percent).
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      void window.electronAPI.git.getRemoteProgress(running.opId).then(p => {
        if (alive.current && p.ok) setProgress({ phase: p.phase, percent: p.percent })
      }).catch(() => undefined)
    }, GIT_PROGRESS_POLL_MS)
    return () => clearInterval(timer)
  }, [running])

  const finish = useCallback((op: GitRemoteOp, result: GitRemoteOpResult, publishRemote?: string) => {
    if (result.ok) {
      if (result.state) setState(result.state)
      setNotice(t(`git.remote.done.${op}`))
    } else {
      if (result.state) setState(result.state)
      setFailed({ op, failure: result, ...(publishRemote ? { publishRemote } : {}) })
      if (failureAction(op, result) === 'choose-pull-mode') setPullChoice({ mode: 'merge', remember: false })
    }
    onSynced()
  }, [onSynced, t])

  const start = useCallback(async (op: GitRemoteOp, extra: { mode?: GitPullMode; remember?: boolean; publish?: string } = {}) => {
    const opId = newGitOpId()
    setRunning({ op, opId })
    setProgress(null)
    setFailed(null)
    setNotice(null)
    setTerminalError(null)
    setPullChoice(null)
    setPublishChoice(null)
    try {
      const git = window.electronAPI.git
      const result = op === 'fetch'
        ? await git.fetch(cwd, { opId })
        : op === 'pull'
          ? await git.pull(cwd, { opId, ...(extra.mode ? { mode: extra.mode } : {}), ...(extra.remember ? { remember: true } : {}) })
          : await git.push(cwd, { opId, ...(extra.publish ? { publish: { remote: extra.publish } } : {}) })
      if (!alive.current) return
      finish(op, result, extra.publish)
    } catch (err) {
      if (!alive.current) return
      if (isWriteUnsupported(err)) setSupport('unsupported')
      else setFailed({ op, failure: { ok: false, code: 'GIT_ERROR' } })
    } finally {
      if (alive.current) {
        setRunning(null)
        setProgress(null)
      }
    }
  }, [cwd, finish])

  const cancel = useCallback(() => {
    if (running) void window.electronAPI.git.cancelRemote(running.opId).catch(() => undefined)
  }, [running])

  const publish = useCallback(() => {
    if (!state) return
    if (state.remotes.length === 1) void start('push', { publish: state.remotes[0] })
    else setPublishChoice(state.remotes.includes('origin') ? 'origin' : state.remotes[0])
  }, [start, state])

  const abort = useCallback(async () => {
    if (!state?.inProgress) return
    setFailed(null)
    setNotice(null)
    try {
      const result = await window.electronAPI.git.abortOperation(cwd, state.inProgress)
      if (!alive.current) return
      if (result.ok) {
        const { ok: _ok, ...next } = result
        setState(next)
        setNotice(t('git.remote.done.abort'))
      } else {
        if (result.state) setState(result.state)
        setFailed({ op: 'pull', failure: result })
      }
    } catch {
      if (alive.current) setFailed({ op: 'pull', failure: { ok: false, code: 'GIT_ERROR' } })
    }
    onSynced()
  }, [cwd, onSynced, state, t])

  const openTerminal = useCallback(async (command: string) => {
    setTerminalError(null)
    try {
      const outcome = await openGitTerminal({ workspaceFolderPath, cwd, command })
      if (!outcome.opened && alive.current) setTerminalError(t('git.remote.terminalFailed'))
    } catch {
      if (alive.current) setTerminalError(t('git.remote.terminalFailed'))
    }
  }, [cwd, t, workspaceFolderPath])

  if (support === 'checking') return null
  if (support === 'unsupported') {
    return <div className="git-remote-bar git-remote-bar-note" role="note">{t('git.remote.unsupported')}</div>
  }

  const buttons = remoteButtons(state)
  const busy = running !== null
  const label = (op: GitRemoteOp) => t(`git.remote.${op}`)
  const progressText = running
    ? [t(`git.remote.running.${running.op}`), progress?.phase ?? '', progress?.percent !== null && progress?.percent !== undefined ? `${progress.percent}%` : '']
      .filter(Boolean).join(' ')
    : ''
  const failure = failed?.failure
  const command = failed && failure ? terminalCommandFor(failed.op, failure, failed.publishRemote, state?.branch) : null
  const action = failed && failure ? failureAction(failed.op, failure) : null
  const howTo = failure ? failureHowToKey(failure) : null

  return (
    <div className="git-remote-bar">
      <div className="git-remote-row">
        <span className="git-remote-branch" title={state?.upstream ? t('git.remote.upstreamHint', { upstream: state.upstream }) : undefined}>
          {state?.detached ? t('git.remote.detached') : state?.branch ?? '—'}
          {state?.upstream && <span className="git-remote-upstream"> → {state.upstream} {aheadBehindText(state)}</span>}
          {state && !state.detached && !state.upstream && state.remotes.length > 0 && <span className="git-remote-upstream"> · {t('git.remote.noUpstream')}</span>}
        </span>
        <div className="git-remote-actions">
          <button type="button" className="git-remote-btn" disabled={busy || !buttons.fetch.enabled}
            title={buttons.fetch.hintKey ? t(buttons.fetch.hintKey) : t('git.remote.fetchHint')} onClick={() => { void start('fetch') }}>
            {label('fetch')}
          </button>
          <button type="button" className="git-remote-btn" disabled={busy || !buttons.pull.enabled}
            title={buttons.pull.hintKey ? t(buttons.pull.hintKey) : t('git.remote.pullHint')} onClick={() => { void start('pull') }}>
            {label('pull')}
          </button>
          {buttons.push.publish ? (
            <button type="button" className="git-remote-btn" disabled={busy || !buttons.push.enabled}
              title={buttons.push.hintKey ? t(buttons.push.hintKey) : undefined} onClick={publish}>
              {t('git.remote.publish')}
            </button>
          ) : (
            <button type="button" className="git-remote-btn" disabled={busy || !buttons.push.enabled}
              title={buttons.push.hintKey ? t(buttons.push.hintKey) : t('git.remote.pushHint')} onClick={() => { void start('push') }}>
              {label('push')}
            </button>
          )}
        </div>
      </div>

      {state?.detached && <div className="git-remote-note" role="note">{t('git.remote.detachedHint')}</div>}

      {state?.inProgress && (
        <div className="git-remote-row git-remote-in-progress" role="note">
          <span className="git-remote-text">{t(`git.remote.inProgress.${state.inProgress}`)}</span>
          <button type="button" className="git-remote-btn" disabled={busy} onClick={() => { void abort() }}>
            {t(`git.remote.abort.${state.inProgress}`)}
          </button>
        </div>
      )}

      {running && (
        <div className="git-remote-row git-remote-progress" role="status">
          <span className="git-remote-text">{progressText}</span>
          <button type="button" className="git-remote-btn" onClick={cancel}>{t('git.remote.cancel')}</button>
        </div>
      )}

      {publishChoice !== null && state && (
        <div className="git-remote-row git-remote-choice">
          <label className="git-remote-text">
            {t('git.remote.publishTo')}{' '}
            <select value={publishChoice} onChange={e => setPublishChoice(e.target.value)} aria-label={t('git.remote.publishTo')}>
              {state.remotes.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <button type="button" className="git-remote-btn" onClick={() => { void start('push', { publish: publishChoice }) }}>{t('git.remote.publish')}</button>
          <button type="button" className="git-remote-btn" onClick={() => setPublishChoice(null)}>{t('common.cancel')}</button>
        </div>
      )}

      {pullChoice && (
        <div className="git-remote-choice" role="group" aria-label={t('git.remote.pullChoice')}>
          <div className="git-remote-text">{t('git.remote.pullChoice')}</div>
          <div className="git-remote-row">
            {(['merge', 'rebase', 'ff-only'] as const).map(mode => (
              <label key={mode} className="git-remote-radio">
                <input type="radio" name="git-pull-mode" checked={pullChoice.mode === mode}
                  onChange={() => setPullChoice({ mode, remember: mode === 'ff-only' ? false : pullChoice.remember })} />
                {t(`git.remote.pullMode.${mode}`)}
              </label>
            ))}
          </div>
          <div className="git-remote-row">
            <label className="git-remote-radio" title={t('git.remote.rememberHint')}>
              <input type="checkbox" checked={pullChoice.remember} disabled={pullChoice.mode === 'ff-only'}
                onChange={e => setPullChoice({ ...pullChoice, remember: e.target.checked })} />
              {t('git.remote.remember')}
            </label>
            <button type="button" className="git-remote-btn" onClick={() => { void start('pull', { mode: pullChoice.mode, remember: pullChoice.remember }) }}>
              {label('pull')}
            </button>
            <button type="button" className="git-remote-btn" onClick={() => setPullChoice(null)}>{t('common.cancel')}</button>
          </div>
        </div>
      )}

      {failed && failure && (
        <div className="git-remote-failure" role="alert">
          <div className="git-write-error">{t(failureTextKey(failure), { op: label(failed.op) })}</div>
          {howTo && <div className="git-remote-howto">{t(howTo)}</div>}
          <div className="git-remote-row">
            {action === 'pull' && <button type="button" className="git-remote-btn" onClick={() => { void start('pull') }}>{label('pull')}</button>}
            {action === 'publish' && <button type="button" className="git-remote-btn" onClick={publish}>{t('git.remote.publish')}</button>}
            {command && (
              <button type="button" className="git-remote-btn" title={t('git.remote.openInTerminalHint', { command })}
                onClick={() => { void openTerminal(command) }}>
                {t('git.remote.openInTerminal')}
              </button>
            )}
            {command && <code className="git-remote-command">{command}</code>}
          </div>
          {failure.detail && <pre className="git-remote-detail">{failure.detail}</pre>}
          {terminalError && <div className="git-write-error">{terminalError}</div>}
        </div>
      )}

      {notice && !failed && <div className="git-write-notice" role="status">{notice}</div>}
    </div>
  )
}
