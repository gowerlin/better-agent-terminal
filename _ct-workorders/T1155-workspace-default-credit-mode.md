---
schema_version: 1
schema_kind: workorder
id: T1155
title: "PLAN-078 W4：工作區設定可預設 API 額度模式（只影響該工作區手動開的一般終端；塔台、agent 分頁、所有派工、還原一律不受影響）"
type: implementation
status: DONE
started_at: "2026-12-20T15:16:55+0800"
updated_at: "2026-12-20T15:31:33+0800"
completed_at: "2026-12-20T15:31:33+0800"
session_ids:
  - "c915f714-f173-4ff3-bc30-2ed0830e1e87"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-20T15:15:29+08:00"
depends_on: [T1153]
related:
  - "PLAN-078；T1146 回報區〈二、D. 工作區預設 API 模式〉〈F〉原則 1；W2 T1153；W3 T1154（同時進行）；U-237：A（D973）；D992 / D993"
affects_files:
  - src/types/index.ts
  - src/lib/credit-mode.ts
  - src/lib/__tests__/**
  - src/components/WorkspaceEnvDialog.tsx
  - src/components/ThumbnailBar.tsx
  - src/components/WorkspaceView.tsx
  - src/components/__tests__/**
  - src/stores/workspace-store.ts
  - src/stores/__tests__/**
  - src/utils/control-tower-launch.ts
  - src/locales/**
  - docs/agent-guide/api-credit-mode.md
  - CLAUDE.md
  - _ct-workorders/T1155-workspace-default-credit-mode.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只影響一個入口：該工作區「+」選單手動開的一般終端。一律不受影響：「以塔台開啟 Claude / Antigravity」（`launchRole: 'tower'`）、所有 agent 分頁（Claude CLI、Codex…）、helper 派工（主行程不讀工作區）、面板「▶ 執行」派工（`src/utils/control-tower-launch.ts`，要在程式裡明確排除）、還原已存分頁（以分頁自己的 `creditMode` 為準）、片段（W3 自己的 action，不看工作區預設）。加 source guard 測試鎖住派工 / 塔台 / 還原路徑不讀 `defaultCreditMode`。"
  - "🔴 不得無聲退回：工作區預設 API、但 key 不可用 / 繼承 AUTH_TOKEN / 遠端時，「終端」不得偷偷改開一般分頁；做法由你設計（例：選單同時保留明確的「終端（一般 / 訂閱）」與「終端（API 額度）」，預設的那一項放第一並標示；不可用時 API 項停用顯示原因），回報區說明。"
  - "🔴 資料：`Workspace.defaultCreditMode?: 'api'`（只存旗標，不存 key），入口在 `WorkspaceEnvDialog.tsx`，查找邏輯放 `src/lib/credit-mode.ts`（不要寫進 consumer）；每次變更立即 `save()`（比照 `setWorkspaceDefaultAgent`）。detached 視窗唯讀（比照工作區 agent 設定）。"
  - "🔴 CLAUDE.md 目前 99,826 字元，改後必須 ≤ 100,000（Python `len`，LF）：PLAN-078 小節要同時補 W3（T1154）與 W4 各一行必守規則＋唯一實作位置（W3 的建議原文由塔台以執行中補充提供，或你依 W3 工單 memory_overrides 第 2 點自擬 ≤ 100 字元）；空間不夠時精簡同一小節非 🔴 文字，🔴 規則句原文不得刪改，被改寫的原文逐字留在 `api-credit-mode.md` 的「CLAUDE.md 原文」節。"
  - "🔴 不讀、不用真實 API key；整個 repo 金鑰樣式 grep 維持 0。公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 W3（T1154）同時在改 `src/lib/credit-mode.ts`、型別與語系：新增內容放成獨立一段，不重排既有段落。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1155 — 工作區預設 API 額度模式（PLAN-078 W4）

## 背景

W2（T1153，已在 `main`）的「終端（API 額度）」要每次從「+」→「終端 ▸」選。專門跑批次 / `claude -p` 的工作區希望預設就開 API 分頁。T1146 設計：工作區層級的預設只影響手動開的一般終端，塔台與 Worker（互動式 claude）絕不能帶 key（帶 key 不扣附送額度、還會在每個 Worker 跳出詢問卡住 yolo 派工）。

## 任務

1. `Workspace.defaultCreditMode?: 'api'`、`WorkspaceEnvDialog` 開關（說明一句：只影響這個工作區手動開的一般終端）、store 方法、`credit-mode.ts` 查找函式。
2. 「+」選單依工作區預設調整一般終端的預設項（設計見 memory_overrides 第 2 點）。
3. source guard＋單元測試：塔台 / agent / helper 派工 / 面板派工 / 還原 / 片段 都不讀 `defaultCreditMode`；預設 API 的工作區手動開終端得到 API 分頁；key 不可用時不無聲退回；其他工作區不受影響。
4. docs：`api-credit-mode.md` 新節「工作區預設（W4 / T1155）」；CLAUDE.md PLAN-078 小節補 W3、W4 各一行（字數限制見 memory_overrides）。
5. commit 到 `ct/T1155`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過。
- 實機（隔離實例＋隔離 userData、假 key）：工作區設定開啟預設 API → 「+」手動開終端得到 API 分頁（`KEYCHECK:set`、有「API」徽章）；「以塔台開啟 Claude」不受影響（不需真的跑 claude，可檢查分頁 `creditMode` 未設定 / env 無 key）；另一個工作區不受影響；清除 key 後不無聲退回。
- 整個 repo 金鑰樣式 grep = 0；CLAUDE.md ≤ 100,000 字元。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`。

---

## 塔台補充（執行中 #1）

- W3（T1154）已 DONE（`ct/T1154` `94040b52`，尚未進 `main`）。它建議放進 CLAUDE.md PLAN-078 小節的一行（81 字元），請照原文放進去（memory_overrides 第 4 點的「W3 建議原文」就是這行）：
  `- W3（T1154）：片段 api-tab 一律開新 API 分頁、經 sendLaunchCommand 送出，🔴 不寫目前分頁，被拒不建不送；見 docs。`
- T1154 把 W2 的「開 API 分頁」步驟移到新檔 `src/components/apiCreditTab.ts`（`openApiCreditTab`），並在 `src/lib/credit-mode.ts` 檔尾加了一段。你的 `ct/T1155` 不含這些；兩張之後由合併工單依序合（T1154 → T1155），你這邊照原計畫做，不需要先合 T1154。

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-20T15:31:33+0800
- **branch**：`ct/T1155`
- **base_sha**：`216a8d0d5931cfc51f072a8770433904397cb5fd`
- **validated_sha**：`78c698f0459ce05f23945792554acc2b77e17d11`
- **head_sha**：`78c698f0459ce05f23945792554acc2b77e17d11`（與 validated_sha 相同）
- **session_id**：c915f714-f173-4ff3-bc30-2ed0830e1e87

### 落點檢查

- 結論：**PASS**。C-0：frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`，相符。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：資訊性，`affects_files` 都找得到（既有檔或其上層目錄）。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` 有設定（worktree 隔離）、`CT_WORKTREE_BRANCH` = `ct/T1155`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只是紀錄）。
- worktree 原本沒有 `node_modules`：照專案慣例跑了 `npm ci`（exit 0）。

### 結果摘要

工作區設定新增「API 額度」區塊（勾選「「+」→「終端」預設開 API 額度分頁」）。勾選後，**只有**該工作區「+」選單（含縮圖列空白處右鍵開的同一個選單）裡的「終端」會改開 W2 的 API 額度分頁。塔台、agent 分頁、helper 派工、面板 ▶ 派工、還原、片段都不讀這個設定，有 source guard 守住。

**不無聲退回的做法**（memory_overrides 第 2 點）：

| 工作區設定 | 「終端 ▸」本身 | 子選單 |
|---|---|---|
| 沒設定 | 開一般終端（與 W2 完全相同） | 各 shell …、最後「終端（API 額度）」（與 W2 完全相同） |
| 預設 API | 開 API 額度分頁；名稱旁有「API」徽章 | 第一項「終端（API 額度）」標「預設」（不可用時停用並顯示原因），第二項明確的「終端（一般 / 訂閱）」，之後各 shell |

預設 API、但 API 分頁開不了（沒有 key、遠端視窗、繼承 `ANTHROPIC_AUTH_TOKEN`）時，點「終端 ▸」本身仍走 W2 的 `handleAddApiCreditTerminal`：`checkBeforeAdd` 以 toast 說明原因、不建立分頁；主行程拒絕時移除分頁並 toast（W2 規則）。要一般終端得明確選「終端（一般 / 訂閱）」或某個 shell。

**資料與入口**：
- 資料：`Workspace.defaultCreditMode?: 'api'`，只存旗標。
- 查找：`workspaceDefaultCreditMode`（`src/lib/credit-mode.ts` 檔尾的獨立一段；W2 段落沒動）。
- store：`setWorkspaceDefaultCreditMode`，每次變更立即 `save()`。
- 對話框：沒傳 callback 時直接呼叫 store，`App.tsx` 不必改（它不在 `affects_files` 裡）。
- detached 視窗：勾選框停用、不寫入。

**面板 ▶ 派工的明確排除**：`ControlTowerDispatchInput.creditMode?: never`（`src/utils/control-tower-launch.ts`）。

**刻意不套用的入口**：空工作區的「新增終端」按鈕、新工作區自動建立的預設終端。這兩個不是「+」選單，照 memory_overrides 第 1 點「只影響一個入口」保持一般終端，docs「已知限制」有寫。

### 修改的檔案

- `src/types/index.ts`：`Workspace.defaultCreditMode`
- `src/lib/credit-mode.ts`：檔尾新段落 `workspaceDefaultCreditMode`
- `src/stores/workspace-store.ts`：`setWorkspaceDefaultCreditMode`
- `src/components/WorkspaceEnvDialog.tsx`：勾選框與說明
- `src/components/ThumbnailBar.tsx`：`apiCreditTerminal.isDefault`、選單順序、「終端（一般 / 訂閱）」項目。W2 的 API 項目 JSX 改成 `apiCreditItem` 常數，內容不變，只多了「預設」標記；新增 `data-add-menu="terminal"` / `"plain-terminal"`
- `src/components/WorkspaceView.tsx`：唯一讀取點，傳給 `ThumbnailBar` 的 `isDefault`
- `src/utils/control-tower-launch.ts`：`creditMode?: never`
- `src/locales/{en,zh-TW,zh-CN}.json`：新的頂層區塊 `workspaceCreditDefault`（放在 `apiCreditTab` 之後）
- 新測試：`src/lib/__tests__/credit-mode-workspace-default.test.ts`（9 項）、`src/components/__tests__/workspace-credit-default.test.tsx`（9 項）
- `docs/agent-guide/api-credit-mode.md`：新節「工作區預設（W4 / T1155）」；「CLAUDE.md 原文」節多一段「T1155 改寫前的原文」，逐字保留被精簡的兩行
- `CLAUDE.md`：PLAN-078 小節多兩行
  - W3：照塔台補充 #1 的原文，81 字元
  - W4：🔴 規則句＋唯一實作 `workspaceDefaultCreditMode`
  - 為了空間，精簡了該節非 🔴 的「用途」行與最後的 docs 連結行；🔴 規則句都沒動
  - 字數 99,826 → **99,888**（Python `len`）

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run typecheck:electron` | exit 0 |
| `npx vite build` | exit 0 |
| `npm run test:unit` | exit 0：671 檔通過、2 檔略過；11,902 項通過、44 項略過（共 11,946 項） |
| 整個 repo `git grep -E "sk-ant-[A-Za-z0-9_-]{20,}"` | 0 檔 |
| CLAUDE.md 字數 | 99,888（≤ 100,000） |

以上都跑在 `78c698f0` 上（= head）。

**新測試涵蓋**：
- 查找函式只認 `'api'`。
- store 只改目標工作區、立即存檔、存檔→載入後保留、另一個工作區不受影響；新分頁（含塔台、agent）不會因工作區預設而帶旗標。
- source guard：
  - `defaultCreditMode` 只出現在型別、查找函式、store setter（不含註解）；
  - `workspaceDefaultCreditMode(` 只有 `WorkspaceView` 的 `apiCreditTerminal` prop 與設定對話框在呼叫；
  - `WorkspaceView` 的塔台 `addTerminal` 不帶 credit mode，唯一的 `creditMode: 'api'` 在 `handleAddApiCreditTerminal`，還原與 ⏻ 用分頁自己的旗標；
  - 面板派工 `creditMode?: never` 而且只出現這一次；
  - `electron/**` 完全不出現 `defaultCreditMode`（helper 派工不讀）；
  - 片段：W3 的檔案若讀它，第一條 guard 會失敗。
- 選單：預設 API 時的順序、標記、「終端 ▸」本身開哪一種；不可用時不改開一般終端；沒設定時與 W2 相同。
- 對話框：勾選、沒 callback 時經 store、detached 唯讀。
- 三語的鍵一致。

**實機**：隔離實例＋隔離 userData（Playwright `launchIsolated`，Terminal Server 模式，Windows）。用臨時 spec 跑，跑完即刪、沒有 commit；instance env 去掉繼承的 `ANTHROPIC_*` / `CLAUDECODE` / `CLAUDE_CODE_*`；假 key 在執行時才組出來。
1. 兩個工作區 `T1155-Api` / `T1155-Plain`。從 UI 開「工作區設定」勾選 → 存檔 `defaultCreditMode`：Api = `api`、Plain = 沒有。
2. 存假 key 後在 Api 工作區打開「+」：
   - 「終端 ▸」有「API」徽章；
   - 子選單是「終端（API 額度）API 預設 | 終端（一般 / 訂閱） | PowerShell 7 | Windows PowerShell | cmd | Git Bash」；
   - 點「終端 ▸」本身 → 新分頁 `creditMode=api`、標題 `New Terminal · API`、分頁裡 **`KEYCHECK:set:58`**；
   - 主行程日誌 `pty:create … → Terminal Server creditMode=api`。
3. 同一工作區「以塔台開啟 Claude」：
   - 存檔 `launchRole=tower`、`agentPreset=claude-cli`、**沒有 `creditMode`**；
   - 主行程日誌 `pty:create d48178e2… → Terminal Server`，**沒有** `creditMode=api`。W2 的規則是沒有旗標的 PTY env 不帶 key。
   - 為了避免真的執行塔台，工作區環境變數把 `CLAUDE_CONFIG_DIR` 指向空的暫存目錄，claude 停在未登入的引導畫面。分頁裡的 `node -e` 會被 claude 的 TUI 吃掉，所以沒拿到 KEYCHECK；以存檔與日誌為證。
4. Plain 工作區：
   - 「終端 ▸」沒有徽章；
   - 子選單是「PowerShell 7 | Windows PowerShell | cmd | Git Bash | 終端（API 額度）API」，與 W2 相同；
   - 點「終端 ▸」→ `creditMode` 沒有、**`KEYCHECK:unset:0`**。
5. 清除 key 後回到 Api 工作區：
   - 子選單第一項「終端（API 額度）預設 未設定 API 額度 key：請到 Settings → 進階設定」，`aria-disabled=true`；
   - 點「終端 ▸」本身 → 出現同一句 toast，分頁數 **5 → 5**，沒有改開一般終端。
6. 以位元組掃描整個隔離 userData（46 檔）：假 key 的任何 8 碼片段都是 **0 筆命中**；另有 5 個 Chromium 自己鎖住的檔讀不到（與 T1153 相同）。
7. 結束後 Terminal Server 已不在，隔離 userData 已刪。

### 相關通過案例判定

工單沒有〈相關通過案例〉節，不適用。沒有設定的工作區，選單行為與 W2 逐項相同，`api-credit-terminal-tab.test.tsx` 沒改也全過。

### Commit

- `24a085a6` feat: workspace default API credit mode for "+" terminal (T1155, PLAN-078 W4)
- `78c698f0` docs: T1155 CLAUDE.md W3 line from Tower addendum #1 (T1154 text)
- 都在 `ct/T1155`。沒有 push、沒有發版。

### 遭遇問題

- 臨時實機 spec 第一版在工作區容器裡找選單項目，找不到（選單畫在容器外面），改成整個視窗範圍後通過。產品程式沒有因此改動。
- 新 guard 測試第一版預期設定對話框直接讀 `defaultCreditMode`。實作其實是經查找函式讀，所以改正預期清單；產品程式沒改。

### 互動紀錄

- [15:16] 開工，落點 PASS，`npm ci`。
- [15:30] 📥 塔台補充（執行中 #1）於〈實機驗證後、回報前〉讀到（讀到當下沒有取時間，這裡寫的是緊接其後那次檢查的系統時間 15:30:41）（工單檔有變動，額外檢查一次）→ CLAUDE.md 的 W3 行改成補充給的原文（81 字元，取代我依 W3 工單自擬的版本）；T1154 尚未合進來，照原計畫做。改了之後重新提交，四個 gate 全部在新 head 上重跑。

### 給塔台的備註 / 後續

- **與 T1154 合併時預期會衝突**，請合併工單留意：
  - `src/lib/credit-mode.ts`：兩張都在檔尾加獨立一段；
  - `src/locales/*.json`：兩張都在檔尾加頂層區塊；
  - `docs/agent-guide/api-credit-mode.md`：兩張都在「CLAUDE.md 原文」節前加新節；
  - T1154 把 W2 的開分頁步驟搬到 `src/components/apiCreditTab.ts`（`openApiCreditTab`）。本單的 `WorkspaceView` 仍呼叫 W2 的 `handleAddApiCreditTerminal`，合併時要讓 `ThumbnailBar` 的 `apiCreditTerminal.onAdd` 改接 T1154 的函式，`isDefault` 那行不變；
  - 本單 source guard 的 `creditMode: 'api'` 在 `WorkspaceView` 出現 2 次、限定在 `handleAddApiCreditTerminal` 與 `handleExecWorkOrder` 之間。T1154 若移動了這段，要一起調整 `credit-mode-workspace-default.test.ts` 的那一項。
- 建議用真實環境確認的步驟（可轉 A-n）：在一個專門跑批次的工作區勾選預設，「+」→「終端」開出 API 分頁，在裡面 `claude -p --output-format json "OK"`，`apiKeySource` 應為 `ANTHROPIC_API_KEY`；同一工作區「以塔台開啟 Claude」照舊扣訂閱。
