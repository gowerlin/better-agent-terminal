---
schema_version: 1
schema_kind: workorder
id: T1172
title: "支援 Claude Opus 5.6 / Sonnet 5.6：內嵌 claude CLI 與 Agent SDK 升到最新、模型清單、MODEL_LIMITS、計價、bat-batch／api-prep 與測試"
type: implementation
status: IN_PROGRESS
started_at: "2026-12-22T11:20:36+0800"
created_at: "2026-12-22T11:18:35+0800"
updated_at: "2026-12-22T11:20:36+0800"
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
- **狀態**：IN_PROGRESS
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

（Worker 填寫）
