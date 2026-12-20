---
schema_version: 1
schema_kind: workorder
id: T1153
title: "PLAN-078 W2：API 額度模式終端分頁（只有該分頁的 shell 注入 ANTHROPIC_API_KEY，縮圖 / 標題有「API」標示，遠端拒絕）"
type: implementation
status: IN_PROGRESS
started_at: "2026-12-20T14:49:21+0800"
updated_at: "2026-12-20T14:56:45+0800"
tower_question: open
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

（Worker 填寫）
