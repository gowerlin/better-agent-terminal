/**
 * Modifier for BAT's window-level shortcuts in `src/App.tsx` (T1099, U-181: A).
 *
 * macOS: Command only. Holding Control as well does not count, so Ctrl+B / Ctrl+N stay
 * Cocoa cursor-movement keys in ordinary inputs (Claude / Codex panel input, Settings).
 * Other platforms: Control only; Meta (Win / Super) does not count.
 *
 * When focus is in a terminal, xterm handles these keys itself and stops propagation,
 * so this only decides what happens outside xterm.
 */
export function appShortcutModifier(
  event: Pick<KeyboardEvent, 'metaKey' | 'ctrlKey'>,
  platform: string,
): boolean {
  return platform === 'darwin'
    ? event.metaKey && !event.ctrlKey
    : event.ctrlKey && !event.metaKey
}
