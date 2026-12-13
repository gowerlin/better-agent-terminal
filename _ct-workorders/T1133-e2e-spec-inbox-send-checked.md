---
schema_version: 1
schema_kind: workorder
id: T1133
title: "把 T1129「送出勾選」的實機 spec 正式收進 e2e/（真 claude 一則多行＋退回逐行）"
type: implementation
status: DONE
waiting_user: "U-222"
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-13T15:13:12+08:00"
started_at: "2026-12-13T15:14:34+08:00"
updated_at: "2026-12-13T15:19:58+08:00"
completed_at: "2026-12-13T15:19:58+08:00"
session_ids:
  - "57bddf92-6157-4b5d-8849-d30a2979ec85"
depends_on: []
related:
  - "T1129 回報區〈後續建議〉：把 `t1129-send-checked.spec.ts` 收進 `e2e/`"
  - "D929：使用者要求候選開單；D930：改發 `0.8.3` 正式版（取代 pre.7）"
  - "原檔已由塔台複製到主 checkout 的 `.private/handoff/t1129-send-checked.spec.ts`（`.private/` 在 `.gitignore`，不進 repo）"
affects_files:
  - e2e/t1129-inbox-send-checked.spec.ts
  - e2e/fixtures/**
  - docs/agent-guide/tower-inbox.md
  - _ct-workorders/T1133-e2e-spec-inbox-send-checked.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改 `e2e/` 與 docs：不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。`e2e/fixtures/` 既有檔（例 `fake-line-editor.mjs`）的行為不變，只能新增或在不影響其他 spec 的前提下擴充。"
  - "🔴 原檔在主 checkout 的 `.private/handoff/t1129-send-checked.spec.ts`（worktree 裡沒有 `.private/`，以 `$CT_HOME/.private/handoff/…` 讀取）；不要把 `.private/` 的任何東西 commit 進 repo。"
  - "🔴 spec 裡不得寫死使用者家目錄或任何本機絕對路徑；輸出目錄用 `os.tmpdir()` 或沿用 `e2e/fixtures/acceptance-shots.ts` 的作法。回報區與 commit 內的路徑：使用者家目錄一律寫 `<使用者資料夾>`（公開 repo，D176 / D918）。"
  - "🔴 跑 spec 一律隔離實例（`--runtime=e2e-*`），不碰使用者正在用的 BAT；不 push、不發版、不觸發 GitHub workflow。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1133 — 把 T1129「送出勾選」的實機 spec 收進 e2e/

## 背景

T1129 Worker 用一支臨時 spec 在隔離實例驗證「送出勾選」：A 段真的內嵌 claude 塔台收到一則兩行、只回一次；B 段以不開 bracketed paste 的假 TUI（`e2e/fixtures/fake-line-editor.mjs`）驗證退回逐行。spec 跑完就刪掉、沒有 commit，原檔已由塔台複製到 `.private/handoff/t1129-send-checked.spec.ts`。

## 任務

1. 以原檔為基礎新增 `e2e/t1129-inbox-send-checked.spec.ts`，整理成可重跑的正式 spec：
   - 輸出 / 證據目錄不寫死；臨時目錄與實例在 teardown 清乾淨（沿用其他 e2e 的隔離 fixture，例 `e2e/fixtures/electron-isolation.ts`）。
   - A 段需要真的 claude（要登入、會花 token）：預設**跳過**，以環境變數（名稱自訂，例 `BAT_E2E_REAL_CLAUDE=1`）才跑，跳過時 `test.skip` 註明原因；B 段（假 TUI）預設就跑。
   - 檔頭註解寫清楚：驗什麼、怎麼跑（需先 `npx vite build`）、A 段的開法與成本。
2. 若原檔用到的輔助（如資料夾信任對話框處理）適合抽到 `e2e/fixtures/`，可以抽，但不得改變既有 fixture 的行為。
3. docs：`docs/agent-guide/tower-inbox.md`「送出勾選」一節的驗證段補一行 spec 名稱與跑法。
4. commit 到 `ct/T1133`。

## 驗證

- `npx vite build` 後在隔離實例跑：不帶環境變數 → B 段 PASS、A 段 skipped；帶環境變數 → A、B 都 PASS（真 claude 一則兩行只回一次）。兩種各跑一次，回報區貼結果摘要。
- `npx playwright test --list` 列得出新 spec；沒有改產品程式（`git diff` 只有 `e2e/`、docs、工單）。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：57bddf92-6157-4b5d-8849-d30a2979ec85
- **branch**：`ct/T1133`
- **base_sha**：`198d7f8084a76dcf6f31d0e71473305f38f72c1b`
- **validated_sha**：`6997d695620ec43fb700f5ce193cf14af4a6d22a`
- **head_sha**：`6997d695620ec43fb700f5ce193cf14af4a6d22a`
  - 兩種跑法（不帶 / 帶 `BAT_E2E_REAL_MODEL=1`）都在 commit 前的工作樹跑過，spec 之後沒有再改；commit 後在 `6997d695` 再跑一次預設跑法（B PASS、A skipped）。A 段沒有在 commit 後重跑（會再花 token）：spec 檔內容與 A 跑過時相同，docs 那一行是跑完才加的、與測試無關。

### 落點檢查

- **結果**：PASS
- C-0：工單 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`e2e/t1129-inbox-send-checked.spec.ts`（祖先 `e2e/` 存在）、`docs/agent-guide/tower-inbox.md`（存在）→ present
- C-2：工單沒有 `branch` 欄位，不比對
- `CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1133`；`BAT_WORKSPACE_ID` 已設定（只記證據）

### 結果摘要

把 T1129 的臨時實機 spec 收進 `e2e/t1129-inbox-send-checked.spec.ts`，整理成可重跑的正式 spec：

- **拆成兩個 test，各自起一個隔離實例**（`launchIsolated('t1129-b' / 't1129-a')` → `--runtime=e2e-t1129-<a|b>-<ts>`，`finally` 裡 `closeIsolated` 並刪掉臨時資料夾）。每個工作區只有一個塔台分頁，所以送出時不會出現塔台選擇（spec 斷言 `[data-inbox-target-chooser]` 數量為 0）；原檔是兩個塔台放同一工作區、靠選擇器挑目標。
- **B 段（預設跑）**：假 TUI `e2e/fixtures/fake-line-editor.mjs`（不開 bracketed paste）→ 主機記 `answer multiline refused … lines=2`、結果行 `data-inbox-send-result="lines"`、TUI 收到 `U-1：A`、`U-2：B` 兩行，兩列都記「已送出」。結束時送 Ctrl+D 讓假 TUI 離開。
- **A 段（`BAT_E2E_REAL_MODEL=1` 才跑）**：開關名稱沿用其他真 model spec 的 `BAT_E2E_REAL_MODEL`（`t0773`、`v072-real-model-*`），不另起新名稱；另外只在 Windows 且內嵌 `claude.exe` 存在時跑，各自有 `test.skip` 原因。與原檔相比為了成本與隔離多做的：
  - `--model claude-haiku-5-5 --strict-mcp-config`（原檔用使用者預設模型、會載入使用者的 MCP server），並斷言模型名稱不含 opus / fable / sonnet；
  - app env 去掉繼承的 `ANTHROPIC_*` / `CLAUDE*`（`launchIsolated` 的 `dropEnv`，避免在 Claude Code session 內跑時變成巢狀 session）；
  - 工作區放在 `%ProgramData%\bat-e2e-t1129-*`（同其他真 model spec，避免讀到使用者資料夾上層的 CLAUDE.md），結束時刪掉，並只刪 `~/.claude/projects` 中名稱含這次資料夾名的 session 資料夾。
- **證據目錄**：不寫死，改用 `acceptanceShotsDir('t1129')`（`<os.tmpdir()>/bat-t1129-shots/<版號>-<時間>`）；原檔的 `T1129_OUT` 環境變數拿掉。
- **檔頭註解**：驗什麼、怎麼跑（先 `npx vite build`、bash 與 PowerShell 兩種開法）、A 段的成本與登入需求、隔離與清理。
- **docs**：`docs/agent-guide/tower-inbox.md`「送出勾選」一節的〈驗證〉下補一行 spec 名稱、兩段的差別與跑法。
- 資料夾信任對話框的處理只有 A 段用到、只有幾行，沒有抽到 `e2e/fixtures/`；`e2e/fixtures/` 沒有任何改動。

### 修改檔案

- `e2e/t1129-inbox-send-checked.spec.ts`（新增）
- `docs/agent-guide/tower-inbox.md`（〈送出勾選〉驗證段 +1 行）

### 驗證

| 項目 | 結果 | 證據 |
|---|---|---|
| `npx vite build` | PASS | 建置成功（worktree 先 `npm ci`） |
| `npx playwright test --list e2e/t1129-inbox-send-checked.spec.ts` | PASS | 列出 2 個 test：`T1129 B: …`、`real model › T1129 A: …` |
| 不帶環境變數 | PASS | `1 passed, 1 skipped`（B ok 9.9 s，A skipped）；commit 後在 `6997d695` 再跑一次同結果（8.1 s） |
| `BAT_E2E_REAL_MODEL=1` | PASS | `2 passed`（B 7.7 s、A 20.5 s） |
| A 段：一則兩行、一次 Enter、一次回答 | PASS | 確認畫面 `U-1：A` / `U-2：B`；claude 回答只有一行 `LINES=2 FIRST=U-1：A LAST=U-2：B`；日誌 `[notify-hold] answer terminal=e2e-t1129-claude source=answer lines=2 len=11 (sending)`、`sent … lines=2 … part=text len=11`、`sent … lines=2 … part=enter len=0`（`part=enter` 只有一筆）、`[tower-inbox] … ids=2 lines=2 len=11 → sent` |
| B 段：退回逐行 | PASS | `[notify-hold] answer multiline refused terminal=e2e-t1129-fake lines=2 len=11 (bracketed paste unknown)` → renderer `one by one` → U-1 `sent`、U-2 `held`（排在 U-1 後面）→ 兩筆各自 `part=text` + `part=enter`；TUI `submitted.jsonl` = `["U-1：A","U-2：B"]` |
| `tsc --noEmit`（只對新 spec） | PASS | 0 errors；本 repo 沒有 eslint 設定檔，未跑 lint |
| 沒有改產品程式 | PASS | `git diff --stat 198d7f8 HEAD`：只有 `e2e/t1129-inbox-send-checked.spec.ts`（+303）與 `docs/agent-guide/tower-inbox.md`（+1） |
| 沒有殘留 | PASS | 每次 teardown：`Terminal Server pid … alive after teardown: false`、`runtime userData removed: true`；跑完後查 `Win32_Process` 沒有 `runtime=e2e-t1129` 的程序；`%ProgramData%` 沒有 `bat-e2e-t1129-*`；`~/.claude/projects` 沒有這次 A 段的 session 資料夾；`git status --porcelain` 空 |

證據檔（截圖、`results-a.json` / `results-b.json`、`claude-screen.txt`）在 `<使用者資料夾>\AppData\Local\Temp\bat-t1129-shots\unknown-20261213-151757`。

### Commit

- `6997d695` test(e2e): T1133 add T1129 send-checked real-instance spec (fake TUI by default, real claude opt-in)（`ct/T1133`）

### 遭遇問題

- 原檔結束假 TUI 的方式（Ctrl+C）只會清空輸入行、不會讓它離開；改送 Ctrl+D（`fake-line-editor.mjs` 以 `\x04` 結束）。
- worktree 沒有 `node_modules`，依專案慣例先 `npm ci`（`electron-winstaller` 的 install script 被擋，屬 CLAUDE.md 記載的預期）。

### 後續建議

- `~/.claude/projects` 裡還有兩個 `C--Users-…-AppData-Local-Temp-bat-t1129-*-w` 資料夾，是 T1129 原臨時 spec（工作區在使用者 Temp）留下的 claude session 紀錄，不屬本單、未動；要清的話由使用者手動刪。
- 若之後要把 A 段放進固定的發版驗收清單，可在 `e2e/manual/README.md` 或驗收工單列出 `BAT_E2E_REAL_MODEL=1 npx playwright test e2e/t1129-inbox-send-checked.spec.ts`。

### 互動紀錄

- 無（yolo，沒有向塔台提問）。
