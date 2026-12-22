---
schema_version: 1
schema_kind: workorder
id: T1172
title: "支援 Claude Opus 5.6 / Sonnet 5.6：內嵌 claude CLI 與 Agent SDK 升到最新、模型清單、MODEL_LIMITS、計價、bat-batch／api-prep 與測試"
type: implementation
status: DONE
started_at: "2026-12-22T11:20:36+0800"
created_at: "2026-12-22T11:18:35+0800"
updated_at: "2026-12-22T11:27:02+0800"
completed_at: "2026-12-22T11:27:02+0800"
session_ids:
  - "b9272ca0-480c-4317-82b9-9bba6a6cb9d4"
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
depends_on: []
related:
  - "使用者 2026-12-22：「claude 已推出 opus 5.6 與 sonnet 5.6，請根據需要更新 BAT 支援（含內嵌版本），若 CT 也須配合改則通知對方塔台配合」（D1067）"
  - "CLAUDE.md「Claude Agent SDK / CLI」節：服務端以 CLI 版本擋新模型（`claude_code_version_too_old`）、`BAT_BUILTIN_MODELS`、`MODEL_LIMITS`、`model-pricing.ts`（point release 排在 base model 之前）"
  - "CT 端配合：`ct-insights/scripts/pricing.json` 補 5.6 計價（塔台已通知 CT 塔台，BAT 不改 CT 檔）"
affects_files:
  - package.json
  - package-lock.json
  - electron/claude-agent-manager.ts
  - src/lib/model-pricing.ts
  - scripts/_bat-batches.mjs
  - tools/api-prep/lib/common.mjs
  - electron/__tests__/claude-model-limits-and-call-usage.test.ts
  - electron/__tests__/claude-supported-models-probe.test.ts
  - electron/__tests__/claude-cache-history-last-call.test.ts
  - electron/__tests__/claude-panel-prereq-t0814.test.ts
  - electron/__tests__/claude-sdk03-task-tools.test.ts
  - electron/__tests__/api-credit-worker-dispatch.test.ts
  - electron/__tests__/api-credit-worker-wrapper.test.ts
  - electron/remote/__tests__/headless-claude.test.ts
  - electron/remote/__tests__/path-aware-channels-coverage.test.ts
  - src/lib/__tests__/model-pricing.test.ts
  - src/lib/__tests__/model-pricing-cost.test.ts
  - src/lib/__tests__/cache-history.test.ts
  - src/lib/__tests__/claude-error-classify.test.ts
  - src/stores/__tests__/workspace-store.retiredPreset.test.ts
  - scripts/__tests__/bat-batch.test.mjs
  - scripts/__tests__/bat-terminal-credit.test.mjs
  - tools/api-prep/__tests__/common.test.mjs
  - tools/api-prep/__tests__/run.test.mjs
  - tools/api-prep/__tests__/summarize.test.mjs
  - CLAUDE.md
  - docs/agent-guide/claude-agent-sdk-cli.md
  - docs/agent-guide/api-credit-mode.md
  - _ct-workorders/T1172-claude-5-6-models.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 模型 id、context 上限、最大輸出、價格只採官方來源：內嵌 CLI／SDK 套件本身（型別、模型表、二進位字串）與 Anthropic 官方文件（可用 `claude-api` skill）。查不到的值不得猜；計價查不到 → 先問塔台（`T1172 提問`），不要寫占位價格。"
  - "🔴 5.5 系列的項目全部保留（使用者可能釘選舊模型、舊用量要能計價）；只新增 5.6。Haiku 5.5 / Fable 5.2 不動，除非官方來源顯示它們也有新版。"
  - "🔴 預設值：BAT 自己寫死的預設模型 id（例如 bat-batch、api-prep 的預設，或面板清單的預設選項）——官方別名（`opus`／`sonnet`）在新 CLI 已指向 5.6 時，改成 5.6 對應 id；不確定就不改並在回報區列出。不改使用者設定的值、不改 Codex 預設模型（`gpt-5.5`）。"
  - "🔴 升版照 CLAUDE.md 與 `docs/agent-guide/claude-agent-sdk-cli.md`：兩個套件各含 8 個平台子套件，`package.json` 與 lock 一起更新、平台子套件版本一致；`allowScripts` 不動（新的 install script 需塔台決策 → 先問）。SDK 升版必跑 `electron/__tests__/claude-send-during-turn.test.ts`；有 SDK 介面變動造成的 typecheck 錯誤可在本單修，超過 `affects_files` 的檔先問塔台。"
  - "🔴 不碰使用者正在用的 BAT 安裝版（不啟動、結束、重裝）；不發版、不 push。"
  - "🔴 公開 repo（D176）：回報區、commit 不寫家目錄路徑與客戶名；不寫任何 API key（測試的假 key 在執行時組字串，`grep -E \"sk-ant-[A-Za-z0-9_-]{20,}\"` 要是 0，PLAN-078 原則）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。Git：只 commit `affects_files` 列的檔，`git add` 明確路徑。"
