/**
 * T1109 (reference: external PR #41): the file tree preview shows a card for a file it cannot
 * show — name, size, "Open with system app" (whitelisted types) and "Open containing folder",
 * only in a local window. Both buttons call the existing `shell:open-path`.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import '../../i18n'
import i18n from '../../i18n'
import { FileTree } from '../FileTree'
import { toPathKey } from '../../utils/filePathKey'
import { resetRemoteWindowCache } from '../../hooks/useIsRemoteWindow'

const ROOT = 'D:/sample-repo'
const XLSX = `${ROOT}/report.xlsx`
const XLSM = `${ROOT}/macro.xlsm`
const ZIP = `${ROOT}/bundle.zip`
const DOC_A = `${ROOT}/doc-a.md`

const entry = (p: string) => ({ name: p.split('/').pop()!, path: p, pathKey: toPathKey(p), isDirectory: false })

beforeAll(() => {
  if (!HTMLElement.prototype.scrollIntoView) {
    HTMLElement.prototype.scrollIntoView = vi.fn()
  }
})

describe('FileTree unsupported-file card (T1109)', () => {
  let onChangedHandler: ((changedPath: string) => void) | null = null
  let openPath: ReturnType<typeof vi.fn>
  let stat: ReturnType<typeof vi.fn>
  let remote = false

  beforeEach(async () => {
    localStorage.clear()
    resetRemoteWindowCache()
    await i18n.changeLanguage('en')
    remote = false
    onChangedHandler = null
    openPath = vi.fn(async () => 'opened')
    stat = vi.fn(async (p: string) => ({ mtimeMs: 1, size: p === XLSX ? 1536 : 2048 }))

    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      fs: {
        readdir: vi.fn(async () => [entry(XLSX), entry(XLSM), entry(ZIP), entry(DOC_A)]),
        readFile: vi.fn(async () => ({ content: '# Doc A\n\nText.' })),
        stat,
        watch: vi.fn(async () => true),
        unwatch: vi.fn(async () => true),
        onChanged: vi.fn((cb: (changedPath: string) => void) => {
          onChangedHandler = cb
          return () => { onChangedHandler = null }
        }),
        search: vi.fn(async () => []),
      },
      image: { readAsDataUrl: vi.fn(async () => '') },
      shell: { openExternal: vi.fn(), openPath },
      app: { getWindowProfile: vi.fn(async () => (remote ? 'p-remote' : 'p-local')) },
      profile: {
        listLocal: vi.fn(async () => ({
          profiles: [
            { id: 'p-local', type: 'local' },
            { id: 'p-remote', type: 'remote' },
          ],
        })),
      },
    }
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetRemoteWindowCache()
  })

  async function select(name: string) {
    const view = render(<FileTree rootPath={ROOT} />)
    fireEvent.click(await view.findByText(name))
    await waitFor(() => {
      expect(view.container.querySelector('[data-file-preview-unsupported]')).not.toBeNull()
    })
    return view
  }

  it('shows the name, size and both buttons for a whitelisted file in a local window', async () => {
    const { container } = await select('report.xlsx')
    const card = container.querySelector('[data-file-preview-unsupported]') as HTMLElement
    expect(card.querySelector('.file-preview-unsupported-name')?.textContent).toBe('report.xlsx')
    await waitFor(() => expect(card.querySelector('[data-file-size]')?.textContent).toBe('1.5 KB'))
    await waitFor(() => expect(card.querySelector('[data-open-with-system]')).not.toBeNull())
    expect(card.querySelector('[data-open-folder]')).not.toBeNull()
    expect(card.textContent).not.toContain('Preview not available')
    expect(stat).toHaveBeenCalledWith(XLSX)
  })

  it('opens the file itself through shell.openPath', async () => {
    const { container } = await select('report.xlsx')
    const btn = await waitFor(() => {
      const el = container.querySelector('[data-open-with-system]') as HTMLButtonElement | null
      expect(el).not.toBeNull()
      return el!
    })
    fireEvent.click(btn)
    expect(openPath).toHaveBeenCalledTimes(1)
    expect(openPath).toHaveBeenCalledWith(XLSX)
  })

  it('opens the containing folder through shell.openPath', async () => {
    const { container } = await select('report.xlsx')
    const btn = await waitFor(() => {
      const el = container.querySelector('[data-open-folder]') as HTMLButtonElement | null
      expect(el).not.toBeNull()
      return el!
    })
    fireEvent.click(btn)
    expect(openPath).toHaveBeenCalledTimes(1)
    expect(openPath).toHaveBeenCalledWith(ROOT)
  })

  it.each(['macro.xlsm', 'bundle.zip'])('offers only the folder button for %s', async (name) => {
    const { container } = await select(name)
    await waitFor(() => expect(container.querySelector('[data-open-folder]')).not.toBeNull())
    expect(container.querySelector('[data-open-with-system]')).toBeNull()
  })

  it('shows neither button in a remote window', async () => {
    remote = true
    const { container } = await select('report.xlsx')
    await waitFor(() => expect(container.querySelector('.file-preview-unsupported')?.textContent).toContain('Remote window'))
    expect(container.querySelector('[data-open-with-system]')).toBeNull()
    expect(container.querySelector('[data-open-folder]')).toBeNull()
    expect(openPath).not.toHaveBeenCalled()
    // The size still shows (fs:stat answers for the window's host).
    await waitFor(() => expect(container.querySelector('[data-file-size]')?.textContent).toBe('1.5 KB'))
  })

  it('keeps the card mounted on a background fs refresh', async () => {
    const { container } = await select('report.xlsx')
    const card = container.querySelector('[data-file-preview-unsupported]')
    act(() => { onChangedHandler?.(ROOT) })
    expect(container.querySelector('.file-preview-status')).toBeNull()
    await waitFor(() => expect(stat).toHaveBeenCalledTimes(2))
    expect(container.querySelector('[data-file-preview-unsupported]')).toBe(card)
  })

  it('shows the card without a size when fs:stat fails', async () => {
    stat.mockImplementation(async () => null)
    const { container } = await select('report.xlsx')
    await waitFor(() => expect(container.querySelector('[data-open-with-system]')).not.toBeNull())
    expect(container.querySelector('[data-file-size]')).toBeNull()
  })

  it('still previews a text file as before', async () => {
    const view = render(<FileTree rootPath={ROOT} />)
    fireEvent.click(await view.findByText('doc-a.md'))
    await waitFor(() => {
      expect(view.container.querySelector('.file-preview-markdown')?.textContent).toContain('Text.')
    })
    expect(view.container.querySelector('[data-file-preview-unsupported]')).toBeNull()
  })
})
