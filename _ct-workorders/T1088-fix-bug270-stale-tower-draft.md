---
schema_version: 1
schema_kind: workorder
id: T1088
title: "修 BUG-270：塔台過時草稿讓 Worker 通知卡在待送——補日誌與事後偵測、提醒提前並說明來源、↑↓ 回原位恢復無草稿（先實測）"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
created_at: "2026-12-10T19:48:45+08:00"
updated_at: "2026-12-10T20:02:26+08:00"
started_at: "2026-12-10T19:51:28+08:00"
depends_on: []
related:
  - "BUG-270（OPEN，medium）；研究 T1086（`7e7dd8e5`）回報區〈判定〉〈修正方向〉〈要補的測試或日誌〉是本單的依據，動工前先讀；U-174：A（D806）"
  - "CLAUDE.md「塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）」節（契約 2 塔台的 `draft`、T0940 不進輸入框的按鍵、T0964 / T0972 / T0978 claude 取走輸入框）；docs `docs/agent-guide/notify-hold.md`、`docs/agent-guide/tower-inbox.md`「通知保護」「不進輸入框的按鍵」「claude 取走輸入框時清掉草稿」"
  - "唯一實作：`src/lib/tower-input-draft.ts`（`trackDraft` / `scanDraft` / `DraftState`）、`electron/notify-hold.ts`（`NotifyHoldController`、`NOTIFY_HOLD_*` 常數、提醒）、提醒顯示（T1086 指 `src/components/TerminalPanel.tsx`，以實際位置為準）、`src/locales/*.json` `notifyHold.*`"
affects_files:
  - src/lib/tower-input-draft.ts
  - src/lib/__tests__/tower-input-draft.test.ts
  - electron/notify-hold.ts
  - electron/__tests__/
  - src/components/TerminalPanel.tsx
  - src/locales/
  - docs/agent-guide/notify-hold.md
  - docs/agent-guide/tower-inbox.md
  - CLAUDE.md
  - _ct-workorders/T1088-fix-bug270-stale-tower-draft.md
renew_count: 0
tower_question: open
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不變式：只影響契約 2 塔台（`towerContractStatus` `match`）；其他分頁、T0566、T0788 的 hold 規則逐字不變。🔴 不做逾時自動放行（D228：草稿是真的時通知會接進使用者打了一半的文字）。T0940（提示期間單鍵）、T0964 / T0972（`user-prompt-submit` 清草稿與 quiet / Enter guard）、T0978（啟動 prompt 回合）、T0965 / T0968 / T1021（選單 Esc）行為不變。`electron/__tests__/notify-hold.test.ts` 不改（CLAUDE.md），新測試放新檔。"
  - "🔴 日誌與通知不記草稿內容、不記按鍵內容，只記類別、次數、秒數、分頁 id 前 8 碼（D155 / T0964）。"
  - "🔴 ↑↓ 回原位恢復無草稿（任務 3）必須先實測：在隔離環境（暫存目錄、不提交 prompt、不開 claude turn，結束用 Ctrl+C）以 BAT 內嵌或系統 claude 2.1.x 的一般模式與全螢幕模式各一次，確認「空白輸入框 → ↑ 叫出歷史 → ↓ 回到最底」會還原成空白輸入框。成立才實作；不成立或無法實測 → 不實作，回報區寫明實測結果與原因（任務 1、2、4 照做，狀態仍可 DONE）。不得用使用者正在用的 BAT 或其中的分頁實測。"
  - "🔴 e2e 只用隔離實例；不碰使用者正在用的 BAT。改 `electron/**` → `npm run typecheck:electron` = 0；改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）。worktree 內先 `npm ci`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。commit 到 `ct/T1088`，不 push、不合併。"
---

# T1088 — 修 BUG-270：塔台過時草稿讓 Worker 通知卡在待送

## 背景

T1086 查到：契約 2 塔台在使用者按 ↑（或打字、貼上）後判定有草稿；之後使用者用 ↓ 回到空白、Esc Esc、Backspace、Ctrl+U 等清空輸入框，BAT 看不到（只認 Enter / Ctrl+C / `user-prompt-submit`），草稿一直留著，Worker 回報被保留到 5 分鐘提醒、使用者按 Enter 才放行。12-03 起 6 次 `draft` 保留中 2 次是這種過時草稿（313 s、330 s）。

## 任務

1. **補日誌（零行為變化）**：
   - `trackDraft` 以 `\r` / Ctrl+C 清草稿時記 `[notify-hold] draft cleared terminal=… cause=enter|ctrl-c`。
   - 草稿期間的按鍵類別計數（例 `keys: csi:B×1 esc×2 bs×5`），在清除時一起記；只記類別與次數。
   - 保留佇列放行時記放行原因（`release=draft-cleared(enter|ctrl-c|hook)|send-now|quiet` 或實際有的類別）。
