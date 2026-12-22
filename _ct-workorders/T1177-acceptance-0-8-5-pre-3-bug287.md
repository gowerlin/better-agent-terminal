---
schema_version: 1
schema_kind: workorder
id: T1177
title: "`v0.8.5-pre.3` 自動化實機驗收（A-62）：已安裝的 BAT 上跑 T1175 spec，驗 BUG-287（Codex 面板預設模型依帳號目錄）"
type: verification
status: PENDING
created_at: "2026-12-22T15:08:31+0800"
repo: better-agent-terminal
priority: P2
sizing: S
depends_on:
  - T1176
related:
  - "A-62（D1080 / D1081）：使用者「A-62：完成」= 已安裝 `0.8.5-pre.3`；塔台已核對安裝目錄 `resources/package.json` 與 helper 版號都是 `0.8.5-pre.3`"
  - "BUG-287（FIXED，T1176 `b9955010` → main `5c4cac39`）；spec `e2e/t1175-acceptance-pre2-models.spec.ts`（T1176 已改成依帳號目錄判斷，見檔頭註解）"
affects_files:
  - _ct-workorders/T1177-acceptance-0-8-5-pre-3-bug287.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只執行既有 spec，不改任何產品程式或測試檔；`git diff` 必須只有本工單。spec 本身若有問題（不是產品問題）→ 回報區寫明、標 PARTIAL，不在本單改 spec。"
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（`0.8.5-pre.3`）：`BAT_E2E_EXECUTABLE` 指向安裝版 exe、`BAT_E2E_EXPECT_VERSION=0.8.5-pre.3`。spec 自己以隔離 runtime 起實例，🔴 不碰使用者正在用的 BAT（不關、不重開、不改它的 settings / 工作區）、不重裝。結束後確認沒有 `*t1175*` runtime 目錄與 `--runtime=e2e-t1175` 程序殘留。"
  - "🔴 真模型（花訂閱額度）只跑一次 `BAT_E2E_REAL_MODEL=1`；不複製、不印出、不記錄任何憑證檔或權杖，不 dump env。"
  - "🔴 公開 repo（D176）：回報區不寫家目錄路徑、客戶名、key；截圖留在 temp、不 commit。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。Git：只 commit 本工單。"
---

# T1177 — `v0.8.5-pre.3` 自動化實機驗收（A-62）

## 元資料

- **工單編號**：T1177
- **類型**：verification
- **狀態**：PENDING
- **優先級**：P2
- **建立時間**：2026-12-22 15:08 (UTC+8)

## 背景

T1175 在 `0.8.5-pre.2` 上找到 BUG-287：設定「Codex 預設模型」留空時，Codex 面板新對話固定用 `gpt-6.3-astra`，ChatGPT 帳號不支援，第一則訊息就失敗。T1176 改成「分頁 `model` → Settings → 帳號目錄（codex home 的 `models_cache.json` 第一個可見模型）→ 內建 `gpt-6.3-astra`」，並更新了 T1175 spec 的斷言；T1176 用 worktree 打包版跑過，還沒對安裝版跑。`v0.8.5-pre.3` 已發佈，使用者已安裝（A-62）。

## 任務

在 main checkout 對安裝版跑 `e2e/t1175-acceptance-pre2-models.spec.ts` 兩次：

1. 無真模型：
   `BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" BAT_E2E_EXPECT_VERSION=0.8.5-pre.3 npx playwright test e2e/t1175-acceptance-pre2-models.spec.ts`
2. 真模型：同上加 `BAT_E2E_REAL_MODEL=1`。

（main checkout 缺 `node_modules` 或 playwright 時，依專案慣例 `npm ci`，並在回報區記一行。）

## 驗收條件

- [ ] A（安裝版號 = `0.8.5-pre.3`）PASS
- [ ] C1 / C2：使用者 codex home 有帳號目錄時，新對話的預設模型是目錄第一個、清單中唯一選中、沒有「不在帳號清單」提示 —— BUG-287 的主要證據
- [ ] D（真模型）：預設模型送一則最短訊息收到回覆、沒有 `not supported when using Codex with a ChatGPT account` —— BUG-287 的主要證據
- [ ] C3 / C4、C1b～C3b、B1 / B2 逐項 PASS / FAIL / SKIP＋證據行
- [ ] 回報區列兩次執行的 `N passed / failed / skipped`、耗時、真模型花費（看得到的話）、`t1175-results.json` 所在的 temp 資料夾描述
- [ ] 沒有殘留程序 / 暫存 userData；`git status` 只有本工單
- [ ] 回報區通過 D176 與金鑰檢查

---

## 回報區

（Worker 填寫）
