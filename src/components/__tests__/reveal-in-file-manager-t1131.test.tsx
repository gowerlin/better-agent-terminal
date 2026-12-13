/**
 * T1131 / BUG-280: "Open in file manager" opens the OS file manager at the file's folder with the
 * file selected (`shell:show-item-in-folder`), from the Markdown preview panel button and from the
 * file tree's context menu on a file. The file tree item on a folder still opens the folder
 * (`shell:open-path`). Neither entry is shown in a remote window (paths are on the remote host).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import '../../i18n'
import i18n from '../../i18n'
import { FileTree } from '../FileTree'
import { MarkdownPreviewPanel } from '../MarkdownPreviewPanel'
import { toPathKey } from '../../utils/filePathKey'
import { resetRemoteWindowCache } from '../../hooks/useIsRemoteWindow'

const ROOT = 'D:/sample-repo'
const DOC = `${ROOT}/CHANGELOG.md`
const DIR = `${ROOT}/docs`

const fileEntry = (p: string) => ({ name: p.split('/').pop()!, path: p, pathKey: toPathKey(p), isDirectory: false })
const dirEntry = (p: string) => ({ name: p.split('/').pop()!, path: p, pathKey: toPathKey(p), isDirectory: true })

const PREVIEW_BUTTON = '[data-md-preview-show-in-folder]'
const MENU_ITEM = '[data-file-tree-open-in-explorer]'

beforeAll(() => {
  if (!HTMLElement.prototype.scrollIntoView) {
    HTMLElement.prototype.scrollIntoView = vi.fn()
  }
})

describe('Open in file manager selects the file (T1131)', () => {
  let openPath: ReturnType<typeof vi.fn>
  let showItemInFolder: ReturnType<typeof vi.fn>
  let listLocal: ReturnType<typeof vi.fn>
  let remote = false

  beforeEach(async () => {
    localStorage.clear()
    resetRemoteWindowCache()
    await i18n.changeLanguage('en')
    remote = false
    openPath = vi.fn(async () => 'opened')
    showItemInFolder = vi.fn(async () => 'shown')
    listLocal = vi.fn(async () => ({
      profiles: [
        { id: 'p-local', type: 'local' },
        { id: 'p-remote', type: 'remote' },
      ],
    }))

    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      fs: {
        readdir: vi.fn(async (dir: string) => (dir === ROOT ? [dirEntry(DIR), fileEntry(DOC)] : [])),
        readFile: vi.fn(async () => ({ content: '# Changelog\n\nText.' })),
        stat: vi.fn(async () => ({ mtimeMs: 1, size: 64 })),
        watch: vi.fn(async () => true),
        unwatch: vi.fn(async () => true),
        onChanged: vi.fn(() => () => {}),
        search: vi.fn(async () => []),
      },
      image: { readAsDataUrl: vi.fn(async () => '') },
      shell: { openExternal: vi.fn(), openPath, showItemInFolder },
      app: { getWindowProfile: vi.fn(async () => (remote ? 'p-remote' : 'p-local')) },
      profile: { listLocal },
      debug: { log: vi.fn() },
    }
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    resetRemoteWindowCache()
  })

  async function settleWindowDetection() {
    await waitFor(() => expect(listLocal).toHaveBeenCalled())
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }

  async function openContextMenuOn(name: string) {
    const view = render(<FileTree rootPath={ROOT} />)
    const node = await view.findByText(name)
    await settleWindowDetection()
    fireEvent.contextMenu(node)
    return view
  }

  describe('Markdown preview panel', () => {
    it('in a local window the button calls showItemInFolder with the file, not openPath', async () => {
      const view = render(<MarkdownPreviewPanel filePath={DOC} onClose={() => {}} />)
      const btn = await waitFor(() => {
        const el = view.container.querySelector(PREVIEW_BUTTON) as HTMLButtonElement | null
        expect(el).not.toBeNull()
        return el!
      })
      expect(btn.getAttribute('title')).toBe('Open in Explorer')
      expect(btn.getAttribute('aria-label')).toBe('Open in Explorer')
      fireEvent.click(btn)
      expect(showItemInFolder).toHaveBeenCalledTimes(1)
      expect(showItemInFolder).toHaveBeenCalledWith(DOC)
      expect(openPath).not.toHaveBeenCalled()
    })

    it('uses the localized title', async () => {
      await i18n.changeLanguage('zh-TW')
      const view = render(<MarkdownPreviewPanel filePath={DOC} onClose={() => {}} />)
      const btn = await waitFor(() => {
        const el = view.container.querySelector(PREVIEW_BUTTON) as HTMLButtonElement | null
        expect(el).not.toBeNull()
        return el!
      })
      expect(btn.getAttribute('title')).toBe('在檔案管理員中開啟')
    })

    it('is not shown in a remote window', async () => {
      remote = true
      const view = render(<MarkdownPreviewPanel filePath={DOC} onClose={() => {}} />)
      await settleWindowDetection()
      expect(view.container.querySelector(PREVIEW_BUTTON)).toBeNull()
      // the other header buttons are still there
      expect(view.getByTitle('Copy Path')).toBeTruthy()
    })
  })

  describe('file tree context menu', () => {
    it('on a file: shows the localized item and calls showItemInFolder with the file', async () => {
      await openContextMenuOn('CHANGELOG.md')
      const item = document.querySelector(MENU_ITEM) as HTMLElement | null
      expect(item).not.toBeNull()
      expect(item!.textContent).toContain('Open in Explorer')
      fireEvent.click(item!)
      expect(showItemInFolder).toHaveBeenCalledTimes(1)
      expect(showItemInFolder).toHaveBeenCalledWith(DOC)
      expect(openPath).not.toHaveBeenCalled()
      // the menu closes
      expect(document.querySelector(MENU_ITEM)).toBeNull()
    })

    it('on a folder: still opens the folder itself with openPath', async () => {
      await openContextMenuOn('docs')
      const item = document.querySelector(MENU_ITEM) as HTMLElement | null
      expect(item).not.toBeNull()
      fireEvent.click(item!)
      expect(openPath).toHaveBeenCalledTimes(1)
      expect(openPath).toHaveBeenCalledWith(DIR)
      expect(showItemInFolder).not.toHaveBeenCalled()
    })

    it('uses the zh-TW text', async () => {
      await i18n.changeLanguage('zh-TW')
      await openContextMenuOn('CHANGELOG.md')
      expect(document.querySelector(MENU_ITEM)?.textContent).toContain('在檔案管理員中開啟')
    })

    it('is not shown in a remote window (the copy items stay)', async () => {
      remote = true
      const view = await openContextMenuOn('CHANGELOG.md')
      expect(document.querySelector(MENU_ITEM)).toBeNull()
      expect(view.getByText('Copy Absolute Path')).toBeTruthy()
      expect(document.querySelector('.workspace-context-menu .context-menu-divider')).toBeNull()
    })
  })
})
