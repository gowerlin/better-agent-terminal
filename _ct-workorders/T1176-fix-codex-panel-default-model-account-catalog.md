---
schema_version: 1
schema_kind: workorder
id: T1176
title: "修 BUG-287：Codex 面板預設模型改依帳號目錄（`models_cache.json` 第一個可見模型，沒有才用內建）＋目前模型不在清單時提示；接手 T1175 spec 重跑真模型驗收"
type: bugfix
status: IN_PROGRESS
created_at: "2026-12-22T12:47:17+0800"
updated_at: "2026-12-22T12:48:32+0800"
started_at: "2026-12-22T12:48:32+0800"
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
- **狀態**：IN_PROGRESS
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

（Worker 填寫）
