# T1210 研究報告：Git 面板逐段 / 逐行 stage

- **工單**：T1210（PLAN-081，U-308：B，D1167）
- **撰寫時間**：2027-01-02 (UTC+8)
- **量測對象**：BAT `main` @ `7348b797`；VS Code（Code - OSS）`extensions/git/src` @ [`3d82c900`](https://github.com/microsoft/vscode/tree/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git/src)（與 T1199 / T1202 同一個 commit）；GitHub Desktop `development` @ `729d4d75`（2027-01-02 取得）；本機 git 2.56.1.windows.2、Node v26.15.1、npm 12.2.3、esbuild 0.28.2（repo 內的）
- **標示**：【事實】= 本次實際量到或讀到原文；【推論】= 根據事實的判斷；【估】= 工作量估計（沒有實測）
- **範圍**：唯讀研究。PoC 與套件量測都在系統暫存目錄進行，沒有改 repo 的產品程式、沒有裝相依；用完已刪除。

---

## 1. 結論摘要

1. **推薦：不引入 diff 編輯器套件，擴充 BAT 自己的 diff 畫面，後端用「方案 C」算出新的 index 內容。** 三個理由：
   - 【事實】PoC 的 14 個案例中，方案 C（host 用 JS 從「index 內容＋使用者選的行」重建 blob，`git hash-object -w --stdin` **不帶** `--path`，再 `git update-index --cacheinfo <index 的 mode>`）全部通過，包含 CRLF、末行無換行、Big5、rename、執行位元、未追蹤檔、部分 unstage、過期 diff 偵測。
   - 【事實】VS Code 的做法（方案 A，用 `hash-object --path`）在「index 存 CRLF＋`core.autocrlf=true`」時把整個檔案轉成 LF；GitHub Desktop / lazygit 類的做法（方案 B，自組 patch＋`git apply --cached`）在「原檔末行沒有換行、只選後面新增的行」時，`git apply` 接受 patch 但 index 變成 `"a\nb\njk\n"`（兩行接成一行，**沒有報錯**）。
   - 【推論】diff 編輯器套件（Monaco、CodeMirror）自己算 diff，切出的區塊和 `git diff` 不一定一樣，要在兩套行範圍之間對照；BAT 直接畫 git 自己的 hunk，使用者選的每一行就是 patch 裡的那一行，不需要對照。
2. **BAT 現在的 diff 畫面**（`src/components/GitPanel.tsx:69` `DiffView`）是 `<pre>` 逐行上色，沒有行號、沒有選取；「未提交的變更」的 diff 是 `git diff HEAD`（`electron/handlers/git.ts:284`），**已暫存與未暫存混在一起**。要做逐段 / 逐行 stage，第一步是拆成「未暫存 = `git diff`」與「已暫存 = `git diff --cached`」兩份。它可以擴充成可選取的 diff 畫面，不需要編輯器元件。
3. **候選元件**（【事實】esbuild minify 量測，詳見 §3）：Monaco 核心＋diff editor JS 2,744 KB（gzip 711 KB）＋ worker 332 KB；CodeMirror 6 merge（不含語言）274 KB（gzip 89 KB）；diff2html 66 KB（gzip 18 KB）；`@git-diff-view/react` 1,205 KB（gzip 340 KB，含完整 highlight.js）。授權都可用（MIT 為主；Monaco 帶 `dompurify` MPL-2.0 OR Apache-2.0、diff2html 帶 Apache-2.0 的 `@profoundlogic/hogan`）。
4. **VS Code `staging.ts` 能搬的部分很小**：【事實】239 行，import 6 個 `vscode` 符號（`TextDocument`、`Range`、`Selection`、`Uri`、`TextEditor`、`TextEditorDiffInformation`）＋ `./uri`。純計算的 `applyLineChanges` 等函式配一個約 10 行的 `TextDocument` shim 就能跑（PoC 原樣搬過：8 個案例通過、1 個失敗（§4.3 的 CRLF 案例）、二進位如預期拒絕）；但行範圍來源 `TextEditorDiffInformation` 是 workbench 的 diff editor（proposed API），搬不過來。BAT 要用的話，行範圍改從 `git diff -U0` 的 hunk 標頭取得。【推論】方案 C 比搬 `staging.ts` 更合適（§4）。
5. **遠端（WSL / SSH / Docker）**：【推論】全部計算放在 host（`electron/git/`，不 import electron，本機與 headless 共用），原始 bytes 不離開 host；WSS 上只傳「顯示用文字」與「選了哪幾行（索引）＋ diff 指紋」。路徑沿用 T1202 的規則（repo 相對路徑兩邊相同，只有 `cwd` 是 path-aware）。
6. **分階段**【估】：P1 逐段（hunk）stage / unstage＋拆分兩份 diff：1～1.5 人週；P2 逐行選取：1～2 人週；P3（選做）語法上色、並排檢視、行內差異、虛擬捲動：1～2 人週。**推薦方案不需要塔台決定新相依**；若塔台改選 CodeMirror 或 Monaco，要決定的點列在 §7。

---

## 2. BAT 現況

| 項目 | 現況 | 依據 |
|---|---|---|
| diff 畫面 | 【事實】`DiffView` 把 diff 字串 `split('\n')`，依行首 `+` / `-` / `@@` / `diff ` 加 class，放在 `<pre>`；沒有行號、沒有 hunk 操作、沒有選取，也沒有虛擬捲動 | `src/components/GitPanel.tsx:69-94`；樣式 `src/styles/file-browser.css:661-692`（顏色寫死 `#4ec9b0` / `#f44336`，沒有分淺色主題） |
| 「未提交的變更」的 diff | 【事實】`git:diff` 沒有指定 commit 時跑 `git diff HEAD -- <path>`：index 與工作目錄的變更合在一起；`maxBuffer` 5 MB、同步 `execFileSync`、`encoding: 'utf-8'` | `electron/handlers/git.ts:280-288` |
| 未追蹤檔的 diff | 【事實】renderer 用 `fs:readFile` 讀檔，自己拼一段 `new file` diff 字串 | `src/components/GitPanel.tsx:192-204` |
| T1202 的暫存清單 | 【事實】`WorkingChangesPanel` 分「已暫存 / 變更」兩組（`groupChanges`），點檔案呼叫 `onSelectFile(path)`——**沒有帶是哪一組**，所以兩組點同一個檔看到的是同一份 `git diff HEAD` | `src/components/git-panel/git-changes-model.ts:29-46`、`src/components/GitPanel.tsx:300-308` |
| 寫入後端 | 【事實】移植的 `git.ts` 有 `stream` 與 Buffer 版 `exec`；`_exec` 的 stdin 只收 UTF-8 字串（`child.stdin!.end(options.input, 'utf8')`），stdout 以 UTF-8 解碼。上游 `Repository.apply` / `stage` / `hashObject` **沒有移植** | `electron/git/vscode-git/git.ts:1-33`（檔頭的 Kept / Left out 清單）、`:106-107`、`:370-371`、`:404` |
| 遠端路由 | 【事實】`git:changes` / `stage` / `unstage` / `commit` 在 `PROXIED_CHANNELS`、`path-aware-channels.ts` 標 `first-string`（只有 cwd 是 client 路徑），handler 另拒 `ctx.helper`；WSS 單一 frame 上限 32 MiB | `electron/remote/protocol.ts:67`、`electron/remote/path-aware-channels.ts:50-55`、`electron/handlers/git.ts:327-333`、`electron/remote/ws-limits.ts:13` |
| 現有前端相依 | 【事實】React 18、`highlight.js` ^11.11.1（`PathLinker.tsx` 以 `highlight.js/lib/core` 註冊部分語言）、`marked`、`mermaid`、xterm；**沒有**編輯器或 diff 套件 | `package.json`、`src/components/PathLinker.tsx:2-12` |
| renderer 打包 | 【事實】renderer 相依由 vite 打進 `dist/`（asar 內），不經 `build.files` 的 `node_modules` 白名單（白名單只管主行程 `require` 的套件）。現有 `dist/` 6.3 MB，主 chunk `index-*.js` 1,095,410 bytes（2026-12-22 的本機建置） | `package.json` `build.files`；`dist/assets/` |
| CSP | 【事實】`script-src 'self' 'unsafe-inline'`，沒有 `worker-src` / `style-src`；以 `win.loadFile(dist/index.html)` 載入 | `index.html:6`、`electron/main.ts:2015` |

**能不能擴成「選取行 / hunk → stage」**：【推論】可以。`DiffView` 本來就是逐行 render，加上「行號欄＋每個 hunk 標頭的按鈕＋每行可勾選」是 React 層的工作；資料改成 host 回傳的結構化 hunk（不要在 renderer 解析字串），行數多時改用 `git-panel/useVirtualizer.ts`（提交圖已在用）。

---

## 3. 候選元件比較

### 3.1 量測方法

【事實】在系統暫存目錄建一個空專案，`npm install --ignore-scripts` 裝候選套件（沒有在 repo 內安裝）；每個候選寫一個最小入口（例：Monaco 只 import `editor.api.js` 並呼叫 `createDiffEditor`；CodeMirror 只用 `@codemirror/view` / `state` / `merge` 的 `unifiedMergeView`），以 repo 內的 esbuild 0.28.2 `--bundle --minify --format=esm --target=chrome130`、`react` / `react-dom` 設 external 打包，量 JS / CSS 原始與 gzip 大小。**renderer 記憶體沒有量**（要在 BAT 裡實際掛上元件才量得到，見 §6 P3）。

### 3.2 結果

| 候選 | 版本（npm，2027-01-02） | 授權 | 打包後 JS（gzip） | 其他資產 | Electron 45 / Vite 7 | i18n / 主題 | 維護 |
|---|---|---|---|---|---|---|---|
| **Monaco diff editor**（`monaco-editor`） | 0.58.0，unpacked 78 MB | 【事實】MIT；相依 `dompurify` 3.4.17 `(MPL-2.0 OR Apache-2.0)`、`marked` 14.0.0 MIT（BAT 已有 `marked` 17，會有第二份）、`@vscode/diff` MIT | 【事實】只用核心 `editor.api`：2,744 KB（711 KB）；預設 `import 'monaco-editor'`（含全部語言）：4,550 KB（1,188 KB） | 【事實】CSS 91 KB（核心）/ 176 KB（全部）；diff 計算用的 worker 332 KB（99 KB）；codicon 字型 151 KB | 【事實】ESM 可被 esbuild 打包。【推論】Vite 要另設 worker（`?worker`＋`self.MonacoEnvironment`）；CSP 沒有 `worker-src` 時退回 `script-src 'self'`，同源 worker 應可載入，但 `file://` 下的 worker 沒有實測 | 【事實】內含 `esm/vs/nls/lang/zh-tw`；主題用 `defineTheme` / `setTheme` | 【事實】Microsoft 維護、頻繁發版 |
| **CodeMirror 6 merge**（`@codemirror/merge`） | 6.13.0（2026-11-25），另需 `@codemirror/view` 6.44.5 / `state` 6.7.6 / `language` 6.13.1 | 【事實】全部 MIT（含 `style-mod`、`w3c-keyname`、`crelt`、`@marijn/find-cluster-break`、`@lezer/*`） | 【事實】不含語言：274 KB（89 KB）；加 JavaScript / TypeScript 語言＋上色：388 KB（133 KB） | 無（樣式以 `style-mod` 注入） | 【推論】純 ESM、沒有 worker，和 Vite 7 / Electron 45 相容；CSP 沒有 `style-src` 限制，注入樣式不受影響 | 【事實】`EditorState.phrases` 翻譯；merge 只有 3 個字串（`Accept` / `Reject` / `Revert this chunk`）。主題用 `EditorView.theme`，可以用 CSS 變數 | 【事實】核心作者持續發版（view 2026-12-24） |
| **diff2html** | 3.8.34（2026-12-28） | 【事實】MIT；相依 `diff` ^9（BSD-3-Clause）、`@profoundlogic/hogan` 3.0.4（Apache-2.0） | 【事實】66 KB（18 KB） | 要另外帶它的 CSS | 【推論】相容 | 【推論】輸出 HTML 字串，要用 `dangerouslySetInnerHTML`；UI 字串少 | 【事實】持續發版 |
| **`@git-diff-view/react`** | 0.1.8（2026-10-15），0.x | 【事實】MIT；相依 `fast-diff` 1.3.0（Apache-2.0）、`lowlight`、`highlight.js` | 【事實】1,205 KB（340 KB，含完整 highlight.js） | CSS | 【推論】相容（React 18 peer） | 【推論】未查 | 【推論】仍是 0.x，API 可能變 |
| **自製**（擴充 `DiffView`，資料來自 `git diff`） | — | 無新授權 | 【推論】數 KB（不含語法上色；上色沿用已打包的 `highlight.js/lib/core`） | 無 | 無相容問題 | 【推論】i18next 與 BAT 的 CSS 變數，和其他面板一致 | BAT 自己維護 |

### 3.3 比較結論

- 【推論】**Monaco**：功能最完整，但要多約 3 MB 的 renderer 程式（asar 內 `dist/` 約 +50%）、要設 worker，而且它是「編輯器」，逐行 stage 在 VS Code 裡也是靠 extension 把 diff editor 的選取換算回 git 的行範圍（§4）。只有在 BAT 決定要有完整的程式碼編輯器時才值得（T1199 §7 的「重新評估 A / B」條件）。
- 【推論】**CodeMirror 6 merge**：大小可以接受（gzip 約 89 KB）、授權乾淨、沒有 worker。它的 `unifiedMergeView` 提供逐區塊 Accept / Reject，但區塊是它自己的 diff 演算法算的，和 `git diff`（含 `diff.algorithm`、indent heuristic 等設定）不一定一樣；要把結果寫回 index，等於走方案 A（用內容而不是 patch），還要先取得工作目錄經 git clean filter 後的內容。適合「之後要在 diff 裡直接編輯工作檔」的情況。
- 【推論】**diff2html**：只省下 BAT 已經有的「解析＋排版」（現有 `DiffView` 25 行），還要插 HTML 字串、再靠 DOM 事件做選取；和 React 元件化的 Git 面板不合，不推薦。
- 【推論】**`@git-diff-view/react`**：0.x、帶完整 highlight.js（BAT 只載入部分語言），沒有現成的「選行 → 產生 patch」；不推薦。
- 【推論】**自製**：逐段 / 逐行 stage 需要的只是「畫出 git 的 hunk、每行可選、按鈕送出選了哪幾行」，不需要編輯能力。自製沒有新相依、沒有授權與白名單決策、渲染的行與 patch 一對一。缺點是語法上色、並排檢視、行內（字元級）差異要自己做（§6 P3）。

---

## 4. 部分 patch 的產生方式

### 4.1 VS Code `staging.ts`（@ `3d82c900`）

【事實】（`extensions/git/src/staging.ts`，239 行）

- import：`TextDocument, Range, Selection, Uri, TextEditor, TextEditorDiffInformation`（`vscode`）、`fromGitUri, isGitUri`（`./uri`）（第 6–7 行）。
- 純計算、只靠 `TextDocument` / `Range` / `Selection` 的函式：`applyLineChanges`（16–58）、`toLineRanges`（60–93）、`getModifiedRange`（95–107）、`intersectDiffWithRange`（109–143）、`invertLineChange`（145–152）、`compareLineChanges`（188–208）。
- 依賴 workbench 的：`toLineChanges(diffInformation: TextEditorDiffInformation)`（154–186）與 `getIndexDiffInformation` / `getWorkingTreeDiffInformation` / `getWorkingTreeAndIndexDiffInformation`（210–228）——行範圍來自 VS Code diff editor 算好的 `textEditor.diffInformation`（proposed API `textEditorDiffInformation`，T1199 §4）。
- 呼叫流程（`commands.ts`）：`stageSelectedChanges`（1819–1852）取工作目錄 diff 的行範圍，與使用者在「修改後」那一側的選取交集（`intersectDiffWithRange`），`_stageChanges`（1981–1995）以 index 內容（`toGitUri(..., '~')`）為原文、套用選中的變更，得到**整份新內容**；`unstageSelectedRanges`（2105–2164）以 HEAD 內容為原文、把選中的變更反轉後套用。
- 寫入（`git.ts`）：`Repository.stage(path, data)`（2151–2191）= `git hash-object --stdin -w --path <path>` → 以 `HEAD` 的 mode（不在 HEAD 就用 `100644` 並加 `--add`）`git update-index --cacheinfo`。**沒有用 `git apply`**；`Repository.apply`（1872–1895）是給其他命令用的。
- 【事實】小問題：檔案在 HEAD 時，`add` 是空字串，仍被放進 argv（`['update-index', '', '--cacheinfo', …]`）；本機 git 2.56.1 會印 `Ignoring path ` 但 exit 0，結果正確。
- 【推論】選取的粒度：使用者只能選「修改後」那一側的行；一個 hunk 同時有刪除和新增時，行數相同就逐行配對（124–133 行的 heuristic），否則整段原文保留。也就是「只 stage 某幾行刪除」做不到，要選整段。

**能不能搬**：【事實】PoC 把 `applyLineChanges` 原樣搬過（`Range` 換成四個數字），配 10 行左右的 `TextDocument` shim（`lineCount`、`lineAt(n).range.end.character`、`getText(range)`），行範圍改從 `git diff -U0` 的 `@@ -a,b +c,d @@` 換算成 `LineChange`（4 行）。【推論】技術上可以搬，授權 MIT（與 T1202 相同，保留檔頭）；但 §4.3 的量測顯示它的寫入方式有 CRLF 問題，而且選取粒度比方案 B / C 粗，所以**不推薦照搬**，只參考它「寫整份 blob、不靠 `git apply`」的思路。

### 4.2 三種做法

| 做法 | 怎麼做 | 來源 |
|---|---|---|
| **A（VS Code）** | 原文 = `git show :<path>`、修改後 = 工作檔 bytes；選中的 `LineChange` 套用後得到新內容 → `hash-object -w --stdin --path <path>` → `update-index --cacheinfo <mode>,<hash>,<path>` | `staging.ts` / `commands.ts` / `git.ts` @ `3d82c900` |
| **B（patch）** | `git diff -- <path>`（index vs 工作目錄）→ 保留選中的 `+` / `-`；沒選的 `-` 改成 context、沒選的 `+` 丟掉；重算 hunk 標頭 → `git apply --cached --whitespace=nowarn -`（unstage：`git diff --cached` 反向套用 `-R`） | GitHub Desktop `app/src/lib/patch-formatter.ts` `formatPatch`、`app/src/lib/git/apply.ts` `applyPatchToIndex`（@ `729d4d75`，`git apply --cached --unidiff-zero --whitespace=nowarn -`；MIT） |
| **C（本次提出）** | 同 B 取 `git diff`，但不組 patch：host 以 `git show :<path>` 的 bytes 為基底，依 hunk 逐行重建（context / 沒選的 `-` 照抄原文、選中的 `-` 跳過、選中的 `+` 寫入、沒選的 `+` 不寫；接在沒換行的行後面時先補 `\n`）；每一行 context / `-` 都和基底比對，不符就回 STALE → `hash-object -w --stdin`（**不帶 `--path`**，不再跑一次 filter）→ `update-index --cacheinfo <index 的 mode>`。unstage = 以 `HEAD:<path>` 為基底、套用 `git diff --cached` 中**沒選**的行 | — |

【推論】C 正確的前提：`git diff`（index vs 工作目錄）兩側都是 git 的「clean」形式（已套用 `core.autocrlf` / `.gitattributes` 的轉換），index blob 也是 clean 形式；所以用 diff 的行重建 index 內容，結果已經是 clean 形式，不能再讓 `--path` 跑一次 filter。

### 4.3 PoC 結果

【事實】量法：Node 腳本在系統暫存目錄為每個案例建新 repo（系統設定 `core.autocrlf=true`，是 Git for Windows 預設；個別案例另設），改工作檔後各做法 stage 指定的變更，再以 `git show :<path>` 比對預期的 index 內容。全部檔案內容以 latin1 字串處理（1 byte = 1 字元）。

| 案例 | A | B | C |
|---|---|---|---|
| LF，兩個 hunk 只 stage 第一個 | PASS | PASS | PASS |
| 一段新增兩行，只 stage 第一行 | —（未測；PoC 的 A 以 hunk 為單位） | PASS | PASS |
| 工作檔 CRLF、`autocrlf=true`、index LF | PASS | PASS | PASS |
| index 與工作檔都是 CRLF、`autocrlf=false` | PASS | PASS | PASS |
| **index 存 CRLF、之後才開 `autocrlf=true`** | **FAIL：整個檔案被轉成 LF** | PASS | PASS |
| 末行無換行，改最後一行（仍無換行） | PASS | PASS | PASS |
| 末行無換行，補換行並新增一行，全選 | PASS | PASS | PASS |
| **同上，只選新增的那一行** | — | **FAIL：`git apply` 成功但 index = `"a\nb\njk\n"`** | PASS（`"a\nb\nj\nk\n"`） |
| Big5（非 UTF-8）檔案，只 stage 一行 | PASS | PASS | PASS |
| 二進位檔 | 拒絕（預期） | 拒絕（預期） | 拒絕（預期） |
| `git mv` 之後再改內容 | PASS | PASS | PASS |
| 執行位元 `100755` 保留 | PASS | PASS | PASS |
| 未追蹤檔（先 `git add --intent-to-add`），stage 部分行 | — | PASS | PASS |
| 部分 unstage | — | PASS（`-R`） | PASS |
| diff 取得後 index 被別人改過（過期） | — | 拒絕（`patch failed`） | 拒絕（STALE） |

- 【事實】B 的損毀案例：原檔 `a\nb\nj`（沒有結尾換行）改成 `a\nb\nj\nk\n`，diff 是 `-j` / `\ No newline at end of file` / `+j` / `+k`；只選 `+k` 時，`-j` 變成 context 並帶著「沒有換行」標記，`git apply --cached` exit 0，index 變成 `a\nb\njk\n`。GitHub Desktop 的 `formatPatch` 也是「沒選的刪除改成 context、標記照加」（第 191–205 行一帶）。【推論】GitHub Desktop 可能有同樣問題（沒有在 Desktop 本身實測）。
- 【事實】A 的 CRLF 案例：`hash-object --path` 套用 `autocrlf=true` 的轉換，把 index 原本的 CRLF 全部轉成 LF。【推論】VS Code 用的是同一組命令，應該也會這樣（沒有在 VS Code 本身實測）。

### 4.4 BAT 端的邊界與規則（方案 C）

| 邊界 | 做法 |
|---|---|
| CRLF / `core.autocrlf` / `.gitattributes` `eol` | 【事實】PoC 三種組合都通過。規則：只用 `git diff` 的行與 `git show :<path>` 的 bytes，`hash-object` 不帶 `--path` |
| 二進位 | 【事實】`git diff` 印 `Binary files … differ`，PoC 拒絕。規則：只允許整檔 stage（現有 `git:stage`） |
| 末行無換行 | 【事實】C 以「接在沒換行的行後面先補 `\n`」處理，兩個案例都通過。規則：單元測試要涵蓋「只選標記前 / 後的行」的組合 |
| rename | 【事實】index 內已 rename（`git mv`）再改內容：以新路徑 diff，通過。【推論】部分 unstage 一個 rename：`git diff --cached -- <新路徑>` 會是整檔新增（舊路徑不在 pathspec），要另外以 `HEAD:<舊路徑>` 當基底；P1 建議 rename 只允許整檔 unstage |
| 非 UTF-8 | 【事實】Big5 通過（以 bytes 處理）。【推論】規則：host 處理原始 bytes（`git.ts` 的 `_exec` 只收 / 回 UTF-8 字串，要改用 Buffer 版 `stream` / `exec`，標 `BAT (T####)`）；給畫面的文字另外解碼（UTF-8 解不開的顯示替代字元，不影響 stage 結果）。UTF-16 等非 ASCII 相容編碼 git 視為二進位或行切錯，一律只允許整檔 |
| 未追蹤檔 | 【推論】不要先 `git add -N`（使用者取消時 index 會留一個空項目）：以空內容為基底、用 `git diff --no-index` 或直接讀檔的行，`update-index --add --cacheinfo 100644`（Windows `core.filemode=false`；其他平台依檔案執行位元） |
| 過期 | 【事實】C 在 context / 刪除行與基底不符時拒絕。【推論】另加「diff 指紋」：畫面拿到 diff 時附 host 算的雜湊，送出時 host 重跑 `git diff` 比對，不符回 `STALE`、畫面重讀；避免工作檔在中間被改而 stage 到使用者沒看過的內容 |
| 使用者的 git 設定 | 【推論】取 diff 時固定 `--no-color --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/`，不受 `color.diff`、`diff.external`、`diff.<driver>.textconv`、`diff.noprefix` 影響 |
| filter（Git LFS 等）、子模組、只改 mode | 【推論】`git check-attr filter -- <path>` 有值、`git diff` 出現 `Subproject commit`、或沒有 hunk 只有 `old mode` / `new mode` → 只允許整檔 |
| 大檔 | 【推論】沿用 `git:diff` 的 5 MB 上限；超過只允許整檔。WSS 單一 frame 32 MiB |
| 子程序規則 | 【推論】照 T1202：`spawn`＋timeout、`GIT_TERMINAL_PROMPT=0`、Windows `-c core.longpaths=true`、路徑放 `--` 後並經 `resolveRepoPaths`；內容走 stdin；日誌不記路徑與內容 |

---

## 5. 遠端視窗（WSL / SSH / Docker）

- 【事實】git 在 host 執行（本機 = Electron 主行程；遠端 = headless bat-server），T1202 的 `git:*` 寫入 channel 已是 proxied、path-aware `first-string`、拒 helper。
- 【推論】新 channel 的形狀（建議）：
  - `git:file-diff(cwd, path, side: 'unstaged' | 'staged')` → `{ ok, diffId, binary, tooLarge, hunks: [{ header, lines: [{ kind, oldNo, newNo, text }] }] }`：`text` 是顯示用（UTF-8 解碼）；`diffId` 是 host 對原始 diff bytes 算的雜湊。
  - `git:stage-lines(cwd, path, side, diffId, selection: [{ hunk, lines: number[] }])` → `{ ok } | { ok: false, code: 'STALE' | … }`：只傳索引，不傳內容；host 重跑 diff 比對 `diffId`，在 host 用原始 bytes 重建。
  - 兩個都加進 `PROXIED_CHANNELS`、`path-aware-channels.ts`（`first-string`）、headless 的 channel 狀態表；不進 `HELPER_CHANNEL_ROLES`，handler 另拒 `ctx.helper`。
- 【推論】好處：非 UTF-8 檔案在 client 與 host 之間不會被轉碼；payload 只有一份顯示文字。舊 bat-server 沒有新 channel 時，畫面停用逐段 / 逐行按鈕（沿用 `unsupportedRemoteChannel`）。
- 【推論】路徑：`path` 是 git 印出的 repo 相對路徑，兩邊相同；只有 `cwd` 由 path-aware 層轉換（與 T1202 相同）。

---

## 6. 推薦方案與分階段

**推薦**：方案 C（host 重建 blob）＋自製 React diff 檢視；不新增前端相依。

| 階段 | 內容 | 工作量【估】 |
|---|---|---|
| **P1 逐段 stage / unstage** | host：`git:file-diff` / `git:stage-lines`（C 的重建函式做成純函式＋單元測試，涵蓋 §4.3 全部案例與 §4.4 的拒絕條件）、`git.ts` 補 Buffer stdin / stdout 與 `hashObject` / `update-index` 呼叫（標 `BAT (T####)`）。畫面：點「已暫存」/「變更」的檔案時帶上 `side`，各看自己那一份 diff；hunk 標頭加「暫存此段」/「取消暫存此段」；二進位、rename（unstage）、LFS 等顯示「只能整檔」。遠端路由與舊 server 停用 | 1～1.5 人週 |
| **P2 逐行選取** | 行號欄、點選 / Shift 範圍選 / 拖曳、鍵盤（空白鍵切換、上下移動）、「暫存選取的行」/「取消暫存選取的行」；刪除行與新增行可分開選（比 VS Code 細） | 1～2 人週 |
| **P3（選做）** | 虛擬捲動（`useVirtualizer`）、語法上色（沿用 `highlight.js/lib/core`，整份舊 / 新內容先上色再切行，避免多行 token 斷掉）、並排檢視、行內字元差異（自寫或另評估 jsdiff（BSD-3-Clause）/ `fast-diff`（Apache-2.0））、淺色主題的 diff 顏色改用 CSS 變數；到這階段若要引入套件，再量 renderer 記憶體 | 1～2 人週 |
| 不做 | 「捨棄選取的變更」（會改工作檔、不能復原，要另開工單與確認 UI）；衝突處理（維持「在 VS Code 開啟」，T1199） | — |

**為什麼不是 A 或 B**：A 有 §4.3 的 CRLF 問題且選取粒度粗；B 依賴自組 patch 的格式正確，末行無換行時會無聲損毀。C 的重建邏輯是 BAT 自己的純函式，可以逐案例測試，錯誤時是「拒絕」而不是寫壞 index。

**風險**：
- 【推論】C 沒有上游可跟，邊界要靠 BAT 自己的測試（§4.3 的案例可直接變成單元測試）。
- 【推論】`update-index --cacheinfo` 直接寫 index：若 git 之後在 index 加了 C 沒處理的狀態（例如 sparse index、`skip-worktree`），要在 P1 把這些狀態列為「只能整檔」。
- 【推論】diff 檢視自製，功能（上色、並排、行內差異）會比 Monaco 少；P3 前使用者需要完整檢視時可用「在 VS Code 開啟」。

---

## 7. 塔台決策點

推薦方案（C＋自製）**不需要**新相依的決策。需要塔台決定的只有：

1. 【要決定】是否照 §6 開 P1 實作工單（PLAN-081 的下一步），以及 P2 是否與 P1 合併成一張。
2. 【要決定】rename 的部分 unstage、未追蹤檔的部分 stage 是否放進 P1（本報告建議 P1 只允許整檔，P2 再補）。

若塔台改選套件，要另外決定：

| 選項 | 要決定的點 |
|---|---|
| CodeMirror 6 merge | 新增 renderer 相依（`@codemirror/merge`、`view`、`state`、`language`，全部 MIT，gzip 約 89 KB 起）；它不進 `build.files` 白名單（renderer 由 vite 打包），但屬「新增執行期相依」；寫回 index 要走內容式做法（需處理 §4.3 的 CRLF 問題） |
| Monaco | 同上，另加：約 3 MB renderer 程式＋worker 設定＋`dompurify`（MPL-2.0 OR Apache-2.0）與第二份 `marked`；建議 dynamic import，不進主 chunk；等同於 T1199「BAT 要內嵌編輯器」的重新評估條件 |
| diff2html / `@git-diff-view/react` | 不推薦（§3.3）；若仍要用，注意 Apache-2.0 的傳遞相依（`@profoundlogic/hogan`、`fast-diff`）要列進第三方授權聲明 |

---

## 8. 參考連結

- VS Code（Code - OSS）@ `3d82c900`（MIT）：
  - `extensions/git/src/staging.ts`：<https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git/src/staging.ts>
  - `extensions/git/src/commands.ts`（`stageSelectedChanges` 1819、`_stageChanges` 1981、`unstageSelectedRanges` 2105）：<https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git/src/commands.ts>
  - `extensions/git/src/git.ts`（`apply` 1872、`stage` 2151）：<https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git/src/git.ts>
  - `extensions/git/src/repository.ts`（`stage` 1269）：<https://github.com/microsoft/vscode/blob/3d82c900b387d9694f7bdc6ebda7218fb334b910/extensions/git/src/repository.ts>
- GitHub Desktop（MIT）`development` @ `729d4d75`：`app/src/lib/git/apply.ts`、`app/src/lib/patch-formatter.ts`：<https://github.com/desktop/desktop/tree/729d4d751cf51ec4db69a34717781896ef3c3b05/app/src/lib>
- npm：`monaco-editor` 0.58.0、`@codemirror/merge` 6.13.0、`diff2html` 3.8.34、`@git-diff-view/react` 0.1.8、`diff` 10.0.1（`npm view <pkg> version license dist.unpackedSize time.modified dependencies`，2027-01-02）
- git 文件：`git-hash-object`（`--path` 與 filter）、`git-update-index`（`--cacheinfo`）、`git-apply`（`--cached`）
- BAT 內部：`_ct-workorders/research/T1199-vscode-git-extension-reuse.md`（§5、§7）、`_ct-workorders/T1202-poc-vscode-git-stage-commit.md`、`docs/agent-guide/git-write-operations.md`、`electron/handlers/git.ts`、`electron/git/vscode-git/`、`src/components/GitPanel.tsx`、`src/components/git-panel/`、`electron/remote/path-aware-channels.ts`、`electron/remote/ws-limits.ts`
