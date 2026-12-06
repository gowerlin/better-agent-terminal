/**
 * LocalTuning: a click on a terminal link is lost when the link's row is redrawn between the
 * button press and its release.
 *
 * xterm 5.5's Linkifier activates a link only when the link object under the pointer at mouseup is
 * the same object it saw at mousedown. Every redraw of the link's row makes it drop that object and
 * ask the link providers again, so a redraw that lands between press and release gives a new object
 * and the click does nothing. Claude Code's fullscreen TUI tracks the mouse and redraws a link's row
 * the moment the pointer enters it (its own hover underline); when that redraw arrives after the
 * press (more PTY round-trip latency, e.g. the Windows PTY holder), clicking a link right after
 * moving onto it does nothing.
 *
 * The rescue follows the links through their public hover / leave callbacks: when xterm did not
 * activate anything on a left-button release and the pointer is still on a link with the same
 * target as at the press, it opens that link once. Clicks xterm handles itself are left alone.
 */
import type { ILink, ILinkHandler } from '@xterm/xterm'
import type { ILinkProviderOptions } from '@xterm/addon-web-links'

type Open = (event: MouseEvent) => void

interface HoveredLink {
  target: string
  open: Open
}

export interface LinkClickRescue {
  /** The pointer is on a link with this target; `open` opens it. */
  hover(target: string, open: Open): void
  /** The pointer left the link with this target (xterm also calls this when it drops a redrawn link). */
  leave(target: string): void
  /** xterm activated a link itself. */
  activated(): void
  /** Call before xterm sees the press (capture phase). */
  mouseDown(event: MouseEvent): void
  /** Call after xterm handled the release. Returns true when it opened the link. */
  mouseUp(event: MouseEvent): boolean
}

export function createLinkClickRescue(log: (message: string) => void): LinkClickRescue {
  let hovered: HoveredLink | undefined
  let pressed: HoveredLink | undefined
  let activatedSincePress = false
  return {
    hover(target, open) {
      hovered = { target, open }
    },
    leave(target) {
      if (hovered?.target === target) hovered = undefined
    },
    activated() {
      activatedSincePress = true
    },
    mouseDown(event) {
      pressed = event.button === 0 ? hovered : undefined
      activatedSincePress = false
    },
    mouseUp(event) {
      const atPress = pressed
      pressed = undefined
      if (!atPress || event.button !== 0 || activatedSincePress) return false
      const now = hovered
      if (!now || now.target !== atPress.target) return false
      log(`[terminal-links] click rescued (link redrawn between press and release) scheme=${schemeOf(now.target)} length=${now.target.length}`)
      now.open(event)
      return true
    },
  }
}

function schemeOf(target: string): string {
  const match = /^([a-z][a-z0-9+.-]*:)/i.exec(target)
  return match ? match[1].toLowerCase() : '(none)'
}

/** The OSC 8 `linkHandler` with the rescue following its links. */
export function rescueLinkHandler(handler: ILinkHandler, rescue: LinkClickRescue): ILinkHandler {
  return {
    allowNonHttpProtocols: handler.allowNonHttpProtocols,
    activate(event, text, range) {
      rescue.activated()
      handler.activate(event, text, range)
    },
    hover(event, text, range) {
      rescue.hover(text, e => handler.activate(e, text, range))
      handler.hover?.(event, text, range)
    },
    leave(event, text, range) {
      rescue.leave(text)
      handler.leave?.(event, text, range)
    },
  }
}

/** A link from a link provider with the rescue following it. */
export function rescueLink(link: ILink, rescue: LinkClickRescue): ILink {
  const { activate, hover, leave } = link
  return {
    ...link,
    activate(event, text) {
      rescue.activated()
      activate.call(link, event, text)
    },
    hover(event, text) {
      rescue.hover(text, e => activate.call(link, e, text))
      hover?.call(link, event, text)
    },
    leave(event, text) {
      rescue.leave(text)
      leave?.call(link, event, text)
    },
  }
}

/** Hover / leave options for `WebLinksAddon` and its activate callback, with the rescue following them. */
export function rescueWebLinks(open: (event: MouseEvent, uri: string) => void, rescue: LinkClickRescue): {
  activate: (event: MouseEvent, uri: string) => void
  options: ILinkProviderOptions
} {
  return {
    activate(event, uri) {
      rescue.activated()
      open(event, uri)
    },
    options: {
      hover(_event, uri) {
        rescue.hover(uri, e => open(e, uri))
      },
      leave(_event, uri) {
        rescue.leave(uri)
      },
    },
  }
}

/**
 * Press / release listeners on the terminal element. The press is recorded in the capture phase
 * (before xterm), the release in the bubble phase on the terminal element, which runs after xterm's
 * Linkifier (its listener is on `.xterm-screen`, inside the terminal element).
 */
export function attachLinkClickRescue(element: HTMLElement, rescue: LinkClickRescue): () => void {
  const down = (event: MouseEvent) => rescue.mouseDown(event)
  const up = (event: MouseEvent) => { rescue.mouseUp(event) }
  element.addEventListener('mousedown', down, { capture: true })
  element.addEventListener('mouseup', up)
  return () => {
    element.removeEventListener('mousedown', down, { capture: true })
    element.removeEventListener('mouseup', up)
  }
}
