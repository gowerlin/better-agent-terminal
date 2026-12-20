# Frontend unit tests 與 Type check

> 對應 CLAUDE.md「Frontend unit tests」與「Type check」兩節。CLAUDE.md 只留執行方式、必守規則與唯一實作位置；測試檔位置清單、`test:legacy` 的執行方式、Node 25+ storage 與 Electron binary 的原因、fake timers 的細節、兩個 typecheck 的指令全文與旗標原因、CI 關卡，寫在本檔下方〈CLAUDE.md 原文（T1151 移出）〉（T1151 從 CLAUDE.md 逐字移出）。

相關文件：

- 發版 workflow 的 Typecheck gate / Test gate：[packaging-release-checks.md](packaging-release-checks.md)


## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### Frontend unit tests

- 框架：vitest + jsdom + React Testing Library + jest-dom（T0307b 引入）
- 執行：`npm run test:unit`（一次跑完）/ `npm run test:unit:watch`（watch mode）/ `npm run test:unit:ui`（UI mode）
- 測試檔位置（以 `vite.config.ts` 的 `test.include` 為準）：`src/**/*.test.{ts,tsx}`、`src/**/__tests__/**/*.{ts,tsx}`、`electron/__tests__/**/*.test.ts`、`electron/remote/__tests__/**/*.test.ts`、`electron/remote-tools/__tests__/**/*.test.ts`、`scripts/__tests__/**/*.test.mjs`，以及 `tests/` 底下逐檔列出的 5 個 `bat-*.test.mjs`。
- 🔴 新測試一律放 vitest 收得到的位置，不要再放進 `tests/`（D177）。
- `npm run test:legacy`（`scripts/run-legacy-tests.mjs`，T0685）：跑 `tests/` 底下 vitest 不收的舊測試；node:test 檔一次 `tsx --test --test-timeout=60000`，自寫 harness 逐檔 `tsx`（每檔 180 s 上限）。自動找檔，不跑的檔案（probe、互動式、Playwright、mock）列在腳本的 `EXCLUDED` 並註明原因。`tests.yml` 在 unit tests 之後跑它。
- 設定：`vite.config.ts` 內的 `test` 區塊；setup 檔 `vitest.setup.ts`（auto-import jest-dom matchers）
- Node 25+ 的全域 `localStorage` / `sessionStorage`（T0712）：vitest 的 jsdom 環境跳過 global 已有的 key，測試會讀到 Node 的 `undefined`；`vitest.setup.ts` 把兩者改指 jsdom window 的 storage（Node 24 等效、node 環境的測試檔不動）。🔴 不要改用 `--no-webstorage`：Node 24 不認得這個旗標（`process.allowedNodeEnvironmentFlags` 沒有它），放進 `NODE_OPTIONS` 會讓 Node 直接結束。
- Electron binary（T0898 / BUG-218）：`test.globalSetup`（`electron/__tests__/helpers/electron-binary-global-setup.ts`）在 worker 開始前補齊 Electron binary：Electron 42+ 的 `index.js` 在第一次 `require('electron')` 時同步下載，多個 worker 同時下載會讓 RemoteServer / headless e2e 的 `beforeAll` 逾時（CI 已先跑 `install.js`，這裡變成 no-op）。🔴 測試若起 codex `app-server`，加 `-c features.plugins=false`（否則留下 `git ls-remote` 佔住暫存 `CODEX_HOME`）。
- e2e（playwright）獨立：`npm run test:e2e`，不與 unit test 混跑
- 測試若用 fake timers，不要用 `vi.waitFor` 等待 socket / IPC 事件：vitest 在 fake timers 下每次輪詢都會 `advanceTimersByTime(interval)`，會偷跑被假造的 interval（T0508，`helper-connection-hygiene.test.ts` 改用事件驅動的 `until()`）。真實 socket 的 heartbeat 測試只假造 `setInterval` / `clearInterval`，再以 `vi.advanceTimersByTime` 逐拍推進。

### Type check

- `npm run typecheck`（= `tsc --noEmit -p .`）：只涵蓋 `src/`（`tsconfig.json` 的 `include`），基線 **0**（T0486 清零 BUG-061）。改 `src/**` 的工單驗收寫「`npm run typecheck` = 0」。
- `npm run typecheck:electron`（= `tsc --noEmit -p tsconfig.node.json --composite false --target ES2022`）：涵蓋 `electron/**` + `vite.config.ts`，基線 **0**（T0496 清零，原 77）。旗標只用於型別檢查：`--target ES2022` 消除未設 target 造成的 TS2802、`--composite false` 消除 composite file-list 的 TS6307；**不要**把 `target` 寫進 `tsconfig.node.json`（vite / esbuild 會經 root `references` 讀它，`useDefineForClassFields` 預設值隨 target 變動，可能改變 electron 產物語意）。改 `electron/**` 的工單驗收寫「`npm run typecheck:electron` = 0」。
- `registerHandler`（`electron/remote/handler-registry.ts`）是泛型：handler 可宣告具體參數型別，但 IPC / remote frame 參數**不在執行期驗證**，需要防禦的 handler 自己收窄。
- CI：`pre-release.yml` / `release.yml` 的 `typecheck` job 依序跑 `npm run typecheck`、`npm run typecheck:electron`（`npm ci --ignore-scripts` 即可，T0496 實測），任一失敗 → build / release skipped（見「Packaging / Release 前置檢查」的 **Typecheck gate**）。
- 測試關卡（T0686）：同兩個 workflow 的 `tests` job 呼叫可重用的 `tests.yml`（`test:unit` → `test:legacy`），也列在 `build.needs`，失敗 → build / release skipped；手動試跑仍可 `workflow_dispatch` `tests.yml`（見「Packaging / Release 前置檢查」的 **Test gate**）。
