---
schema_version: 1
schema_kind: workorder
id: T1173
title: "支援 Codex 新模型：內嵌 codex（`@openai/codex-sdk`）升到最新、Codex 面板模型清單與 effort、錯誤提示與測試"
type: implementation
status: DONE
created_at: "2026-12-22T11:19:38+0800"
started_at: "2026-12-22T11:37:40+0800"
updated_at: "2026-12-22T11:47:52+0800"
completed_at: "2026-12-22T11:47:52+0800"
session_ids:
  - "a96f58e5-05b7-4374-bc3d-65a43df7733c"
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
depends_on:
  - T1172
related:
  - "使用者 2026-12-22：「codex 也有新模型」（D1067；T1172 的同一批）"
  - "CLAUDE.md「BAT MCP shim」節（codex 升版必跑 `e2e/t0592-codex-tower-worker.spec.ts`、查 `tui/src/daemon_startup.rs` `config_exclusion`）、「Worker 啟動確認」節（codex 升版必跑 `e2e/t0621-codex-osc-state.spec.ts`）、「Codex 預設模型」節"
  - "依賴 T1172：兩單都改 `package.json` / `package-lock.json` / CLAUDE.md，T1172 合進 main 後才從 main 開本單的 worktree"
affects_files:
  - package.json
  - package-lock.json
  - electron/codex-agent-manager.ts
  - src/types/index.ts
  - src/lib/codex-error-classify.ts
  - src/lib/codex-model-args.ts
  - electron/__tests__/codex-models.test.ts
  - electron/__tests__/codex-default-model.test.ts
  - src/lib/__tests__/codex-error-classify.test.ts
  - src/lib/__tests__/codex-model-args.test.ts
  - src/lib/__tests__/codex-panel-model.test.ts
  - src/lib/__tests__/bat-mcp-launch-codex-model.test.ts
  - src/components/__tests__/codex-panel-default-model.test.tsx
  - src/components/__tests__/settings-codex-default-model.test.tsx
  - CLAUDE.md
  - docs/agent-guide/codex-default-model.md
  - docs/agent-guide/bat-mcp-shim.md
  - _ct-workorders/T1173-codex-new-models.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 新模型的 id、顯示名稱、說明、effort 清單只採官方來源：新版 codex 套件本身（模型清單／cache、二進位字串、`codex` 的模型列表輸出）與 OpenAI 官方文件。查不到不得猜；不確定先問塔台（`T1173 提問`）。"
  - "🔴 `BAT_DEFAULT_CODEX_MODEL`（`gpt-5.5`）與 Settings「Codex 預設模型」的行為不改；要不要換預設由使用者決定 —— 回報區〈建議〉寫出建議值與理由（含是否需要 ChatGPT 登入、API key 能否用），塔台收單後問使用者。"
  - "🔴 舊模型項目保留（使用者可能釘選）；靜態清單照現行規則鏡像新版 codex cache 的可見項目與順序（T0370 註解）。"
  - "🔴 codex 升版的既有守門照 CLAUDE.md 做：e2e `t0592-codex-tower-worker.spec.ts`、`t0621-codex-osc-state.spec.ts`（跑不了就寫原因與替代證據）；查新版 `tui/src/daemon_startup.rs` `config_exclusion` 與 `--no-daemon`、OSC 7501、`check_for_update_on_startup`、派工信任 `projects=` 在新版仍成立；測試若起 codex `app-server` 加 `-c features.plugins=false`。任一不成立 → 先問塔台，不在本單改行為。"
  - "🔴 不碰使用者正在用的 BAT 安裝版與使用者的 `~/.codex`（測試用暫存 `CODEX_HOME`）；不發版、不 push。`allowScripts` 不動（新的 install script 需塔台決策 → 先問）。"
  - "🔴 公開 repo（D176）：回報區、commit 不寫家目錄路徑與客戶名、不寫任何 key。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。Git：只 commit `affects_files` 列的檔，`git add` 明確路徑。"
---

# T1173 — 支援 Codex 新模型（含內嵌 codex 升版）

## 元資料

- **工單編號**：T1173
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P1
- **建立時間**：2026-12-22 11:19 (UTC+8)
- **派工時機**：T1172 合進 `main` 之後（同改 package.json / lock / CLAUDE.md）

