/**
 * Worker alerts (src/lib/worker-alerts.ts):
 *   - settings: malformed / absent → everything off; volume clamped
 *   - A: a Worker tab entering "waits for its Tower / the user's answer" (not permission), once
 *   - B.1: a report to a non-yolo Tower; B.2: a report to a yolo Tower fires when the Tower's next
 *     turn that started after it ends — not the turn already running, not after the arm expired
 *   - the same kind within the coalesce window is one alert
 *   - C towerReply: a Tower tab's turn end (not the one that fires B.2); which tabs count as Towers
 */
import { describe, expect, test } from 'vitest'
import {
  WORKER_ALERT_ARM_TTL_MS,
  WORKER_ALERT_COALESCE_MS,
  WorkerAlertTracker,
  hasWorkerAlertSound,
  isWorkerAlertConfigActive,
  isWorkerWaitingAttention,
  normalizeWorkerAlertSettings,
} from '../worker-alerts'
import type { TerminalAttentionEvent } from '../terminal-attention'

const W1 = { id: 'w1', towerTerminalId: 'tower', workorder: 'T0001' }
const W2 = { id: 'w2', towerTerminalId: 'tower', workorder: 'T0002' }
const TOWER = { id: 'tower' }

const kinds = (r: { alerts: { kind: string }[] }) => r.alerts.map(a => a.kind)
const att = (id: string, over: Partial<TerminalAttentionEvent> = {}): TerminalAttentionEvent => ({ id, pendingQuestions: 0, ...over })

function tracker() {
  let now = 1_000_000
  const t = new WorkerAlertTracker({ now: () => now })
  return { t, advance: (ms: number) => { now += ms } }
}

describe('normalizeWorkerAlertSettings', () => {
  test('absent or malformed → all off, default volume', () => {
    for (const raw of [undefined, null, 42, 'x', {}, { question: 'x', complete: [] }]) {
      expect(normalizeWorkerAlertSettings(raw)).toEqual({
        question: { sound: 'off', volume: 70, systemNotification: false },
        complete: { sound: 'off', volume: 70, systemNotification: false },
        towerReply: { sound: 'off', volume: 70, systemNotification: false },
        alsoWhenFocused: false,
      })
    }
  })

  test('keeps valid values, clamps volume, drops an unknown sound / empty path', () => {
    const s = normalizeWorkerAlertSettings({
      question: { sound: 'custom', customSoundPath: 'C:\\a.wav', volume: 150, systemNotification: true },
      complete: { sound: 'beep', customSoundPath: '  ', volume: -3 },
      towerReply: { sound: 'ding', volume: 55 },
      alsoWhenFocused: true,
    })
    expect(s.towerReply).toEqual({ sound: 'ding', volume: 55, systemNotification: false })
    expect(s.question).toEqual({ sound: 'custom', customSoundPath: 'C:\\a.wav', volume: 100, systemNotification: true })
    expect(s.complete).toEqual({ sound: 'off', volume: 0, systemNotification: false })
    expect(s.alsoWhenFocused).toBe(true)
  })

  test('custom without a file plays nothing', () => {
    expect(hasWorkerAlertSound({ sound: 'custom', volume: 50, systemNotification: false })).toBe(false)
    expect(isWorkerAlertConfigActive({ sound: 'custom', volume: 50, systemNotification: false })).toBe(false)
    expect(isWorkerAlertConfigActive({ sound: 'off', volume: 50, systemNotification: true })).toBe(true)
    expect(hasWorkerAlertSound({ sound: 'chime', volume: 50, systemNotification: false })).toBe(true)
  })
})

