---
schema_version: 1
schema_kind: bug
id: BUG-275
title: "沒存過語言設定時，含巨集 Office / 執行檔的開檔確認對話框是英文，介面卻依系統語系顯示繁中"
status: FIXING
severity: low
reproducibility: "穩定：settings.json 沒有 `language`（新安裝、從沒改過語言）的 BAT，在中文系統開含巨集 Office 檔或執行檔"
created_at: "2026-12-11T01:21:53+08:00"
updated_at: "2026-12-11T01:25:18+08:00"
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
| **狀態** | 🔧 FIXING（T1119） |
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
