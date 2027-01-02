# T1199 研究報告：VS Code 內建 git 延伸模組能不能用到 BAT

- **工單**：T1199（PLAN-081）
- **撰寫時間**：2027-01-02 (UTC+8)
- **量測對象**：`microsoft/vscode` `main` @ [`3d82c900`](https://github.com/microsoft/vscode/tree/3d82c900b387d9694f7bdc6ebda7218fb334b910)（2027-01-02T04:19:31Z，`package.json` 版號 1.152.0）；BAT `main`（0.8.5-pre.7 之後）
- **標示**：【事實】= 本次實際量到或讀到原文；【推論】= 根據事實的判斷；【估】= 工作量估計（沒有實測）

---

## 1. 結論摘要

1. **「直接用」不划算。**【事實】`extensions/git` 只有 Node 進入點（`main: ./out/main`，沒有 `browser`），`activationEvents` 含 `*`，用到 121 個 `vscode` 頂層符號、80 個命名空間成員、34 個 proposed API、30 個選單貢獻點、183 個命令、105 個設定。它只是「資料與命令」，**變更清單、提交輸入框、diff / merge 編輯器、Quick Pick、時間軸、blame 裝飾全都由 workbench 畫**。要讓它在 BAT 跑起來，等於在 BAT 裡實作一份 workbench（路線 A），或整個嵌入 VS Code 網頁版（路線 B）。現成相容層 `@codingame/monaco-vscode-api` 的 git 套件已在 1.85.2 停更並標為 deprecated。
2. **「移植」有一部分划算：只搬 CLI 包裝與解析層。**【事實】`src/git.ts`（3,670 行）只用到 7 個 `vscode` 符號（`Uri`、`workspace.getConfiguration` / `onDidChangeConfiguration`、`LogOutputChannel`、`Progress`、`CancellationToken` / `CancellationError`、`ConfigurationChangeEvent`），沒有任何 UI 符號；它的 `Repository` 類別有 111 個方法，涵蓋 stage / commit / branch / stash / fetch / pull / push / rebase / cherry-pick / blame / worktree。近 12 個月只改了 33 次（+442 / −102 行）。其餘 67% 的程式（17,087 行）綁著 UI 符號，移植時要全部重寫。
3. **授權沒有阻礙。**【事實】repo（Code - OSS）與 `extensions/git` 都是 MIT，它的 npm 相依是 MIT / ISC。T0152 否決 PLAN-014 用的 Marketplace 使用條款**不適用**於從 repo 複製原始碼。要注意的三件事：保留 MIT 版權聲明、拿掉遙測（`package.json` 有 `aiKey`、相依 `@vscode/extension-telemetry`）、不要用 Microsoft 發行的 VS Code / VS Code Server 執行檔（那是 Microsoft 產品授權，不是 MIT）。
4. **推薦：短期維持現狀（E）；要補寫入型 git 功能時走 C（選擇性移植 `git.ts`，畫面用 React 自己做），不走 A / B。** 第一個 PoC：在現有 Git 面板加「stage / unstage / commit」，後端用移植來的 `GitStatusParser` 與 `Repository.add` / `commit`，本機與 headless 共用。PoC 約 1～2 人週【估】。

---

## 2. 路線比較

| 路線 | 怎麼做 | 要搬 / 要寫的量 | 授權 | 安裝檔影響 | 遠端（WSL / SSH / Docker） | 上游更新怎麼跟 | 主要風險 |
|---|---|---|---|---|---|---|---|
| **A 執行原模組＋`vscode` 相容層** | A1：自己寫 shim；A2：用 `@codingame/monaco-vscode-api` | 【事實】要提供 121 個符號＋80 個命名空間成員＋34 個 proposed API＋30 個選單點＋183 命令＋105 設定＋它呼叫的 workbench 命令（`vscode.open`、`vscode.diff`、`_workbench.openMultiDiffEditor`、`_open.mergeEditor` 等 22 種）。【估】A1：6～12 人月（等於重做 SCM / diff / merge / quick pick UI）；A2：2～4 人月整合 | 【事實】Code-OSS MIT、codingame MIT | 【事實】A2：`monaco-vscode-api` 本體 unpacked 63.8 MB，另加 workbench 4.4 MB、extensions 1.4 MB、scm 0.65 MB 等 override；還要一個 Node extension host（見右欄） | 【事實】codingame 的 extension host 是 webworker；git 沒有 `browser` 進入點，只能跑在 Node extension host，codingame 要接 VS Code Server（remote agent）。【推論】等於在每台 host 另裝一個 VS Code server | 每月跟 VS Code 版號（codingame 41.0.0，2026-12-01 更新）；proposed API 隨時改 | 【事實】`@codingame/monaco-vscode-git-default-extension` 最後版本 1.85.2、已 deprecated；git 模組 `activationEvents: *`。整個方案是在 BAT 裡放第二套 UI 框架 |
| **B 嵌入 openvscode-server / code-server** | BAT 起一個 VS Code server，在分頁 / webview 載入它的網頁 workbench，只開 SCM 檢視 | 【估】PoC 2～4 人週（程序管理、埠與權杖、webview、關閉清理）；無法只留 SCM，使用者看到的是完整 VS Code | 【事實】code-server MIT；openvscode-server MIT；延伸模組來源是 Open VSX。【推論】不能用 Microsoft 的 VS Code Server 執行檔 | 【事實】`code-server` npm 4.151.0 unpacked 178.8 MB。【推論】安裝檔多約 100～180 MB，或改成首次使用時下載 | 【推論】可行：server 跑在遠端 host，但要新的部署、版本與權杖管理，和 BAT 既有 bundle 分發（D146）並行 | 跟 code-server 每月版；由上游維護 | 兩套 UI 樣式、焦點與快捷鍵衝突；多一個常駐 server 與網路埠；和 Dialog / Esc 規則（T0563 / T0567）整合困難 |
| **C 移植核心（CLI 包裝與解析）＋ React 畫面** | 複製 `git.ts`（＋`util.ts` 需要的部分、`api/git.d.ts` 型別、`api/git.constants.ts`）到 `electron/git/`，把 7 個 `vscode` 符號換成小 shim，經 `registerHandler` 開新 `git:*` channel；畫面重做 | 【事實】核心 3,670＋99＋529 行，`util.ts` 897 行（只取用到的）；`git.test.ts` 有 68 個測試可一起搬。【估】核心移植 1～2 人週；UI MVP（變更清單、stage / unstage、commit / amend、分支建立切換、stash、fetch / pull / push）4～8 人週；逐段 stage＋diff 檢視 3～6 人週（BAT 沒有 diff / 編輯器元件）；askpass 改走 BAT IPC 1～2 人週 | 【事實】MIT，保留版權聲明即可；不帶 `@vscode/extension-telemetry` | 【事實】`git.ts` 的執行期相依：`which`（ISC）、`byline`（MIT）、`file-type`（MIT），都很小。【推論】安裝檔影響可忽略，但要加進 `build.files` 白名單（T0546） | 【推論】相容：`git.ts` 只 import Node 模組與上述 7 個符號，可在 headless bat-server 跑（不 import electron）。askpass 提示要經 WSS 送到 client 視窗，需新 channel 與資安審查 | 【事實】`git.ts` 近 12 個月 33 次、+442 / −102 行。【估】每季挑修正 cherry-pick 約 0.5～1 人天 | 上游 `findGit` 用 `cp.exec('which git')` 等寫死字串、長時間 `spawn` 沒有 timeout，要改成符合「Child Process Spawning」規則；askpass 會讓密碼經過 BAT 行程（與 D133「不把權杖拉進行程」的精神要取捨） |
| **D 參考設計、擴充現有 `electron/handlers/git.ts`** | 不搬程式，照 VS Code 的命令與參數自己實作 | 【事實】現有 handler 459 行，全部是同步 `execFileSync`（T1100 記錄過 `[git] slow` 會卡主行程）。【估】後端要自寫 status / log / diff 解析，比 C 多 1～3 人週；UI 同 C | 無 | 無 | 【事實】現有 handler 已本機與 headless 共用 | 無上游要跟 | 自寫解析器的邊界情況（rename、子模組、非 UTF-8 路徑）要自己踩一遍 |
| **E 維持現狀，交給外部 VS Code** | 使用者用工作區選單「在 VS Code 開啟」（【事實】`Sidebar.tsx` 已有，Settings 可設 VS Code / Insiders 路徑） | 0 | 無 | 無 | 【推論】遠端工作區要靠使用者自己的 VS Code Remote（需查證 BAT 的「在 VS Code 開啟」對遠端工作區的行為） | 無 | BAT 內的 Git 面板維持唯讀 |

> 【推論】C 與 D 的 UI 工作量相同，差在後端：C 用上游已經打磨過的解析器，代價是要跟版；D 不用跟版，代價是自己處理邊界情況。因為 `git.ts` 改動很少，C 的跟版成本低於 D 多出的開發量。

---

## 3. 授權查證

| 項目 | 結論 | 依據 |
|---|---|---|
| `microsoft/vscode` repo（Code - OSS） | 【事實】MIT，Copyright (c) 2015 - present Microsoft Corporation | [`LICENSE.txt` @ 3d82c900](https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/LICENSE.txt)（最後一次變更 `60869c76`，2026-01-09） |
| Code - OSS 與 VS Code 產品的差別 | 【事實】README：「This source code is available to everyone under the standard MIT license」；「Visual Studio Code is a distribution of the Code - OSS repository with Microsoft-specific customizations released under a traditional Microsoft product license」 | [`README.md` @ 3d82c900](https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/README.md) 第 7、15 行；[VS Code 產品授權](https://code.visualstudio.com/License/) |
| `extensions/git` | 【事實】`package.json` `license: "MIT"`、`publisher: "vscode"`；README 註明「bundled with Visual Studio Code」，不經 Marketplace 發行 | [`extensions/git/package.json` @ 3d82c900](https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git/package.json) |
| `extensions/git-base` 的第三方內容 | 【事實】`cgmanifest.json` 列出 `textmate/git.tmbundle`（MIT）、`walles/git-commit-message-plus`（MIT）——commit / rebase 語法檔 | [`extensions/git-base/cgmanifest.json`](https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git-base/cgmanifest.json) |
| `extensions/git` 的 npm 相依 | 【事實】`@joaomoreno/unique-names-generator` MIT、`@vscode/extension-telemetry` MIT、`@vscode/fs-copyfile` MIT、`byline` MIT、`file-type` MIT、`picomatch` MIT、`which` ISC（`npm view <pkg> license`，2027-01-02） | npm registry |
| 根目錄 `ThirdPartyNotices.txt` | 【事實】3,440 行，涵蓋整個 repo 內嵌的第三方內容。【推論】移植時只需為實際複製的檔案保留 MIT 聲明；`git.ts` 本身是 Microsoft 原創，沒有另列的第三方程式碼 | [`ThirdPartyNotices.txt`](https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/ThirdPartyNotices.txt) |
| T0152 的 Marketplace 理由 | 【推論】**不適用**：該條款管的是「從 Marketplace 取得的 Offerings」；從 MIT repo 複製原始碼不經 Marketplace | `_ct-workorders/_report-bat-extensibility-evaluation.md` 第 78–85 行引用的 ToU 原文 |
| Open VSX 的 `vscode.git` | 【事實】由 Eclipse Theia 的 `vscode-builtin-extensions` 打包，授權檔 `LICENSE-vscode.txt` = 同一份 MIT；最新 1.95.3（2024-12-10），落後上游約兩年 | `https://open-vsx.org/api/vscode/git`（2027-01-02 查詢） |
| Eclipse Theia（若走「Theia 當宿主」） | 【事實】`@theia/scm`、`@theia/plugin-ext-vscode` 1.78.1 授權 `EPL-2.0 OR GPL-2.0-only WITH Classpath-exception-2.0`。【推論】與 D299（不打包 `EPL-2.0 OR GPL-3.0-or-later` 的 elkjs）同類，依前例不採用 | npm registry；`_ct-workorders/_decision-log.md` D299 |
| 遙測 | 【事實】`extensions/git/package.json` 帶 `aiKey`，相依 `@vscode/extension-telemetry`。【推論】移植時必須拿掉，否則 BAT 會把使用資料送到 Microsoft | 同上 `package.json` |
| BAT 本身 | 【事實】`LICENSE` = MIT（Copyright (c) 2024 TonyQ），與 MIT 來源相容 | repo 根目錄 `LICENSE` |

---

## 4. API 依賴量測

**量法**（【事實】可重現）：

1. `git clone --filter=blob:none --no-checkout --sparse --shallow-since=2026-01-01 --single-branch --branch main https://github.com/microsoft/vscode.git`，sparse 只取 `extensions/git/`、`extensions/git-base/`、授權與 README 檔；放在系統暫存目錄，沒有執行任何 build / install script，用完已刪除。
2. Python 腳本掃 `extensions/git/src/**/*.ts`（排除 `test/` 與 `.d.ts`，共 53 檔），收集 `import { … } from 'vscode'` 的具名匯入，並對 `window` / `workspace` / `commands` / `scm` / `env` / `languages` / `l10n` / `tasks` / `extensions` 等命名空間以 `<名稱>.<成員>` 正規式收集實際呼叫的成員。
3. 另以 `executeCommand('<字串>')` 正規式收集它呼叫的 workbench 命令；以 `package.json` 讀 `contributes` 與 `enabledApiProposals`。
4. 依「是否用到 UI 類符號」把每個檔案分三類（UI 類 = SCM、window、languages、Quick Pick、StatusBar、TextEditor 裝飾、Tab、Timeline、FileDecoration、Hover、CodeAction、Diagnostic、ThemeIcon / ThemeColor 等）。

**結果**：

| 項目 | `extensions/git` | `extensions/git-base` |
|---|---|---|
| 原始檔（不含測試） | 53 檔、25,484 行（另 `api/git.d.ts` 529 行） | 9 檔、968 行（含全部 `.ts`） |
| 匯入 `vscode` 的檔案 | 43 | 7 |
| 不同的頂層 `vscode` 符號 | **121** | 18 |
| 命名空間成員 | **80**：`workspace` 30、`window` 26、`env` 8、`languages` 5、`commands` 3（另 2 個是同名變數的誤判）、`l10n` 2、`tasks` 2、`scm` 1、`extensions` 1 | 5 |
| proposed API（`enabledApiProposals`） | **34**（`scmHistoryProvider`、`scmArtifactProvider`、`quickDiffProvider`、`textEditorDiffInformation`、`tabInputTextMerge`、`workspaceTrust`、`agentsWindowConfiguration` …） | — |
| 呼叫的 workbench 命令（不含 `git.*`） | 22 種：`setContext` ×26、`vscode.open` ×10、`workbench.view.scm` ×8、`vscode.openFolder` ×8、`_workbench.openMultiDiffEditor`、`_open.mergeEditor`、`mergeEditor.acceptMerge`、`vscode.diff`、`_aiEdits.*`、`_chat.editSessions.accept` … | — |
| `contributes` | 命令 183、選單貢獻點 30、子選單 9、設定 105、顏色 11、`viewsWelcome` 20、快捷鍵 3 | — |
| 相依 | `extensionDependencies: ["vscode.git-base"]` | — |
| 進入點 | `main: ./out/main`，**沒有 `browser`** | 有 browser 版 |
| `activationEvents` | `*`、`onEditSession:file`、`onFileSystem:git`、`onFileSystem:git-show` | — |

**依 UI 耦合分類的行數**（【事實】）：

| 類別 | 行數 | 佔比 | 代表檔案 |
|---|---|---|---|
| 完全不 import `vscode` | 1,264 | 5% | `cache.ts`、`api/git.constants.ts`、`ipc/ipcClient.ts`、`askpass-main.ts`、`worktreeInclude.ts` |
| import `vscode` 但沒有 UI 符號 | 7,133 | 28% | **`git.ts` 3,670（7 個符號）**、`util.ts` 897、`api/api1.ts` 629、`operation.ts` 291、`askpassManager.ts` 313、`ipc/ipcServer.ts` 128 |
| 用到 UI 符號 | 17,087 | 67% | `commands.ts` 5,902、`repository.ts` 3,660、`model.ts` 1,377、`blame.ts` 764、`historyProvider.ts` 616、`timelineProvider.ts` 597 |

【推論】`repository.ts`（3,660 行，39 個符號，含 `SourceControl`、`SourceControlResourceGroup`、`FileDecoration`、`window`）是「狀態模型＋SCM UI 綁定」混在一起，拆開的成本接近重寫；實際值得搬的只有 `git.ts` 這一層（加上 `util.ts` 的部分工具、`operation.ts`、型別與常數）。

**`git.ts` 的 `vscode` 用法**（【事實】）：`workspace.getConfiguration('git')` / `onDidChangeConfiguration`（讀 git 設定）、`Uri.file(...)`（status 解析結果的路徑型別）、`LogOutputChannel`（日誌）、`Progress<{increment}>`（clone 進度）、`CancellationToken` / `CancellationError`（取消）、`ConfigurationChangeEvent`。【估】shim 約 100～200 行。

---

## 5. 功能差距

「只靠延伸模組」= 延伸模組自己算出結果、發出 git 命令；「要 workbench UI」= 結果要靠 VS Code workbench 的畫面呈現或互動，移植時 UI 要重做。

| 功能 | BAT 現況 | VS Code：只靠延伸模組的部分 | VS Code：要 workbench UI 的部分 | 走 C 時 BAT 要自己做的 |
|---|---|---|---|---|
| 狀態 / 變更清單 | ✅ `git:status` | `GitStatusParser`、`Repository.getStatus` | SCM 檢視（資源群組、檔案裝飾） | React 變更清單 |
| stage / unstage 整檔 | ❌ | `Repository.add` / `stage` / `reset` / `restore` | SCM 檢視的按鈕與右鍵選單 | 按鈕＋新 channel |
| 逐段 / 逐行 stage | ❌ | `staging.ts` 算 patch、`Repository.apply` | diff 編輯器、`TextEditorDiffInformation`（proposed）、gutter 工具列 | diff 檢視元件（BAT 目前沒有） |
| commit / amend / 訊息驗證 | ❌ | `Repository.commit`、訊息範本、hooks | SCM 輸入框、驗證提示、action button | 提交框 |
| 分支建立 / 切換 / 刪除 / 改名 | 🟡 只顯示 `git:branch` | `branch` / `checkout` / `deleteBranch` / `renameBranch` | Quick Pick | 選單 / Dialog |
| stash | ❌ | `createStash` / `popStash` / `applyStash` / `dropStash` / `showStash` | Quick Pick、multi-diff 檢視 | 清單＋檢視 |
| fetch / pull / push / 認證 | ❌（只在終端） | `fetch` / `pull` / `push` / `pushRefWithLease`、askpass（`GIT_ASKPASS` 腳本＋IPC） | 輸入框（帳密、SSH passphrase）、進度通知 | 帳密提示 Dialog（經 IPC / WSS） |
| 自動 fetch | ❌ | `autofetch.ts`（計時、視窗焦點） | 通知 | 計時器＋設定 |
| 衝突處理 | ❌ | 偵測合併狀態、`mergeAbort`、`rebaseAbort` / `Continue` | **merge 編輯器（在 workbench 裡，不在延伸模組）** | 三方合併 UI（工作量最大，可先只做「在 VS Code 開啟」） |
| blame | ❌ | `Repository.blame`、解析 | 行尾裝飾、hover、狀態列 | 需要編輯器元件；BAT 沒有程式碼編輯器 |
| timeline / 檔案歷史 | ❌ | `timelineProvider.ts`、`logFile` | Timeline 檢視 | 檔案歷史清單 |
| 提交圖 | ✅ `git-panel/`（SVG） | `historyProvider.ts` | SCM Graph 檢視 | 已有 |
| cherry-pick / revert / reset / tag | ❌ | 對應方法都在 `git.ts` | Quick Pick / 確認對話框 | 選單 |
| worktree | ✅（CT worktree、Agent 面板 `WorktreeManager`） | `addWorktree` / `deleteWorktree` / `getWorktrees` | SCM artifact 檢視 | 已有（另一套實作） |
| clone | ✅ git-scaffold（simple-git，T0429） | `cloneManager.ts` | 輸入框、資料夾對話框 | 已有 |

---

## 6. 維護成本

【事實】（`git log --since=2026-01-02`，排除 1 個 shallow 邊界 commit）：

| 範圍 | 近 12 個月 commit 數 | 行數變動 |
|---|---|---|
| `extensions/git` 全部 | 228（227 個有父 commit） | `src/`：+11,315 / −2,929 |
| `extensions/git/src/git.ts` | 33～34 | +442 / −102 |
| `extensions/git/src/repository.ts` | 69 | — |
| `extensions/git/package.json` | 50 | — |
| `extensions/git/src/api/git.d.ts` | 18 | — |
| `extensions/git-base` | 16 | — |

- 【事實】每月 commit 數：2026-01 33、02 17、03 37、04 11、05 10、06 2、07 6、08 1、09 6、10 12、11 55、12 38。最近兩個月集中在 worktree、agent / chat 整合、SCM 檢視體驗（例：`fix(git): restore Commit (Amend) for detached HEAD`、`Git - Migrate Worktree Changes …`）。
- 【推論】路線 A 要跟的是整個模組＋proposed API，每月都有破壞性變動的可能；路線 C 只跟 `git.ts`，每年約 33 次、淨增約 340 行，多數是新命令參數與錯誤訊息，可以每季檢視一次、只挑需要的修正。【估】每季 0.5～1 人天。
- 【推論】路線 B 的維護落在 code-server / openvscode-server 的發版節奏（跟 VS Code 每月一版），加上 BAT 自己的嵌入層。

---

## 7. 推薦與 PoC

**推薦**：

1. **現在：維持 E。** PLAN-081 優先級低，BAT 的定位是終端＋塔台，使用者在分頁裡直接打 `git` 或用「在 VS Code 開啟」都能完成寫入型操作。
2. **要在 BAT 面板補寫入型 git 功能時：走 C。** 理由：`git.ts` 幾乎不碰 VS Code API、授權 MIT、近一年改動小、能在 headless bat-server 跑；順便把現有同步 `execFileSync`（T1100 記錄過的主行程停頓來源）換成非同步 `spawn`。
3. **不走 A、B。** A 等於重做 workbench 或引入第二套 UI 框架（codingame 的 git 套件已停更），B 是嵌一整個 VS Code（+100～180 MB、常駐 server、UI 規則衝突），兩者都和「BAT 原生面板」的目標不符。Theia 另有 EPL / GPL 授權問題（D299 前例）。

**最小 PoC（建議開一張實作工單，1～2 人週【估】）**：

- 範圍：把 `git.ts` 的 `Git` / `Repository`（只留 `getStatus`、`add`、`reset`、`commit`）與 `GitStatusParser` 複製到 `electron/git/vscode-git/`，檔頭保留 MIT 版權聲明並註明來源 commit；`vscode` 符號換成 shim（設定從 BAT settings 讀、日誌走 `logger`、`Uri` 換成路徑字串）。
- 一併搬 `git.test.ts` 裡 `GitStatusParser` 相關的測試，放在 vitest 收得到的位置。
- 新 channel：`git:stage` / `git:unstage` / `git:commit`，經 `registerHandler` 註冊、本機與 headless 共用、不 import electron、`execFile` / `spawn` 陣列參數＋timeout、路徑參數加進 `path-aware-channels.ts`。
- 畫面：`GitPanel.tsx` 的變更清單加勾選與提交框。
- 不做：askpass（fetch / pull / push）、逐段 stage、衝突處理。
- 驗收：本機與一個 WSL 遠端視窗各做一次 stage → commit；`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠；安裝檔白名單補上 `which` / `byline`（若用到）。

**下一步（PoC 之後再決定）**：

1. askpass：評估「只支援 credential helper / SSH agent，不在 BAT 內輸入密碼」是否足夠；若要內建提示，另開資安審查（密碼經過主行程與 WSS）。
2. 逐段 stage：先決定 BAT 要不要引入 diff 檢視元件（目前沒有編輯器 / diff 函式庫，新增執行期相依要塔台決策）。
3. 衝突：維持「在 VS Code 開啟」處理。

**什麼情況下重新評估 A / B**：

- BAT 因為其他需求決定內嵌 Monaco 與 VS Code workbench 元件（例如要做完整的程式碼編輯）；
- codingame 或其他相容層恢復支援 git 模組（目前 deprecated，需要 Node extension host）；
- 使用者明確要「BAT 裡有完整 VS Code SCM 體驗」，而且接受 100 MB 以上的安裝檔增量或首次使用下載。

---

## 8. 參考連結

- VS Code（Code - OSS）原始碼，本次量測的 commit：<https://github.com/microsoft/vscode/tree/3d82c900b387d9694f7bdc6ebda7218fb334b910>
  - `LICENSE.txt`：<https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/LICENSE.txt>
  - `README.md`（Code - OSS 與 VS Code 產品的差別）：<https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/README.md>
  - `extensions/git/`：<https://github.com/microsoft/vscode/tree/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git>
  - `extensions/git/src/git.ts`：<https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git/src/git.ts>
  - `extensions/git-base/cgmanifest.json`：<https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git-base/cgmanifest.json>
  - `ThirdPartyNotices.txt`：<https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/ThirdPartyNotices.txt>
- VS Code 產品授權：<https://code.visualstudio.com/License/>
- `@codingame/monaco-vscode-api`（41.0.0）：<https://github.com/CodinGame/monaco-vscode-api>；VS Code Server 接法：<https://github.com/CodinGame/monaco-vscode-api/wiki/How-to-install-and-use-VSCode-server-with-monaco‐vscode‐api>
- `@codingame/monaco-vscode-git-default-extension`（1.85.2，deprecated）：<https://www.npmjs.com/package/@codingame/monaco-vscode-git-default-extension>
- code-server：<https://github.com/coder/code-server>；openvscode-server：<https://github.com/gitpod-io/openvscode-server>
- Open VSX `vscode.git`：<https://open-vsx.org/extension/vscode/git>；打包來源 <https://github.com/eclipse-theia/vscode-builtin-extensions>
- Eclipse Theia：<https://github.com/eclipse-theia/theia>
- BAT 內部：`_ct-workorders/_report-bat-extensibility-evaluation.md`（T0152）、`electron/handlers/git.ts`、`src/components/GitPanel.tsx`、`src/components/git-panel/`、`src/components/Sidebar.tsx`（「在 VS Code 開啟」）、CLAUDE.md「Child Process Spawning」「Packaging / Release 前置檢查」、決策 D299
