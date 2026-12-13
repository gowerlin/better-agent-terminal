/**
 * BUG-281 / T1134: switching the file tree preview to another file must not render the previous
 * file's content / card / size even once (before the fix the first render of the new file still
 * used the old state, so a card or the old Markdown flashed before Loading...). A background
 * refresh of the same file keeps what is shown (T1095), and the Preview / Source choice stays
 * across files as before.
 *
 * React flushes the effects of a click inside the same act(), so the DOM after the click cannot
 * show the in-between render; the renders are recorded through mocked MarkdownPreview and
 * formatFileSize instead.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import '../../i18n'
import i18n from '../../i18n'
import { FileTree } from '../FileTree'
import { toPathKey } from '../../utils/filePathKey'
import { resetRemoteWindowCache } from '../../hooks/useIsRemoteWindow'

const renders = vi.hoisted(() => ({ markdown: [] as string[], sizes: [] as number[] }))

vi.mock('../FileTreeMarkdown', () => ({
  MarkdownPreview: ({ content }: { content: string }) => {
    renders.markdown.push(content)
    return <div className="file-preview-markdown">{content}</div>
  },
}))

vi.mock('../../lib/file-preview-open', async importOriginal => {
  const actual = await importOriginal<typeof import('../../lib/file-preview-open')>()
  return {
    ...actual,
    formatFileSize: (size: number) => {
      renders.sizes.push(size)
      return actual.formatFileSize(size)
    },
  }
})

const ROOT = 'D:/sample-repo'
const CARD = `${ROOT}/report.xlsx`
const DOC_A = `${ROOT}/doc-a.md`
const DOC_B = `${ROOT}/doc-b.md`

const entry = (p: string) => ({ name: p.split('/').pop()!, path: p, pathKey: toPathKey(p), isDirectory: false })

beforeAll(() => {
  if (!HTMLElement.prototype.scrollIntoView) {
    HTMLElement.prototype.scrollIntoView = vi.fn()
  }
})

type ReadResult = { content?: string; error?: string; size?: number }

describe('FileTree preview resets on a file switch (BUG-281 / T1134)', () => {
  let onChangedHandler: ((changedPath: string) => void) | null = null
  let fileContents: Record<string, string> = {}
  let readFileMock: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    localStorage.clear()
    resetRemoteWindowCache()
    await i18n.changeLanguage('en')
    renders.markdown.length = 0
    renders.sizes.length = 0
    onChangedHandler = null
    fileContents = {
      [DOC_A]: 'Alpha body text.',
      [DOC_B]: 'Bravo body text.',
    }
    readFileMock = vi.fn(async (filePath: string): Promise<ReadResult> => {
      if (filePath in fileContents) return { content: fileContents[filePath] }
      return { error: 'Failed to read file' }
    })

    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      fs: {
        readdir: vi.fn(async () => [entry(CARD), entry(DOC_A), entry(DOC_B)]),
        readFile: readFileMock,
        stat: vi.fn(async () => ({ mtimeMs: 1, size: 21 })),
        watch: vi.fn(async () => true),
        unwatch: vi.fn(async () => true),
        onChanged: vi.fn((cb: (changedPath: string) => void) => {
          onChangedHandler = cb
          return () => { onChangedHandler = null }
        }),
        search: vi.fn(async () => []),
      },
      image: { readAsDataUrl: vi.fn(async () => '') },
      shell: { openExternal: vi.fn(), openPath: vi.fn() },
      app: { getWindowProfile: vi.fn(async () => 'p-local') },
      profile: { listLocal: vi.fn(async () => ({ profiles: [{ id: 'p-local', type: 'local' }] })) },
    }
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetRemoteWindowCache()
  })

  async function openMarkdown(view: ReturnType<typeof render>, name: string, text: string) {
    fireEvent.click(await view.findByText(name))
    await waitFor(() => {
      expect(view.container.querySelector('.file-preview-markdown')?.textContent).toBe(text)
    })
  }

  it('does not render the card or its size after switching from a card file to a markdown file', async () => {
    const view = render(<FileTree rootPath={ROOT} />)
    fireEvent.click(await view.findByText('report.xlsx'))
    await waitFor(() => {
      expect(view.container.querySelector('[data-file-size]')?.textContent).toBe('21 B')
      expect(view.container.querySelector('[data-open-folder]')).not.toBeNull()
    })

    // Hold the markdown read so the state right after the switch stays visible.
    let resolveRead!: (value: ReadResult) => void
    readFileMock.mockImplementationOnce(() => new Promise<ReadResult>(res => { resolveRead = res }))
    renders.sizes.length = 0

    fireEvent.click(view.getByText('doc-a.md'))

    expect(renders.sizes).toEqual([])
    expect(view.container.querySelector('[data-file-preview-unsupported]')).toBeNull()
    expect(view.container.querySelector('.file-preview-body .file-preview-status')?.textContent).toBe('Loading...')

    await act(async () => {
      resolveRead({ content: fileContents[DOC_A] })
      await Promise.resolve()
    })
    expect(view.container.querySelector('.file-preview-markdown')?.textContent).toBe('Alpha body text.')
    expect(renders.sizes).toEqual([])
  })

  it('does not render the previous markdown after switching to another markdown file', async () => {
    const view = render(<FileTree rootPath={ROOT} />)
    await openMarkdown(view, 'doc-a.md', 'Alpha body text.')
    renders.markdown.length = 0

    fireEvent.click(view.getByText('doc-b.md'))

    await waitFor(() => {
      expect(view.container.querySelector('.file-preview-markdown')?.textContent).toBe('Bravo body text.')
    })
    expect(renders.markdown).not.toContain('Alpha body text.')
    expect(renders.markdown.every(content => content === 'Bravo body text.')).toBe(true)
  })

  it('keeps the shown markdown during a background refresh of the same file (T1095)', async () => {
    const view = render(<FileTree rootPath={ROOT} />)
    await openMarkdown(view, 'doc-a.md', 'Alpha body text.')
    const mdNode = view.container.querySelector('.file-preview-markdown')

    let resolveReload!: (value: ReadResult) => void
    readFileMock.mockImplementationOnce(() => new Promise<ReadResult>(res => { resolveReload = res }))
    renders.markdown.length = 0

    act(() => { onChangedHandler?.(ROOT) })

    expect(view.container.querySelector('.file-preview-status')).toBeNull()
    expect(view.container.querySelector('.file-preview-markdown')).toBe(mdNode)
    expect(renders.markdown.every(content => content === 'Alpha body text.')).toBe(true)

    await act(async () => {
      resolveReload({ content: 'Alpha body text, saved again.' })
      await Promise.resolve()
    })
    expect(view.container.querySelector('.file-preview-markdown')).toBe(mdNode)
    expect(mdNode?.textContent).toBe('Alpha body text, saved again.')
  })

  it('keeps the Preview / Source choice when switching files, as before', async () => {
    const view = render(<FileTree rootPath={ROOT} />)
    await openMarkdown(view, 'doc-a.md', 'Alpha body text.')

    fireEvent.click(view.getByText('Source'))
    await waitFor(() => {
      expect(view.container.querySelector('.file-preview-text')?.textContent).toContain('Alpha body text.')
    })

    fireEvent.click(view.getByText('doc-b.md'))
    await waitFor(() => {
      expect(view.container.querySelector('.file-preview-text')?.textContent).toContain('Bravo body text.')
    })
    expect(view.container.querySelector('.file-preview-markdown')).toBeNull()
    expect(view.getByText('Source').className).toContain('active')
  })
})