## 背景

使用者告知 Codex 也有新模型。現況（塔台 2026-12-22 查）：`package.json` `@openai/codex-sdk` `^0.172.0`，npm 最新 `0.179.0`（`@openai/codex` 同為 `0.179.0`）。BAT 寫死 codex 模型的地方：`electron/codex-agent-manager.ts` 靜態模型清單（約 186～195 行，鏡像 Codex cache）與升級提示（約 291 行）、`src/types/index.ts` 約 308 行的 effort 註解、`src/lib/codex-error-classify.ts`、`src/lib/codex-model-args.ts`（`BAT_DEFAULT_CODEX_MODEL`）。Codex CLI 太舊時新模型會回 “requires a newer version of Codex”。

## 任務

1. **升內嵌 codex**：`@openai/codex-sdk`（與它帶的 `@openai/codex`）升到 npm 目前最新，更新 lock；回報實際版號與新版 codex 的模型清單（含新模型 id）及來源。
2. **Codex 面板模型清單**：靜態清單加新模型（顯示名稱、說明、effort 清單照 codex 自己的資料），順序鏡像新版 cache；`codexEffortForModel` 等 effort 對照若需要就補。
3. **錯誤提示**：`codex-agent-manager.ts` 升級提示與 `codex-error-classify.ts` 的範例 / 規則，涵蓋新模型名稱格式（只在現行 regex 認不出時才改）。
4. **升版守門**：見 memory_overrides 第 4 點，逐項回報 PASS / 未跑（原因）。
5. **文件**：CLAUDE.md「BAT MCP shim」節的「內嵌 codex 目前 `0.172.0`」改新版號（只改這處；CLAUDE.md 須 ≤ 100k 字元）；`docs/agent-guide/codex-default-model.md`、`bat-mcp-shim.md` 有版號 / 模型列表時同步。
6. **測試**：`codex-models.test.ts` 等補新模型案例。
7. **驗證**：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npm run test:legacy`、`npx vite build`。

## 驗收條件

- [ ] 1～7 完成；回報區列新版號、新模型 id 與來源、升版守門各項結果
- [ ] 回報區〈建議〉：是否把 `BAT_DEFAULT_CODEX_MODEL` 換成新模型（建議值、理由、登入方式限制）
- [ ] 沒有改到 `affects_files` 以外的檔（`git diff --stat`）；舊模型項目仍在
- [ ] 回報區通過 D176 與金鑰檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-22 11:47 (UTC+8)
- **session_id**：a96f58e5-05b7-4374-bc3d-65a43df7733c
- **落地檢查**：PASS。C-0：`repo` = `better-agent-terminal`，`basename $CT_HOME` = `better-agent-terminal`；C-1 工單在 `$CT_HOME` 下；C-3 `affects_files` 都存在；C-2 工單無 `branch` 欄位。`CT_HOME` 已設定，`CT_WORKTREE_BRANCH` = `ct/T1173`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅紀錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` 未設定。
- **branch**：`ct/T1173`
- **base_sha**：`2ef98492e506c8fcf185930765eefb8dff00b964`
- **validated_sha**：`38d0cd6420d8b5ac2dc1c5ba38a67b8105b4a238`（說明見〈驗證〉）
- **head_sha**：`38d0cd6420d8b5ac2dc1c5ba38a67b8105b4a238`

### 結果摘要

