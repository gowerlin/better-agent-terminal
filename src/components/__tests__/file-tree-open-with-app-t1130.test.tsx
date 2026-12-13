/**
 * T1130: the Files tab preview header has "Open with app" next to ↻ for every previewed file
 * (markdown, text, images, and the T1109 unsupported card alike). It calls the existing
 * `shell:open-path` with the file's path and shows only once the window is known to be local.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import '../../i18n'
import i18n from '../../i18n'
import { FileTree } from '../FileTree'
import { toPathKey } from '../../utils/filePathKey'
import { resetRemoteWindowCache } from '../../hooks/useIsRemoteWindow'

const ROOT = 'D:/sample-repo'
const DOC_A = `${ROOT}/CHANGELOG.md`
const SCRIPT = `${ROOT}/setup.ps1`
const XLSX = `${ROOT}/report.xlsx`

const entry = (p: string) => ({ name: p.split('/').pop()!, path: p, pathKey: toPathKey(p), isDirectory: false })

const BUTTON = '.file-preview-header [data-preview-open-with-app]'

beforeAll(() => {
  if (!HTMLElement.prototype.scrollIntoView) {
    HTMLElement.prototype.scrollIntoView = vi.fn()
  }
})

describe('FileTree preview header "Open with app" (T1130)', () => {
  let openPath: ReturnType<typeof vi.fn>
  let getWindowProfile: ReturnType<typeof vi.fn>
  let listLocal: ReturnType<typeof vi.fn>
  let remote = false

  beforeEach(async () => {
    localStorage.clear()
    resetRemoteWindowCache()
    await i18n.changeLanguage('en')
    remote = false
    openPath = vi.fn(async () => 'opened')
    getWindowProfile = vi.fn(async () => (remote ? 'p-remote' : 'p-local'))
    listLocal = vi.fn(async () => ({
      profiles: [
        { id: 'p-local', type: 'local' },
        { id: 'p-remote', type: 'remote' },
      ],
    }))

    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      fs: {
        readdir: vi.fn(async () => [entry(DOC_A), entry(SCRIPT), entry(XLSX)]),
        readFile: vi.fn(async (p: string) => ({ content: p === SCRIPT ? 'Write-Output "hi"' : '# Changelog\n\nText.' })),
        stat: vi.fn(async () => ({ mtimeMs: 1, size: 2048 })),
        watch: vi.fn(async () => true),
        unwatch: vi.fn(async () => true),
        onChanged: vi.fn(() => () => {}),
        search: vi.fn(async () => []),
      },
      image: { readAsDataUrl: vi.fn(async () => '') },
      shell: { openExternal: vi.fn(), openPath },
      app: { getWindowProfile },
      profile: { listLocal },
    }
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetRemoteWindowCache()
  })

  async function openMarkdown() {
    const view = render(<FileTree rootPath={ROOT} />)
    fireEvent.click(await view.findByText('CHANGELOG.md'))
    await waitFor(() => {
      expect(view.container.querySelector('.file-preview-markdown')?.textContent).toContain('Text.')
    })
    return view
  }

  async function settleWindowDetection() {
    await waitFor(() => expect(listLocal).toHaveBeenCalled())
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }

  it('shows the button after ↻ for a markdown preview in a local window and opens the file', async () => {
    const { container } = await openMarkdown()
    const btn = await waitFor(() => {
      const el = container.querySelector(BUTTON) as HTMLButtonElement | null
      expect(el).not.toBeNull()
      return el!
    })
    const header = container.querySelector('.file-preview-header') as HTMLElement
    const buttons = Array.from(header.querySelectorAll('button'))
    expect(buttons.indexOf(btn)).toBe(buttons.indexOf(header.querySelector('.file-tree-refresh-btn') as HTMLButtonElement) + 1)
    expect(btn.textContent).toContain('Open with app')
    expect(btn.getAttribute('title')).toBe('Open with the default app for this file type (view or edit)')
    expect(btn.getAttribute('aria-label')).toBe('Open with the default app for this file type (view or edit)')
    // ↻ is still the only refresh button in the header
    expect(header.querySelectorAll('.file-tree-refresh-btn').length).toBe(1)
    expect(btn.classList.contains('file-tree-refresh-btn')).toBe(false)

    fireEvent.click(btn)
    expect(openPath).toHaveBeenCalledTimes(1)
    expect(openPath).toHaveBeenCalledWith(DOC_A)
  })

  it('passes a script file straight to shell.openPath (the main process decides the confirm)', async () => {
    const view = render(<FileTree rootPath={ROOT} />)
    fireEvent.click(await view.findByText('setup.ps1'))
    const btn = await waitFor(() => {
      const el = view.container.querySelector(BUTTON) as HTMLButtonElement | null
      expect(el).not.toBeNull()
      return el!
    })
    fireEvent.click(btn)
    expect(openPath).toHaveBeenCalledTimes(1)
    expect(openPath).toHaveBeenCalledWith(SCRIPT)
  })

  it('is in the header of the T1109 unsupported card too, beside the card buttons', async () => {
    const view = render(<FileTree rootPath={ROOT} />)
    fireEvent.click(await view.findByText('report.xlsx'))
    await waitFor(() => expect(view.container.querySelector('[data-open-with-system]')).not.toBeNull())
    expect(view.container.querySelector(BUTTON)).not.toBeNull()
    expect(view.container.querySelector('[data-file-preview-unsupported] [data-preview-open-with-app]')).toBeNull()
  })

  it('does not show in a remote window', async () => {
    remote = true
    const { container } = await openMarkdown()
    await settleWindowDetection()
    expect(container.querySelector(BUTTON)).toBeNull()
    expect(openPath).not.toHaveBeenCalled()
  })

  it('does not show while the window binding is still unknown', async () => {
    getWindowProfile.mockImplementation(() => new Promise(() => {}))
    const { container } = await openMarkdown()
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect(container.querySelector(BUTTON)).toBeNull()
  })
})
