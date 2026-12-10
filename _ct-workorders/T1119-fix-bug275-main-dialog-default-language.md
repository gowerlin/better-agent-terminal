---
schema_version: 1
schema_kind: workorder
id: T1119
title: "BUG-275 修正：主行程對話框在沒存過語言設定時，與介面採同一個預設語言（含巨集 Office / 執行檔確認、離開確認、遠端 profile 失敗）"
type: bugfix
status: DONE
started_at: "2026-12-11T01:27:21+08:00"
updated_at: "2026-12-11T01:39:03+08:00"
completed_at: "2026-12-11T01:39:03+08:00"
session_ids:
  - "cb6f5ca3-108b-4637-a00e-7baad42caca0"
repo: better-agent-terminal
priority: P3
sizing: M
isolation: worktree
created_at: "2026-12-11T01:25:18+08:00"
depends_on: []
related:
  - "BUG-275（T1115 觀察）；U-202：A（D878）"
  - "呼叫點：`electron/main.ts` `readPersistedSettingsSync()?.language`（`describeRemoteProfileFailure`、`getQuitDialogStrings`、`buildExecutableConfirmDialog`、T1109 含巨集 Office 確認等，全部盤點）；renderer 語言初始化 `src/i18n.ts` 與 settings store 的語言決定方式"
  - "驗收 spec：`e2e/t1115-acceptance-pre2-a.spec.ts`（F2 記錄了確認對話框的 options）"
affects_files:
  - electron/main.ts
  - electron/
  - src/i18n.ts
  - src/lib/
  - electron/__tests__/
  - src/lib/__tests__/
  - e2e/t1115-acceptance-pre2-a.spec.ts
  - CLAUDE.md
  - _ct-workorders/T1119-fix-bug275-main-dialog-default-language.md
  - _ct-workorders/BUG-275-confirm-dialog-english-without-saved-language.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先查清楚 renderer 在沒有 `language` 設定時實際用哪個語言、怎麼決定的（T1115 看到繁中，`src/i18n.ts` 卻寫 `lng: 'en'`，要找到真正決定的地方），主行程改用同一個規則；判斷做成唯一實作（純函式，主行程與 renderer 共用或主行程一份並有測試），不在各呼叫點內聯。"
  - "🔴 已存了 `language` 的使用者行為不變；對話框的按鈕順序、`defaultId` / `cancelId`、型別、是否出現都不變，只改文字語言。安全確認的判斷（哪些檔要問）不碰。"
  - "🔴 `app.getLocale()` 等只能在 `app.whenReady` 之後可靠取得的值，不得在 import 期呼叫（CLAUDE.md「Logging」節 userData / import 期規則同理）。"
  - "🔴 驗證：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關單元測試、`npx vite build` 成功。若 `e2e/t1115-acceptance-pre2-a.spec.ts` 斷言了英文字串，只調整為依語言判定，不放寬其他斷言。"
  - "🔴 不 push、不觸發 workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台。T1118 / T1120 可能同時在其他 worktree 跑：e2e 失敗先單獨重跑一次再判。"
---

# T1119 — BUG-275：主行程對話框的預設語言

## 背景

T1115 驗收時，介面是繁中，含巨集 Office 確認對話框卻是英文（`Open macro-enabled Office file`）。主行程以 `readPersistedSettingsSync()?.language` 選對話框文字，settings.json 沒有 `language`（新安裝、從沒改過語言）時落到英文。執行檔確認（T0460）、離開確認、遠端 profile 失敗對話框用同一套做法。

## 任務

1. 盤點 `electron/` 中所有依 `language` 選文字的主行程對話框與通知。
2. 查明 renderer 沒有 `language` 時的語言決定規則，做成主行程可用的唯一實作（例：`resolveUiLanguage(saved, systemLocale)`），所有呼叫點改用它。
3. 單元測試：沒存語言 × 系統語系（zh-TW / zh-CN / en / 其他）、已存語言優先。
4. 以 source build 跑 `e2e/t1115-acceptance-pre2-a.spec.ts` 的 T1109 test，確認對話框文字與介面同語言（隔離實例沒有 `language` 設定）；截圖存 `%TEMP%/bat-t1119-shots/`（不 commit）。
5. CLAUDE.md 若有相關節（例「Child Process Spawning」以外的對話框 / i18n 規則）需加一句唯一實作位置就加；更新 BUG-275 處置欄；commit 到 `ct/T1119`。

## 驗收

- 沒存語言時對話框與介面同語言；已存語言不變（附測試與截圖）。
- typecheck 兩個都是 0、單元測試通過、`npx vite build` 成功、t1115 spec T1109 test（source build）通過。
- 回報區列〈相關通過案例〉：T1115 F2 的確認次數與取消 / 開啟結果不變。

---

## 回報區

### 完成狀態

- **狀態**：DONE（BUG-275 → FIXED，等安裝版驗收）
- **session_id**：cb6f5ca3-108b-4637-a00e-7baad42caca0

