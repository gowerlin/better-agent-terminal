---
schema_version: 1
schema_kind: workorder
id: T1219
title: "Git 面板逐行 stage / unstage P2（PLAN-081）：行選取＋「暫存選取的行」/「取消暫存選取的行」、未追蹤檔部分 stage、rename 部分 unstage"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
project: PLAN-081
priority: P2
sizing: M
isolation: worktree
credit: api
api_max_budget_usd: 15.21
created_at: "2027-01-02T19:20:31+08:00"
started_at: "2027-01-02T19:25:14+08:00"
updated_at: "2027-01-02T19:25:14+08:00"
depends_on: []
related:
  - "D1188（開單）；T1210 研究報告 `_ct-workorders/research/T1210-git-partial-stage-diff.md` §4.4（未追蹤檔、rename 兩列）、§5（`git:stage-lines` 形狀）、§6 P2"
  - "T1213 P1（`ct/T1213` 回報區：`hunk-stage.ts` 的 `rebuildBlob` 已支援行層級、channel 只收整個 hunk；「只能整檔」判斷表的 `untracked` / `rename` / `new-file` 三列是本單要打開的）；都已在 `main`"
  - "CLAUDE.md「Git 面板的寫入操作（PLAN-081 / T1202）」「Child Process Spawning」；`docs/agent-guide/git-write-operations.md`〈逐段 stage / unstage（T1213）〉"
