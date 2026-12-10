/**
 * T1095 (reference: external PR #40): the file tree preview keeps its content and scroll
 * position on a background fs-watch refresh of the same file; only switching files shows
 * Loading... and starts at the top. A background reload that fails keeps what is shown;
 * only a file switch or the manual ↻ shows the error.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import '../../i18n'
import { FileTree } from '../FileTree'
import { toPathKey } from '../../utils/filePathKey'

const ROOT = 'D:/sample-repo'
const DOC_A = `${ROOT}/doc-a.md`
const DOC_B = `${ROOT}/doc-b.md`

beforeAll(() => {
  if (!HTMLElement.prototype.scrollIntoView) {
    HTMLElement.prototype.scrollIntoView = vi.fn()
  }
})

type ReadResult = { content?: string; error?: string; size?: number }

describe('FileTree FilePreview on background fs refresh (T1095)', () => {
  let onChangedHandler: ((changedPath: string) => void) | null = null
  let fileContents: Record<string, string> = {}
  let readFileMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    localStorage.clear()
    onChangedHandler = null
    fileContents = {
      [DOC_A]: '# Doc A\n\nInitial paragraph.',
      [DOC_B]: '# Doc B\n\nSecond document.',
    }
    readFileMock = vi.fn(async (filePath: string): Promise<ReadResult> => {
      if (filePath in fileContents) return { content: fileContents[filePath] }
      return { error: 'Failed to read file' }
    })

    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      fs: {
        readdir: vi.fn(async () => [
          { name: 'doc-a.md', path: DOC_A, pathKey: toPathKey(DOC_A), isDirectory: false },
          { name: 'doc-b.md', path: DOC_B, pathKey: toPathKey(DOC_B), isDirectory: false },
        ]),
        readFile: readFileMock,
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
      remote: { isRemoteWindow: vi.fn(() => false) },
    }
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  async function openDocA() {
    const view = render(<FileTree rootPath={ROOT} />)
    fireEvent.click(await view.findByText('doc-a.md'))
    await waitFor(() => {
      expect(view.container.querySelector('.file-preview-markdown')?.textContent).toContain('Initial paragraph.')
    })
    const previewBody = view.container.querySelector('.file-preview-body') as HTMLDivElement
    const mdNode = view.container.querySelector('.file-preview-markdown')
    expect(previewBody).not.toBeNull()
    expect(mdNode).not.toBeNull()
    return { ...view, previewBody, mdNode }
  }

  it('keeps MarkdownPreview mounted and preserves scrollTop on an unrelated fs:changed refresh', async () => {
    const { container, previewBody, mdNode } = await openDocA()
    previewBody.scrollTop = 420

    // Hold the background reload so the in-flight state can be checked: no Loading... flash.
    let resolveReload!: (value: ReadResult) => void
    readFileMock.mockImplementationOnce(() => new Promise<ReadResult>(res => { resolveReload = res }))

    act(() => { onChangedHandler?.(ROOT) })

    expect(container.querySelector('.file-preview-status')).toBeNull()
    expect(container.querySelector('.file-preview-markdown')).toBe(mdNode)
    expect(previewBody.scrollTop).toBe(420)

    await act(async () => {
      resolveReload({ content: fileContents[DOC_A] })
      await Promise.resolve()
    })

    expect(container.querySelector('.file-preview-markdown')).toBe(mdNode)
    expect(previewBody.scrollTop).toBe(420)
  })

  it('updates markdown content in place without unmounting or losing scrollTop when the file changes', async () => {
    const { container, previewBody, mdNode } = await openDocA()
    previewBody.scrollTop = 300

    fileContents[DOC_A] = '# Doc A\n\nUpdated paragraph.'
    act(() => { onChangedHandler?.(ROOT) })

    await waitFor(() => {
      expect(container.querySelector('.file-preview-markdown')?.textContent).toContain('Updated paragraph.')
    })
    expect(container.querySelector('.file-preview-markdown')).toBe(mdNode)
    expect(previewBody.scrollTop).toBe(300)
  })

  it('resets scrollTop to 0 and loads new content when switching to a different file', async () => {
    const { container, findByText, previewBody } = await openDocA()
    previewBody.scrollTop = 500

    fireEvent.click(await findByText('doc-b.md'))

    await waitFor(() => {
      expect(container.querySelector('.file-preview-markdown')?.textContent).toContain('Second document.')
    })
    expect(previewBody.scrollTop).toBe(0)
  })

  it('keeps the shown content when a background reload fails for a moment (result error or rejection)', async () => {
    const { container, previewBody, mdNode } = await openDocA()
    previewBody.scrollTop = 250

    // Temp-file-then-rename save read at the wrong moment: the handler answers with an error.
    readFileMock.mockImplementationOnce(async () => ({ error: 'Failed to read file' }))
    await act(async () => { onChangedHandler?.(ROOT) })
    await act(async () => { await Promise.resolve() })

    expect(container.querySelector('.file-preview-status')).toBeNull()
    expect(container.querySelector('.file-preview-markdown')).toBe(mdNode)
    expect(container.querySelector('.file-preview-markdown')?.textContent).toContain('Initial paragraph.')
    expect(previewBody.scrollTop).toBe(250)

    // The IPC itself rejects.
    readFileMock.mockImplementationOnce(async () => { throw new Error('ipc failed') })
    await act(async () => { onChangedHandler?.(ROOT) })
    await act(async () => { await Promise.resolve() })

    expect(container.querySelector('.file-preview-status')).toBeNull()
    expect(container.querySelector('.file-preview-markdown')).toBe(mdNode)
    expect(previewBody.scrollTop).toBe(250)

    // The next background reload succeeds with the saved content.
    fileContents[DOC_A] = '# Doc A\n\nSaved again.'
    act(() => { onChangedHandler?.(ROOT) })
    await waitFor(() => {
      expect(container.querySelector('.file-preview-markdown')?.textContent).toContain('Saved again.')
    })
    expect(container.querySelector('.file-preview-markdown')).toBe(mdNode)
    expect(previewBody.scrollTop).toBe(250)
  })

  it('shows the read error on the manual refresh', async () => {
    const { container } = await openDocA()

    readFileMock.mockImplementationOnce(async () => ({ error: 'Failed to read file' }))
    const refreshButtons = container.querySelectorAll('.file-preview-header .file-tree-refresh-btn')
    expect(refreshButtons.length).toBe(1)
    fireEvent.click(refreshButtons[0])

    await waitFor(() => {
      expect(container.querySelector('.file-preview-body .file-preview-status')?.textContent).toBe('Failed to read file')
    })
    expect(container.querySelector('.file-preview-markdown')).toBeNull()
  })

  it('shows a file that grew over the size limit on a background refresh (not a transient failure)', async () => {
    const { container } = await openDocA()

    readFileMock.mockImplementationOnce(async () => ({ error: 'File too large', size: 600 * 1024 }))
    act(() => { onChangedHandler?.(ROOT) })

    await waitFor(() => {
      expect(container.querySelector('.file-preview-body .file-preview-status')?.textContent).toBe('File too large (600KB)')
    })
  })
})
