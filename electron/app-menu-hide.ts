/**
 * macOS: Cmd+H (Hide), Cmd+Opt+H (Hide Others) only work when the application menu
 * carries the matching roles (T1099). On macOS the first submenu of the template is the
 * app menu, so `buildMenu()` (`electron/main.ts`) spreads these items just above Quit.
 * Other platforms get nothing, so their File menu stays unchanged.
 */
export function appMenuHideItems(platform: NodeJS.Platform): Electron.MenuItemConstructorOptions[] {
  if (platform !== 'darwin') return []
  return [
    { type: 'separator' },
    { role: 'hide' },
    { role: 'hideOthers' },
    { role: 'unhide' },
  ]
}
