---
schema_version: 1
schema_kind: bug
id: BUG-277
title: "沒有釘選指紋的舊式遠端 profile 開啟失敗時，對話框說明寫「可以連到…但憑證或權杖遭拒」，實際上根本沒有連線"
status: CLOSED
severity: low
reproducibility: "穩定：遠端 profile 沒有 `remoteFingerprint`（舊式明文配對），開啟該 profile 視窗"
created_at: "2026-12-11T02:30:26+08:00"
updated_at: "2026-12-11T03:25:13+08:00"
impact:
  - ui
  - remote
links:
  discovered_in: "T1121 回報區〈遭遇問題〉2（`v0.8.3-pre.3` 安裝版自動驗收）；U-207：A、B（D889）"
  related: [T1121, T1123, BUG-275, T0491]
---
# BUG-277 — 舊式遠端 profile 失敗說明與實際不符

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（對話框仍會出現並擋下連線，只是說明誤導） |
| 可重現 | 穩定 |
| **狀態** | 🚫 CLOSED（`v0.8.3-pre.4` 安裝版自動驗收 T1124 PASS（D896）） |
| 回報者 | 塔台（T1121 自動驗收） |

## 現象

- 預期：說明寫出真正的原因：這個配置沒有釘選伺服器指紋（舊式配對），BAT 沒有嘗試連線，請重新配對。
- 實際：主行程在連線前就以 `reason: 'trust'` 拒絕（`electron/main.ts` 約 2168 行，錯誤原文 `Profile has no pinned server fingerprint (legacy setup)`；`electron/remote/remote-connect-plan.ts` 另有 `errorCode: 'fingerprint-missing'`），對話框用 `trust` 的說明：「可以連到位於 127.0.0.1:<port> 的遠端伺服器，但其憑證指紋或存取權杖遭拒」。T1121 E4 用的埠其實是關閉的，根本沒有連線。
- 英文、簡中說明同樣有這個問題。

## 處置

- 2026-12-11 02:30 開單並 → FIXING：修正單 T1123（U-207：A、B，D889）。
- 2026-12-11 02:40 → FIXED：T1123 `3924a7f5` / `ec49173f`（`legacy: true` → 三語 `legacy` 說明），經 U-208：A 直接合併進 `main` `d57ac553`（D892）。驗收：下一個預覽版以安裝版跑 `e2e/t1121-acceptance-pre3.spec.ts` E4 / E2-remote。
- 2026-12-11 03:25 → CLOSED：`v0.8.3-pre.4` 安裝版自動驗收 T1124 PASS（D896）。`t1121` E4 / E2-remote 與新 spec `t1124` L1 / L2 的說明全文與 T1123 原文相符，不再出現舊 trust 說明。