### 落地檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`electron/main.ts`、`src/i18n.ts`、`e2e/t1115-acceptance-pre2-a.spec.ts` 等皆存在 → PASS
- `CT_HOME` = 主 checkout；`CT_WORKTREE_BRANCH` = `ct/T1119`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）

### 結果摘要

1. **盤點**（任務 1）：`electron/` 依 `language` 選文字的主行程對話框只有 3 處，全在 `electron/main.ts`：遠端 profile 失敗（`showRemoteProfileFailureDialog` → `describeRemoteProfileFailure`）、離開確認（`getQuitDialogStrings`，BUG 單說的「約 3044 行」那處）、執行檔與含巨集 Office 開檔確認（`buildExecutableConfirmDialog`，兩者共用同一呼叫點；`shell:open-external` / `shell:open-path` 都經它）。其他 `language`（`voice-handler.ts` 語音辨識語言）與語言無關的英文對話框（`File not found` 等）不在本題範圍。
2. **renderer 的實際規則**（任務 2，🔴 與工單例子不同）：renderer **不看系統語系**。`src/stores/settings-store.ts` 的 `defaultSettings.language = 'zh-TW'`，`load()` 把 settings.json 展開蓋在預設上，`App.tsx` 再 `i18next.changeLanguage(language || 'en')`；`src/i18n.ts` 的 `lng: 'en'` 只是載入設定前的初值。所以：沒有 settings.json／讀不到／沒有 `language` 鍵 → `zh-TW`；`language` 是空值或非字串 → `en`；其他照存的值。T1115 看到繁中就是這個預設，不是系統語系。依 memory_overrides「主行程改用同一個規則」，唯一實作 `resolveUiLanguage(settings)` 只吃設定、**沒有** `systemLocale` 參數，也因此不需要 `app.getLocale()`（沒有 import 期問題）。
3. **唯一實作**：`src/lib/ui-language.ts`（`DEFAULT_UI_LANGUAGE`、`resolveUiLanguage`，純函式、不 import electron / DOM）；主行程 `readUiLanguageSync()`（`electron/main.ts`）= `resolveUiLanguage(readPersistedSettingsSync())`，3 個呼叫點全改用它。對話框的按鈕順序、`defaultId` / `cancelId`、型別、是否出現、哪些檔要問都沒動，只改傳入的語言。
4. **renderer 不改碼**：`src/App.tsx`、`src/stores/settings-store.ts` 不在 `affects_files`，所以採工單允許的「主行程一份並有測試」：`src/lib/__tests__/ui-language.test.ts` 以 source guard 釘住 renderer 的預設語言 = `DEFAULT_UI_LANGUAGE`、settings.json 蓋在預設上、`App.tsx` 兩處 `language || 'en'`，任一邊改了測試就失敗（中途曾改成 renderer 也 import 共用函式，發現超出範圍後還原，最終 commit 不含這兩檔）。
5. **測試**（任務 3）：`src/lib/__tests__/ui-language.test.ts`（沒存語言 → zh-TW；`LANG` / `LC_ALL` / `Intl` 分別設 zh-TW、zh-CN、en-US、ja-JP 時結果都一樣；已存 en / zh-TW / zh-CN / ja 照存的值；空值 / null / 數字 → en；繼承來的 `language` 不算；main.ts 與 renderer 的 source guard），`electron/__tests__/ui-language-dialogs.test.ts`（沒存語言時含巨集 Office / 執行檔確認 = zh-TW 且整份 options 與明確 `'zh-TW'` 相同、已存 en 照舊英文、遠端 profile `limit` / `unreachable` 對話框 = zh-TW）。`src/` 測試不能 import `electron/`（`npm run typecheck` TS6305），所以對話框整合測試放 `electron/__tests__/`。
6. **既有 source guard**：`electron/__tests__/remote-connect-plan.test.ts` 原本寫死 `lang: readPersistedSettingsSync()?.language`，改為 `lang: readUiLanguageSync()`（同樣嚴格比對整段呼叫）。
7. **e2e**（任務 4）：`e2e/t1115-acceptance-pre2-a.spec.ts` 原本沒有斷言語言（沒有英文字串斷言要調整）；在 F2-open-path 加兩個斷言：確認對話框的 `title`、`buttons` = 介面語言的 `openMacroOfficeConfirm.*`（`t` 是 spec 原有、依 settings `language ?? 'zh-TW'`）。既有斷言一條都沒放寬。
8. **CLAUDE.md**（任務 5）：新增小節「主行程對話框的語言（BUG-275 / T1119）」2 行：唯一實作位置、規則、不看系統語系、source guard 位置。

### 變更檔案（`ct/T1119`）

- `src/lib/ui-language.ts`（新）
- `src/lib/__tests__/ui-language.test.ts`（新）
- `electron/__tests__/ui-language-dialogs.test.ts`（新）
- `electron/main.ts`（`readUiLanguageSync` ＋ 3 個呼叫點）
- `electron/remote/remote-profile-error.ts`（只改註解）
- `electron/__tests__/remote-connect-plan.test.ts`（source guard 跟著改）
- `e2e/t1115-acceptance-pre2-a.spec.ts`（F2 加語言斷言）
- `CLAUDE.md`（新小節）
- 主 checkout：本工單、`_ct-workorders/BUG-275-confirm-dialog-english-without-saved-language.md`（→ FIXED、處置欄）

