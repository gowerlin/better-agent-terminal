# Electron Runtime

> 對應 CLAUDE.md「Electron Runtime」節。CLAUDE.md 只留版本、必守規則與唯一實作位置；版本沿革、Electron 42+ binary 下載、Electron 44 起 main 行程 clipboard 的 W3C 寫法、native module 實測（T0473 / T0492 / T0503）、CI 桌面 build 的 `@electron/rebuild` 保險步驟、electron-builder 沿革，寫在本檔下方〈CLAUDE.md 原文（T1151 移出）〉（T1151 從 CLAUDE.md 逐字移出）。

相關文件：

- npm 12 install scripts、Electron binary 下載與 CI：[npm12-install-scripts.md](npm12-install-scripts.md)
- 打包、native addon `native/win-stdio-inherit`、NSIS：[packaging-release-checks.md](packaging-release-checks.md)
- `safeStorage` 只用 async API（T0785）：[remote-security.md](remote-security.md)


## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### Electron Runtime

- 本專案使用 Electron 45.x（Node 24、Chromium M156）。版號 **45.2.1**（T0784 / PLAN-053，2026-11-02 從 41.10.7 升；Node 24.22.1、Chromium 156.0.8078.75、V8 15.6、ABI 150）。沿革：PLAN-016 從 28.3.3 升 41（EXP-ELECTRON41-001），T0779 升到 41 線最後一版 41.10.7。45 暫定支援到 2027-04-27，46 會移除 `safeStorage` 同步 API（T0785）。
- Electron 42+ 的 binary 下載（T0784）：`electron` 套件沒有 postinstall，`npm ci` 不下載；第一次 `require('electron')` 或 `node node_modules/electron/install.js`（= `install-electron` bin）才下載，第一次下載時 stdout 會多一行 `Downloading Electron binary...`。`--ignore-scripts` 的 CI 照舊跑 `install.js`。見 [docs/agent-guide/npm12-install-scripts.md](docs/agent-guide/npm12-install-scripts.md)。
- main 行程 clipboard（T0784，Electron 44 起 W3C 寫法）：`clipboard.read()` / `write()` ＋ `ClipboardItem`，全部回 Promise，`readImage` / `writeImage` / `read(format)` / `availableFormats` 已移除。讀圖唯一實作 `readClipboardPng`（`electron/image-attachments.ts`）。T0893 / BUG-216：終端 Ctrl+V 判斷有沒有圖用本機 IPC `clipboard:has-image`（`hasClipboardImage`，只看 `clipboard.read()` 的 MIME 類型、不呼叫 `getType`）；`clipboard:read-image-data-url` 以 `readClipboardPng(…, { refuseAboveBytes: CLIPBOARD_IMAGE_EARLY_REFUSE_BYTES })`（2 × 10 MiB）在解碼前早退，10–20 MiB 照舊重新編碼後比 10 MiB；upload-client 也帶 `refuseAboveBytes`（T0895，見「遠端附件上傳暫存」）。macOS Finder 檔案路徑 `readClipboardFilePaths`（`electron/clipboard-file-paths.ts`，`text/uri-list` → `electron application/osclipboard;format="NSFilenamesPboardType"` → `…public.file-url`），寫圖在 `main.ts` `clipboard:writeImage`（`image/png`）。🔴 IPC channel 名稱、參數、回傳形狀不變；兩者都只記 MIME type 名稱的 debug log（`[clipboard] read-image` / `read-file-paths`），不記內容與路徑。
- native modules（Electron ABI 150；T0784 前 145）：目前沒有任何原生模組需要針對 Electron 重建。`@lydell/node-pty`、`@kutalia/whisper-node-addon` 都直接使用上游 prebuilt binary。`sharp`（含 `@img/*`）只是 devDependency，給 `scripts/generate-icons.js` 用，桌面 app 與 server bundle 都不打包（T0503）。T0492 移除了 app 與 server bundle 都沒用到的 `better-sqlite3`，postinstall 裡的 `electron-rebuild -f -w better-sqlite3`（T0473）也一起刪掉。T0492 在乾淨的 `npm ci` 上跑 `npx @electron/rebuild`：win32-x64 與 linux-x64 都是 0 個模組要重建，因為 prod 樹裡已沒有任何套件在根目錄放 `binding.gyp`（`sharp` 的在 `src/` 底下，不會被掃到）。CI 桌面 build job 的 `npx --yes @electron/rebuild` step 仍保留，原因是 darwin-arm64 host 沒有實測，留著當保險（現在等同 no-op）。例外：repo 自己的 N-API addon `native/win-stdio-inherit`（BUG-213 / T0866，win32-x64 才有，不綁 ABI）：只以 `npm run build:native-win`（devDependency `node-gyp`，不經 install script / `npm rebuild`）在 Windows 打包前建置，不提交 `.node`，afterPack 放到 `resources\native\`，`verify-native-modules.js` / `verify-packaged-native.js`（`win-stdio-inherit`）檢查，見 [docs](docs/agent-guide/packaging-release-checks.md)「Windows stdio 繼承 addon」。日後若新增需要 Electron ABI 的原生模組，要加回 postinstall rebuild（不經 `npm rebuild`，見下節「根 `postinstall`」），並把它列進 `verify-native-modules.js`。**不要**用 `npm rebuild <pkg>` 重建這類模組：它會重跑套件的 install script，`prebuild-install` 預設 `runtime=node`，下載回來的是 Node ABI 的 prebuilt，反而造成 `NODE_MODULE_VERSION mismatch`（T0473 以 npm 11.19.0 實測過）。
- BAT 內執行 `npm run dev` 需確認 `ELECTRON_RUN_AS_NODE` 未被污染（見 BUG-038 / T0161）。若 renderer 無法啟動且 log 出現 `ELECTRON_RUN_AS_NODE=1`，清除該環境變數後重試。T0814 起面板 query 不再寫全域 env（只放進 SDK spawn 的 `options.env`）。
- electron-builder 26.x（2026-04-18 PLAN-005 / EXP-BUILDER26-001 CONCLUDED，原 24.13.3 → 26.8.1，清除 9 個 Group A CVE，見 PLAN-003 Group A）；T0873（npm audit）升 26.18.0：NSIS 範本已核對、本機編過，發版前須跑 `windows-upgrade-acceptance.yml`（見 [docs](docs/agent-guide/packaging-release-checks.md)「NSIS：安裝前請 BAT 正常結束」）。
