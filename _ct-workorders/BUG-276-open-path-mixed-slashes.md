---
schema_version: 1
schema_kind: bug
id: BUG-276
title: "指揮塔「📦 產出」的「以系統程式開啟」「開啟所在資料夾」送給 `shell:open-path` 的路徑混用反斜線與正斜線"
status: FIXING
severity: low
reproducibility: "穩定：Windows 本機視窗，指揮塔「📦 產出」頁籤卡片"
created_at: "2026-12-11T01:21:53+08:00"
updated_at: "2026-12-11T01:25:18+08:00"
impact:
  - windows
  - file-open
links:
  discovered_in: "T1116 回報區〈觀察〉2（`v0.8.3-pre.2` 安裝版自動驗收）；U-201：A、B、C（D875）"
  related: [T1116, T1113, T1109]
---
# BUG-276 — 開檔路徑斜線混用

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（Windows 的 `shell.openPath` 一般接受，沒有實際開檔失敗的紀錄） |
| 可重現 | 穩定 |
| **狀態** | 🔧 FIXING（T1120） |
| 回報者 | 塔台（T1116 自動驗收） |

## 現象

- 預期：送給主行程的路徑是正規化後的同一種分隔符（Windows 為 `\`），日誌與確認對話框顯示的路徑也一致。
- 實際：送出的是 `<工作區根目錄（反斜線）>/docs/sheets/T1116-數據.xlsx`（根目錄反斜線、相對部分正斜線）。T1116 以記錄器攔截，沒有真的開啟。
- 待查：T1109 檔案預覽卡片、待辦分頁連結等其他 `shell:open-path` 呼叫端是否也一樣；含巨集 / 執行檔確認對話框顯示的路徑是否因此混用。

## 處置

- 2026-12-11 01:21 開單（U-201，D875）。
- 2026-12-11 01:25 → FIXING：修正單 T1120（U-202：A，D878）。