2. **事後偵測（只記錄）**：使用者在草稿狀態按 Enter 後 `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS` 內沒有 `user-prompt-submit`，記一行 `[notify-hold] draft stale? terminal=… enter-without-submit draftAge=<s> cause=<設起草稿的類別>`。不改行為。
3. **↑↓ 回原位恢復無草稿**（先實測，見 `memory_overrides` 第 3 點）：`DraftState` 記從「沒有草稿」開始的 ↑ / ↓ 深度與期間有沒有其他會改輸入框的鍵；只有「從沒有草稿開始、只按 ↑ / ↓（與中性鍵）、深度回到 0」時回到沒有草稿，其他情況照舊算草稿（保守方向不變）。
4. **提醒提前並說明來源**：
   - 草稿保留的提醒由 5 分鐘改為 90 s（常數，集中在 `electron/notify-hold.ts`；其他 reason 的提醒時間不變，若目前共用同一常數，拆開）。標題不再寫死「5 分鐘」，改帶實際分鐘 / 秒數。
   - 內文說明草稿怎麼判定（類別＋幾分鐘前，例「BAT 依 2 分鐘前的 ↑ 鍵判斷輸入框有字」），並提示：輸入框若是空的，按 Enter 或「立即送出」即可。
   - 點系統通知聚焦該塔台分頁並帶出「📨 待送」（已有則確認、沒有則補）。
   - 所有語系 `src/locales/*.json` 同步。
5. **測試**：
   - `src/lib/__tests__/tower-input-draft.test.ts`（若做任務 3）：↑↓ 回原位 → 沒有草稿；↑ 後打字再 ↓↓ → 仍有草稿；原本有草稿時 ↑↓ → 仍有；paste 中的 ↑ → 仍有。
   - `electron/__tests__/` 新檔：清除日誌與原因、`enter-without-submit` 偵測（有 hook 不記、沒 hook 記）、草稿提醒時間 90 s 與其他 reason 不變、提醒內容帶類別與時間且不含內容。
   - 既有 `notify-hold.test.ts`、tower-input-draft 相關測試全過。
   - e2e（隔離實例，需先 `npx vite build`）：跑 `e2e/t0787-notify-into-blocked-tower.spec.ts`，不回歸。
6. **文件**：`docs/agent-guide/notify-hold.md`、`docs/agent-guide/tower-inbox.md` 對應段落，CLAUDE.md「塔台等使用者回答時保留 Worker 通知」節只加必要的一兩句（CLAUDE.md 撰寫規則 T0595）。

## 驗收

- 任務 1、2、4 完成；任務 3 依實測結果完成或寫明不做的原因。
- `npm run typecheck` / `typecheck:electron` = 0 / 0；`npm run test:unit` 全過（記數量）；t0787 e2e 通過。
- 回報區逐條確認 `memory_overrides` 第 1、2 點的不變式；列出改動後的日誌樣本（去識別）與提醒文字。

---

## 回報區

### 待塔台決策

#### Q-1：任務 4 需要改 `affects_files` 以外的檔，是否同意擴大範圍？
- **提問時間**：2026-12-10T20:02:15+08:00
- **背景**：提醒「點系統通知 → 聚焦塔台分頁並帶出『📨 待送』」：目前沒有這個行為，「📨 待送」清單是 `src/components/TerminalThumbnail.tsx` 內的 popover，只能由縮圖自己打開。提醒事件也要多帶草稿類別與時間。
- **需要的範圍外檔案**：
  1. `src/components/TerminalThumbnail.tsx`：監聽一個 window 事件（帶 terminalId），收到就打開該縮圖的「📨 待送」清單（約 15 行）。
  2. 新檔 `src/lib/notify-hold-reminder.ts`＋`src/lib/__tests__/notify-hold-reminder.test.ts`：純函式組提醒標題 / 內文（類別對照、分秒格式），可單元測試；`TerminalPanel.tsx` 只接線。
  3. 已改（必要、零行為風險）：`src/types/notify-hold.ts`（提醒事件加選用欄位 `waitedMs` / `draftCause` / `draftAgeMs`）、`electron/remote/path-aware-channels.ts`（該事件的 payload 說明字串）、`electron/__tests__/notify-hold-contract-tower.test.ts`（既有測試以 `toEqual` 比對提醒事件完整形狀，加上新欄位；`notify-hold.test.ts` 未動）、`src/types/electron.d.ts`（註解「5 min」）。
- **選項**：
  - A：同意 1＋2＋3。
  - B：只同意 3；點通知只聚焦分頁、不自動打開「📨 待送」，文字組裝寫在 `TerminalPanel.tsx` 內（不另開檔、不加單元測試）。
  - 其他。
- **Worker 建議**：A。理由：工單明寫「沒有則補」，只聚焦不打開清單使用者還要自己找縮圖上的 📨；文字組裝獨立成純函式才能測「不含內容、帶類別與時間」。
- **影響**：只影響任務 4 的畫面部分；任務 1、2、3 與主行程部分已完成、不受影響。
- **是否阻擋後續步驟**：是（任務 4 的 renderer 部分與文件）。
