---
schema_version: 1
schema_kind: workorder
id: T1184
title: "採用 PR #42：設定視窗上方分頁列固定、切分頁捲回頂端（cherry-pick 保留作者）＋分頁列窄視窗可橫向捲動"
type: implementation
status: DONE
created_at: "2026-12-27T18:49:56+08:00"
updated_at: "2026-12-27T18:55:34+08:00"
started_at: "2026-12-27T18:52:37+08:00"
completed_at: "2026-12-27T18:55:34+08:00"
session_ids:
  - "92ec293c-90ce-4ef9-9d72-3129d2e49934"
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
credit: api
api_max_budget_usd: 15.21
api_cost_usd: 2.03
depends_on: []
related:
  - "U-281：B（D1101）；T1183〈#42 檢查〉〈建議與拆單〉第 1 點"
  - "GitHub PR #42 head `42597218678e8fbebfb5bf4847532414290cec80`（1 commit，3 檔 +139 / −10）"
  - "CLAUDE.md「Dialog 不因點擊外部關閉（T0563）、Esc 統一（T0567）」節"
affects_files:
  - src/components/SettingsPanel.tsx
  - src/styles/settings.css
  - src/components/__tests__/settings-tabs-fixed.test.tsx
  - _ct-workorders/T1184-adopt-pr42-settings-fixed-tabs.md
renew_count: 0
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 取得 PR：在本 worktree `git fetch origin pull/42/head` 後 `git cherry-pick -x 42597218678e8fbebfb5bf4847532414290cec80`（保留原作者；`-x` 留出處）。衝突 → `cherry-pick --abort`，回 PARTIAL 說明（T1183 判定無衝突）。不 push、不對 GitHub 寫入（不留言、不關 PR）。"
  - "🔴 另一個 commit（作者是你）：`src/styles/settings.css` 的 `.settings-tabs` 加 `overflow-x: auto`（窄視窗時最後一個分頁不被切掉；按鈕已是 `white-space: nowrap`），必要時隱藏捲軸外觀但保留可捲；`settings-tabs-fixed.test.tsx` 加一個斷言（樣式存在即可，jsdom 不算版面）。commit 訊息註明參考 PR #42。"
  - "🔴 不變：Dialog 規則（`ModalOverlay`、`onEscape`、[X]、焦點）、四個分頁的內容 JSX、設定持久化。不需實機 / UI 實測。"
  - "驗證：`npm run typecheck` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。worktree 沒有 `node_modules` 時以 junction 指到主 checkout，收尾移除。"
  - "公開 repo（D176）：回報區提到貢獻者寫「PR 提出者」，不寫帳號名。Git：只 commit `affects_files` 列的檔。"
---

# T1184 — 採用 PR #42：設定視窗分頁列固定

## 元資料

- **工單編號**：T1184
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P3
- **建立時間**：2026-12-27 18:49 (UTC+8)

## 背景

外部 PR #42 把設定視窗的分頁列（一般 / 外觀 / 語音 / 進階）移出可捲動區，內容長時不會把分頁列捲走；切分頁時內容捲回頂端。T1183 評估：無衝突、全套測試與 build 通過、不影響 Dialog 規則，建議直接採用並加 `overflow-x: auto`。

## 任務

1. 依 memory_overrides 第 1 點 cherry-pick PR commit。
2. 依第 2 點加 `overflow-x: auto` 與測試斷言（另一個 commit）。
3. 驗證（第 4 點）。

## 驗收條件

- main 之上有兩個 commit：PR 原 commit（作者保留、`-x` 出處）＋本單的 `overflow-x` commit。
- typecheck 0、`test:unit` 全套過、vite build 過。

## 回報區

### 完成狀態

- **狀態**：DONE
- **摘要**：PR #42 的 commit 以 `cherry-pick -x` 採用（作者保留為 PR 提出者、訊息帶 `(cherry picked from commit 42597218…)`），無衝突；另一個 commit 讓分頁列在窄視窗可橫向捲動並加測試斷言。typecheck 0、`test:unit` 全套過、vite build 過。
- **session_id**：92ec293c-90ce-4ef9-9d72-3129d2e49934

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`src/components/SettingsPanel.tsx`、`src/styles/settings.css` 存在；`src/components/__tests__/settings-tabs-fixed.test.tsx` 不存在但上層目錄存在（由 PR commit 新增）→ present（資訊用）
- C-2：工單沒有 `branch` 欄位，不比對
- 證據：`CT_HOME` 已設定（主 checkout）、`CT_WORKTREE_BRANCH` = `ct/T1184`、`BAT_WORKSPACE_ID` = `8f9f46c0-94d8-40b7-88b4-731e5fd88bbf`、`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` = `print`、`BAT_REMOTE_TOKEN` 已設定

