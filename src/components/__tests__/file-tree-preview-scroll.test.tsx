import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import '../../i18n'
import { FileTree } from '../FileTree'
import { toPathKey } from '../../utils/filePathKey'

const ROOT = 'D:/sample-repo'

beforeAll(() => {
  if (!HTMLElement.prototype.scrollIntoView) {
    HTMLElement.prototype.scrollIntoView = vi.fn()
  }
})

describe('FileTree FilePreview scroll preservation on background fs refresh', () => {
  let onChangedHandler: ((changedPath: string) => void) | null = null
  let fileContents: Record<string, string> = {}
  let readFileMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    localStorage.clear()
    onChangedHandler = null
    fileContents = {
      [`${ROOT}/doc-a.md`]: '# Doc A\n\nInitial paragraph.',
      [`${ROOT}/doc-b.md`]: '# Doc B\n\nSecond document.',
    }
    readFileMock = vi.fn(async (filePath: string) => {
      if (filePath in fileContents) return { content: fileContents[filePath] }
      return { error: 'ENOENT' }
    })

    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      fs: {
        readdir: vi.fn(async () => [
          { name: 'doc-a.md', path: `${ROOT}/doc-a.md`, pathKey: toPathKey(`${ROOT}/doc-a.md`), isDirectory: false },
          { name: 'doc-b.md', path: `${ROOT}/doc-b.md`, pathKey: toPathKey(`${ROOT}/doc-b.md`), isDirectory: false },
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
      image: {
        readAsDataUrl: vi.fn(async () => ''),
      },
      shell: {
        openExternal: vi.fn(),
        openPath: vi.fn(),
      },
      remote: {
        isRemoteWindow: vi.fn(() => false),
      },
    }
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps MarkdownPreview mounted and preserves scrollTop on unrelated fs:changed refresh', async () => {
    const { container, findByText } = render(<FileTree rootPath={ROOT} />)
    const docAItem = await findByText('doc-a.md')
    fireEvent.click(docAItem)

    await waitFor(() => {
      expect(container.querySelector('.file-preview-markdown')?.textContent).toContain('Initial paragraph.')
    })

    const previewBody = container.querySelector('.file-preview-body') as HTMLDivElement
    const mdNodeBefore = container.querySelector('.file-preview-markdown')
    expect(previewBody).not.toBeNull()
    expect(mdNodeBefore).not.toBeNull()

    previewBody.scrollTop = 420

    // Hold the background reload promise so we can assert no Loading... flash occurs in flight.
    let resolveReload!: (value: { content: string }) => void
    readFileMock.mockImplementationOnce(() => new Promise<{ content: string }>(res => { resolveReload = res }))

    act(() => {
      onChangedHandler?.(ROOT)
    })

    // Preview stays mounted during background reload (never replaced by Loading...).
    expect(container.querySelector('.file-preview-status')).toBeNull()
    expect(container.querySelector('.file-preview-markdown')).toBe(mdNodeBefore)
    expect(previewBody.scrollTop).toBe(420)

    await act(async () => {
      resolveReload({ content: fileContents[`${ROOT}/doc-a.md`] })
      await Promise.resolve()
    })

    expect(container.querySelector('.file-preview-markdown')).toBe(mdNodeBefore)
    expect(previewBody.scrollTop).toBe(420)
  })

  it('updates markdown content in place without unmounting or losing scrollTop when the file changes', async () => {
    const { container, findByText } = render(<FileTree rootPath={ROOT} />)
    fireEvent.click(await findByText('doc-a.md'))

    await waitFor(() => {
      expect(container.querySelector('.file-preview-markdown')?.textContent).toContain('Initial paragraph.')
    })

    const previewBody = container.querySelector('.file-preview-body') as HTMLDivElement
    const mdNodeBefore = container.querySelector('.file-preview-markdown')
    previewBody.scrollTop = 300

    fileContents[`${ROOT}/doc-a.md`] = '# Doc A\n\nUpdated paragraph.'
    act(() => {
      onChangedHandler?.(ROOT)
    })

    await waitFor(() => {
      expect(container.querySelector('.file-preview-markdown')?.textContent).toContain('Updated paragraph.')
    })

    expect(container.querySelector('.file-preview-markdown')).toBe(mdNodeBefore)
    expect(previewBody.scrollTop).toBe(300)
  })

  it('resets scrollTop to 0 and loads new content when switching to a different file', async () => {
    const { container, findByText } = render(<FileTree rootPath={ROOT} />)
    fireEvent.click(await findByText('doc-a.md'))

    await waitFor(() => {
      expect(container.querySelector('.file-preview-markdown')?.textContent).toContain('Initial paragraph.')
    })

    const previewBody = container.querySelector('.file-preview-body') as HTMLDivElement
    previewBody.scrollTop = 500

    fireEvent.click(await findByText('doc-b.md'))

    await waitFor(() => {
      expect(container.querySelector('.file-preview-markdown')?.textContent).toContain('Second document.')
    })

    expect(previewBody.scrollTop).toBe(0)
  })
})
