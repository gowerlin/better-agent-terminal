---
schema_version: 1
schema_kind: workorder
id: T1176
title: "修 BUG-287：Codex 面板預設模型改依帳號目錄（`models_cache.json` 第一個可見模型，沒有才用內建）＋目前模型不在清單時提示；接手 T1175 spec 重跑真模型驗收"
type: bugfix
status: DONE
created_at: "2026-12-22T12:47:17+0800"
updated_at: "2026-12-22T13:03:05+0800"
started_at: "2026-12-22T12:48:32+0800"
completed_at: "2026-12-22T13:03:05+0800"
session_ids:
  - "006f7a5a-9ebb-4e54-9ce7-8efcc00a499f"
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
depends_on:
  - T1175
related:
  - "BUG-287；T1175 回報區（C2 / D FAIL，`ct/T1175` `72a13844`）；U-274：A（D1078）"
  - "CLAUDE.md「Codex 預設模型（T1060，D708）」節；`docs/agent-guide/codex-default-model.md`；T0370（Codex 模型清單 cache / 內建）"
affects_files:
  - src/lib/codex-model-args.ts
  - electron/codex-models.ts
  - electron/codex-agent-manager.ts
  - src/components/CodexAgentPanel.tsx
  - src/types/index.ts
  - src/types/electron.d.ts
  - electron/preload.ts
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - electron/__tests__/codex-models.test.ts
  - electron/__tests__/codex-default-model.test.ts
  - src/lib/__tests__/codex-model-args.test.ts
  - src/lib/__tests__/codex-panel-model.test.ts
  - src/components/__tests__/codex-panel-default-model.test.tsx
  - e2e/t1175-acceptance-pre2-models.spec.ts
  - CLAUDE.md
  - docs/agent-guide/codex-default-model.md
  - _ct-workorders/T1176-fix-codex-panel-default-model-account-catalog.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先把 T1175 的 spec 帶進來：在本 worktree `git merge --no-ff ct/T1175`（只多 `e2e/t1175-acceptance-pre2-models.spec.ts`），再開始改。"
  - "🔴 新的查找順序（只影響 Codex 面板**新對話**的模型）：分頁存的 `model` → Settings「Codex 預設模型」→ **帳號目錄**（codex home 的 `models_cache.json` 存在而且解析得出可見項目時，取 priority 順序第一個 `visibility: list` 的模型）→ `BAT_DEFAULT_CODEX_MODEL`（`gpt-6.3-astra`，沒有 cache 或 cache 無效時）。帳號目錄的讀取沿用現有 `getSupportedModels` 的 cache 解析（同一份資料、同一個 codex home 判斷），🔴 不另寫一份解析、不讀 `auth.json`、不送模型請求。"
  - "🔴 不變的事：codex-cli 分頁與派工命令（Settings 留空時照舊不帶 `-m`；`codexModelLaunchArg` 只在既有兩處呼叫）、`resumeSession` 不套用、使用者在 Settings 填的值與分頁已存的 `model` 不被自動改掉；`'gpt-6.3-astra'` 預設值字面值仍只在 `BAT_DEFAULT_CODEX_MODEL` 一處（source guard）。effort 照現行 `codexEffortForModel` 以選定模型校正。"
  - "🔴 提示：面板目前模型（不論來源）不在帳號目錄的可見清單時，在面板顯示一行提示（三語，例「此帳號的模型清單沒有 <model>，送出可能失敗；請從清單選一個模型或到 Settings 改」），清單中有目前模型時標出選中。只顯示、不自動換、不擋送出；沒有 cache（用內建清單）時不提示。"
  - "🔴 驗收：更新 T1175 spec 的 C2 / D 斷言為新行為（使用者 codex home：預設＝帳號目錄第一個可見模型、清單有選中標記、D 真對話成功），C1 / C1b～C3b 依新順序調整；以 `npm run build` 或 dev 實例跑不了已安裝版時，改用 `BAT_E2E_EXECUTABLE` 指向本 worktree 打包的 `release/win-unpacked`（`npm run build:dir`），跑法寫進回報區。真模型段 `BAT_E2E_REAL_MODEL=1`（Claude 一回合＋Codex 一回合，最短 prompt）。🔴 規則同 T1175：隔離 runtime、不碰使用者正在用的 BAT、不複製 / 印出憑證、清掉本次產生的 session 檔。"
  - "🔴 公開 repo（D176）：程式、測試、回報區、commit 不寫家目錄路徑、客戶名、key。yolo：問題依 ct-exec § Questions For Tower 問塔台。Git：只 commit `affects_files` 列的檔。不 push、不發版。"
