---
schema_version: 1
schema_kind: workorder
id: T1210
title: "研究（PLAN-081）：Git 面板逐段 / 逐行 stage——diff 檢視元件選型（現有 diff 畫面、Monaco diff、CodeMirror merge、輕量自製）、移植 VS Code `staging.ts` 的可行性、授權與安裝檔影響（唯讀）"
type: research
status: PENDING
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

### 互動紀錄

### 調查結論

### 建議方向

### 建議下一步

### Renew 歷程
無

### 遭遇問題

### 回報時間