1. **內嵌 codex 升版**：`@openai/codex-sdk` `^0.172.0` → `^0.179.0`（npm 目前最新，`npm view` 兩者皆 `0.179.0`）；lock 只動 `@openai/codex-sdk`、`@openai/codex` 與 6 個平台子套件（`0.172.0-<p>` → `0.179.0-<p>`），沒有其他套件變動。`codex.exe --version` = `codex-cli 0.179.0`。`allowScripts` 沒動（`npm install` 只列出既有的 `electron-winstaller`，屬預期）。
2. **新模型與來源**：
   - 來源 ①：新版 codex 自己的內建目錄 `codex debug models --bundled`（暫存 `CODEX_HOME`）；② 上游原始碼 `codex-rs/models-manager/models.json`（`rust-v0.179.0`），兩者的可見項目、順序、名稱、說明、effort 一致；③ 官方 release notes `rust-v0.178.0` 與 PR #67276「Add GPT-6.3 Astra to the Codex model catalogs」。
   - 與 0.172.0 的目錄（同樣取自上游 `rust-v0.172.0` 的 `models.json`）相比，**唯一新增的模型是 `gpt-6.3-astra`**（顯示名稱 `GPT-6.3-Astra`、說明 `Our most capable and intuitive model.`、priority 1、`default_reasoning_level` `low`、effort `low/medium/high/xhigh/max/ultra/persistent`、`supported_in_api: true`、context 272k（最大 872k））。`gpt-6.2-astra` 的說明改成「Previous generation…」，其餘不變。
   - 0.179.0 的可見模型（priority 順序）：`gpt-6.3-astra`、`gpt-6.2-sol`、`gpt-6.2-astra`、`gpt-6.1-terra`、`gpt-6.1-sol`、`gpt-6-astra`、`gpt-6-sol`、`gpt-6-luna`、`gpt-5.6-sol`、`gpt-5.6-terra`、`gpt-5.6-luna`、`gpt-5.5`；隱藏的 `gpt-daybreak-blue-latest`、`gpt-daybreak-red-latest`、`codex-auto-review` 不列（照現行 `visibility` 規則）。
3. **Codex 面板模型清單**（`electron/codex-agent-manager.ts` `CODEX_MODELS`，沒有 `models_cache.json` 時的內建清單）：原本只鏡像 0.159 的 4 項，現在鏡像 0.179.0 的 12 個可見項目與順序，顯示名稱 / 說明 / effort / `defaultEffort` 照目錄；`gpt-5.5` 的說明保留 BAT 註記（`· BAT default (ChatGPT login)`）。舊項目全部保留在後面（`gpt-5.4-mini`、`gpt-5.3-codex`、`gpt-5.3-codex-spark`、`codex-mini-latest`、`o4-mini`、`gpt-4.1`）。原有 4 項加上的 `defaultEffort` 都是 `medium`，與 `codexEffortForModel` 原本「最接近 medium」的結果相同，校正行為不變。
4. **effort**：`gpt-6.3-astra` 列出 `persistent`（目錄說明「Keep working on long-running tasks」；上游 `ReasoningEffort::Persistent`，SDK 型別 `ModelReasoningEffort` 已含）。T0370 當初因「沒有模型列出」而省略，現在加在 `CODEX_EFFORT_LEVELS` 最後（`src/types/index.ts`）。影響：面板 effort 選單只在模型支援時顯示（`CodexAgentPanel` 依模型過濾，沒列 effort 的舊項目會多一個選項，和 `ultra` 現況相同）；Codex agent profile 的 effort 選單多一項 `effort: persistent`；選到後換成不支援的模型，照 `codexEffortForModel` 校正成該模型的 `defaultEffort`。`codexEffortForModel` 本身不用改。
5. **錯誤提示**：「太舊」與「模型不存在」的錯誤字串不在 0.179.0 二進位中（由服務端回傳）。`codex-error-classify.ts` 現行 regex 已認得 `gpt-6.3-astra` 這類含點與連字號的 id（引號、直接寫、全形引號都測過）→ 依工單不改這個檔，只補測試。`annotateCodexError` 的提示範例由 `gpt-5.5` 改為 `gpt-6.3-astra`。
6. **文件**：CLAUDE.md「BAT MCP shim」節「內嵌 codex 目前 `0.172.0`」→ `0.179.0`（只改這處）；`docs/agent-guide/bat-mcp-shim.md` 兩處（目前版號、T0592 重跑紀錄）；`docs/agent-guide/codex-default-model.md` 補一段內建清單與 `persistent`。

### 升版守門（memory_overrides 第 4 點）