describe('A: Worker waits', () => {
  test('waiting = tower / pending questions / hook question, elicitation, input — not permission', () => {
    expect(isWorkerWaitingAttention(att('w', { blockedReason: 'tower' }))).toBe(true)
    expect(isWorkerWaitingAttention(att('w', { pendingQuestions: 1 }))).toBe(true)
    for (const r of ['question', 'elicitation', 'input'] as const) expect(isWorkerWaitingAttention(att('w', { blockedReason: r }))).toBe(true)
    expect(isWorkerWaitingAttention(att('w', { blockedReason: 'permission' }))).toBe(false)
    expect(isWorkerWaitingAttention(att('w', { busy: true }))).toBe(false)
    expect(isWorkerWaitingAttention(null)).toBe(false)
  })

  test('fires on entering, not while staying, again after it ended', () => {
    const { t, advance } = tracker()
    expect(t.onAttention(att('w1', { blockedReason: 'question' }), W1).alerts).toEqual([
      { kind: 'question', tabId: 'w1', towerId: 'tower', workorders: ['T0001'] },
    ])
    advance(WORKER_ALERT_COALESCE_MS)
    expect(t.onAttention(att('w1', { blockedReason: 'tower', pendingQuestions: 1 }), W1).alerts).toEqual([])
    expect(t.onAttention(att('w1'), W1).alerts).toEqual([])
    expect(t.onAttention(att('w1', { pendingQuestions: 1 }), W1).alerts).toHaveLength(1)
  })

  test('permission → question fires; a non-Worker tab never does', () => {
    const { t } = tracker()
    expect(t.onAttention(att('w1', { blockedReason: 'permission' }), W1).alerts).toEqual([])
    expect(t.onAttention(att('w1', { blockedReason: 'question' }), W1).alerts).toHaveLength(1)
    expect(t.onAttention(att('x', { blockedReason: 'question' }), { id: 'x' }).alerts).toEqual([])
    expect(t.onAttention(att('y', { blockedReason: 'question' }), undefined).alerts).toEqual([])
  })

  test('old CT `T#### 提問` notify fires; structured `--ask` notify leaves it to the attention change', () => {
    const { t, advance } = tracker()
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 提問', source: 'T0001' }, [W1]).alerts).toEqual([
      { kind: 'question', tabId: 'w1', towerId: 'tower', workorders: ['T0001'] },
    ])
    advance(WORKER_ALERT_COALESCE_MS)
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 提問', source: 'T0001', questionId: 'q-1-2' }, [W1]).alerts).toEqual([])
  })
})

describe('B: complete', () => {
  test('B.1: a report to a non-yolo Tower fires at once; no Worker tab here → nothing', () => {
    const { t } = tracker()
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, []).alerts).toEqual([])
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])).toEqual({
      alerts: [{ kind: 'complete', mode: 'ask', tabId: 'w1', towerId: 'tower', workorders: ['T0001'] }],
      armed: false,
    })
  })

  test('B.2: fires when the Tower turn that started after the report ends', () => {
    const { t } = tracker()
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001', towerYolo: true }, [W1])).toEqual({ alerts: [], armed: true })
    expect(t.onAttention(att('tower', { busy: true }), TOWER).alerts).toEqual([])
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([
      { kind: 'complete', mode: 'yolo', tabId: 'tower', towerId: 'tower', workorders: ['T0001'] },
    ])
    // disarmed: the next turn is not a completion (the report made it a known Tower: C towerReply)
    expect(t.onAttention(att('tower', { busy: true }), TOWER).alerts).toEqual([])
    expect(kinds(t.onAttention(att('tower'), TOWER))).toEqual(['towerReply'])
  })

  test('B.2: the turn already running when the report came does not count', () => {
    const { t } = tracker()
    t.onAttention(att('tower', { busy: true }), TOWER)
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001', towerYolo: true }, [W1])
    expect(kinds(t.onAttention(att('tower'), TOWER))).toEqual(['towerReply'])
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts.map(a => a.mode)).toEqual(['yolo'])
  })

  test('B.2: reports before the turn are one alert with every work order', () => {
    const { t } = tracker()
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001', towerYolo: true }, [W1])
    t.onNotify({ targetId: 'tower', message: 'T0002 完成', source: 'T0002', towerYolo: true }, [W2])
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([
      { kind: 'complete', mode: 'yolo', tabId: 'tower', towerId: 'tower', workorders: ['T0001', 'T0002'] },
    ])
  })

  test('B.2: the arm expires; the Tower exiting drops it', () => {
    const { t, advance } = tracker()
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001', towerYolo: true }, [W1])
    advance(WORKER_ALERT_ARM_TTL_MS)
    const started = t.onAttention(att('tower', { busy: true }), TOWER)
    expect(started.expired).toEqual(['tower'])
    expect(kinds(t.onAttention(att('tower'), TOWER))).toEqual(['towerReply'])

    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001', towerYolo: true }, [W1])
    t.onExit('tower')
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([])
  })

  test('the same kind within the coalesce window is one alert; other kinds are not held back', () => {
    const { t, advance } = tracker()
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1]).alerts).toHaveLength(1)
    expect(t.onNotify({ targetId: 'tower', message: 'T0002 完成', source: 'T0002' }, [W2]).alerts).toHaveLength(0)
    expect(t.onAttention(att('w1', { blockedReason: 'question' }), W1).alerts).toHaveLength(1)
    advance(WORKER_ALERT_COALESCE_MS)
    expect(t.onNotify({ targetId: 'tower', message: 'T0002 完成', source: 'T0002' }, [W2]).alerts).toHaveLength(1)
  })
})

