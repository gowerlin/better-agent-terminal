---
schema_version: 1
schema_kind: workorder
id: T1088
title: "修 BUG-270：塔台過時草稿讓 Worker 通知卡在待送——補日誌與事後偵測、提醒提前並說明來源、↑↓ 回原位恢復無草稿（先實測）"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
created_at: "2026-12-10T19:48:45+08:00"
updated_at: "2026-12-10T20:20:24+08:00"
completed_at: "2026-12-10T20:20:24+08:00"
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
session_ids:
  - "e1bfc009-01be-40e4-bef1-2d84c57b284c"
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
- **通道**：BAT（`q-3d806a63-…`，`answered` choice 1 = A，附 4 個條件，見〈互動紀錄〉）。

### 完成狀態

- **狀態**：DONE（任務 1–6 全部完成；任務 3 實測成立後實作）
- **完成時間**：2026-12-10T20:20:24+08:00
- **session_id**：e1bfc009-01be-40e4-bef1-2d84c57b284c
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 皆存在（或祖先存在）；C-2 無 `branch` 欄位。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1088`。`BAT_WORKSPACE_ID` 有設（只記錄）。
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；向塔台提問 1 次（Q-1，BAT 通道），未問使用者。
- **branch**：`ct/T1088`
- **base_sha**：`22dffda19a204c4bae59e49d24eeeb145307193a`
- **validated_sha**：`e7dc3ffdf67efa3b58fa077a1f8619f2f94b375f`
- **head_sha**：`e7dc3ffdf67efa3b58fa077a1f8619f2f94b375f`（= validated_sha）

### 結果摘要

1. **任務 1（補日誌，零行為變化）**：`trackDraft` 以 Enter / Ctrl+C 清草稿時記 `draft cleared … cause=enter|ctrl-c`，帶草稿存在秒數、設起的類別、期間按鍵類別×次數；hook 清除時 T0964 那行不變，另記 `draft keys … cause=hook`；契約 2 塔台的佇列從保留變成放行時記 `release … release=<原因>`。原因類別：`draft-cleared(enter|ctrl-c|history|hook|other)` / `send-now` / `reading-ended` / `reading-limit` / `swap-ended` / `prompt-ended(<原因>)`（「quiet」不是放行原因，放行後的 1 s 安靜等待不另記）。
2. **任務 2（事後偵測，只記錄）**：Enter 清掉 hook 塔台（`blockedDetection: hook`）的草稿後 `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS`（2 s）內沒有 `user-prompt-submit` → `draft stale? … enter-without-submit draftAge=<s>s cause=<類別>`；另附 `turn=active|idle`（回合中 claude 可能是排隊，之後才 submit）。codex / agy（osc）塔台沒有 submit hook，不檢查。
3. **任務 3（↑↓ 回原位）**：實測成立（下節）。`DraftState.history`：從沒有草稿開始的 ↑ 計深度、↓ 減（不低於 0），只夾中性鍵（游標、Home/End、PageUp/Down、焦點 / 游標位置 / 滑鼠回報）時回到 0 → 沒有草稿，之後多按的 ↓ 也維持；其他鍵結束瀏覽、照舊算草稿。另加保護：只在塔台回合**確定沒在進行**（`isAgentTurnActive` 為 false）時套用——回合中 claude 在空白輸入框按 ↑ 會把排隊訊息叫進輸入框，不是歷史；判斷不出也照 T1088 前規則。沒先按 ↑ 的單獨 ↓ 照舊算草稿（既有測試與 B3 時序不變）。
4. **任務 4（提醒）**：`NOTIFY_HOLD_DRAFT_REMIND_MS` 5 分鐘 → 90 s（只有 `draft` 有提醒，沒有共用常數要拆）；事件多選用欄位 `waitedMs` / `draftCause` / `draftAgeMs`（host 量，視窗不跨時鐘比）；標題帶實際時間、內文說明類別與多久前＋「輸入框若是空的，按 Enter 或立即送出」；點通知聚焦視窗、切工作區與分頁，再以 renderer 內 DOM 事件 `bat:open-notify-hold-list`（只帶分頁 id）讓縮圖在 📨 處打開「📨 待送」。三語系同步；舊 host 沒有新欄位時用通用文字（不再寫死「5 分鐘」）。
5. **任務 5（測試）**與 **任務 6（文件）**：見下。

### 任務 3 實測（claude 2.1.331 內嵌版）

隔離方式：暫存 cwd、暫存 `CLAUDE_CONFIG_DIR`（合成 `history.jsonl`、`.claude.json` 只設 onboarding 完成與信任）、假 API key、`CLAUDE_CODE_SANDBOXED=1` 略過信任對話框、清掉 `BAT_*` / `CT_*` / session 變數；以 `@lydell/node-pty` 起 claude、jsdom＋真 `@xterm/xterm` 讀畫面；不送 prompt、不開回合、Ctrl+C 結束、暫存目錄跑完刪除。沒有用使用者的 BAT 或分頁，也沒有寫使用者的 `~/.claude`。一般模式 `CLAUDE_CODE_NO_FLICKER=0`＋`CLAUDE_CODE_DISABLE_ALTERNATE_SCREEN=1`（normal buffer）、全螢幕 `CLAUDE_CODE_NO_FLICKER=1`（alt buffer），兩者結果相同：

| 操作（從空白輸入框） | 結果（一般 / 全螢幕） |
|---|---|
| 最底按 ↓ | 不變（空白，佔位提示字） |
| ↑ → ↓ | 叫出最近一則 → **回到空白** |
| ↑ ↑ ↑（2 則歷史）→ ↓ ↓ ↓ | 第 3 個 ↑ 不動；第 2 個 ↓ 已回到空白、第 3 個不變 |
| 多行歷史 ↑ → ↓；↑ ↑ → ↓ ↓ | ↓ 先在行間移動，最後回到空白（計數不會早於實際回到最底） |
| 打字 `zq` → ↑ → ↓ | 還原 `zq`（原本有草稿，BAT 照舊算草稿） |
| ↑ → 打一字 → ↓ | 回到空白（BAT 保守，仍算草稿） |

結論：BAT 計的深度永遠 ≥ 實際深度（↑ 在頂端、↓ 在最底都不動），計數回到 0 時實際一定在最底＝開始瀏覽時的空白輸入框 → 成立，實作。

### 修改檔案

範圍內：`src/lib/tower-input-draft.ts`、`src/lib/__tests__/tower-input-draft.test.ts`、`electron/notify-hold.ts`、`electron/__tests__/notify-hold-draft-diagnostics-t1088.test.ts`（新）、`src/components/TerminalPanel.tsx`、`src/locales/{zh-TW,zh-CN,en}.json`、`docs/agent-guide/notify-hold.md`、`docs/agent-guide/tower-inbox.md`、`CLAUDE.md`（一條）。

超出 `affects_files`（Q-1 = A 同意；條件 ④ 列出理由）：

| 檔案 | 理由 |
|---|---|
| `src/components/TerminalThumbnail.tsx` | 「📨 待送」是縮圖內的 popover；監聽 `bat:open-notify-hold-list`（只比對分頁 id）在 📨 標記處打開，標記不在畫面上就不動作 |
| `src/lib/notify-hold-reminder.ts`（新） | 提醒標題 / 內文、類別對照、時間格式、事件名稱；只有純函式與常數（條件 ③） |
| `src/lib/__tests__/notify-hold-reminder.test.ts`（新） | 上一檔的單元測試（以真語系檔） |
| `src/types/notify-hold.ts` | 提醒事件加選用欄位 `waitedMs` / `draftCause` / `draftAgeMs` |
| `electron/remote/path-aware-channels.ts` | 該事件 payload 的說明字串（只改說明） |
| `electron/__tests__/notify-hold-contract-tower.test.ts` | 既有測試以 `toEqual` 比對提醒事件完整形狀，加上新欄位、測試名稱的「5 min」；`notify-hold.test.ts` 未動 |
| `src/types/electron.d.ts` | 註解「5 min」 |

Q-1 條件對照：① 事件只在本 renderer（`window.dispatchEvent`），沒有新增 IPC / helper / proxied channel，detail 只有 `terminalId`；② 提醒只由持有分頁的視窗顯示（`TerminalPanel` 只掛在持有該分頁的視窗，T0904 既有設計），點擊只在同一視窗派事件，縮圖不在畫面上只聚焦、不報錯（`getBoundingClientRect` 沒有尺寸就略過）——沒有另呼叫 `ownsTerminalForCloseRequest`，因為事件來源本身就是持有視窗；③ 新檔只有純函式；④ 上表。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | 0（exit 0） |
| `npm run typecheck:electron` | 0（exit 0） |
| `npm run test:unit`（@ `e7dc3ffd`） | 615 檔通過、2 skipped；11036 通過、44 skipped，exit 0 |
| `npx vite build` | 成功 |
| e2e `e2e/t0787-notify-into-blocked-tower.spec.ts`（隔離實例 runtime `e2e-t0788c-…`，已移除；清掉 `BAT_*` / `CT_*` 執行） | 2 passed（7.1 min） |
| 新測試 | `tower-input-draft.test.ts` +T1088 三段；`notify-hold-draft-diagnostics-t1088.test.ts` 15 個；`notify-hold-reminder.test.ts` |
| 既有相關測試 | `notify-hold*.test.ts`、`tower-input-draft*`、`tower-inbox-answer`、`tower-new-conversation`、`queued-permission-prompts`、`agy-t*`、`notify-hold-reason-menu`：22 檔 542 個通過；`notify-hold.test.ts` 未改、全過 |

- 第一次全套 `test:unit`（WIP）有 1 個失敗：`electron/__tests__/shared-conout.test.ts`（真 node-pty 負載下的 watchdog 計時），單獨重跑 23/23 通過，最終全套也通過；本單沒有改 node-pty / Terminal Server。
- 第一次 e2e 在加上「回合保護」前被我中止（改完要重建），中止後結束了 worktree 內殘留的隔離 electron / claude 程序（只限 `.bat-worktrees\…\T1088\` 路徑下的執行檔），之後重建重跑通過。

### `memory_overrides` 不變式逐條確認

1. 只影響契約 2 塔台：保留 / 送出判斷都經既有的 `isContractTower`（`holdReason` / `headHold`）；新日誌（cleared / keys / release / stale）也只在契約 2 塔台記；`draft` 追蹤原本就對所有分頁做，↑↓ 規則只改變「有沒有草稿」，而只有契約 2 塔台讀草稿。T0566、T0788 的 hold 規則未動（`notify-hold.test.ts` 未改、全過；t0787 e2e 通過）。不做逾時自動放行（提醒只是通知）。T0940（提示期間單鍵：`trackDraftDuringPrompt` 原樣保留狀態，含瀏覽深度）、T0964 / T0972（`onPromptSubmitted` 的條件與日誌原樣，只在前面取消 stale 檢查、後面多一行 keys）、T0978、T0965 / T0968 / T1021 不變（對應測試全過）。新測試放新檔。
2. 日誌與通知不記草稿 / 按鍵內容：只有類別、次數、秒數、分頁 id 前 8 碼（既有的 `reminder` 行沿用完整 id，只多欄位）；通知內文只有分頁標題、數量、時間與類別名稱；類別不在對照表時只顯示類別碼（`csi~:15` 等），任何不像類別碼的字串顯示「?」。測試以含 `secret` 的輸入確認日誌與事件都不含內容。

### 日誌樣本（取自單元測試，去識別；`heldFor` / `draftAge` 的秒數依測試時序）

```
[notify-hold] draft set terminal=tower-0123456789 cause=csi:A bytes=3
[notify-hold] draft cleared terminal=tower-01 cause=enter draftAge=3s setBy=csi:A keys: printable×15 bs×1 esc×2 enter×1
[notify-hold] draft cleared terminal=tower-01 cause=history draftAge=1s setBy=csi:A keys: csi:B×1
[notify-hold] draft keys terminal=tower-01 cause=hook draftAge=2s setBy=printable keys: -
[notify-hold] release terminal=tower-01 held=draft release=draft-cleared(enter) heldFor=5s count=1
[notify-hold] release terminal=tower-01 held=draft release=send-now heldFor=1s count=1
[notify-hold] draft stale? terminal=tower-01 enter-without-submit draftAge=118s cause=csi:A turn=idle
[notify-hold] reminder terminal=tower-0123456789 reason=draft count=1 waited=90s draftCause=printable draftAge=120s
```

### 提醒文字（zh-TW）

- 標題：`塔台有 1 則通知等了 1 分 30 秒`
- 內文（有類別）：`Claude CLI · Tower：BAT 依 3 分 28 秒前的 ↑ 鍵判斷塔台輸入框有字，Worker 通知先保留。輸入框若是空的，按 Enter 或在「📨 待送」按「立即送出」即可；點這則通知會帶出「📨 待送」。`
- 舊 host（沒有欄位）：標題 `塔台有 1 則通知在等你的輸入框`；內文 `<分頁>：BAT 判斷塔台輸入框有你還沒送出的文字，Worker 通知先保留。輸入框若是空的，按 Enter 或在「📨 待送」按「立即送出」即可；點這則通知會帶出「📨 待送」。`
- en / zh-CN 同義，測試確認三語系所有鍵存在且插值完整。

### 遭遇問題

- 暫存目錄沒有 claude 歷史（claude 依專案路徑分歷史），第一次實測 ↑ 不動；改用暫存 `CLAUDE_CONFIG_DIR`＋合成歷史檔後才測到。
- 自我檢查發現回合中 ↑ 會叫出 claude 的排隊訊息（不是歷史），加了「只在回合確定未進行時」的保護（並補測試、文件）；這個情況未實測，屬保守限制。
- Esc Esc / Ctrl+U 清空仍是過時草稿的來源（T1086 修正方向第 2 項，本單範圍外）；`draft stale?` 與 `keys:` 統計可用來量它的發生率。
- 點通知的 `window.focus()` 能否把最小化 / 在背景的 BAT 視窗帶到前景依作業系統而定，未在使用者 BAT 實測（不得碰使用者 BAT）；提醒內容與「📨 待送」帶出以單元測試驗證，畫面點擊行為未經真人確認，建議驗收時實機點一次。
- 回報區 Q-1 原文是用 heredoc 附加的（不是 Edit），內容已檢查無誤。

### 互動紀錄

- [19:51] 開工（yolo，`CT_INTERACTIVE=0`，worktree `ct/T1088`）。
- [20:02] Q-1（範圍外檔案）→ BAT 通道 `--ask --submit`；[20:02:56] A（塔台）：A，同意全部；條件 ① 事件只在本 renderer、只帶分頁 id；② 只有持有分頁的視窗反應、縮圖不在畫面上只聚焦；③ 新檔只放純函式；④ 回報區列出範圍外檔案與理由 → Action：照條件實作，見〈修改檔案〉。

### 相關通過案例判定

- 本工單沒有 `### 相關通過案例` 段落；不適用。

### Commit

- 產品（`ct/T1088`）：`dbab36ac`（WIP：日誌、↑↓、90 s）、`e7dc3ffd`（提醒畫面、回合保護、文件、測試）。不 push、不合併。
- 工單（`$CT_HOME`）：`f8a3f17c`（開工）、`bd95f04d`（Q-1）、本次收尾 commit。
