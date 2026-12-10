/**
 * T1108 (refs PR #41, U-190: A): how `InboxRefText` shows Markdown file links and Chinese paths.
 *
 * - a found Markdown link `[label](target)` shows only its label, `title` = the root-relative path,
 *   and a click opens the file through `openFileInFilesTab` (no new event / IPC)
 * - a Markdown link whose file is missing (or outside the workspace) shows the original text, not a link
 * - a found Chinese path is a link with its original text; text glued after the extension stays text
 * - the rest of the text is unchanged (text nodes only)
 * All paths are made up.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { useMemo } from 'react'
import { InboxRefText } from '../inbox/InboxRefText'
import { itemFileRefs, useInboxFileRefs } from '../inbox/useInboxFileRefs'
import { resetDirWatches } from '../../stores/ct-dir-watch'

const WS_DIR = '/ws/t1108'

let existing: Set<string>

beforeEach(() => {
  existing = new Set([`${WS_DIR}/docs/sa/spec.md`, `${WS_DIR}/docs/中文/盤點表.xlsx`, `${WS_DIR}/docs/agent-guide/tower-inbox.md`])
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: {
      readdir: vi.fn(async () => []),
      stat: vi.fn(async (path: string) => (existing.has(path) ? { mtimeMs: 1, size: 1 } : null)),
      watch: vi.fn(async () => true),
      unwatch: vi.fn(async () => true),
      onChanged: vi.fn(() => () => {}),
    },
  }
})

afterEach(() => {
  cleanup()
  resetDirWatches()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

function Harness({ text }: { text: string }) {
  const refs = useMemo(() => itemFileRefs([], [text]), [text])
  const links = useInboxFileRefs(WS_DIR, refs)
  return <div data-testid="h"><InboxRefText text={text} links={links} /></div>
}

async function show(text: string) {
  const view = render(<Harness text={text} />)
  for (let i = 0; i < 10; i++) await act(async () => { await Promise.resolve() })
  return view.getByTestId('h')
}

describe('InboxRefText: Markdown links and Chinese paths (T1108)', () => {
  it('a found Markdown link shows its label; title is the relative path; a click opens it', async () => {
    const el = await show('參考 [SA 規格](docs/sa/spec.md#sec-1) 完成')
    const links = el.querySelectorAll('button.inbox-file-link')
    expect(links).toHaveLength(1)
    expect(links[0].textContent).toBe('SA 規格')
    expect(links[0].getAttribute('title')).toBe('docs/sa/spec.md')
    expect(links[0].getAttribute('data-inbox-file-ref')).toBe('docs/sa/spec.md')
    expect(el.textContent).toBe('參考 SA 規格 完成')
    const events: string[] = []
    const onTab = (e: Event) => events.push(`tab:${(e as CustomEvent).detail.tab}`)
    const onReveal = (e: Event) => events.push(`reveal:${(e as CustomEvent).detail.path}`)
    window.addEventListener('workspace-switch-tab', onTab)
    window.addEventListener('file-tree-reveal', onReveal)
    fireEvent.click(links[0])
    window.removeEventListener('workspace-switch-tab', onTab)
    window.removeEventListener('file-tree-reveal', onReveal)
    expect(events).toEqual(['tab:files', `reveal:${WS_DIR}/docs/sa/spec.md`])
  })

  it('a Markdown link to a missing or outside file shows the original text, not a link', async () => {
    const text = '見 [缺](docs/missing.md) 與 [外](../../etc/passwd.md) 與 [官網](https://example.com/a.md)'
    const el = await show(text)
    expect(el.querySelectorAll('button')).toHaveLength(0)
    expect(el.textContent).toBe(text)
  })

  it('a found Chinese path keeps its text; Chinese glued after the extension stays text', async () => {
    const text = '產出 docs/中文/盤點表.xlsx 並更新 docs/agent-guide/tower-inbox.md與 README.md'
    const el = await show(text)
    const links = [...el.querySelectorAll('button.inbox-file-link')]
    expect(links.map(b => b.textContent)).toEqual(['docs/中文/盤點表.xlsx', 'docs/agent-guide/tower-inbox.md'])
    expect(links.map(b => b.getAttribute('title'))).toEqual(['docs/中文/盤點表.xlsx', 'docs/agent-guide/tower-inbox.md'])
    expect(el.textContent).toBe(text)
  })
})
