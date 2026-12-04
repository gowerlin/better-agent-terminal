/**
 * Renderer store for Tower auto new conversation (D1287).
 *
 * Host pushes `terminal:new-conversation-status` whenever a tab's auto-swap phase changes;
 * a window mounted mid-countdown pulls `terminal:new-conversation-list` once.
 * Uses `useSyncExternalStore` (same pattern as src/stores/notify-hold-store.ts).
 */
import { useSyncExternalStore } from 'react'
import type { TowerNewConversationStatusEvent } from '../types/tower-new-conversation'

type Listener = () => void

const statuses = new Map<string, TowerNewConversationStatusEvent>()
const listeners = new Set<Listener>()
let wired = false

function notify(): void {
  for (const listener of listeners) listener()
}

export function applyTowerNewConversationStatus(info: TowerNewConversationStatusEvent): void {
  if (!info || typeof info.terminalId !== 'string') return
  if (info.phase === null) {
    if (!statuses.delete(info.terminalId)) return
  } else {
    statuses.set(info.terminalId, { ...info })
  }
  notify()
}

export function clearTowerNewConversationStatus(terminalId: string): void {
  if (statuses.delete(terminalId)) notify()
}

/** Tests. */
export function resetTowerNewConversationStore(): void {
  statuses.clear()
  wired = false
  notify()
}

export function getTowerNewConversationStatus(id: string): TowerNewConversationStatusEvent | null {
  return statuses.get(id) ?? null
}

function wire(): void {
  if (wired) return
  const pty = typeof window !== 'undefined' ? window.electronAPI?.pty : undefined
  if (!pty?.onNewConversationStatus) return
  wired = true
  pty.onNewConversationStatus(applyTowerNewConversationStatus)
  pty.newConversationList?.()
    .then(list => { for (const entry of list ?? []) applyTowerNewConversationStatus(entry) })
    .catch(() => { /* an older main/server: nothing active */ })
}

function subscribe(listener: Listener): () => void {
  wire()
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useTowerNewConversation(id: string): TowerNewConversationStatusEvent | null {
  return useSyncExternalStore(subscribe, () => getTowerNewConversationStatus(id), () => null)
}

export async function cancelTowerNewConversation(id: string): Promise<boolean> {
  const pty = window.electronAPI?.pty
  if (!pty?.newConversationCancel) return false
  try {
    const cancelled = await pty.newConversationCancel(id)
    window.electronAPI.debug?.log(`[tower-new-conv] cancel requested terminal=${id} cancelled=${cancelled}`)
    return cancelled === true
  } catch (e) {
    window.electronAPI.debug?.log(`[tower-new-conv] cancel failed terminal=${id}: ${e instanceof Error ? e.message : String(e)}`)
    return false
  }
}
