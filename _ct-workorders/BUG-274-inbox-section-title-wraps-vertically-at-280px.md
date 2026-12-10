---
schema_version: 1
schema_kind: bug
id: BUG-274
title: "待辦分頁寬 280px 時「💬 塔台訊息」「📦 產出文件」區塊標題被右側按鈕擠成一字一行"
status: FIXED
severity: low
reproducibility: "穩定：右側欄 280px、區塊有標題列按鈕（「僅含檔案」、「僅未閱」等）時；500px 正常"
created_at: "2026-12-11T01:21:53+08:00"
updated_at: "2026-12-11T01:33:59+08:00"
impact:
  - ui
  - inbox
links:
  discovered_in: "T1116 回報區〈觀察〉1（`v0.8.3-pre.2` 安裝版自動驗收）；U-201：A、B、C（D875）"
  related: [T1116, T1110, T1113, T1105]
---
# BUG-274 — 待辦分頁 280px 時區塊標題直排

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只影響窄側欄的閱讀，功能正常） |
| 可重現 | 穩定（280px） |
| **狀態** | ✅ FIXED（T1118，`ct/T1118` `74dd1e53`，待合併與驗收） |
| 回報者 | 塔台（T1116 自動驗收截圖） |

## 現象

- 預期：側欄窄時區塊標題維持一行（必要時以 `…` 截斷），右側按鈕換行或縮小。
- 實際：右側欄 280px 時「💬 塔台訊息 3 未讀」「📦 產出文件 2 未閱」的標題被右邊的按鈕擠到很窄，中文逐字換行排成直的。量不到溢出（`scrollWidth` 沒有超過 `clientWidth`），所以 T1116 A4 沒有判失敗。
- 截圖（未 commit）：`%TEMP%\bat-t1116-shots\a4-cards-files-only-right-280.png`、`%TEMP%\bat-t1116-shots\d-inbox-deliverables-right-280.png`。

## 相關

- T1105 也記過右側欄 220px 時分頁列 `»` 凸出 3px（低優先候選，D846），修這張時可一起看側欄窄寬度的版面。

## 處置

- 2026-12-11 01:21 開單（U-201，D875）。
- 2026-12-11 01:25 → FIXING：修正單 T1118（U-202：A，D878）。
- 2026-12-11 01:33 → FIXED：T1118 在 `ct/T1118` commit `74dd1e53`（`src/styles/inbox.css` `.inbox-section-head`：標題依內容寬度保持一行、按鈕不夠放時換到下一行靠右，整行放不下才 `…` 截斷並有 `title` 全文）。source build 跑 `e2e/t1116-acceptance-pre2-b.spec.ts`（新增標題一行斷言）與 `t1105` 通過；500px 與工作區分頁截圖與修改前位元相同。待合併回 `main` 後於下一個預覽版驗收。
