---
schema_version: 1
schema_kind: workorder
id: T1174
title: "BAT 預設 Codex 模型改成 gpt-6.3-astra（U-272：A）；更新兩份過時文件（codex 0.179 信任畫面會送 OSC 子紀錄）與 `codex-bundled-path.ts` 註解（U-273：A）"
type: implementation
status: DONE
created_at: "2026-12-22T11:53:08+0800"
started_at: "2026-12-22T11:54:07+0800"
updated_at: "2026-12-22T11:59:16+0800"
completed_at: "2026-12-22T11:59:16+0800"
session_ids:
  - "c66aea23-4ef7-4f45-8998-e17af08cdd9d"
repo: better-agent-terminal
priority: P2
sizing: S
depends_on:
  - T1173
related:
  - "T1173 回報區〈建議〉與〈後續建議〉1（D1070）；U-272：A、U-273：A（D1071）"
  - "CLAUDE.md「Codex 預設模型（T1060，D708）」節；`docs/agent-guide/codex-default-model.md`"
affects_files:
  - src/lib/codex-model-args.ts
  - electron/codex-agent-manager.ts
  - electron/codex-bundled-path.ts
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - electron/__tests__/codex-models.test.ts
  - electron/__tests__/codex-default-model.test.ts
  - src/lib/__tests__/codex-model-args.test.ts
  - src/lib/__tests__/codex-panel-model.test.ts
  - src/lib/__tests__/bat-mcp-launch-codex-model.test.ts
  - src/components/__tests__/codex-panel-default-model.test.tsx
  - src/components/__tests__/settings-codex-default-model.test.tsx
  - CLAUDE.md
  - docs/agent-guide/codex-default-model.md
  - docs/agent-guide/blocked-state.md
  - docs/agent-guide/worker-launch-confirmation.md
  - _ct-workorders/T1174-codex-default-model-gpt-6-3-astra.md
renew_count: 0
credit: api
api_max_budget_usd: 14.97
api_cost_usd: 3.3120148
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 範圍只改「BAT 自己的 fallback」：`BAT_DEFAULT_CODEX_MODEL`（`src/lib/codex-model-args.ts`）`gpt-5.5` → `gpt-6.3-astra`。規則照 CLAUDE.md「Codex 預設模型」節，全部不變：Settings 留空 / 無效時 codex-cli 分頁與派工命令逐字不變（不加 `-m`）；只有 Codex 面板新對話用 fallback；`resumeSession` 不套用；`codexModelLaunchArg` 只在既有兩處呼叫（source guard）。"
  - "🔴 唯一字面值規則：`'gpt-6.3-astra'` 當預設值的字面值只在 `BAT_DEFAULT_CODEX_MODEL` 一處（比照 T1061 的 `'gpt-5.5'` source guard，改成守新值；模型清單項目本身不算）。`electron/codex-agent-manager.ts` 的 BAT 註記（`· BAT default (ChatGPT login)`）從 gpt-5.5 移到 gpt-6.3-astra，並依 codex 0.179 目錄 `supported_in_api: true` 更正「gpt-5.5 只能 ChatGPT 登入」的註解（沒有實測就寫「目錄標示」，不寫成已驗證）。"
  - "🔴 effort：新對話的 effort 照現行 `codexEffortForModel` 以 gpt-6.3-astra 的 `defaultEffort` 校正一次；不新增設定。"
  - "🔴 兩份文件只把「信任畫面不送任何 OSC」改成事實：codex 0.179.0 在啟動對話框（Trust / Hooks / Update）會送帶 `:id=startup/…` 的 OSC 7501 子紀錄（`blocked` 與 `state=clear:id=…`），BAT 的 `parseProgramStatusPayload` 依 T0811 對帶 `id=` 的紀錄回 `null` → 分頁狀態不變、不算啟動；保留 0.172.0 的舊實測紀錄並標版本。不改程式行為。"
  - "🔴 API 額度 Worker（`CT_RUN_MODE=print`）：不開背景子代理；不需要實機。本 checkout 的 node_modules 落後（lock 已由 T1172 / T1173 更新）：跑測試前先 `npm ci`。直接在 main checkout 工作，只 commit `affects_files` 列的檔，`git add` 明確路徑；不 push、不發版。"
  - "🔴 CLAUDE.md 須維持 ≤ 100,000 字元（以 UTF-8 字元數量，目前 99,945）；只改「Codex 預設模型」節裡的 `gpt-5.5` 字樣。公開 repo（D176）：不寫家目錄路徑、客戶名、key。"
