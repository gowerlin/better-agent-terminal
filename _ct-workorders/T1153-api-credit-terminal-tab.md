---
schema_version: 1
schema_kind: workorder
id: T1153
title: "PLAN-078 W2：API 額度模式終端分頁（只有該分頁的 shell 注入 ANTHROPIC_API_KEY，縮圖 / 標題有「API」標示，遠端拒絕）"
type: implementation
status: DONE
started_at: "2026-12-20T14:49:21+0800"
updated_at: "2026-12-20T15:14:04+0800"
completed_at: "2026-12-20T15:14:04+0800"
session_ids:
  - "07bd94cf-ffc0-4bdb-bf4c-41532acfaf9a"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-20T14:48:08+08:00"
depends_on: [T1148, T1149]
related:
  - "PLAN-078；T1146 回報區〈二、A. API 額度模式分頁〉〈F. 必守原則逐條檢查〉〈建議的實作工單拆法〉W2；W1 T1148（`electron/api-credit-key.ts` `apiCreditEnv()`）；U-237：A（D973）；D989"
affects_files:
  - src/lib/credit-mode.ts
  - src/lib/__tests__/credit-mode*.test.ts
  - src/types/index.ts
  - src/types/electron.d.ts
  - electron/preload.ts
  - electron/handlers/pty.ts
  - electron/pty-manager.ts
  - electron/main.ts
  - electron/api-credit-key.ts
  - electron/__tests__/api-credit-key.test.ts
  - electron/__tests__/*credit*.test.ts
  - src/lib/pty-replay.ts
  - src/stores/workspace-store.ts
  - src/components/WorkspaceView.tsx
  - src/components/TerminalThumbnail.tsx
  - src/components/**
  - src/styles/**
  - src/locales/**
  - src/__tests__/**
  - src/components/__tests__/**
  - src/stores/__tests__/**
  - docs/agent-guide/api-credit-mode.md
  - CLAUDE.md
  - _ct-workorders/T1153-api-credit-terminal-tab.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 PLAN-078 原則 1（預設零變化）：沒有 `creditMode` 的分頁、所有 agent 分頁、塔台、helper / 面板派工、Claude Agent 面板，env 與啟動命令逐字不變；加 source guard / 單元測試釘住（沒有旗標時 `buildPtyEnv` 結果與現行相同）。"
  - "🔴 原則 2（key 不外洩，含 T1146 修正）：key 只由主行程經 W1 的 `apiCreditEnv()` 取得、只放進該 PTY 的 spawn env（含 Terminal Server 經 IPC 收到的 env，只在記憶體）；renderer、IPC 參數 / 回傳、事件、日誌（只記 `creditMode=api`）、命令列、存檔（工作區存檔、registry、任何 json）都不得有 key 或其片段。第一版只有 shell 分頁（「終端（API 額度）」），**不提供帶 key 的互動式 Claude CLI 分頁**。"
  - "🔴 原則 3（看得出來）：API 分頁在縮圖與分頁標題有固定的「API」標示；標題後綴一律經 `workspaceStore.setAutoTitle`（使用者改過名就不動，CLAUDE.md「塔台分頁標題」規則）。"
  - "🔴 key 不存在、解密失敗、`plaintext-refused` → 不建立分頁、顯示原因，**不得退回成一般分頁**。"
  - "🔴 遠端：遠端 profile 視窗入口停用並說明「只適用本機」；主行程收到 proxied 的 `pty:create` / `pty:restart` 帶 `creditMode` 一律拒絕（錯誤代碼 `API_MODE_LOCAL_ONLY`），不把 key 送到遠端主機；headless `buildHeadlessHelperEnv` 不動。"
  - "🔴 既有規則：新 PTY 一律經 `createPtyWithReplay` / `restartOrCreatePty`（CLAUDE.md「新 PTY 的初始尺寸」）；PTY env 只在 `PtyManager.buildPtyEnv()` 組裝（T0525）；Linux fd guard、BUG-239 env 清除、`claudeUpdateGuardEnv` 不變。（Q-1 修訂）BAT 繼承到非空的 `ANTHROPIC_AUTH_TOKEN`（優先順序高於 key）時，一律拒絕建立 / 重啟 API 分頁並說明（direct 與 Terminal Server 模式相同）；不改 Terminal Server（`server.ts` / `protocol.ts`）。"
  - "🔴 不讀、不用真實 API key（不得讀 `%LOCALAPPDATA%/bat-plan078/`）；假 key 執行期組字串，整個 repo 金鑰樣式 grep 維持 0。"
  - "🔴 CLAUDE.md 目前 99,199 字元（T1151），改後總字元數（Python `len`，LF）必須 ≤ 100,000：PLAN-078 小節只補必守規則與唯一實作位置，細節寫進 `docs/agent-guide/api-credit-mode.md`；必要時在同一小節精簡既有文字（🔴 規則句原文不得刪改）。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1153 — API 額度模式終端分頁（PLAN-078 W2）

## 背景

W1（T1148，已在 `main`）提供 safeStorage 加密保存的 key 與主行程專用的 `apiCreditEnv()`（async，回 `{ ANTHROPIC_API_KEY }` 或 null）。T1146 實測：`claude -p` 帶 key 扣附送 API 額度；互動式 claude 帶 key 會把 key 末 20 碼寫進 `.claude.json` 並顯示在詢問畫面，所以 API 模式第一版只做 **shell 分頁**，讓使用者在裡面跑 `claude -p`、腳本、Batches。設計細節見 T1146 回報區〈二、A〉。

## 任務

1. **資料**：`TerminalInstance.creditMode?: 'api'`（`src/types/index.ts`，只存旗標），隨工作區存檔；判斷與標示的唯一實作 `src/lib/credit-mode.ts`。
2. **入口**：縮圖列「+」選單「終端 ▸」加「終端（API 額度）」。key 未設定時項目停用並提示到 Settings → 進階設定；遠端視窗停用並說明。
3. **注入**：renderer 在 `pty:create` / `pty:restart` 的選項帶 `creditMode: 'api'`（不帶 key）→ 主行程 `electron/handlers/pty.ts` 驗證（本機、key 可用）→ `PtyManager`（`PtyEnvSpec` / `PtyInstance` 記 `creditMode`）→ `buildPtyEnv` 在 `customEnv` / locale 之後、`helperEnv` 之前加上 key。（Q-1 修訂）主行程偵測到繼承的非空 `ANTHROPIC_AUTH_TOKEN` → 拒絕建立 / 重啟 API 分頁（不 spawn），畫面說明移除該環境變數並重開 BAT。`apiCreditEnv()` 是 async：在 spawn 前 await，取得的 key 不得寫進任何會序列化的結構。⏻ 重啟、Terminal Server recovery 重建都要保留 API 模式（同一個 key 來源）。
4. **BAT 重開、Terminal Server 存活**：shell 本身 env 還在；主行程的 `creditMode` 由 renderer 在接回 / `pty:restart` 時以分頁存檔的旗標再帶一次，或比照 `WorkerLaunchPersistence` 以「旗標＋pid」存檔、同 pid 才還原（選一種、說明理由）。
5. **標示**：縮圖與分頁標題的「API」徽章（固定顏色）、標題後綴經 `setAutoTitle`。
6. **互動式 claude 提示**：API 分頁裡偵測到 claude 的「custom API key」詢問畫面時（比照 `ClaudeTrustPromptWatcher` 的唯讀比對，見 `electron/pty-manager.ts` / `electron/terminal-blocked-state.ts`），顯示一次說明：互動式 claude 不扣附送額度、建議選 No、選 Yes 會把 key 末 20 碼寫進 `.claude.json`。🔴 只讀輸出、不寫 PTY、不攔截。
7. **source guard**：更新 `electron/__tests__/api-credit-key.test.ts` 的「W1 injects nothing」→ 只允許本單的唯一呼叫點；新增測試：沒有旗標 env 不變、有旗標才有 key、有繼承 `ANTHROPIC_AUTH_TOKEN` 時拒絕建立且不 spawn、遠端拒絕、key 缺失拒絕建立、存檔 / 日誌 / IPC 回傳不含假 key 任何 8 碼片段、⏻ 重啟保留。
8. **docs**：`api-credit-mode.md` 加「API 額度模式終端分頁（W2 / T1153）」一節；CLAUDE.md PLAN-078 小節補唯一實作位置與必守規則（見 memory_overrides 字數限制）。
9. commit 到 `ct/T1153`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功、`npm run test:unit` 全過。
- 實機（隔離實例＋隔離 userData，不碰使用者正在用的 BAT）：Settings 存一把**假 key** → 「+」→「終端（API 額度）」開分頁，在分頁裡用 `node -e` 只印 `ANTHROPIC_API_KEY` 是否存在與長度（不印值），應為存在；同時開一般終端，應為不存在；⏻ 重啟後 API 分頁仍存在；縮圖與標題有「API」；清除 key 後入口停用、新建被拒絕；userData 與日誌不含假 key 片段。
- 整個 repo 金鑰樣式 grep = 0；CLAUDE.md ≤ 100,000 字元。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；列出要使用者用真 key 實機確認的步驟（例：API 分頁裡 `claude -p --output-format json "OK"` 的 `apiKeySource` 是 `ANTHROPIC_API_KEY`），塔台會轉成 A-n。

---

## 回報區

### 待塔台決策

#### Q-1：Terminal Server 模式下，API 分頁拿不掉繼承的 `ANTHROPIC_AUTH_TOKEN`，要怎麼處理？
- **提問時間**：2026-12-20T14:56:45+0800
- **狀況**：主行程 `buildPtyEnv` 已對 API 分頁刪掉 `ANTHROPIC_AUTH_TOKEN`（direct 模式有效）。但 Terminal Server 模式（Windows 預設）下，server 端 `buildServerPtyEnv`（`electron/terminal-server/server.ts`）是「server 自己的 `process.env`（fork 時 = 主行程 env）＋主行程送來的 env」，主行程刪掉的鍵會被 server 繼承的那份補回來，key 因此失效。server.ts 不在本單 `affects_files`。
- **選項**：
  - A：擴大 `affects_files` 到 `electron/terminal-server/server.ts`、`electron/terminal-server/protocol.ts`：`pty:create` 請求加選用欄位 `unsetEnv: ['ANTHROPIC_AUTH_TOKEN']`（只有 API 分頁帶），`buildServerPtyEnv` 從 server 繼承的 env 拿掉這些鍵（Windows 不分大小寫）。協定只相加；舊 server（升級後接回的 holder）不認得 → 退回 C 的已知限制。
  - B：不改 server：API 分頁送 `ANTHROPIC_AUTH_TOKEN=''` 覆蓋 server 的繼承值（direct 模式照刪）。風險：Python Anthropic SDK 讀到空字串不是 None，可能送出空的 `Authorization: Bearer`。
  - C：不處理，寫進已知限制（使用者有設 `ANTHROPIC_AUTH_TOKEN` 時 Terminal Server 模式的 API 分頁 key 不生效；W0 已會提示繼承的 AUTH_TOKEN）。
  - 其他
- **Worker 建議**：A。理由：只有 API 分頁帶欄位，其他分頁送給 server 的訊息逐字不變；協定相加、舊 server 安全退化；B 有改變 SDK 行為的風險。
- **影響範圍**：A 多改 server.ts / protocol.ts 各數行＋測試；B / C 只在本單範圍內。
- **阻塞**：不阻塞其他步驟（先做 renderer / 測試 / docs），只阻塞 Terminal Server 這一段的定案。
- **通道**：BAT（`q-f4110b54-…`，14:57 answered；塔台已同步修訂任務 3 / memory_overrides，commit `e7b9727c`）

### 互動紀錄

- [14:57] Q-1: Terminal Server 模式拿不掉繼承的 `ANTHROPIC_AUTH_TOKEN` → A（塔台，自由回答）: 不改 server.ts / protocol.ts、不用空字串；BAT 繼承到非空 `ANTHROPIC_AUTH_TOKEN` 時拒絕建立 / 重啟 API 分頁（代碼如 `AUTH_TOKEN_INHERITED`），畫面說明移除該變數並重開 BAT，日誌只記名稱，direct 模式同樣拒絕、`buildPtyEnv` 不刪它 → Action: 照做，docs 已知限制寫明原因。

### 完成狀態

- **結果**：DONE
- **session_id**：07bd94cf-ffc0-4bdb-bf4c-41532acfaf9a
- **branch**：`ct/T1153`
- **base_sha**：`f3b46aea144b41308e15cf0a97b027e6aff80b23`
- **validated_sha**：`898630429a036d692f86ef39ca9f956a3b770fa9`
- **head_sha**：`898630429a036d692f86ef39ca9f956a3b770fa9`（與 validated_sha 相同）

### 落點檢查

PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 之下。C-3：抽查的 `affects_files`（`src/types/index.ts`、`electron/preload.ts`、`electron/handlers/pty.ts`、`electron/pty-manager.ts`、`electron/main.ts`）都存在。C-2：工單沒有 `branch` 欄位。`CT_WORKTREE_BRANCH` = `ct/T1153`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### 結果摘要

縮圖列「+」→「終端 ▸」子選單最後一項「終端（API 額度）」開 shell 分頁，只有這個 PTY 的 env 有 `ANTHROPIC_API_KEY`。

- **資料**：`TerminalInstance.creditMode?: 'api'` / `CreatePtyOptions.creditMode`（只存旗標），隨工作區存檔與載入（`save()` / 載入 normalize 兩邊都加）。判斷、拒絕代碼、env 套用、標題後綴、徽章常數、claude 詢問畫面比對的唯一實作：`src/lib/credit-mode.ts`（main 與 renderer 共用）。
- **入口**：「終端 ▸」子選單最後一項；沒有 key → 停用並顯示原因（未設定 → 到 Settings → 進階設定；`decrypt-failed` 等沿用 W1 的原因文字）；遠端 profile 視窗 / 有遠端連線 → 停用「只適用本機視窗」。選單每次打開重讀狀態。
- **注入**：renderer 帶 `creditMode: 'api'` → `pty:create` / `pty:restart` handler 檢查（本機視窗、`creditModeLocal`）→ spawn 前經 `PtyManagerDeps.creditEnv`（main.ts 接 `apiCreditKeyStore.apiCreditEnv()`，全 electron 唯一呼叫者）取 key → `create(options, credit)` → `buildPtyEnv(..., { credit })` 套 `applyApiCreditEnv`。key 不存進 `PtyInstance`（只記旗標）、不進日誌 / 回傳。
- **拒絕（不建立、不退回一般分頁）**：`API_KEY_UNAVAILABLE`（沒有可用 key）、`AUTH_TOKEN_INHERITED`（Q-1：新 shell 會繼承到非空 `ANTHROPIC_AUTH_TOKEN`，含工作區 / 全域環境變數）、`API_MODE_LOCAL_ONLY`（main.ts proxied 路由在轉送遠端前就拒絕；RemoteServer 連線 / helper / headless 也拒絕）。renderer 移除剛加的分頁並 toast＋分頁提示。
- **⏻ / recovery**：`restart` 沿用 `PtyInstance.creditMode` 重新取 key；被拒時**不殺正在跑的 shell**，`pty:restart` 回 `{ ok:false, created:false, code }`（renderer 不改建一般分頁）。recovery 重建時取一次 key；取不到 → 該分頁不重建、送 `pty:exit`。
- **任務 4（BAT 重開、server 存活）選「renderer 再帶一次」**：旗標本來就隨工作區存檔，接回時 renderer 本來就送冪等 `pty:create`（T0111 / T0525 同樣補 `customEnv` / `agentPreset`），冪等路徑補 `PtyInstance.creditMode`、不需要 key；不需要新的存檔與 pid 比對。理由寫在 docs。
- **標示**：縮圖與主面板標題列固定橘色「API」徽章（`ApiCreditBadge`），標題後綴 ` · API` 經 `setAutoTitle`。
- **互動式 claude 提示**：`useApiCreditTerminal` 讀 `pty:output`，API 分頁出現「Detected a custom API key … Do you want to use this API key?」時每分頁每視窗 toast 一次；不寫 PTY、不回答、不攔截。
- **docs**：`api-credit-mode.md` 新增「API 額度模式終端分頁（W2 / T1153）」（規則、接回、詢問畫面、唯一實作表、日誌、已知限制、驗證）；W1 節補一行說明 W2 接線；「CLAUDE.md 原文」節保留被改寫那行的原文。
- **CLAUDE.md**：PLAN-078 小節加 W2 一條（必守規則＋唯一實作）；W1 那條結尾「目前沒有呼叫者」改為「唯一呼叫者是 W2 的 PtyManager `creditEnv`」（事實隨本單 source guard 改變；改寫前原文逐字保留在 docs）。總字元數 99,826（Python `len`，LF）。

### 變更檔案

- 新增：`src/lib/credit-mode.ts`、`src/components/ApiCreditBadge.tsx`、`src/components/useApiCreditTerminal.ts`、`electron/__tests__/api-credit-pty.test.ts`、`src/lib/__tests__/credit-mode.test.ts`、`src/lib/__tests__/credit-mode-store.test.ts`、`src/components/__tests__/api-credit-terminal-tab.test.tsx`
- 修改：`src/types/index.ts`、`src/types/electron.d.ts`、`electron/preload.ts`、`electron/handlers/pty.ts`、`electron/pty-manager.ts`、`electron/main.ts`、`electron/__tests__/api-credit-key.test.ts`、`src/lib/pty-replay.ts`、`src/stores/workspace-store.ts`、`src/components/WorkspaceView.tsx`、`src/components/ThumbnailBar.tsx`、`src/components/TerminalThumbnail.tsx`、`src/components/MainPanel.tsx`、`src/styles/panels.css`、`src/locales/{en,zh-TW,zh-CN}.json`、`docs/agent-guide/api-credit-mode.md`、`CLAUDE.md`
- 全部在 `affects_files` 內；`electron/terminal-server/*` 依 Q-1 未動。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vite build` | 成功（exit 0） |
| `npm run test:unit`（在 `89863042` 上） | 669 檔通過、2 檔略過；11,884 項通過、44 項略過、0 失敗 |
| 新增 / 更新測試 | `api-credit-pty.test.ts` 25 項、`api-credit-key.test.ts` 20 項、`credit-mode.test.ts`＋`credit-mode-store.test.ts`＋`api-credit-terminal-tab.test.tsx` 共 25 項，全過 |
| 整個 repo `git grep -nE "sk-ant-[A-Za-z0-9_-]{20,}"` | 0 筆 |
| CLAUDE.md 字元數 | 99,826 ≤ 100,000 |

新增測試涵蓋工單任務 7：沒有旗標時 env 與沒有 key 來源的 manager 完全相同、有旗標才有 key（node-pty 與 Terminal Server）、繼承 / 自訂 `ANTHROPIC_AUTH_TOKEN` 時拒絕且不 spawn、不發權杖（Windows 大小寫、空白值不算）、沒有旗標時 AUTH_TOKEN 照舊傳下、遠端 / helper / headless 拒絕、key 缺失拒絕建立、⏻ 保留與被拒時不殺 shell、recovery 帶 key 重建 / 沒 key 不重建、接回後冪等 create 補旗標、main.ts 的 proxied 拒絕位置（source guard）、日誌 / handler 回傳 / `PtyInstance` / 存檔不含假 key 任何 8 碼片段；source guard 改為「`apiCreditEnv()` 只有 main.ts 的 `creditEnv` 一個呼叫者」。

一個既有測試（`recovery-dispatch-hold.test.ts` 的「pty:restart with a manager that has no hold API」）第一次跑失敗：一般分頁的 `restart` 多傳了兩個參數。已改成沒有旗標時 `restart(id, cwd, shell)` / `createWithResult(opts)` 逐字照舊的呼叫形狀，既有測試未改、全過。

**實機（隔離實例＋隔離 userData，Playwright `launchIsolated`，Terminal Server 模式，Windows；臨時 spec 跑完即刪、未 commit；instance 的 env 去掉繼承的 `ANTHROPIC_*`）**：

1. 沒有 key：「終端（API 額度）」停用，顯示「未設定 API 額度 key：請到 Settings → 進階設定」。
2. 存一把執行時組出的假 key（經 Settings 區塊「儲存」用的同一個 `apiCredit.set` IPC）→ `status` = configured。
3. 「+」→「終端 ▸」→「終端（API 額度）」：分頁存檔 `title="New Terminal · API"`、`creditMode=api`；縮圖與標題列各 1 個「API」徽章（截圖確認）。
4. 分頁裡 `node -e` 只印存在與長度：API 分頁 `KEYCHECK:set:54`，一般終端 `KEYCHECK:unset:0`。
5. ⏻ 重啟（UI 按鈕＋確認）：日誌該分頁第二筆 `pty:create … → Terminal Server creditMode=api`，重啟後 `KEYCHECK:set:54`，存檔仍 `creditMode=api`。
6. 清除 key：入口停用；新建 `{ ok:false, created:false, code:"API_KEY_UNAVAILABLE" }`；⏻ 同碼被拒、原 shell 仍在（仍 `KEYCHECK:set:54`）。
7. 掃描整個隔離 userData（46 檔，以位元組讀）：假 key 任何 8 碼片段 0 筆命中；5 個 Chromium 自己鎖住的檔（`Extension State\LOCK`、`GPUPersistentCache` 下的 cache / wal 等）無法讀取。日誌的相關行只有 `[api-credit] configured|cleared`、`creditMode=api`、代碼與 `API credit key unavailable`。

### 要使用者用真 key 實機確認的步驟（建議轉 A-n）

1. Settings → 進階「API 額度 key」貼上真 key、儲存、按「測試」應為成功。
2. 「+」→「終端 ▸」→「終端（API 額度）」開分頁，確認縮圖與標題有「API」徽章。
3. 在 API 分頁跑 `claude -p --output-format json "OK"`，輸出的 `apiKeySource` 應是 `ANTHROPIC_API_KEY`；在一般終端跑同一行，`apiKeySource` 應不是它（扣訂閱）。
4. 到 Claude Console 確認該 workspace 的用量有一筆（扣 API 額度）。
5. （選做）在 API 分頁打 `claude`（互動式）：應出現一次 BAT 提示（建議選 No），選 No 後照常使用訂閱。
6. （選做）⏻ 重啟 API 分頁後重跑第 3 步，`apiKeySource` 仍為 `ANTHROPIC_API_KEY`。

### 已知限制 / 偏離

- `ANTHROPIC_AUTH_TOKEN`：依 Q-1 改成拒絕建立（不從 env 拿掉、不改 Terminal Server）。除了主行程 `process.env`，工作區 / 全域環境變數裡的非空值也一併拒絕（同一個原因：它會進到 shell env 並優先於 key），屬於在 Q-1 規則下的延伸，請塔台確認。
- CLAUDE.md W1 那條規則句的結尾因 source guard 改變而改寫（見結果摘要），原文保留在 docs「CLAUDE.md 原文」節。
- 接回（BAT 重開、server 存活）的 API 分頁在清除 key 後仍帶舊 key 執行，直到它結束；⏻ 會被拒絕並保留它（docs 已知限制）。
- 詢問畫面提示只看文字樣式；每個視窗各提示一次。

### 遭遇問題

- Terminal Server 模式下 server 會把自己繼承的 `ANTHROPIC_AUTH_TOKEN` 補回 PTY env → Q-1，塔台裁示改為拒絕建立（已實作）。
- 實機 spec 第一版把工作區預設開的 Claude Agent 面板當成一般 shell、⏻ 選擇器選到隱藏面板的按鈕、userData 掃描遇到 Chromium 鎖住的檔：都是臨時 spec 自己的問題，修正後通過，產品程式未因此改動。

### Commit

- 產品：`898630429a036d692f86ef39ca9f956a3b770fa9`（`ct/T1153`，`feat(T1153): PLAN-078 W2 API credit terminal tab`）
- 工單：本次收尾 commit 於 `$CT_HOME`（`git commit --only`）。未 push、未發版。

### 後續建議

- 塔台把「要使用者用真 key 實機確認的步驟」轉成 A-n。
- 合併 `ct/T1153` 回 `main`（BAT 狀態：`behind`/`dirty` 以 `--worktree-status` 為準）。