---

# T1172 — 支援 Claude Opus 5.6 / Sonnet 5.6（含內嵌 CLI 與 SDK 升版）

## 元資料

- **工單編號**：T1172
- **類型**：implementation
- **狀態**：DONE
- **優先級**：P1
- **建立時間**：2026-12-22 11:18 (UTC+8)

## 背景

Anthropic 推出 Claude Opus 5.6 與 Sonnet 5.6。服務端以 claude CLI 版本擋新模型（CLI 太舊 → `400 claude_code_version_too_old`），所以內嵌版本落後會讓新模型用不了。現況（塔台 2026-12-22 查）：`package.json` `@anthropic-ai/claude-code` `^2.1.331`、`@anthropic-ai/claude-agent-sdk` `^0.3.331`；npm 最新 `2.1.354` / `0.3.354`；主 checkout 的 node_modules 還停在 `.316`（不完整，worktree 請自己 `npm ci`）。BAT 有 23 個檔寫死 5.5 系列模型 id（`grep -rlE "opus-5-5|sonnet-5-5" src electron scripts tools`）。

## 任務

1. **升內嵌版本**：`@anthropic-ai/claude-code` 與 `@anthropic-ai/claude-agent-sdk` 升到 npm 目前最新（含平台子套件），更新 lock；回報實際版號。確認新 CLI 支援 5.6（列出依據：CLI 內模型表、別名解析或 `--model` 實測其一；實測若會呼叫 API 花錢，只用訂閱登入的 claude 跑一次最短的 `-p`，或不實測、以字串證據代替）。
2. **模型清單與上限**：`BAT_BUILTIN_MODELS` 加 Opus 5.6、Sonnet 5.6（5 系列原生 1M，不加 `[1m]` 變體）；`MODEL_LIMITS` 補值；顯示名稱沿用 5.5 的寫法。
3. **計價**：`src/lib/model-pricing.ts` 補 5.6（point release 排在 base model 之前）；`scripts/_bat-batches.mjs`、`tools/api-prep/lib/common.mjs` 的模型／價格表同步（Batch API 半價等既有規則照舊）。
4. **其他寫死 5.5 的地方**：逐檔看 `affects_files` 列的測試與程式，凡是「清單、對照表、預設值」需要含 5.6 的就補；只是拿 5.5 當範例 id 的測試不必改（回報區列「未改，理由：範例」）。
5. **文件**：CLAUDE.md「Claude Agent SDK / CLI」節的版號行改成新版號（只改這行，不增加篇幅；CLAUDE.md 目前 99,984 字元，須 ≤ 100k）；`docs/agent-guide/claude-agent-sdk-cli.md` 補 5.6 與升版紀錄；`api-credit-mode.md` 有列模型係數或範例時同步。
6. **測試**：補 5.6 的 `MODEL_LIMITS`、計價（含 point release 排序）、bat-batch／api-prep 計價案例。
7. **驗證**：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`（全套；負載逾時的已知檔可單跑重驗並註明）、`npm run test:legacy`、`npx vite build`、`node scripts/verify-native-modules.js`（若適用）。

## 驗收條件

- [ ] 1～7 完成；回報區列：新版號、5.6 的 id／上限／價格與各自的官方來源
- [ ] 5.5 項目仍在；沒有改到 `affects_files` 以外的檔（`git diff --stat`）
- [ ] 回報區〈給 CT 塔台〉列出 CT `pricing.json` 要用的 5.6 價格（input / output / cache_read / cache_write_5m / cache_write_1h，USD／百萬 token）與來源，塔台轉給 CT
- [ ] 回報區通過 D176 與金鑰檢查

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-22 11:26 (UTC+8)
- **session_id**：b9272ca0-480c-4317-82b9-9bba6a6cb9d4

### 結果摘要

- 內嵌版本：`@anthropic-ai/claude-code` `^2.1.331` → **`^2.1.354`**（實裝 `2.1.354`）、`@anthropic-ai/claude-agent-sdk` `^0.3.331` → **`^0.3.354`**（實裝 `0.3.354`）；兩者各 8 個平台子套件在 lock 中一致升到同版號。`allowScripts` 未動（`@anthropic-ai/claude-code` 原本就已放行，沒有新的 install script 被擋；`npm install` 結尾只列預期中的 `electron-winstaller`）。lock 另一個差異：`claude-code` 的 `engines.node` 由 `>=22.0.0` 變成 `>=18.0.0`（上游套件中繼資料，不影響 BAT）。
- 新 CLI 支援 5.6 的依據（實查，不耗 token）：以 SDK `query({ prompt: <idle AsyncIterable> }).supportedModels()` 查內嵌 `claude.exe` 2.1.354（與 BAT `getSupportedModels()` 同法，0 個模型請求）：`default` → `claude-opus-5-6`（Default (recommended)）、`opus` → `claude-opus-5-6`（Opus 5.6）、`sonnet` → `claude-sonnet-5-6`（Sonnet 5.6）、`fable` → `claude-fable-5-2`、`haiku` → `claude-haiku-5-5`；5.6 的 effort 為 low / medium / high / xhigh / max；`claude-opus-5-5` / `claude-sonnet-5-5` 仍列在清單。二進位字串也含 `claude-opus-5-6` / `claude-sonnet-5-6`。
- 模型清單：`BAT_BUILTIN_MODELS` 新增 `claude-opus-5-6`（Opus 5.6 (1M)，排在 Opus 5.5 前）、`claude-sonnet-5-6`（Sonnet 5.6 (1M)，排在 Sonnet 5.5 前），沒有 `[1m]` 變體；`MODEL_LIMITS` 補 `opus-5-6` / `sonnet-5-6` = 1M / 128K。5.5 項目全保留。
- 計價：`model-pricing.ts` 補 `opus-5-6` = `P(4, 20, 0.05x)`、`sonnet-5-6` = `P(2, 10, 0.05x)`，`getModelPricing` 的判斷排在 5.5 與 base model 之前；`scripts/_bat-batches.mjs` 單價表補 `opus-5-6` / `sonnet-5-6`（`tools/api-prep` 經 re-export 共用同一份，Batch 半價規則不變）。
- 預設值：`tools/api-prep/lib/common.mjs` `DEFAULT_STRONG_MODEL` `claude-sonnet-5-5` → `claude-sonnet-5-6`（新 CLI 的 `sonnet` alias 已指向 5.6，依 memory_overrides 第 3 點）。`bat-batch` 與 api-prep 的一般預設 `claude-haiku-5-5` 不動（Haiku 沒有新版）；Codex 預設、使用者設定值不動。
- 5.6 的 id／上限／價格與官方來源：

  | 模型 | API id | context | 最大輸出 | input | output | cache read（倍率） | 5m write | 1h write |
  |---|---|---|---|---|---|---|---|---|
  | Claude Opus 5.6 | `claude-opus-5-6` | 1M | 128K | $4 | $20 | $0.20（0.05x） | $5 | $8 |
  | Claude Sonnet 5.6 | `claude-sonnet-5-6` | 1M | 128K | $2 | $10 | $0.10（0.05x） | $2.50 | $4 |

  來源：id／context／最大輸出 = 官方 Models overview（platform.claude.com/docs/en/about-claude/models/overview，2026-12-22 讀）；價格 = 官方 Pricing（platform.claude.com/docs/en/about-claude/pricing，2026-12-22 讀，含 Batch：Opus 5.6 $2 / $10、Sonnet 5.6 $1 / $5）；alias 解析 = 內嵌 CLI 2.1.354 實查。

### 給 CT 塔台

CT `ct-insights/scripts/pricing.json` 要用的 5.6 價格（USD／百萬 token；來源：官方 Pricing 頁，2026-12-22 讀）：

| 模型 | input | output | cache_read | cache_write_5m | cache_write_1h |
|---|---|---|---|---|---|
| `claude-opus-5-6` | 4 | 20 | 0.20 | 5 | 8 |
| `claude-sonnet-5-6` | 2 | 10 | 0.10 | 2.50 | 4 |

（與 5.5 同價；cache read 為 0.05x，不是一般的 0.1x。若 CT 以 `includes` 比對，`opus-5-6` / `sonnet-5-6` 要排在 `opus-5` / `sonnet-5` 之前。）

### 修改檔案

- `package.json`、`package-lock.json`：兩個套件與 16 個平台子套件升版
- `electron/claude-agent-manager.ts`：`BAT_BUILTIN_MODELS`、`MODEL_LIMITS`
- `src/lib/model-pricing.ts`：`MODEL_PRICING`、`getModelPricing` 判斷順序
- `scripts/_bat-batches.mjs`：單價表
- `tools/api-prep/lib/common.mjs`：`DEFAULT_STRONG_MODEL`
- 測試：`electron/__tests__/claude-model-limits-and-call-usage.test.ts`（5.6 → 1M / 128K）、`electron/__tests__/claude-supported-models-probe.test.ts`（新增：2.1.354 的 `opus` / `sonnet` alias 指向 5.6 builtin 時被略過、5.6 排在 5.5 前）、`electron/remote/__tests__/headless-claude.test.ts`（headless 清單含 5.6）、`src/lib/__tests__/model-pricing.test.ts`（5.6 價格、point release 不被 5.5 / base 遮蔽）、`src/lib/__tests__/model-pricing-cost.test.ts`（5.6 加進逐位元不變的模型清單）、`scripts/__tests__/bat-batch.test.mjs`（5.6 Batch 計價）、`tools/api-prep/__tests__/common.test.mjs`（`DEFAULT_STRONG_MODEL` 與 5.6 單價）、`tools/api-prep/__tests__/run.test.mjs`（release-notes / review 預設模型改 5.6）
- 文件：`CLAUDE.md`「Claude Agent SDK / CLI」節版號行（只改這行，`T0891` 換成 `T1172`，字元數不變 = 99,945）、`docs/agent-guide/claude-agent-sdk-cli.md`（升版紀錄、模型清單、`MODEL_LIMITS`、計價、effort、版號）、`docs/agent-guide/api-credit-mode.md`（api-prep strong 預設、單價表列模型）

`affects_files` 中未改的檔（理由：只拿 5.5 當範例 id，不是清單、對照表或預設值）：`claude-cache-history-last-call.test.ts`、`claude-panel-prereq-t0814.test.ts`、`claude-sdk03-task-tools.test.ts`、`api-credit-worker-dispatch.test.ts`、`api-credit-worker-wrapper.test.ts`、`path-aware-channels-coverage.test.ts`、`cache-history.test.ts`、`claude-error-classify.test.ts`、`workspace-store.retiredPreset.test.ts`、`bat-terminal-credit.test.mjs`、`summarize.test.mjs`。

未改（刻意）：`electron/claude-agent-manager.ts` 的 system claude 版本警告（`requires >= 2.1.280 … such as Opus 5.5`）與 `HEALTHY_MIN`：5.6 的服務端最低 CLI 版本沒有官方來源，不猜；`api-credit-mode.md` 第 209 行「實測 Opus 5.5」是當時的實測紀錄，不改。`docs/api-prep-guide.md`（不在 `affects_files`）只把 `claude-sonnet-5-5` 當 `--model` 範例，不需改。

### 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0
- `npm run test:unit`（全套）：694 files passed / 2 skipped，12,245 tests passed / 49 skipped，exit 0
- `npm run test:legacy`：33 files passed、472 tests passed，exit 0
- `npx vite build`：exit 0
- `node scripts/verify-native-modules.js`：worktree 第一次跑 exit 1（`native/win-stdio-inherit` 是 gitignore 的建置產物，新 worktree 沒有）；在 worktree 跑 `npm run build:native-win`（exit 0）後重跑 exit 0（2 個必要 native module、embedded claude: native、stdio addon 都在）
- SDK 升版必跑：`electron/__tests__/claude-send-during-turn.test.ts` 通過（`sdk.mjs` 仍有 `cancelAsyncMessage`，`sdk.d.ts` 仍沒有）
- SDK `query()` 選項（`systemPrompt` / `tools` / `settingSources` / `thinking` / `effort` / `toolConfig` / `agentProgressSummaries` / `promptSuggestions` / `plugins` / `canUseTool` / `resume` / `continue` / `pathToClaudeCodeExecutable` / `env` / `executable` / `forkSession` / `maxTurns`）在 0.3.354 `sdk.d.ts` 逐一存在；CLI 二進位仍含 `DISABLE_UPDATES` / `DISABLE_AUTOUPDATER` / `autoContinueAtUsageLimit` / `msg_lifecycle_v1` / `CLAUDE_CODE_ENABLE_TODO_TOOLS` / `disableAllHooks`
- 範圍：`git diff --stat b1802356..40f2b6aa` = 17 檔，全在 `affects_files` 內
- D176／金鑰：diff 中 `sk-ant-[A-Za-z0-9_-]{20,}` 命中 0、家目錄路徑命中 0；本回報區不含家目錄路徑、客戶名與金鑰
- 未做：真實模型實測（不呼叫 API；以 alias 實查與字串證據代替）；e2e（`v072-pre6-claude-panel.spec.ts` 等）未跑，工單未列

### 落點檢查

- C-0：PASS（`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`）
- C-1：PASS（工單在 `$CT_HOME/_ct-workorders/` 下）
- C-3：PASS（`affects_files` 抽查的檔都存在）
- C-2：不適用（工單沒有 `branch` 欄位）
- 證據：`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1172`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`、`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`CT_RUN_MODE` 未設定、`BAT_REMOTE_TOKEN` 已設定

### Commit

- `branch`：`ct/T1172`
- `base_sha`：`b180235650e4e42f1039d139e339eaa95ad923b8`
- `validated_sha`：`40f2b6aa62fb8d1bcb518fbf41d16e97e2bc99fd`（驗證在提交前的工作樹上跑，內容與此 commit 完全相同：驗證後到提交之間沒有再改任何檔）
- `head_sha`：`40f2b6aa62fb8d1bcb518fbf41d16e97e2bc99fd`
- 產品 commit：`40f2b6aa` feat: T1172 support Claude Opus 5.6 / Sonnet 5.6, embedded CLI 2.1.354 / SDK 0.3.354
- worktree `git status --porcelain` 為空；未 push

### 遭遇問題

- 無阻塞。CLI 二進位是 bytecode，模型到價格 tier 的對照讀不出來，所以價格只採官方 Pricing 頁（二進位內的 tier 常數 `tier_4_20_cache_read_0_20` / `tier_2_10_cache_read_0_10` 與官方價格相符，只當旁證）。
- 5.6 的服務端最低 CLI 版本未查證（沒有官方來源）；`HEALTHY_MIN` 與相關提示維持 `2.1.280`。

### 後續建議

- 下次預覽版發布前照常 `npm view @anthropic-ai/claude-code version` 追版。
- 若日後查到 5.6 的服務端最低 CLI 版本，再評估是否調整 `HEALTHY_MIN`（`electron/claude-resolver.ts`）與 system claude 警告文字。

### 互動紀錄

- 無（yolo，沒有向塔台提問；沒有讀到塔台補充段落）