---

# T1174 — 預設 Codex 模型改 gpt-6.3-astra；更新過時文件

## 元資料

- **工單編號**：T1174
- **類型**：implementation（sizing S）
- **狀態**：DONE
- **優先級**：P2
- **建立時間**：2026-12-22 11:53 (UTC+8)
- **執行方式**：API 額度 Worker（上限 USD 14.97）

## 背景

T1173 把內嵌 codex 升到 0.179.0（已合併 main `d080eb09`）。codex 0.179 的目錄把 `gpt-5.5` 標為 Legacy，`gpt-6.3-astra` 是 codex 自己的內建預設模型（priority 1，`supported_in_api: true`）。使用者選 U-272：A（BAT fallback 改 gpt-6.3-astra）、U-273：A（同批更新兩份過時文件，再一起發 `0.8.5-pre.2`）。

## 任務

1. `BAT_DEFAULT_CODEX_MODEL` → `gpt-6.3-astra`；相關註解、BAT 註記、`codex-agent-manager.ts` 裡「gpt-5.5 需 ChatGPT 登入」的註解依 memory_overrides 第 2 點更新。
2. 三個語系檔中描述「留空 = gpt-5.5」之類的字串改成新值（三語同步）。
3. 測試：既有 T1060 / T1061 的預設值測試、source guard 改守新值；`codex-models.test.ts` 的 BAT 註記位置改到 gpt-6.3-astra。
4. 文件：CLAUDE.md「Codex 預設模型」節、`docs/agent-guide/codex-default-model.md`（預設值、改值紀錄 T1174）；`blocked-state.md` 第 74 行、`worker-launch-confirmation.md` 第 60 / 128 行依 memory_overrides 第 4 點更正；`electron/codex-bundled-path.ts` 第 6 行註解補「0.179, T1173」。
5. 驗證：`npm ci`、`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`。

## 驗收條件

- [x] 1～5 完成；`git diff --stat` 只有 `affects_files` 的檔
- [x] Settings 留空時 codex-cli 分頁 / 派工命令仍不帶 `-m`（既有測試守住）
- [x] CLAUDE.md ≤ 100,000 字元；回報區通過 D176 與金鑰檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-22 11:58 (UTC+8)
- **session_id**：c66aea23-4ef7-4f45-8998-e17af08cdd9d
- **落點檢查**：PASS。C-0：`repo` = `better-agent-terminal`、`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS（工單在 REPO_ROOT 下）；C-3 有可測項目、全部存在；C-2 工單沒有 `branch`（在 `main`）。`CT_HOME` 未設（main checkout）。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE=print`。

### 結果摘要

1. `BAT_DEFAULT_CODEX_MODEL`（`src/lib/codex-model-args.ts`）`gpt-5.5` → `gpt-6.3-astra`；常數註解寫明只給 Codex 面板，codex-cli 分頁與派工留空時不帶 `-m`。`electron/codex-agent-manager.ts`：內建清單的 BAT 註記從 `gpt-5.5`（改回目錄說明 `Legacy coding model.`）移到 `gpt-6.3-astra`（`Our most capable and intuitive model · BAT default`）；「gpt-5.5 只能 ChatGPT 登入」改成「目錄標 `supported_in_api: true`，只看目錄標示、沒有以 API key 實測」。目錄值以本 checkout 內嵌 `codex-cli 0.179.0` 的 `codex debug models --bundled` 唯讀查證：`gpt-6.3-astra` priority 1、`supported_in_api: true`、`default_reasoning_level: low`；`gpt-5.5` priority 14、`supported_in_api: true`。
2. 三語：`codexDefaultModelPlaceholder` 例子與 `codexDefaultModelHint`「留空：Codex 面板使用 …」改成 `gpt-6.3-astra`。
3. 測試：`codex-panel-model.test.ts` 預設值改守新值、source guard 新增「`codex-model-args.ts` 的引號字面值 `'gpt-6.3-astra'` 恰 1 次＝`BAT_DEFAULT_CODEX_MODEL`、主行程只剩清單那 1 次、面板沒有」，並加 astra effort 校正（`minimal` → `low`、`persistent` 不動、續接不動）；`codex-panel-default-model.test.tsx` 模型清單加 astra、空設定 → `gpt-6.3-astra`＋`high` 零變化；`settings-codex-default-model.test.tsx` placeholder；`codex-model-args.test.ts` 加「空設定不產生 `-m`」；`codex-models.test.ts` 加「只有 `gpt-6.3-astra` 帶 BAT default 註記且等於 `BAT_DEFAULT_CODEX_MODEL`、沒有 ChatGPT login 字樣」。`codex-default-model.test.ts`、`bat-mcp-launch-codex-model.test.ts` 不需改（既有測試已守住留空時命令逐字不變）。
4. 文件：CLAUDE.md「Codex 預設模型」節兩處 `gpt-5.5`；`codex-default-model.md` 預設值相關段落、新增〈BAT fallback 改值紀錄〉（T1061 / T1174）與一條已知限制（續接且沒存 `model` 時按鈕初值是 fallback，收到 session 回報後更新）、驗證清單；`blocked-state.md` 第 74 行、`worker-launch-confirmation.md` 第 60 / 128 行改成「0.172.0 完全不送；0.179.0 在啟動對話框送帶 `:id=startup/…` 的子紀錄，`parseProgramStatusPayload` 依 T0811 回 `null`，分頁狀態不變、不算啟動」，保留 0.172.0 舊實測並標版本；`codex-bundled-path.ts` 第 6 行補「0.179, T1173」。不改程式行為。