---

# T1176 — 修 BUG-287：Codex 面板預設模型依帳號目錄

## 元資料

- **工單編號**：T1176
- **類型**：bugfix
- **狀態**：DONE
- **優先級**：P1
- **對應**：BUG-287
- **建立時間**：2026-12-22 12:47 (UTC+8)

## 背景

T1175 實測 `v0.8.5-pre.2`：Settings「Codex 預設模型」留空時，Codex 面板新對話用 BAT 內建預設 `gpt-6.3-astra`，但 ChatGPT 登入的帳號目錄（`models_cache.json`）只列 `gpt-6-luna`、`gpt-5.6-luna`，送出被拒（`not supported when using Codex with a ChatGPT account`）。舊預設 `gpt-5.5` 也不在這個帳號目錄。使用者選 U-274：A。

## 任務

1. 合併 `ct/T1175`（memory_overrides 第 1 點）。
2. 依第 2 點實作新的查找順序；第 3 點列的行為不變。
3. 依第 4 點加提示與選中標記（三語）。
4. 單元測試：查找順序四層（含 cache 不存在 / 無可見項目 / 解析失敗 → 內建）、Settings 與分頁 `model` 優先、CLI 分頁 / 派工命令逐字不變、提示顯示條件、source guard。
5. 文件：CLAUDE.md「Codex 預設模型」節改成新順序（≤ 100,000 字元，以 UTF-8 字元數量；目前 99,956）；`codex-default-model.md` 補帳號目錄層與 BUG-287。
6. 驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npx vite build`；T1175 spec 依第 5 點跑無真模型與真模型各一次。

## 驗收條件

- [ ] 1～6 完成；T1175 spec 真模型那次 A～D 全 PASS（Codex 真對話成功）
- [ ] `git diff --stat` 只有 `affects_files` 的檔（含合併進來的 spec）
- [ ] 回報區列新查找順序的實作位置、提示截圖描述、兩次 spec 結果與花費、D176 與金鑰檢查

---

## 回報區

### 完成狀態

- **結果**：DONE（1～6 完成；T1175 spec 真模型那次 A～D 全 PASS，Codex 真對話成功）
- **session_id**：006f7a5a-9ebb-4e54-9ce7-8efcc00a499f
- **branch**：`ct/T1176`
- **base_sha**：`e97d6f2ea1e5d24ea119f58943ad14d3f58f49d1`
- **validated_sha**：`b99550109cc75b1e4838aec8aaa281ff9703a6a3`（說明：驗證跑在未提交的工作樹上，HEAD 當時是合併 commit `4b6304fd`；驗證後沒有再改任何檔，`b9955010` 只是把那個工作樹原樣 commit，提交後 `git status --porcelain` 為空。等同驗證的就是這個 commit 的內容）
- **head_sha**：`b99550109cc75b1e4838aec8aaa281ff9703a6a3`

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`affects_files` 抽查皆存在（PASS 後僅供參考）。C-2：工單無 `branch` 欄位。
- `CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1176`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` 未設定。
- 依賴：worktree 沒有 `node_modules`，依 CLAUDE.md 跑 `npm ci`（exit 0）。

### 新查找順序的實作位置

順序（只影響 Codex 面板**新對話**）：分頁存的 `model` → Settings「Codex 預設模型」→ **帳號目錄**（`models_cache.json` 第一個可見模型）→ `BAT_DEFAULT_CODEX_MODEL`（`gpt-6.3-astra`）。

| 位置 | 內容 |
|---|---|
| `src/lib/codex-model-args.ts` | `codexAccountCatalog(models)`：只取 `getSupportedModels` 結果中 `source: 'cache'` 的 id（不另寫解析）；`codexPanelModelChoice(saved, setting, { resume, catalog })` 回 `{ model, source: saved\|setting\|catalog\|builtin }`，`codexPanelModel` = 它的 `.model`；`codexModelMissingFromCatalog` 判斷提示。續接不套設定也不套目錄。 |
| `electron/codex-agent-manager.ts` | `doStartSession`：`options.model \|\| await this.defaultModelForNewSession(stag)`；`defaultModelForNewSession` 以 `codexPanelModelChoice(undefined, undefined, { catalog: codexAccountCatalog(await this.getSupportedModels('')) })` 決定（同一個 `loadCodexModels` / `parseCodexModelsCache`、同一個 codex home），沒有目錄 → `DEFAULT_CODEX_MODEL`；日誌 `[codex:<id>] no model given: <model> (<catalog\|builtin>)`。 |
| `src/components/CodexAgentPanel.tsx` | mount effect：`codexPanelModelChoice` 回 `builtin`（沒有存的 `model`、設定留空 / 無效）時 `startSession` **不帶 `model`**，start 完成後以 `getSessionMeta` 讀回主行程選的模型、更新按鈕、做那一次 effort 校正；其他情況照 T1061。提示 `showCatalogHint`（等主行程決定模型期間不顯示）；Codex 模型清單選中項加 `✓ 已選`（`data-codex-model-selected`、`aria-current="true"`）。 |
| `src/locales/{en,zh-TW,zh-CN}.json` | `claude.codexModelNotInCatalog`、`claude.codexModelSelected`；`settings.codexDefaultModelHint` 的「留空」改成帳號清單第一個（沒有清單時 gpt-6.3-astra）。 |

