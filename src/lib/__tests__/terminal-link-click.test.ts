/**
 * LocalTuning: a link click lost when the link's row is redrawn between press and release
 * (src/lib/terminal-link-click.ts). The Linkifier itself needs a laid-out terminal, so the redraw
 * sequence xterm produces (leave old link → hover new link with the same target) is replayed here;
 * the real-terminal check is e2e/local-osc8-click-redraw.spec.ts.
 */
// @vitest-environment jsdom
import { describe, expect, test, vi } from 'vitest'
import type { ILink, ILinkHandler } from '@xterm/xterm'
import {
  attachLinkClickRescue,
  createLinkClickRescue,
  rescueLink,
  rescueLinkHandler,
  rescueWebLinks,
} from '../terminal-link-click'

const TARGET = 'file:///C:/Users/demo/project/README.md'
const OTHER = 'https://example.com/'
const RANGE = { start: { x: 1, y: 1 }, end: { x: 9, y: 1 } }

function mouse(type: string, button = 0): MouseEvent {
  return new MouseEvent(type, { button, bubbles: true })
}

function setup() {
  const logs: string[] = []
  const rescue = createLinkClickRescue(m => logs.push(m))
  const open = vi.fn()
  return { rescue, open, logs }
}

describe('createLinkClickRescue', () => {
  test('xterm activated the link itself: nothing more is opened', () => {
    const { rescue, open, logs } = setup()
    rescue.hover(TARGET, open)
    rescue.mouseDown(mouse('mousedown'))
    rescue.activated()
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(false)
    expect(open).not.toHaveBeenCalled()
    expect(logs).toEqual([])
  })

  test('the row was redrawn between press and release (leave + hover, same target): opened once', () => {
    const { rescue, logs } = setup()
    const first = vi.fn()
    const second = vi.fn()
    rescue.hover(TARGET, first)
    rescue.mouseDown(mouse('mousedown'))
    rescue.leave(TARGET) // xterm drops the redrawn link object …
    rescue.hover(TARGET, second) // … and finds the new one under the pointer
    const up = mouse('mouseup')
    expect(rescue.mouseUp(up)).toBe(true)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledWith(up)
    expect(logs).toEqual([`[terminal-links] click rescued (link redrawn between press and release) scheme=file: length=${TARGET.length}`])
    // the next release without a press opens nothing
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(false)
    expect(second).toHaveBeenCalledTimes(1)
  })

  test('the log carries the scheme and length, never the target', () => {
    const { rescue, logs } = setup()
    rescue.hover(TARGET, vi.fn())
    rescue.mouseDown(mouse('mousedown'))
    rescue.mouseUp(mouse('mouseup'))
    expect(logs.join('\n')).not.toContain('README')
  })

  test('released somewhere else (dragged off the link): nothing opened', () => {
    const { rescue, open } = setup()
    rescue.hover(TARGET, open)
    rescue.mouseDown(mouse('mousedown'))
    rescue.leave(TARGET)
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(false)
    expect(open).not.toHaveBeenCalled()
  })

  test('released on a different link: nothing opened', () => {
    const { rescue, open } = setup()
    const other = vi.fn()
    rescue.hover(TARGET, open)
    rescue.mouseDown(mouse('mousedown'))
    rescue.leave(TARGET)
    rescue.hover(OTHER, other)
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(false)
    expect(open).not.toHaveBeenCalled()
    expect(other).not.toHaveBeenCalled()
  })

  test('pressed off any link, released on one: nothing opened', () => {
    const { rescue, open } = setup()
    rescue.mouseDown(mouse('mousedown'))
    rescue.hover(TARGET, open)
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(false)
    expect(open).not.toHaveBeenCalled()
  })

  test.each([1, 2])('button %i (middle / right): nothing opened', (button) => {
    const { rescue, open } = setup()
    rescue.hover(TARGET, open)
    rescue.mouseDown(mouse('mousedown', button))
    expect(rescue.mouseUp(mouse('mouseup', button))).toBe(false)
    expect(open).not.toHaveBeenCalled()
  })

  test('an activation from an earlier click does not suppress the next rescue', () => {
    const { rescue, open } = setup()
    rescue.hover(TARGET, open)
    rescue.mouseDown(mouse('mousedown'))
    rescue.activated()
    rescue.mouseUp(mouse('mouseup'))
    rescue.mouseDown(mouse('mousedown'))
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(true)
    expect(open).toHaveBeenCalledTimes(1)
  })

  test('leave of another target keeps the hovered link', () => {
    const { rescue, open } = setup()
    rescue.hover(TARGET, open)
    rescue.leave(OTHER)
    rescue.mouseDown(mouse('mousedown'))
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(true)
    expect(open).toHaveBeenCalledTimes(1)
  })
})

