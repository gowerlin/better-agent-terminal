---
schema_version: 1
schema_kind: workorder
id: T1175
title: "`v0.8.5-pre.2` 自動化實機驗收（A-61）：已安裝的 BAT 上，Claude 面板 Opus 5.6 送一則、Codex 面板預設 gpt-6.3-astra 與 `persistent`"
type: verification
status: IN_PROGRESS
created_at: "2026-12-22T12:34:35+0800"
started_at: "2026-12-22T12:35:23+0800"
updated_at: "2026-12-22T12:35:23+0800"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
depends_on:
  - T1174
related:
  - "A-61（D1074 / D1075）：使用者 12:33「A-61：完成」= 已更新安裝 `0.8.5-pre.2`，並交代「請你安排自動化測試」（D1076）"
  - "範本：`e2e/t1104`／`t1105`／`t1115`／`t1116`／`t1121`／`t1124`／`t1129-inbox-send-checked.spec.ts`（安裝版驗收，`e2e/fixtures/installed-version.ts`、`electron-isolation.ts`）；真模型段 `e2e/v072-real-model-claude-panel.spec.ts`、`BAT_E2E_REAL_MODEL=1`"
affects_files:
  - e2e/t1175-acceptance-pre2-models.spec.ts
  - _ct-workorders/T1175-acceptance-0-8-5-pre-2-models.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（`0.8.5-pre.2`），版號斷言經 `e2e/fixtures/installed-version.ts`。每個測試以 `electron-isolation.ts` 起自己的 runtime（`--runtime=e2e-t1175-*`、自己的 userData），🔴 不碰使用者正在用的 BAT 實例（不關、不重開、不改它的 settings / 工作區）、不重裝。結束後確認自己起的程序與暫存 userData 都清掉。"
  - "🔴 不改產品程式；只新增本 spec。發現產品問題 → 回報區列出並標 FAIL，不在本單修（塔台另開 BUG）。"
  - "🔴 真模型（花訂閱額度，最少回合、最短 prompt，例如「只回 OK」）：沿用既有 spec 的 claude 登入取用方式；🔴 不複製、不印出、不記錄任何憑證檔或權杖，不 dump env。Codex 真對話只在能沿用使用者本機 codex 登入、而且不需要複製 `auth.json` 時才跑；做不到就只驗 UI（模型清單、預設選中、effort 選單）並在回報區寫明「Codex 真對話未跑：<原因>」，不算 FAIL。"
  - "🔴 公開 repo（D176）：spec、回報區、commit 不寫家目錄路徑（用 `os.homedir()` 等執行時取值）、客戶名、key；截圖若含個人資訊不要 commit（放 temp、回報區只寫路徑描述）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。Git：只 commit `affects_files` 列的檔。"
---

# T1175 — `v0.8.5-pre.2` 自動化實機驗收（A-61）

## 元資料

- **工單編號**：T1175
- **類型**：verification
- **狀態**：IN_PROGRESS
- **優先級**：P2
- **建立時間**：2026-12-22 12:34 (UTC+8)

## 背景

`v0.8.5-pre.2`（D1074）加入 Claude Opus / Sonnet 5.6（T1172）、內嵌 codex 0.179.0 與 `gpt-6.3-astra`（T1173），並把 Codex 面板的 BAT 預設模型改成 `gpt-6.3-astra`（T1174）。各單都沒有以真實帳號實測。使用者已安裝 `0.8.5-pre.2`，要求以自動化測試完成 A-61。

## 任務（新 spec `e2e/t1175-acceptance-pre2-models.spec.ts`）

- **A. 安裝版本**：`installed-version.ts` 斷言 `0.8.5-pre.2`。
- **B. Claude 面板（真模型，`BAT_E2E_REAL_MODEL=1`）**：在隔離實例開 Claude Agent 面板 → 模型選單有 `Opus 5.6 (1M)` / `Sonnet 5.6 (1M)`（且 5.5 仍在）→ 選 Opus 5.6 送一則最短訊息 → 收到回覆、沒有 `claude_code_version_too_old` 或其他錯誤；記錄回覆所用的 model id（若面板 / SDK 回報看得到）與花費。
- **C. Codex 面板 UI**：Settings「Codex 預設模型」留空 → 開 Codex 面板新對話 → 模型按鈕是 `gpt-6.3-astra`；模型清單第一個是 GPT-6.3-Astra、`gpt-5.5` 仍在；選 `gpt-6.3-astra` 時 effort 選單有 `persistent`；換成不支援 `persistent` 的模型時 effort 照 `codexEffortForModel` 校正。
- **D. Codex 面板真對話（條件式，見 memory_overrides 第 3 點）**：以 `gpt-6.3-astra` 送一則最短訊息，收到回覆。
- 跑法：先不帶 `BAT_E2E_REAL_MODEL` 跑一次（A、C 應通過，B、D skip），再帶 `BAT_E2E_REAL_MODEL=1` 跑一次。

## 驗收條件

- [ ] A～C 結果逐項 PASS / FAIL＋證據（測試輸出行、截圖描述）；D 跑了就列結果，沒跑寫原因
- [ ] 回報區列兩次執行的 `N passed / skipped` 與耗時、真模型花費（看得到的話）
- [ ] 沒有殘留程序 / 暫存 userData；`git diff --stat` 只有本 spec 與工單
- [ ] 回報區通過 D176 與金鑰檢查

---

## 回報區

（Worker 填寫）