| 項目 | 結果 | 證據 |
|---|---|---|
| e2e `t0592-codex-tower-worker.spec.ts` | **PASS** | `2 passed (17.7s)`，userAgent `t0592/0.179.0`；worker argv 含 `features.daemon_auto_start=false` 與 `mcp_servers.bat.*`；`mcpServerStatus/list` 有 `bat`；codex 預設 sandbox 下 `BAT_*` 8 項都在；兩個情境的 Terminal Server teardown 後都不存在、runtime userData 已刪 |
| e2e `t0621-codex-osc-state.spec.ts` | **PASS** | `BAT_E2E_CODEX` 指到內嵌 0.179.0 → `1 passed (26.8s)`；`[codex-version] … version=0.179.0 (probed)`；信任資料夾 `--wait-started` 1114 ms `started`；`blocked (input)` / `source: osc` → 核准後 `working`；BAT 信任 cwd 的 untrusted repo `started`；工作區參數自帶 `projects` 的 untrusted repo exit 8 `started: unconfirmed`；模型請求只打到 spec 的本機假模型（`POST /v1/responses` ×3，T0891 時是 ×2，假模型多收一次請求，spec 仍通過） |
| `tui/src/daemon_startup.rs` `config_exclusion` | **PASS（語意不變）** | 上游 `rust-v0.172.0` 對 `rust-v0.179.0` 的 diff：只有 `suppress_unstable_features_warning`、`tui.fullscreen_transcript`、`features.<名稱>` = bool 不排除 daemon 的規則不變；BAT 的 `mcp_servers.bat.*`、`check_for_update_on_startup`、`projects` 仍排除 daemon → codex 走 embedded。變動只有排除原因字串改寫（`CONFIG_OVERRIDE_EXCLUSION`，BAT 沒有比對這串字）、`--oss` 只有在設了 `CODEX_OSS_BASE_URL` / `CODEX_OSS_PORT` 時才排除、`features.prefer_search_mcp` 特例 |
| `--no-daemon` | **PASS** | `codex --help` 與 `codex resume --help` 都有 `--no-daemon`；`codexNoDaemonDecision` 的 `>= 0.156.0` 門檻不受影響 |
| OSC 7501 | **PASS（行為不變，有新增的子紀錄）** | 上游 `terminal_program_status.rs` 根紀錄格式仍是 `state=<…>:app=codex[:kind=…]`，終端支援判斷搬到 `terminal_capabilities.rs`、條件不變。**新增**：codex 在啟動對話框（Trust / Hooks / Update）送帶 `:id=startup/trust` 等 id 的子紀錄（`blocked` 與 `state=clear:id=…`）。BAT 的 `parseProgramStatusPayload` 依 T0811 規則對帶 `id=` 的紀錄回 `null` → 不改分頁狀態、不算啟動；t0621 的信任畫面分頁實測 `state: idle`、`agentStarted: false`，與 0.172.0 相同 |
| `check_for_update_on_startup` | **PASS** | 0.179.0 二進位有這個鍵；在 legacy 鍵清單（見下一列）；e2e 派工照常 |
| 派工信任 `projects=` | **PASS** | t0621 情境 3a（BAT 信任 spawn cwd）`started`、沒有信任畫面；`projects.*` → `trust_level` 在 legacy 鍵清單 |
| 🆕 `-c` 已被標為 deprecated（0.175.0 #65357） | **PASS（BAT 用的鍵都還接受）** | 0.175.0 起 `-c` / `--config` 只接受凍結的 legacy 鍵清單（`codex-rs/utils/cli/src/legacy_fields.rs`），不認得的鍵直接報錯（`app-server` 子命令不檢查）。核對 BAT 送出的所有鍵：`mcp_servers.bat.{command,args,env_vars,tool_timeout_sec}`、`check_for_update_on_startup`、`projects.*.trust_level`、`features.daemon_auto_start`、`features.plugins`、`sandbox_mode` 都在清單內。以 0.179.0 實跑 `codex <BAT 的 -c …> mcp get bat --json` → exit 0、`env_vars` / `tool_timeout_sec: 60.0` 正確；對照組 `-c not_a_real_key=1` → `Error: unknown configuration field`（確認檢查有在作用）。0.179.0 #68347 的 TUI 一次性警告只針對 `model` / `model_reasoning_effort` 等對話鍵與 `log_dir`，BAT 送的鍵不會觸發（BAT 選模型用 `-m`），而且它是非阻擋的歷史訊息格 |
| 測試起 codex `app-server` 加 `-c features.plugins=false` | 不適用 | 本單沒有新增起 app-server 的測試 |
| SDK API | **PASS** | `@openai/codex-sdk` 0.172.0 對 0.179.0 的 `dist/index.d.ts`（忽略空白）：只有相加——新的 `ThreadItem` 種類（`tool_call`、`collab_tool_call`、`function_call_output`、`hook_prompt`、`sub_agent_activity`）、MCP 型別內聯（不再 import `@modelcontextprotocol/sdk`）、`WebSearchMode` 多 `indexed`、`Thread` / `Codex` 改成直接 export；`CodexOptions` / `ThreadOptions` 沒差異。`dist/index.js` 的 `findCodexPath` / `resolveNativePackage` / `PLATFORM_PACKAGE_BY_TARGET` 只有打包格式變動、邏輯相同 |
| 套件結構 | **PASS** | `vendor/x86_64-pc-windows-msvc/` 仍有 `bin/`、`codex-package.json`、`codex-path/`（另有 `codex-resources/`）；`resolveBundledCodexLayout` 的 >= 0.160 分支照樣命中 |

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | exit 0（無錯誤） |
| `npm run typecheck:electron` | exit 0（無錯誤） |
| `npm run test:unit`（全套） | `Test Files 694 passed / 2 skipped (696)`、`Tests 12255 passed / 44 skipped (12299)`，exit 0 |
| `npm run test:legacy` | `files 33 passed, 0 failed / 33 total; tests 472 passed, 0 failed`，exit 0 |
| `npx vite build` | exit 0 |
| 目標測試（先跑） | 8 檔 89 項通過 |

