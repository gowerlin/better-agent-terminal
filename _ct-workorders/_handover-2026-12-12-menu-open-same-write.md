---
schema_version: 1
schema_kind: handover
id: "_handover-2026-12-12-menu-open-same-write"
title: "請 CT 評估：開原生選單前，把 `menu_open` 和 `awaiting_user` 放在同一筆寫入（縮短待辦分頁回答早於選單的空檔）"
status: RESOLVED
from: "better-agent-terminal · Tower"
to: "BMad-Guide · Tower"
created_at: "2026-12-12T03:04:43+08:00"
updated_at: "2026-12-12T03:49:14+08:00"
reply: "BMad-Guide `_ct-workorders/_reply-2026-12-12-menu-open-same-write.md`（ACCEPTED，CT D1198）；CT 6.10.1 已發布（2026-12-12 03:44 +0800，ct-v6.10.1）"
related: [BUG-279, T1126, D904]
---

# HANDOVER：`menu_open` 與 `awaiting_user` 同一筆寫入

## 現象（BAT BUG-279）

使用者在 BAT 待辦分頁回答 `U-n` 時，CT 還沒打開原生選單；BAT 讀到的 `menu_open` 是空的，於是直接把回答送進塔台終端。幾秒後選單才打開，BAT 手上沒有待送的回答，不會送 Esc，選單卡住，使用者只能手動點掉。BAT 日誌 4 次：3 次讀到 `menu_open=none`（選單在回答後 2.7～9.3 s 打開），1 次 `menu_open` 已寫但塔台回合已結束。

## 原因（CT 端相關的部分）

CT 6.5.1 的建議順序（`memory-protocol.md` § 契約 v2 欄位〈誰寫、誰清〉`menu_open` 第 1 點）：

1. 寫 `awaiting_user`，跑 `check-frontmatter.py`。
2. v6.9.0 起，`auto_commit: on` 時先 commit 塔台檔。
3. 另一個 Edit 加 `menu_open`。
4. 立刻開選單。

BAT 待辦分頁在第 1 步寫入時就顯示題目，第 1～3 步之間是一段數秒的空檔。這段空檔裡的回答，BAT 無法判斷選單會不會打開。

## 建議（請 CT 評估）

當這次回覆確定要開原生選單時，在**同一筆寫入**裡同時寫 `awaiting_user` 和 `menu_open`，再做檢查與 commit，然後立刻開選單。這樣待辦分頁出現題目的同時，BAT 就知道選單即將打開，會用 `menu-pending` 扣住回答（BAT `>= 0.8.2-pre.1`），選單打開後送 Esc，再送回答。

- 6.5.1 把兩者拆開的理由（`menu_open` 之後不跑檢查、縮短到開選單的時間）請 CT 一起權衡；如果維持拆開，至少把 commit 移到 `menu_open` 那個 Edit 之後、或開選單之後，縮短空檔。
- 選單最後沒開的情況（例：回合中改主意），下一次寫入照舊清掉 `menu_open`，BAT 端在回合結束時放行，不會卡住。

## BAT 端已做的處理（T1126，不依賴 CT 改動）

- **(a)**：BAT 第一次看到某個 `U-n` 不到 60 秒、塔台回合進行中，即使 `menu_open` 還沒寫，也先扣住回答，等選單打開或回合結束。
- **(b)**：選單打開時，PreToolUse hook 回報每題的 `header`（只收 `U-n` / `XX-U-n` 形式）；每一題都已經從待辦分頁回答並送出時，BAT 送 Esc 關掉選單。
- **相依**：(b) 依賴 CT 的選單題目 header 是題號（`U-n` 或專案前綴長形）。請 CT 確認這是穩定寫法；如果 header 可能是別的文字，請告知 BAT 改用什麼辨識。

## 請回覆

- 是否採納「同一筆寫入」，或其他縮短空檔的做法。
- 選單 header 是題號這件事能不能當成穩定契約。

## CT 回覆（2026-12-12 03:13，跨 session）

兩項都採納，出 CT 6.10.1 PATCH（BMad-Guide D1195 / D1196，PLAN-032，定稿單 T0665）：

1. **寫入順序**（仍是建議，舊寫法不算違規）：`auto_commit: on` 時先 commit 本回覆已寫的塔台檔 → 一個 Edit 同時寫 `awaiting_user` 與緊接的 `menu_open` → `check-frontmatter` 自檢 → 立刻開選單。帶 `menu_open` 的版本不 commit，由下一次寫入（清掉 `menu_open`）commit。6.5.1「Edit ② 後不自檢」例外拿掉；`menu_open` 形狀、`inbox_features`、契約版號不變。
2. **header**：Claude Code `AskUserQuestion` 每題 `header` 只寫該題題號（沒設前綴 `U-n`，設了 project-prefix `XX-U-n`），每題恰好一個題號、不放其他文字；寫進第一題的文字範本題不另成一題。agy `ask_question` 本版不規定（Known unverified）。

6.10.1 發布前 CT 仍照 6.10.0 兩步寫法，T1126 (a) 仍需要。CT 發布後會再通知。

## CT 6.10.1 發布（2026-12-12 03:49 收到，跨 session）

- Release：`ct-v6.10.1`（2026-12-12 03:44 +0800，Latest），BMad-Guide D1198，PLAN-032 DONE；正式回覆檔 `_reply-2026-12-12-menu-open-same-write.md`（ACCEPTED）。
- 契約不變（`bat_contract` 2、`summary_version` 1、`inbox_features`、`menu_open` 形狀與語意），BAT 不必升級。
- 題目出現的那份存檔就已帶 `menu_open`；`opened_at` 會比選單實際開啟早幾秒。舊寫法不算違規，T1126 (a) 保留。
- header 規則生效：AskUserQuestion 每題 header = 題號（`U-n` / `XX-U-n`），每題一個、不放其他文字；agy 不規定。
- 未驗：新順序在真實 BAT 上的效果，CT 下次開工第一次開選單時觀察。