describe('C: towerReply', () => {
  const TOWER_TAB = { id: 'tower', tower: true }
  const REPLY = { kind: 'towerReply', tabId: 'tower', towerId: 'tower', workorders: [] }

  test('a Tower tab fires when a turn ends, not when it starts; a non-Tower tab never does', () => {
    const { t, advance } = tracker()
    expect(t.onAttention(att('tower', { busy: true }), TOWER_TAB).alerts).toEqual([])
    expect(t.onAttention(att('tower'), TOWER_TAB).alerts).toEqual([REPLY])
    // staying idle / blocked is not another turn end
    expect(t.onAttention(att('tower', { blockedReason: 'permission' }), TOWER_TAB).alerts).toEqual([])
    advance(WORKER_ALERT_COALESCE_MS)
    t.onAttention(att('tower', { busy: true }), TOWER_TAB)
    expect(t.onAttention(att('tower'), TOWER_TAB).alerts).toEqual([REPLY])

    t.onAttention(att('shell', { busy: true }), { id: 'shell' })
    expect(t.onAttention(att('shell'), { id: 'shell' }).alerts).toEqual([])
    // a Worker reporting back is not a Tower
    t.onAttention(att('w1', { busy: true }), W1)
    expect(t.onAttention(att('w1'), W1).alerts).toEqual([])
    // not a tab in this window → nothing
    t.onAttention(att('tower', { busy: true }), undefined)
    expect(t.onAttention(att('tower'), undefined).alerts).toEqual([])
  })

  test('a tab becomes a Tower by role-changed or by being a Worker notify target; exit forgets it', () => {
    const { t, advance } = tracker()
    t.markTower('tower')
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([REPLY])

    t.onExit('tower')
    advance(WORKER_ALERT_COALESCE_MS)
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([])

    advance(WORKER_ALERT_COALESCE_MS)
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])
    advance(WORKER_ALERT_COALESCE_MS)
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([REPLY])
  })

  test('the turn end that fires B.2 (yolo verified) is not also a towerReply; the next one is', () => {
    const { t, advance } = tracker()
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001', towerYolo: true }, [W1])
    t.onAttention(att('tower', { busy: true }), TOWER_TAB)
    expect(t.onAttention(att('tower'), TOWER_TAB).alerts.map(a => a.kind)).toEqual(['complete'])
    advance(WORKER_ALERT_COALESCE_MS)
    t.onAttention(att('tower', { busy: true }), TOWER_TAB)
    expect(t.onAttention(att('tower'), TOWER_TAB).alerts).toEqual([REPLY])
  })

  test('the turn already running when a yolo report arrives ends as a towerReply (B.2 waits for the next)', () => {
    const { t } = tracker()
    t.onAttention(att('tower', { busy: true }), TOWER_TAB)
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001', towerYolo: true }, [W1])
    expect(t.onAttention(att('tower'), TOWER_TAB).alerts).toEqual([REPLY])
  })
})