- **validated_sha 說明**：驗證時變更還沒 commit（HEAD 是 base），內容與 `38d0cd64` 相同。順序：程式改完 → `vite build` → 補測試 → 兩個 typecheck → 兩個 e2e → 文件兩行 → 全套 unit / legacy → commit。`vite build` 之後只改了測試與文件，程式沒再改；全套 unit / legacy 跑的是最終內容，所以 `validated_sha` 記成 commit 後的 SHA。
- 新增 / 修改的測試：
  - `electron/__tests__/codex-models.test.ts`：0.179.0 形狀的 cache 解析（隱藏項目去掉、`persistent` 保留、依 priority 排序）；內建清單（`CodexAgentManager#getSupportedModels`、空的暫存 `CODEX_HOME`，不讀使用者的 `~/.codex`）= 0.179.0 的 12 項＋舊項目，名稱 / effort / `defaultEffort` 逐項比對；所有內建 effort 都在 `CODEX_EFFORT_LEVELS`。
  - `src/lib/__tests__/codex-error-classify.test.ts`：0.179.0 的 id 格式。
  - `src/lib/__tests__/codex-panel-model.test.ts`：`persistent` 的保留與校正。
- 工單列的其他測試（`codex-default-model`、`codex-model-args`、`bat-mcp-launch-codex-model`、`codex-panel-default-model`、`settings-codex-default-model`）不需要改，都通過。T1061 的 source guard（manager 裡 `'gpt-5.5'` 恰 1 次）仍成立。

### 修改檔案

`package.json`、`package-lock.json`、`electron/codex-agent-manager.ts`、`src/types/index.ts`、`electron/__tests__/codex-models.test.ts`、`src/lib/__tests__/codex-error-classify.test.ts`、`src/lib/__tests__/codex-panel-model.test.ts`、`CLAUDE.md`、`docs/agent-guide/bat-mcp-shim.md`、`docs/agent-guide/codex-default-model.md`（全部在 `affects_files` 內；`git diff --stat 2ef98492..HEAD` 共 10 檔）。`src/lib/codex-error-classify.ts`、`src/lib/codex-model-args.ts` 不需要改。

### Commit

- 產品（`ct/T1173`）：`38d0cd64` `feat(T1173): embedded codex 0.179.0, Codex panel model list mirrors its catalog`
- 工單（main checkout）：開工 `3de00d82`；收工 commit 見塔台收單

### 建議：`BAT_DEFAULT_CODEX_MODEL` 要不要換（塔台收單後請問使用者）

現況：`gpt-5.5` 在 0.179.0 目錄裡標為「Legacy coding model.」，priority 14（可見清單最後一個），而且帶 `upgrade` → `gpt-6-sol`（codex 自己的遷移提示「Meet GPT-6 Sol」）。

