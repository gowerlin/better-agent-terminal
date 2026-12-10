/**
 * BUG-272 / T1097 (U-178, D819): `blockedReason: 'trust'` (a claude tab at its folder trust prompt,
 * pushed by main's `ClaudeTrustPromptWatcher`) waits for the user like the hook reasons — thumbnail ⚠️,
 * workspace list / other workspaces (`waitingSummary`), a detached window's report, the faded ⚠️ — but it
 * is no hook reason: the Worker alerts (T1057) do not ring for it. Every waiting reason has its texts in
 * the three locales.
 */
import { describe, expect, it } from 'vitest'
import {
  ATTENTION_HOOK_REASONS,
  ATTENTION_WAITING_REASONS,
  isHookReason,
  isWaitingForUser,
  isWaitingReason,
  nextWaitMemory,
  sanitizeDetachedWaitingReport,
  waitingForUser,
  waitingSummary,
  workerAttention,
  type TerminalAttentionEvent,
} from '../terminal-attention'
import { isWorkerWaitingAttention } from '../worker-alerts'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'

const trust: TerminalAttentionEvent = { id: 'cl', blockedReason: 'trust', blockedSince: 1000, pendingQuestions: 0 }

describe('trust waits for the user (T1097)', () => {
  it('is a waiting reason, not a hook reason', () => {
    expect(ATTENTION_HOOK_REASONS).toEqual(['permission', 'question', 'elicitation', 'input'])
    expect(ATTENTION_WAITING_REASONS).toEqual(['permission', 'question', 'elicitation', 'input', 'trust'])
    expect(isWaitingReason('trust')).toBe(true)
    expect(isHookReason('trust')).toBe(false)
    expect(isWaitingReason('tower')).toBe(false)
  })

  it('waitingForUser / the Worker badge show it as ⚠️', () => {
    expect(waitingForUser(trust)).toEqual({ reason: 'trust', since: 1000 })
    expect(isWaitingForUser(trust)).toBe(true)
    expect(workerAttention({}, trust)).toEqual({ kind: 'blocked', reason: 'trust', since: 1000 })
  })

  it('the workspace list counts it in its own workspace, whichever workspace is active', () => {
    const terminals = [
      { id: 'cl', workspaceId: 'w2', title: 'Claude CLI' },
      { id: 'sh', workspaceId: 'w1', title: 'Terminal' },
    ]
    const workspaces = [{ id: 'w1', name: 'One' }, { id: 'w2', name: 'Two', alias: 'Second' }]
    const summary = waitingSummary(terminals, workspaces, id => (id === 'cl' ? trust : null))
    expect(summary.total).toBe(1)
    expect(summary.workspaces).toEqual([
      { workspaceId: 'w2', name: 'Second', tabs: [{ id: 'cl', title: 'Claude CLI', reason: 'trust', since: 1000 }], missed: [] },
    ])
  })

  it('a detached window\'s report keeps it', () => {
    const report = sanitizeDetachedWaitingReport({
      tabs: [{ id: 'cl', title: 'Claude CLI', reason: 'trust', since: 1000 }],
      missed: [{ id: 'old', title: 'Old', reason: 'trust', startedAt: 500 }],
    })
    expect(report?.tabs).toEqual([{ id: 'cl', title: 'Claude CLI', reason: 'trust', since: 1000 }])
    expect(report?.missed).toEqual([{ id: 'old', title: 'Old', reason: 'trust', startedAt: 500 }])
  })

  it('a wait that ended unseen leaves a faded ⚠️ (D203)', () => {
    const started = nextWaitMemory({ startedAt: null, missed: null }, null, trust, false, 2000)
    expect(started).toEqual({ startedAt: 2000, missed: null })
    expect(nextWaitMemory(started, trust, { id: 'cl', pendingQuestions: 0 }, false, 3000)).toEqual({ startedAt: null, missed: { reason: 'trust', startedAt: 2000 } })
  })

  it('the Worker alerts (T1057) do not ring for it (only questions do, not permission)', () => {
    expect(isWorkerWaitingAttention(trust)).toBe(false)
    expect(isWorkerWaitingAttention({ ...trust, blockedReason: 'question' })).toBe(true)
  })

  it('every waiting reason has its tooltip and inbox text in en / zh-TW / zh-CN', () => {
    for (const locale of [en, zhTW, zhCN]) {
      for (const reason of ATTENTION_WAITING_REASONS) {
        expect(typeof (locale.workerTabs.blockedTooltip as Record<string, string>)[reason]).toBe('string')
        expect(typeof (locale.inbox.worker.reason as Record<string, string>)[reason]).toBe('string')
      }
      expect(locale.workerTabs.blockedTooltip.trust).toContain('{{time}}')
      expect(locale.workerTabs.blockedTooltip.trust).toContain('claude')
    }
    expect(zhTW.workerTabs.blockedTooltip.trust).toBe('等待使用者：claude 在問是否信任這個資料夾，到該分頁選擇（{{time}} 起）')
  })
})