describe('wrappers', () => {
  test('rescueLinkHandler: activate notes the activation, hover / leave pass through, a rescue calls the handler', () => {
    const { rescue } = setup()
    const inner: ILinkHandler = { allowNonHttpProtocols: true, activate: vi.fn(), hover: vi.fn(), leave: vi.fn() }
    const handler = rescueLinkHandler(inner, rescue)
    expect(handler.allowNonHttpProtocols).toBe(true)
    const e = mouse('mousemove')
    handler.hover!(e, TARGET, RANGE)
    expect(inner.hover).toHaveBeenCalledWith(e, TARGET, RANGE)
    // xterm handles the click: activated, no second open
    rescue.mouseDown(mouse('mousedown'))
    handler.activate(mouse('mouseup'), TARGET, RANGE)
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(false)
    expect(inner.activate).toHaveBeenCalledTimes(1)
    // redrawn between press and release: the rescue goes through the handler (scheme check included)
    rescue.mouseDown(mouse('mousedown'))
    handler.leave!(e, TARGET, RANGE)
    handler.hover!(e, TARGET, RANGE)
    const up = mouse('mouseup')
    expect(rescue.mouseUp(up)).toBe(true)
    expect(inner.activate).toHaveBeenCalledTimes(2)
    expect(inner.activate).toHaveBeenLastCalledWith(up, TARGET, RANGE)
    expect(inner.leave).toHaveBeenCalledWith(e, TARGET, RANGE)
  })

  test('rescueLink: keeps text / range, wraps activate / hover / leave', () => {
    const { rescue } = setup()
    const activate = vi.fn()
    const link = rescueLink({ text: TARGET, range: RANGE, activate } as ILink, rescue)
    expect(link.text).toBe(TARGET)
    expect(link.range).toBe(RANGE)
    link.hover!(mouse('mousemove'), TARGET)
    rescue.mouseDown(mouse('mousedown'))
    link.activate(mouse('mouseup'), TARGET)
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(false)
    expect(activate).toHaveBeenCalledTimes(1)
    rescue.mouseDown(mouse('mousedown'))
    link.leave!(mouse('mousemove'), TARGET)
    link.hover!(mouse('mousemove'), TARGET)
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(true)
    expect(activate).toHaveBeenCalledTimes(2)
  })

  test('rescueWebLinks: activate notes the activation, hover registers the URL, leave clears it', () => {
    const { rescue } = setup()
    const open = vi.fn()
    const web = rescueWebLinks(open, rescue)
    web.options.hover!(mouse('mousemove'), OTHER, RANGE)
    rescue.mouseDown(mouse('mousedown'))
    web.activate(mouse('mouseup'), OTHER)
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(false)
    expect(open).toHaveBeenCalledTimes(1)
    rescue.mouseDown(mouse('mousedown'))
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(true)
    expect(open).toHaveBeenCalledTimes(2)
    expect(open).toHaveBeenLastCalledWith(expect.any(MouseEvent), OTHER)
    web.options.leave!(mouse('mousemove'), OTHER)
    rescue.mouseDown(mouse('mousedown'))
    expect(rescue.mouseUp(mouse('mouseup'))).toBe(false)
  })
})

describe('attachLinkClickRescue (DOM order)', () => {
  test('press is seen before, release after the listener on the inner screen element (where xterm\'s Linkifier listens)', () => {
    const element = document.createElement('div')
    const screen = document.createElement('div')
    element.appendChild(screen)
    document.body.appendChild(element)
    const order: string[] = []
    screen.addEventListener('mousedown', () => order.push('linkifier down'))
    screen.addEventListener('mouseup', () => order.push('linkifier up'))
    const rescue = createLinkClickRescue(() => {})
    const spy = {
      ...rescue,
      mouseDown: (e: MouseEvent) => { order.push('rescue down'); rescue.mouseDown(e) },
      mouseUp: (e: MouseEvent) => { order.push('rescue up'); return rescue.mouseUp(e) },
    }
    const detach = attachLinkClickRescue(element, spy)
    screen.dispatchEvent(mouse('mousedown'))
    screen.dispatchEvent(mouse('mouseup'))
    expect(order).toEqual(['rescue down', 'linkifier down', 'linkifier up', 'rescue up'])
    detach()
    order.length = 0
    screen.dispatchEvent(mouse('mousedown'))
    screen.dispatchEvent(mouse('mouseup'))
    expect(order).toEqual(['linkifier down', 'linkifier up'])
    element.remove()
  })
})