### Commit（worktree 分支）

- **branch**：`ct/T1184`
- **base_sha**：`27faa16484c637dcec6b9b4776670e4c3001ea96`
- **validated_sha**：`dac211b77d33b348c915d834ffd92c690e0a530b`
- **head_sha**：`dac211b77d33b348c915d834ffd92c690e0a530b`
- `5cf5cf9d` fix(settings): 固定設定視窗上方分頁列，避免捲動內容時捲出畫面 —— 作者為 PR 提出者，cherry-pick 自 `42597218678e8fbebfb5bf4847532414290cec80`（3 檔 +139 / −10，與 PR 相同）
- `dac211b7` fix(settings): 設定分頁列在窄視窗可橫向捲動（T1184）—— 訊息註明參考 PR #42
- 未 push、未對 GitHub 寫入（沒有留言、沒有關 PR）。

### 變更內容（第二個 commit）

- `src/styles/settings.css` `.settings-tabs`：加 `overflow-x: auto`、`overflow-y: hidden`、`scrollbar-width: none`，另加 `.settings-tabs::-webkit-scrollbar { display: none; }`（隱藏捲軸外觀、保留可捲，與既有 `.ct-tabs` 同寫法）。
- 🟡 偏離 PR 原樣的一處（必要的配套）：PR 讓按鈕 `margin-bottom: -1px` 壓到分頁列的 `border-bottom` 上；加了 overflow 之後內容會裁到 padding box，按鈕超出的 1px 會被切掉（作用中分頁的 2px 底線只剩 1px），`overflow-y` 若不設也會因這 1px 出現垂直捲動。改成分頁列以 `box-shadow: inset 0 -1px 0 var(--border-color)` 在 padding box 內畫底線、按鈕拿掉負 margin，作用中分頁的 2px 底線照樣蓋在那條線上，外觀與 PR 意圖相同。
- `settings-tabs-fixed.test.tsx` 加一個測試：`.settings-tabs` 規則有 `overflow-x: auto`、按鈕規則有 `white-space: nowrap` 且沒有負的 `margin-bottom`（只檢查樣式文字，jsdom 不算版面）。
- 不變：`SettingsPanel.tsx` 只有 PR 的改動（分頁列移出 `.settings-content`、切分頁捲回頂端）；Dialog 規則（`ModalOverlay`、`onEscape`、[X]、焦點）、四個分頁的內容 JSX、設定持久化都沒動。

### 驗證

| 項目 | 結果 |
|---|---|
| `npx vitest run src/components/__tests__/settings-tabs-fixed.test.tsx` | PASS（4 / 4） |
| `npm run typecheck` | exit 0 |
| `npx vite build` | exit 0 |
| `npm run test:unit`（全套） | exit 0；703 檔通過、2 檔略過；12,350 個測試通過、44 個略過；沒有逾時需重跑的檔 |

- 三項都在 `dac211b7` 上執行（= `head_sha`）。
- 依賴：worktree 沒有 `node_modules`，以 junction 指到主 checkout 的 `node_modules`，驗證後已移除（只刪 junction，主 checkout 的 `node_modules` 仍在）；build 產生的 `dist/`、`dist-electron/` 也已刪除。收尾時 `git status --porcelain --ignored` 為空。
- 未做實機 / UI 實測（工單註明不需要）。

### 遭遇問題

- 無。

### 互動紀錄

- [18:52] `CT_RUN_MODE=print`、`CT_MODE=yolo`：不詢問使用者、不開背景子代理；本單沒有需要塔台決策的問題。

### 後續建議

- 無。

## 塔台收單補記（2026-12-27 18:56 (UTC+8)，D1104）

- 核對：`ct/T1184` 兩個 commit（`5cf5cf9d` PR 原 commit、作者保留、`-x` 出處；`dac211b7` 本單），3 檔都在 `affects_files`；`bat_worktree_status` head = `validated_sha`、`outOfScopeFiles` []、`conflicts` []、`dirty` []；main 自 base 只動 `_ct-workorders/**` → 模式 ① 合併。
- 接受偏離：按鈕拿掉 `margin-bottom: -1px`、改以分頁列 `box-shadow: inset` 畫底線（加了 overflow 後負 margin 會被裁、出現垂直捲動），外觀意圖與 PR 相同。
- API 額度：`apiCost` USD 2.03（上限 15.21，33 回合，`final: true`）。
- 之後：合併進 main，#42 照 U-282：A 留言關閉。
