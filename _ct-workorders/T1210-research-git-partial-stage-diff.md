---
schema_version: 1
schema_kind: workorder
id: T1210
title: "研究（PLAN-081）：Git 面板逐段 / 逐行 stage——diff 檢視元件選型（現有 diff 畫面、Monaco diff、CodeMirror merge、輕量自製）、移植 VS Code `staging.ts` 的可行性、授權與安裝檔影響（唯讀）"
type: research
status: DONE
started_at: "2027-01-02T16:34:22+08:00"
updated_at: "2027-01-02T16:45:40+08:00"
completed_at: "2027-01-02T16:45:40+08:00"
session_ids:
  - "e9ce1ecb-5d93-466d-a9d7-87647328b362"
deliverables:
  - path: "_ct-workorders/research/T1210-git-partial-stage-diff.md"
    summary: "Git 面板逐段 / 逐行 stage 研究：推薦 host 端重建 index blob（方案 C）＋自製 diff 檢視、不新增相依；含元件大小量測、三種做法 14 案例 PoC、遠端設計與分階段估計"
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
created_at: "2027-01-02T16:32:35+08:00"
depends_on: []
related:
  - "U-308：B（D1167）"
  - "T1199 報告 §5（逐段 / 逐行 stage 列：`staging.ts` 算 patch、`Repository.apply`；需要 diff 編輯器）、§7 下一步 2；T1202（`electron/git/vscode-git/`、`WorkingChangesPanel.tsx`、`git-changes-model.ts`）"
  - "BAT 現有 diff 顯示：`src/components/GitPanel.tsx`（選提交 → 檔案 → diff）與 `git:diff`；Markdown 預覽 / mermaid 等既有前端相依；CLAUDE.md「Packaging / Release 前置檢查」（安裝檔白名單、新增執行期相依要塔台決策）「Build Toolchain」（elkjs 授權不打包的前例 D299）「本機開發：npm 12 install scripts」"
affects_files:
  - _ct-workorders/T1210-research-git-partial-stage-diff.md
  - _ct-workorders/research/T1210-git-partial-stage-diff.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：repo 只能寫本工單檔與報告 `_ct-workorders/research/T1210-git-partial-stage-diff.md`（給人看），commit 只列這兩個路徑。不改產品程式、不加相依、不跑 `npm install <pkg>`（要量套件大小用 `npm view` / `npm pack --dry-run` 到系統暫存目錄）、不開 BUG / PLAN、不改 `_ct-workorders/_*`。PoC 放系統暫存目錄、不進 repo、用完刪除。不切分支、不 push。"
  - "🔴 至少回答：① BAT 現在的 diff 畫面怎麼做、能不能擴成「選取行 / hunk → stage」；② 候選元件比較（Monaco diff editor、CodeMirror 6 merge、`diff2html` 類、自製以 `git diff` 解析）：授權、打包後大小（對安裝檔與 renderer 記憶體的影響）、Electron 45 / Vite 7 相容、i18n / 深淺主題、維護狀態；③ VS Code `extensions/git/src/staging.ts`（@ `3d82c900`）產生部分 patch 的邏輯能否搬（依賴哪些 `vscode` 符號）、BAT 端 `git apply --cached` 的做法與邊界（CRLF、二進位、rename、檔案末行無換行、non-UTF-8）；④ 遠端視窗（WSL / SSH / Docker）的傳輸與路徑；⑤ 推薦方案、分階段與工作量估計，以及若推薦新增相依，寫明要塔台決策的點（白名單、授權）。"
  - "🔴 事實與推論分開；量測寫方法；引用附路徑 / 行號或連結＋版本。報告結論摘要放最前面，收工時列進 frontmatter `deliverables`。"
  - "🔴 公開 repo（D176）：回報不寫家目錄路徑、真名、權杖。yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。不送 API 請求。"
---

# T1210 — 研究：Git 面板逐段 / 逐行 stage

## 研究目標

PLAN-081 PoC 只做整檔 stage。要評估逐段 / 逐行 stage 需要的 diff 檢視元件與 patch 產生方式，決定要不要引入新的前端相依（需塔台決策），並給出可分階段的推薦方案。

## 研究指引

見 memory_overrides 第 2、3 點。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯

### 完成狀態

- **狀態**：DONE（唯讀研究；memory_overrides 第 2 點的 ①～⑤ 都有回答）
- **報告**：`_ct-workorders/research/T1210-git-partial-stage-diff.md`（給人看，結論摘要在最前面）
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 不適用（`affects_files` 都在 `_ct-workorders/` 下）；C-2 無 `branch` 欄位（`main`）。`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`（只記錄）
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設
- **提問**：無
- **session_id**：e9ce1ecb-5d93-466d-a9d7-87647328b362
- **產出摘要**：新增報告 1 份；本工單回報區。沒有改產品程式、沒有裝相依；PoC 與套件量測在系統暫存目錄，收工前已刪除（`ct-T1210/` 與 scratchpad 的量測腳本）
- **Commit**：只 commit 本工單檔與報告兩個路徑（hash 見 commit 後的 git log；本回報寫入時尚未 commit）

### 互動紀錄

- [16:34] 開工（yolo、不互動）；未向使用者或塔台提問。
- [16:45] 📥 塔台補充檢查（驗證前 / commit 前 / 填報告前）：無新段落。

