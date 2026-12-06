/**
 * Worker alerts: src/lib/alert-sound.ts `runWorkerAlert` — what one alert does by its settings:
 * nothing when off, nothing while BAT is focused unless `alsoWhenFocused`, else the system
 * notification and / or the sound; logs carry ids only.
 */
import { describe, expect, test, vi } from 'vitest'
import { runWorkerAlert, type WorkerAlertRunDeps } from '../alert-sound'
import { normalizeWorkerAlertSettings, type WorkerAlert } from '../worker-alerts'

const ALERT: WorkerAlert = { kind: 'complete', mode: 'yolo', tabId: 'tower', towerId: 'tower', workorders: ['T0001'] }
const TEXT = { title: 'T0001', body: 'Tower' }

function deps(focused: boolean): WorkerAlertRunDeps & { logs: string[] } {
  const logs: string[] = []
  return {
    hasFocusedWindow: vi.fn(async () => focused),
    notify: vi.fn(async () => true),
    play: vi.fn(async () => {}),
    log: msg => { logs.push(msg) },
    logs,
  }
}

describe('runWorkerAlert', () => {
  test('off → nothing, not even the focus check', async () => {
    const d = deps(false)
    expect(await runWorkerAlert(ALERT, normalizeWorkerAlertSettings({}), TEXT, d)).toBe('off')
    expect(d.hasFocusedWindow).not.toHaveBeenCalled()
    expect(d.play).not.toHaveBeenCalled()
  })

  test('background → notification + sound of that kind only', async () => {
    const d = deps(false)
    const settings = normalizeWorkerAlertSettings({ complete: { sound: 'ding', systemNotification: true }, question: { sound: 'chime' } })
    expect(await runWorkerAlert(ALERT, settings, TEXT, d)).toBe('done')
    expect(d.notify).toHaveBeenCalledWith('T0001', 'Tower')
    expect(d.play).toHaveBeenCalledWith(settings.complete)
    expect(d.logs).toEqual(['[worker-alert] kind=complete mode=yolo tab=tower tower=tower workorders=T0001 sound=ding notify=true'])
  })

  test('focused → skipped unless alsoWhenFocused', async () => {
    const d = deps(true)
    expect(await runWorkerAlert(ALERT, normalizeWorkerAlertSettings({ complete: { sound: 'ding' } }), TEXT, d)).toBe('focused')
    expect(d.play).not.toHaveBeenCalled()
    expect(await runWorkerAlert(ALERT, normalizeWorkerAlertSettings({ complete: { sound: 'ding' }, alsoWhenFocused: true }), TEXT, d)).toBe('done')
    expect(d.play).toHaveBeenCalledTimes(1)
    expect(d.notify).not.toHaveBeenCalled()
  })

  test('notification only; a failing notify still plays and does not throw', async () => {
    const d = deps(false)
    d.notify = vi.fn(async () => { throw new Error('boom') })
    expect(await runWorkerAlert(ALERT, normalizeWorkerAlertSettings({ complete: { sound: 'chime', systemNotification: true } }), TEXT, d)).toBe('done')
    expect(d.play).toHaveBeenCalledTimes(1)
    expect(d.logs.at(-1)).toBe('[worker-alert] notify failed: boom')
  })
})