affects_files:
  - electron/git/vscode-git/**
  - electron/handlers/git.ts
  - electron/preload.ts
  - electron/remote/headless-channel-status.ts
  - electron/remote/path-aware-channels.ts
  - electron/remote/protocol.ts
  - electron/remote/__tests__/path-aware-channels-coverage.test.ts
  - electron/__tests__/**
  - src/components/git-panel/**
  - src/components/GitPanel.tsx
  - src/types/electron.d.ts
  - src/styles/file-browser.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/components/__tests__/**
  - docs/agent-guide/git-write-operations.md
  - CLAUDE.md
  - _ct-workorders/T1219-git-panel-line-stage.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 範圍＝T1210 報告 §6 P2＋§4.4 的兩項整檔限制：① 逐行選取：`HunkDiffView` 加行選取（點選、Shift 範圍選、拖曳；鍵盤：上下移動、空白鍵切換），刪除行與新增行可分開選，context 行不可選；hunk 標頭保留「暫存此段」/「取消暫存此段」，有選取時另有「暫存選取的行」/「取消暫存選取的行」。② 未追蹤檔部分 stage：以空內容為基底、讀工作檔的行（或 `git diff --no-index`），`update-index --add --cacheinfo <mode>,<hash>,<path>`（Windows 或 `core.filemode=false` → `100644`；其他平台依執行位元 `100755` / `100644`）；🔴 不得 `git add -N`。③ rename 的部分 unstage：`staged` 側是 rename 時以 `HEAD:<舊路徑>` 當基底、套用沒選的行，寫回新路徑。不做：P3（上色、並排、行內差異、虛擬捲動）、「捨棄選取的變更」、衝突處理、進度推送事件、BAT 內 askpass。"
  - "🔴 channel：新增 `git:stage-lines(cwd, path, side, diffId, selection: [{ hunk, lines: number[] }])`（`lines` 是該 hunk 內 `lines` 陣列的索引，只能指 `+` / `-` 行）或擴充 `git:stage-hunks` 收行選取——擇一，回報寫理由；🔴 既有 `git:stage-hunks` / `git:file-diff` 的參數與回傳**向下相容**（舊呼叫逐字照舊）。`git:file-diff` 要讓未追蹤檔（`unstaged`）與 rename（`staged`）回傳可選的 hunk，而不是 `wholeFileOnly`；其他「只能整檔」原因（二進位、過大、filter、子模組、mode-only、skip-worktree、衝突、編碼…）不變。只傳索引與 `diffId`、不傳內容；host 重跑 diff 比對 `diffId`，不符 `STALE`。新 channel 進 `PROXIED_CHANNELS`、`path-aware-channels.ts`（`first-string`）、headless 狀態表；不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`。舊 bat-server 沒有新 channel 時行選取按鈕停用（沿用 `unsupportedRemoteChannel`），逐段照舊可用。"
  - "🔴 正確性：重建沿用 `rebuildBlob`（方案 C），每個 context / `-` 行與基底比對，不符 `STALE`；`hash-object -w --stdin` 不帶 `--path`。單元測試涵蓋：只選 `-`、只選 `+`、混選、同一 hunk 跨兩段選取、末行無換行（只選標記前 / 後）、CRLF、Big5、未追蹤檔部分 stage（含執行位元 / Windows）、未追蹤檔全選 = 整檔、rename 部分 unstage（新路徑保留、內容正確、`git status` 仍認得 rename 或照實記錄）、過期 STALE；另用系統暫存目錄的真 git repo 跑整合測試。子程序規則照 T1202 / T1213（`spawn`＋timeout、`GIT_TERMINAL_PROMPT=0`、Windows `-c core.longpaths=true`、路徑在 `--` 後經 `resolveRepoPaths`、內容走 stdin；日誌不記路徑與內容）。"
  - "🔴 關卡：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 綠（負載逾時的既知偶發單跑通過即可）、`npm run test:legacy` 綠、`npx vite build` exit 0；既有 Git 面板功能（整檔 stage / unstage / commit / amend、逐段、衝突標示、fetch / pull / push、AI 訊息）測試全過（不回歸）。三語系字串。docs：`git-write-operations.md` 補逐行規則、判斷表更新、已知限制；CLAUDE.md 只在「Git 面板的寫入操作」節改，🔴 全檔字元數不得增加（上限 100,000，要同節精簡）。不跑 e2e 與實機；worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "🔴 平行：BUG-292 修正單 T1220 同時在 `electron/git/vscode-git/git.ts`（spawn env 的 `LC_ALL` / `LANG`）與 `docs/agent-guide/git-write-operations.md` 另一節工作；本單不要改那兩行 env、不要改 docs 中與 locale 相關的段落。"
  - "🔴 API 額度 Worker（`CT_RUN_MODE=print`）：不啟動背景子代理、不用 Workflow。停止條件：host（channel、未追蹤檔、rename、重建）＋單元 / 整合測試先完成並過關卡；畫面做不完回報 PARTIAL 並列出剩下的項目，不犧牲關卡。yolo：不得問使用者。公開 repo（D176）：不寫家目錄路徑、真名、權杖。Git：只 commit affects_files；不 push。"
---

# T1219 — Git 面板逐行 stage / unstage（P2）

## 元資料
- **工單編號**：T1219
- **任務名稱**：Git 面板逐行 stage / unstage P2
- **狀態**：IN_PROGRESS
- **建立時間**：2027-01-02 19:20 (UTC+8)
- **開始時間**：2027-01-02 19:25 (UTC+8)
- **完成時間**：（Worker 填）
- **intervention_type**：context-dependent
- **affects_files**：見 frontmatter

## 工作量預估
- **預估規模**：中
- **Context Window 風險**：中
- **降級策略**：見 memory_overrides 最後一點

## 目標

在 T1213 的逐段 stage 上加逐行選取：使用者在 diff 裡挑幾行，按「暫存選取的行」或「取消暫存選取的行」。同時補上 P1 只能整檔的兩種情況：未追蹤檔的部分 stage、rename 的部分 unstage。錯誤時拒絕，不寫壞 index。

## 範圍

見 memory_overrides。依據 T1210 報告 §4.4、§5、§6 P2。

## 預期產出

- 產品程式與測試、`docs/agent-guide/git-write-operations.md` 更新
- 回報區列：channel 形狀（選了哪個做法與理由）、更新後的「只能整檔」判斷表、測試案例對照表、未實測項目

## 驗收條件

- [ ] 關卡全綠（memory_overrides 第 4 點）
- [ ] 單元＋真 git 整合測試涵蓋第 3 點列的案例
- [ ] 既有 Git 面板功能不回歸；舊呼叫形狀不變

## Sub-session 執行指示

> 開始前把「開始時間」填入系統時間；完成後填回報區並更新狀態與完成時間。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態
- **session_id**：

### 產出摘要

### channel 形狀

### 「只能整檔」判斷表（更新後）

### 測試案例對照表

### 未實測項目

### 遭遇問題

### 隔離分支證據
- branch：`ct/T1219`
- base_sha：
- validated_sha：
- head_sha：
- validated_sha ≠ head_sha 的說明：

### 回報時間