| 選項 | 值 | 理由 | 登入 / 限制 |
|---|---|---|---|
| **A（建議）** | `gpt-6.3-astra` | codex 0.178.0 起把它設成內建目錄的預設模型、priority 1；codex TUI 在沒設定模型時，符合資格的個人與商業方案帳號新對話預設就是它（#67380，effort Light） | 目錄標 `supported_in_api: true`，表示 API key 也能用，但**沒有實測**（本單不登入、不耗 token）。上游的預設依方案而定：其他 workspace 方案預設 `gpt-6.2-sol`，Enterprise 要自己選用；Bedrock / Vertex AI 不支援 `persistent`。需要 codex >= 0.178.0（內嵌 0.179.0；BAT 取最新的 codex，系統裝舊版不影響） |
| B（保守） | `gpt-6.2-sol` | 上游給「其他符合資格的 workspace 方案」的預設，可用的方案較廣，「Fast, go-to model for coding and everyday work.」 | 同樣 `supported_in_api: true`，沒有實測 |
| C | 維持 `gpt-5.5` | 零變化 | 已是 Legacy；程式註解「gpt-5.5 需 ChatGPT 登入、API key 不能用」和目錄的 `supported_in_api: true` 不一致，註解可能過時（沒有實測） |

建議 A，但換之前請使用者先在 Codex 面板用自己的登入，以 `gpt-6.3-astra` 實際對話一次；如果帳號不是符合資格的方案（例如 Enterprise），改用 B。不論選哪個，Settings「Codex 預設模型」仍可覆寫。

### 遭遇問題

- **CLAUDE.md 長度**：基底（`2ef98492`）就是 100,239 字元，超過 CLAUDE.md 撰寫規則的目標 ≤ 100k（100,000）。本單只把 `0.172.0` 換成 `0.179.0`，長度不變；依工單「只改這處」沒有刪減，建議塔台另開單精簡。
- `electron/codex-bundled-path.ts:6` 的註解「unchanged in … 0.172」可補「0.179, T1173」（SDK 邏輯確實沒變），但檔案不在 `affects_files`，沒有改。

### 後續建議（給塔台）

1. **文件過時**：`docs/agent-guide/blocked-state.md`（T1038 那句「信任畫面連其他 OSC 都沒有」）與 `worker-launch-confirmation.md`（「這個畫面不送任何 OSC」）在 0.179.0 已不成立：信任 / hooks / 更新畫面會送帶 `:id=startup/…` 的 OSC 7501 子紀錄（BAT 刻意忽略，行為不變）。兩檔不在本單範圍，建議另開小單更新說明。
2. **可選的改進（需要決策，本單沒有做）**：codex 0.179.0 的 `state=blocked:app=codex:kind=permission:id=startup/trust` 可以讓 BAT 直接辨識 codex 卡在「Trust this folder?」（比照 claude 的 `ClaudeTrustPromptWatcher` 顯示 ⚠️），不用再靠逾時判斷。會改變 `blockedReason` / `agentStarted` 的語意，需要塔台決策與契約討論。
3. **`-c` 已被標為 deprecated**：BAT 的 codex 整合（BAT MCP `mcp_servers.bat.*`、`check_for_update_on_startup`、派工信任 `projects`、`features.*`）全靠 `-c`。0.179.0 仍接受（legacy 清單凍結了這些鍵），但上游方向是要改用專用旗標或 `config.toml`。建議列入觀察：之後每次 codex 升版都核對 `legacy_fields.rs` 與 `-c` 的移除時程。
4. **實機待驗**：Codex 面板以 `gpt-6.3-astra` 實際對話（effort 選單是否出現 `persistent`、選 `persistent` 能否送出）；沒有 `models_cache.json` 的新環境看到 12＋6 項清單。

### 互動紀錄

- [11:37] 開工；`CT_MODE=yolo`，沒有向塔台提問（範圍內都能從官方來源與既有規則決定）。
- [11:47]（寫回報時記錄；以下兩項判斷發生在執行中，當時沒有取時間）判斷：`persistent` 加進 `CODEX_EFFORT_LEVELS` 屬工單第 2 點「effort 對照若需要就補」（codex 自己的資料列出、SDK 型別已有、上游正式列舉），且只影響支援它的模型 → 直接做，結果記在上方。
- [11:47]（同上）`-c` deprecation（0.175.0）核對結果全部成立，不需要改行為，所以沒有問塔台（memory_overrides 第 4 點只在「不成立」時要先問）。