### 驗證（皆在 `validated_sha` 上執行）

| 關卡 | 結果 |
|---|---|
| `npm run typecheck` | 0 錯誤 |
| `npm run typecheck:electron` | 0 錯誤 |
| `npm run test:unit` | 638 檔通過、2 skipped；11388 passed / 44 skipped / 0 failed |
| `npx vite build` | 成功 |
| `npx playwright test e2e/t1115-acceptance-pre2-a.spec.ts -g "T1109"`（source build、隔離實例、沒有 `language` 設定） | 1 passed；F1 / F2-card / F2-open-path / F2-dialog-shot / F2-terminal-link PASS，F3 SKIP（需遠端 profile，與 T1115 相同） |

- e2e 記錄的對話框（cancel）：`{"title":"開啟含巨集的 Office 檔","message":"要開啟「b.xlsm」嗎？","buttons":["取消","開啟"],"cancelId":0,"defaultId":0}`；真的對話框（F2-dialog-shot）：`type: warning`、同樣的繁中 title / message / detail / buttons、`hasParent: true`。修正前 T1115 為 `Open macro-enabled Office file`。
- 證據（不 commit）：`%TEMP%\bat-t1119-shots\`（`t1115-files.json` 含全部對話框 options；`f-*.png` 為隔離實例的檔案預覽畫面，介面是繁中）。
- 截圖限制：spec 的 F2-dialog-shot 以螢幕座標截取視窗區域，這次截到的是前景的使用者 BAT 視窗（隔離實例的對話框被蓋住），所以那張圖不能當證據、已從 `bat-t1119-shots` 移除；對話框文字以 spec 從主行程記錄的 options 為準（上列）。

### 相關通過案例

- **T1115 F2**（含巨集 Office 確認）：確認次數不變（`shell:open-path` b.xlsm cancel 1 次、open 1 次；終端連結 cancel 1 次、open 1 次）；取消 → 不開啟（openPath `[]`）、開啟 → 開啟 1 次；a.xlsx 不問、直接開；`defaultId` / `cancelId` = 0、按鈕順序〔取消, 開啟〕、`type: warning` 不變。只有文字從英文變成介面語言（繁中）。→ 成立
- T1115 F1 / F2-card / F2-terminal-link：PASS，行為不變。→ 成立

### Commit

- `ct/T1119`：`8da6ed3f` fix(i18n): T1119 main-process dialogs use the UI language when none is saved (BUG-275)
- branch：`ct/T1119`
- base_sha：`81981e72c7b29b266be646528b9c365f4d5890c7`
- validated_sha：`8da6ed3fd8d62e86085bb7f906174af6489f4d20`
- head_sha：`8da6ed3fd8d62e86085bb7f906174af6489f4d20`
- 主 checkout：本工單與 BUG-275 一個 commit（`--only`）；主 checkout 原有未提交的 `_ct-workorders/T1117-…md` 變更不是本工單的，未動。未 push、未觸發 workflow。

### 偏差

- 工單例子 `resolveUiLanguage(saved, systemLocale)` 與任務 3「沒存語言 × 系統語系」：renderer 實際不看系統語系，依 memory_overrides 以 renderer 規則為準，函式不收系統語系；測試改成「系統語系設成 zh-TW / zh-CN / en-US / ja-JP 結果都不變」。若塔台要改成「沒存語言時依系統語系」，那是改變介面行為（renderer 也要改），需另開單。
- renderer 兩檔不在 `affects_files`，未改碼，以測試釘住一致（見摘要 4）。

### 遭遇問題

- `src/` 測試 import `electron/` 會讓 `npm run typecheck` 報 TS6305 → 對話框整合測試改放 `electron/__tests__/`。
- worktree 沒有 `node_modules`：依專案慣例 `npm ci`（`electron-winstaller` install script 被擋，屬 CLAUDE.md 記載的預期）。
- 第一次全量單元測試 1 個失敗（`remote-connect-plan.test.ts` 寫死舊呼叫形式），已更新 source guard 後全數通過。
- `_bug-tracker.md` 不在 `affects_files`，BUG-275 改 FIXED 後的索引由塔台重建。

### 後續建議

- BUG-275 待安裝版驗收：下一個預覽版以 `BAT_E2E_EXECUTABLE` 跑 t1115 spec T1109 test（新加的語言斷言會直接驗）。
- 選用：日後若要讓 renderer 也 import `resolveUiLanguage`（`App.tsx` / `settings-store.ts`），可把 source guard 改成檢查 import，行為不變。

### 互動紀錄

- [01:27] 開工（yolo、`CT_INTERACTIVE=0`），沒有向塔台提問。
- [01:35] 發現 `src/App.tsx`、`src/stores/settings-store.ts` 不在 `affects_files` → 自行還原、改以測試釘住（範圍內做法，未擴大範圍）。
