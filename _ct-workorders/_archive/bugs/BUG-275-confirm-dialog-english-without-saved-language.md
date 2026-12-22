---
schema_version: 1
schema_kind: bug
id: BUG-275
title: "沒存過語言設定時，含巨集 Office / 執行檔的開檔確認對話框是英文，介面卻依系統語系顯示繁中"
status: CLOSED
severity: low
reproducibility: "穩定：settings.json 沒有 `language`（新安裝、從沒改過語言）的 BAT，在中文系統開含巨集 Office 檔或執行檔"
created_at: "2026-12-11T01:21:53+08:00"
updated_at: "2026-12-11T02:28:33+08:00"
impact:
  - i18n
  - security-prompt
links:
  discovered_in: "T1115 回報區 T1109〈觀察〉（`v0.8.3-pre.2` 安裝版自動驗收）；U-201：A、B、C（D875）"
  related: [T1115, T1109, T0460]
---
# BUG-275 — 開檔確認對話框在沒存語言設定時是英文

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（安全確認仍會出現，只是語言不一致） |
| 可重現 | 穩定（沒有 `language` 設定時） |
| **狀態** | 🚫 CLOSED（`v0.8.3-pre.3` 安裝版自動驗收 T1121 PASS（D887）） |
| 回報者 | 塔台（T1115 自動驗收） |

## 現象

- 預期：確認對話框與介面同一種語言。
- 實際：介面依系統語系顯示繁中，但主行程用 `readPersistedSettingsSync()?.language` 選對話框文字，settings.json 沒有 `language` 時落到英文預設（T1115 截圖 `%TEMP%\bat-t1115-shots\f2-macro-confirm-dialog.png`：`Open macro-enabled Office file`）。
- 同一套做法的呼叫點（`electron/main.ts`）：執行檔確認 `buildExecutableConfirmDialog(…, readPersistedSettingsSync()?.language)`（T0460）、含巨集 Office 確認（T1109）、遠端 profile 失敗對話框 `describeRemoteProfileFailure`，以及約 3044 行另一處；修時一併盤點。

## 方向（未定）

- 主行程沒有設定時改用與 renderer 相同的預設語系判斷（例：`app.getLocale()` / 系統語系對應到支援的語言），唯一實作一處、所有對話框共用。

## 處置

- 2026-12-11 01:21 開單（U-201，D875）。
- 2026-12-11 01:25 → FIXING：修正單 T1119（U-202：A，D878）。
- 2026-12-11 01:39 → FIXED（T1119 `ct/T1119` `8da6ed3f`）：主行程對話框語言改經 `readUiLanguageSync()` → `resolveUiLanguage`（`src/lib/ui-language.ts`）；規則與介面相同（沒存語言 → zh-TW，renderer 預設，不看系統語系）。執行檔 / 含巨集 Office 確認、離開確認、遠端 profile 失敗三處都改；按鈕與預設值不變。source build 的 t1115 T1109 test 通過，對話框為「開啟含巨集的 Office 檔」。待安裝版驗收。
- 2026-12-11 02:28 → CLOSED：`v0.8.3-pre.3` 安裝版自動驗收 T1121 PASS（D887）。T1121：安裝版沒存語言時，含巨集 Office／執行檔確認、離開確認、遠端 profile 失敗對話框都是繁中，存 `en` 時是英文；新增 `e2e/t1121-acceptance-pre3.spec.ts`。