- 🔴 偏離原始設想（第一版 → 修正）：第一版讓面板先 `getSupportedModels` 再 `startSession`，無真模型 e2e 一跑就拿到 **Claude** 的模型清單（`claude-opus-5-6`）——`claude:get-supported-models` 依 `sessionKinds` 路由（`electron/handlers/claude.ts:227`），session 開始前會落到 Claude manager。單元測試用 mock 沒抓到。改成「面板不帶 `model` 開始、主行程在 `doStartSession` 內直接呼叫 Codex manager 的 `getSupportedModels`」，不需動 `affects_files` 以外的 `handlers/claude.ts` / `preload.ts`。`src/types/index.ts`、`src/types/electron.d.ts`、`electron/preload.ts` 因此不必改。
- 第 3 點不變的事：CLI 分頁與派工命令（`codexModelLaunchArg` 仍只在兩處、只收設定；新增 source guard）、`resumeSession`、設定值與分頁已存的 `model` 不被自動改；`'gpt-6.3-astra'` 字面值仍只在 `BAT_DEFAULT_CODEX_MODEL`（source guard 通過）。
- 已知小事（寫進 docs「已知限制」）：續接且分頁沒存 `model` 時按鈕初值是 BAT fallback，在主行程回報前可能短暫出現提示；目錄只在面板 mount 時讀一次。

### 提示截圖描述

