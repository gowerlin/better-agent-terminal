---
schema_version: 1
schema_kind: workorder
id: T1119
title: "BUG-275 修正：主行程對話框在沒存過語言設定時，與介面採同一個預設語言（含巨集 Office / 執行檔確認、離開確認、遠端 profile 失敗）"
type: bugfix
status: IN_PROGRESS
started_at: "2026-12-11T01:27:21+08:00"
updated_at: "2026-12-11T01:27:21+08:00"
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
