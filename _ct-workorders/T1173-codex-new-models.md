---
schema_version: 1
schema_kind: workorder
id: T1173
title: "支援 Codex 新模型：內嵌 codex（`@openai/codex-sdk`）升到最新、Codex 面板模型清單與 effort、錯誤提示與測試"
type: implementation
status: IN_PROGRESS
created_at: "2026-12-22T11:19:38+0800"
started_at: "2026-12-22T11:37:40+0800"
updated_at: "2026-12-22T11:37:40+0800"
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
- **狀態**：IN_PROGRESS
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

（Worker 填寫）