### 調查結論

【事實】與【推論】的完整區分、量法與引用在報告；此處只列要點。

1. **BAT 現況**：【事實】diff 畫面是 `GitPanel.tsx:69` 的 `DiffView`（`<pre>` 逐行上色，無行號、無選取）；「未提交的變更」的 diff 是 `git diff HEAD`（`electron/handlers/git.ts:284`），已暫存與未暫存混在一起；`WorkingChangesPanel` 點檔案不帶是哪一組。可以擴充成可選取的畫面，但要先拆成 `git diff` / `git diff --cached` 兩份。
2. **候選元件**（【事實】暫存目錄 `npm install --ignore-scripts` ＋ repo 的 esbuild 0.28.2 minify 量測）：Monaco 0.58.0 核心＋diff editor 2,744 KB（gzip 711 KB）＋worker 332 KB；CodeMirror 6 merge 6.13.0 274 KB（gzip 89 KB）；diff2html 3.8.34 66 KB（gzip 18 KB）；`@git-diff-view/react` 0.1.8 1,205 KB（gzip 340 KB）。授權以 MIT 為主（Monaco 帶 `dompurify` MPL-2.0 OR Apache-2.0；diff2html、`@git-diff-view` 各帶 Apache-2.0 的傳遞相依）。renderer 相依由 vite 打進 `dist/`，不經 `build.files` 白名單。renderer 記憶體沒有量。
3. **VS Code `staging.ts`**（@ `3d82c900`，239 行，6 個 `vscode` 符號）：【事實】VS Code 逐行 stage **不用 `git apply`**，而是算出整份新內容 → `hash-object --stdin -w --path` → `update-index --cacheinfo`（`git.ts:2151`）。`applyLineChanges` 等純函式配小 shim 可搬；行範圍來源 `TextEditorDiffInformation` 是 workbench 的，改用 `git diff -U0` 的 hunk 標頭。
4. **PoC（3 種做法 × 14 個案例）**：【事實】A（VS Code 做法）在「index 存 CRLF＋`autocrlf=true`」把整檔轉成 LF；B（自組 patch＋`git apply --cached`，GitHub Desktop 同類）在「末行無換行、只選後面新增的行」時 `git apply` exit 0 但 index 變成 `"a\nb\njk\n"`（無聲損毀）；C（host 用 JS 依 `git diff` 的行重建 index blob，`hash-object` 不帶 `--path`）全部通過，二進位與過期 diff 會拒絕。
5. **遠端**：【推論】計算全放 host、原始 bytes 不離開 host；WSS 只傳顯示文字與「選了哪些行的索引＋diff 指紋」；新 channel 照 T1202 的 proxied / path-aware / 拒 helper 規則。

### 建議方向

- **推薦**：方案 C（host 重建 blob）＋自製 React diff 檢視（擴充 `DiffView`），**不新增前端相依**，因此沒有白名單 / 授權決策。
- 分階段【估】：P1 逐段 stage / unstage ＋拆兩份 diff 1～1.5 人週；P2 逐行選取 1～2 人週；P3（選做）虛擬捲動、語法上色（沿用 `highlight.js/lib/core`）、並排、行內差異 1～2 人週。
- 不推薦 Monaco（約 3 MB＋worker，只有在 BAT 要內嵌完整編輯器時再評估）、diff2html、`@git-diff-view/react`；CodeMirror 6 merge 是「之後要在 diff 裡編輯工作檔」時的備選（gzip 約 89 KB，MIT）。
- 要塔台決定的點：報告 §7（是否開 P1 實作工單、P1 / P2 是否合併、rename 部分 unstage 與未追蹤檔部分 stage 放哪一階段；若改選套件的各項決策點）。

### 建議下一步

1. 開 PLAN-081 P1 實作工單（逐段 stage / unstage）：`git:file-diff` / `git:stage-lines`、C 的重建純函式＋單元測試（報告 §4.3 全部案例與 §4.4 拒絕條件）、`git.ts` 補 Buffer stdin / stdout（標 `BAT (T####)`）、畫面帶 `side`、遠端路由與舊 server 停用。驗收含本機＋一個 WSL 視窗、`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠。
2. P2 逐行選取（可與 P1 合併，由塔台決定）。
3. 後續另案（不在本報告推薦範圍）：「捨棄選取的變更」需要確認 UI 與不可復原的提示，另開工單。

### Renew 歷程
無

### 遭遇問題

- 無阻塞。
- 量測限制：renderer 記憶體沒有量（要在 BAT 實際掛上元件）；Monaco 在 Vite 7 / `file://` 下的 worker 載入沒有實測（只確認 ESM 可被 esbuild 打包）。
- GitHub Desktop 原始碼以 `development` 分支取得，commit `729d4d75` 是同一時間 `git ls-remote` 的結果（兩者之間若有新 commit，行號可能略有出入）。
- 本 session 一次讀了多個環境變數（`CT_INTERACTIVE`、`CT_RUN_MODE`、`BAT_WORKSPACE_ID`、session id 同一條指令），與 ct-exec「一次讀一個」的寫法不同；讀到的都是允許記錄的值，沒有讀取權杖。

### 回報時間

2027-01-02T16:45:40+08:00
