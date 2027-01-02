---
schema_version: 1
schema_kind: bug
id: BUG-291
title: "claude 2.1.354 起信任畫面改版（「Trust this folder?」，沒有 `Quick safety check`），T1097 的信任提示偵測永遠判定不到：派到沒信任過的資料夾時沒有 `launch-suspect` 也沒有縮圖 ⚠️（BUG-272 回歸）"
status: CLOSED
severity: low
reproducibility: "穩定重現：claude 2.1.354 / 2.1.358（含 BAT 內嵌 2.1.354），在沒信任過的資料夾啟動即可（T1203）"
created_at: "2027-01-02T15:15:28+08:00"
updated_at: "2027-01-02T16:30:41+08:00"
closed_reason: "verified: v0.8.5-pre.8 installed-build acceptance T1208 B PASS (D1166)"
impact:
  - worker-launch-confirmation
  - terminal-attention
links:
  discovered_in: "T1201 週清查〈改善計畫〉1（12-25 兩次 `--wait-started` exit 8 沒有 `launch-suspect`）→ T1203 研究（D1152）"
  related: [BUG-272, T1097, T1090, T1201, T1203]
---
# BUG-291 — claude 信任畫面改版，T1097 偵測失效

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只影響提示：派工照舊回 `unconfirmed`，使用者到分頁選 Yes 一次即可；但 ⚠️ 不出現，使用者不知道 Worker 在等） |
| 可重現 | 穩定重現（claude 2.1.354 起） |
| **狀態** | 🚫 CLOSED（T1205 隨 `0.8.5-pre.8` 發佈；安裝版自動化驗收 T1208 B PASS，D1166） |
| 回報者 | T1203 Worker（研究） |

## 現象

- 預期（BUG-272 / T1097）：claude Worker 派到沒信任過的資料夾、停在「信任此資料夾」時，日誌記 `[agent-command] launch-suspect … pattern="claude folder trust"`，分頁縮圖顯示 ⚠️（`blockedReason: 'trust'`）。
- 實際：claude 2.1.354 / 2.1.358 的畫面改成 `Trust this folder? <路徑> Files here can run code without asking. … ❯ No, exit / Yes, I trust this folder`，已經沒有 `Quick safety check`。`CLAUDE_TRUST_PROMPT_MARKERS = ['Quick safety check', 'Yes, I trust this folder']`（`electron/terminal-blocked-state.ts`）要求兩個都出現，所以永遠判定不到。12-19 之後的所有日誌 `pattern="claude folder trust"` 0 次；12-25 兩次派工（系統 claude 12-22 升到 2.1.354）都停在信任畫面但沒有提示。
- watcher 有 arm、輸出來源與 ANSI 處理都正常（T1203 逐項查證，附行號）。2.1.358 執行檔仍含舊字串，但畫面不顯示它 → 「執行檔含字串」不能當升版檢查的依據。

## 修法建議（T1203〈建議方向〉）

1. 標記改成「標記組」，任一組全部出現才算（保留雙字串防誤判）：舊版 `['Quick safety check', 'Yes, I trust this folder']`、新版 `['Files here can run code without asking', 'Yes, I trust this']`（後者依字串也涵蓋 repository / 家目錄變體，未實測；更保守可用 `['Trust this folder?', 'Yes, I trust this folder']`）。`CLAUDE_TRUST_PROMPT_CLI_VERSIONS` 補 2.1.354、2.1.358。
2. 測試補新版 fixture（含 OSC 8 以 `ESC \` 結尾）、保留舊 fixture、各組只出現一個字串時 false。
3. T1097 不變式不變（只讀、不寫 PTY、不進 `blocked` / `agentStarted`、`--wait-started` 照舊）；docs 與 CLAUDE.md（若常數改名）一起更新。
4. 升版檢查改成實際擷取一次信任畫面再用 `hasClaudeTrustPrompt` 判定，寫進 docs。
5. 驗收：隔離 runtime 的 BAT 派工到全新暫存資料夾，出現 `launch-suspect` 與 ⚠️。

## 處理紀錄

- 2027-01-02 15:15 開單（OPEN），處理方式待使用者裁示（U-302）。
- 2027-01-02 15:17 U-302：A（D1153）→ 修正單 T1205（S、worktree、訂閱；要實機派工驗收，不符 API 額度 Worker 條件）。
- 2027-01-02 15:24 T1205 修正（`ct/T1205` `c40b8bf0`）：`CLAUDE_TRUST_PROMPT_MARKERS` 改成標記組（常數名不變，CLAUDE.md 不用改），新組 `['Files here can run code without asking', 'Yes, I trust this']`；`CLAUDE_TRUST_PROMPT_CLI_VERSIONS` 補 2.1.354 / 2.1.358；測試 19 → 23 項；docs 升版檢查改成 ConPTY 擷取畫面。隔離實例（開發建置、內嵌 claude 2.1.354）派工到新資料夾：`launch-suspect … pattern="claude folder trust" after=921ms`、`blocked reason=trust`、縮圖 ⚠️；`session-start` 0（停在提示）。狀態 FIXED；repository / 家目錄變體未實測。合併經 T1206（D1156）。
- 2027-01-02 16:30 安裝版 `0.8.5-pre.8` 自動化驗收 T1208 情境 B PASS：隔離安裝版實例派 claude Worker 到全新資料夾 → `launch-suspect … pattern="claude folder trust" after=265ms`、`blocked reason=trust`、縮圖 ⚠️；畫面是新版字串（沒有 `Quick safety check`）；`--wait-started` exit 8 `unconfirmed`（照舊）；沒有模型回合、沒動使用者的 `~/.claude.json`。→ CLOSED（D1166）。