### 修改檔案

`src/lib/codex-model-args.ts`、`electron/codex-agent-manager.ts`、`electron/codex-bundled-path.ts`、`src/locales/{en,zh-TW,zh-CN}.json`、`electron/__tests__/codex-models.test.ts`、`src/lib/__tests__/codex-model-args.test.ts`、`src/lib/__tests__/codex-panel-model.test.ts`、`src/components/__tests__/codex-panel-default-model.test.tsx`、`src/components/__tests__/settings-codex-default-model.test.tsx`、`CLAUDE.md`、`docs/agent-guide/{codex-default-model,blocked-state,worker-launch-confirmation}.md`（16 檔含本工單，全部在 `affects_files`）。

### 驗證

| 閘門 | 結果 |
|---|---|
| `npm ci` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm run typecheck:electron` | exit 0 |
| 受影響 7 檔單跑 | 73 / 73 PASS |
| `npm run test:unit` 全套 | 693 檔 PASS、1 檔 FAIL（`electron/__tests__/api-credit-worker-dispatch.test.ts`「without --credit … no CT_RUN_MODE」：期望 `undefined`、收到 `print`）。原因是本 Worker 分頁本身帶 `CT_RUN_MODE=print`，被測試中的真 PtyManager 從 `process.env` 繼承，與本單無關；以 `env -u CT_RUN_MODE` 單跑該檔 30 / 30 PASS |
| 讀 CLAUDE.md / docs / 語系檔的 97 個測試檔（文件改動後重跑） | 1,783 / 1,783 PASS |
| `npx vite build` | exit 0 |
| CLAUDE.md 字元數 | 99,956（≤ 100,000；原 99,945） |
| D176 / 金鑰掃描（diff 新增行：`sk-ant-…`、家目錄路徑、使用者名） | 無命中 |
| `git diff --stat` | 只有 `affects_files` 的檔 |

- Settings 留空時 codex-cli 分頁 / 派工不帶 `-m`：`codex-default-model.test.ts`「empty setting: commands byte for byte as before」、`bat-mcp-launch-codex-model.test.ts`「empty / invalid setting → exactly the pre-T1060 command」照舊 PASS，另加 `codex-model-args.test.ts` 斷言。

### Commit

- 產品：`f6fc691b83e59e491c20f998dfa584bf265529c1`（`feat(T1174): …`）
- 工單：本次收尾 commit（訊息含 T1174）。未 push、未發版。

### 遭遇問題

- 全套測試的 `api-credit-worker-dispatch.test.ts` 在 `CT_RUN_MODE=print` 的分頁內會失敗（環境繼承，見驗證表）。之後 API 額度 Worker 跑全套都會遇到；建議塔台評估讓該測試先清掉 `CT_RUN_MODE`（不在本單範圍，未改）。

### 後續建議

1. 上項測試的環境隔離（`api-credit-worker-dispatch.test.ts` 在 `beforeEach` 刪 `process.env.CT_RUN_MODE` 再還原）。
2. 實機（待驗收，併入 `0.8.5-pre.2`）：設定留空開新 Codex 面板 → 模型按鈕 `gpt-6.3-astra`、effort `high` 不變，送一則訊息確認回覆正常；以 API key 登入時 `gpt-6.3-astra` 能否使用未實測。

### 互動紀錄

- [11:54] 啟動；`CT_RUN_MODE=print`，不開背景子代理、不提問。`npm ci` 與測試以背景 shell 指令執行（非子代理），收尾前全部等完。