- C4（`c4-codex-catalog-hint.png`）：分頁存的模型 `gpt-6.3-astra`，帳號目錄為 `["gpt-6-luna","gpt-5.6-luna"]`；輸入框上方一行警示色文字「此帳號的模型清單沒有 gpt-6.3-astra，送出可能失敗；請從清單選一個模型或到 Settings 改。」；模型按鈕仍是 `gpt-6.3-astra`（未自動換）、輸入框可用。
- C2（`c2-codex-model-list.png`）：清單 `GPT-6-Luna`、`GPT-5.6-Luna`，`GPT-6-Luna` 為 active 並帶「✓ 已選」，無提示。內建清單（C2b）18 筆、active `GPT-6.3-Astra`、無提示。
- 截圖與 `t1175-results.json`：`%TEMP%\bat-t1175-shots\0.8.5-pre.2-20261222-125958`（無真模型）、`…\0.8.5-pre.2-20261222-130015`（真模型）。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npm run test:unit`（全套） | 694 檔通過、2 檔略過；12,278 tests passed、43 skipped、0 failed（70.8 s，未遇負載逾時） |
| `npx vite build` | exit 0 |
| 相關單元檔 | `codex-panel-model.test.ts` 22、`codex-panel-default-model.test.tsx` 17、`codex-models.test.ts` + `codex-default-model.test.ts` 34，全過 |

新增測試涵蓋：四層順序（含 cache 不存在 / JSON 壞 / 形狀不對 / 無可見項目 → 內建）、Settings 與存的 `model` 優先、續接不套目錄、CLI / 派工命令不受目錄影響（source guard）、提示條件（內建清單不提示、不在目錄才提示、不改設定 / 存的 model、不擋送出）、選中標記、主行程 `defaultModelForNewSession`（暫存 `CODEX_HOME`，不碰使用者的 codex home）、三語字串。

### T1175 spec 兩次結果（跑法與花費）

跑法：worktree 內 `npm run build:dir` 產生 `release/win-unpacked`（版號 `0.8.5-pre.2`），再
`BAT_E2E_EXECUTABLE=<worktree>/release/win-unpacked/BetterAgentTerminal.exe npx playwright test e2e/t1175-acceptance-pre2-models.spec.ts`，真模型那次另加 `BAT_E2E_REAL_MODEL=1`。隔離 runtime（`--runtime=e2e-t1175-*`），未碰使用者正在用的 BAT。

| case | 無真模型 | 真模型 |
|---|---|---|
| A 版號 | PASS（0.8.5-pre.2 = resources/package.json） | PASS |
| C1 預設 | PASS（cache → `gpt-6-luna`） | PASS |
| C2 清單 / 選中 / 無提示 | PASS | PASS |
| D Codex 真對話 | SKIP（設計） | **PASS**：`gpt-6-luna`、effort `low`，turn end `completed`、回覆含 `OK`、errors `[]`，6 s，input 15,388 / output 5 tokens（totalCost 回報 0，訂閱帳號） |
| C3 effort | PASS（目錄兩模型 effort 相同 → `max` 保留） | PASS |
| C4 提示 | PASS | PASS |
| C1b～C3b（空 `CODEX_HOME`） | PASS（`gpt-6.3-astra`，`persistent` → `low`） | PASS |
| B1 / B2 Claude | PASS / SKIP | PASS / PASS：Opus 5.6 回覆、US$0.187（`modelUsage` 有 `claude-opus-5-6`、`claude-haiku-5-5`） |

整體：兩次都 3 passed。真模型花費約 US$0.19（Claude）＋ Codex 一回合（訂閱額度，約 15k input tokens）。spec 改動：C1 先等 session 開始（`getSessionMeta`）再列清單；預設值依清單來源判斷（cache → 第一個；否則 `gpt-6.3-astra`）；C3 對帳號目錄改為通用 effort 校正；新增 C4。

清理：runtime userData、工作區、空 `CODEX_HOME` 都已刪；本次產生的 claude project 資料夾 1 個、codex rollout 檔 1 個已刪，其他 session 的檔沒動。未開啟、複製或印出任何憑證檔（只檢查 codex `auth.json` 是否存在）。

### D176 與金鑰檢查

- 對本單所有新增行（1,583 行，含合併進來的 spec）跑 `.private/` 對照表的檢查樣式與 `_local-rules.md`〈公開 repo 去識別化〉列的常見金鑰樣式（含真的範圍權杖）：0 筆；本工單回報區另掃一次也是 0 筆。回報區截圖路徑寫成 `%TEMP%`。

### 變更檔案（`git diff --stat e97d6f2e..b9955010`：13 檔，+1004 / −38，全在 `affects_files`）

`CLAUDE.md`（「Codex 預設模型」節改新順序；99,979 字元 ≤ 100,000）、`docs/agent-guide/codex-default-model.md`（新增〈帳號目錄（T1176 / BUG-287）〉、已知限制、驗證）、`e2e/t1175-acceptance-pre2-models.spec.ts`（合併＋改）、`electron/__tests__/codex-default-model.test.ts`、`electron/__tests__/codex-models.test.ts`、`electron/codex-agent-manager.ts`、`src/components/CodexAgentPanel.tsx`、`src/components/__tests__/codex-panel-default-model.test.tsx`、`src/lib/__tests__/codex-panel-model.test.ts`、`src/lib/codex-model-args.ts`、三個 locale。`src/lib/__tests__/codex-model-args.test.ts`、`src/types/*`、`electron/preload.ts` 未改（不需要）。

### Commit

- `4b6304fd` Merge ct/T1175 spec into T1176（只帶進 spec）
- `b9955010` fix(codex): panel default model from the account catalog (BUG-287, T1176)
- 未 push、未發版。

### 遭遇問題

- 第一版「面板先讀清單」因 IPC 路由拿到 Claude 清單（見上）；已改設計，e2e 證實修正。

### 後續建議

- 既有的 T0373 模型清單預取（mount 時 `getSupportedModels`）同樣依賴 `startSession` 先送出才會落到 Codex manager；目前順序正確，但這個隱性依賴可考慮另開單讓 `claude:get-supported-models` 接受 `agentPreset` 提示（需改 `electron/handlers/claude.ts`，不在本單範圍）。

### 互動紀錄

- [12:48] 開工；合併 `ct/T1175`。
- [時間未記錄] 無真模型 e2e 第一次：C2 / C3 FAIL（清單是 Claude 的）→ Action：改成主行程決定模型，重新打包。
- [12:59] 無真模型 e2e 全 PASS（證據資料夾時間戳 12:59:58）。
- [13:00] 真模型 e2e 全 PASS（證據資料夾時間戳 13:00:15）。
