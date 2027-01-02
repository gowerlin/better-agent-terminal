---
schema_version: 1
schema_kind: plan
id: PLAN-081
title: "評估直接使用或移植 VS Code 內建 git 延伸模組（`microsoft/vscode` `extensions/git`）到 BAT：可行路線、授權、工作量、維護成本"
status: IN_PROGRESS
priority: low
created_at: "2027-01-02T14:42:53+08:00"
plan_type:
  - research
links:
  source: "使用者 2027-01-02 14:4x「*PLAN 研究有沒有辦法直接使用或移植 vscode 的 git 延伸模組到 BAT」"
  related: [T1199, PLAN-014, T0152, T0153]
---

# PLAN-081 — VS Code git 延伸模組用到 BAT 的評估

## 元資料

- **標題**：評估直接使用或移植 VS Code 內建 git 延伸模組到 BAT
- **狀態**：🔄 IN_PROGRESS（T1199 研究 DONE；U-299：C → PoC T1202，D1148）
- **優先級**：🟢 Low
- **類型**：研究
- **建立時間**：2027-01-02 14:42 (UTC+8)

## 動機

BAT 已有 Git 面板（`GitPanel.tsx`、`git-panel/` 提交圖）與 `electron/handlers/git.ts`（`git:status` / `log` / `diff` / `branch` 等唯讀操作）。使用者想知道能不能直接拿 VS Code 內建的 git 延伸模組來用，或把它移植進 BAT，不必自己從頭補齊原始檔控制功能。

## 與 PLAN-014 的差別

PLAN-014（DROPPED，T0152 2026-04-17）否決的是「BAT 載入任意 VS Code 延伸模組」：Marketplace 使用條款、Extension Host 工作量、差異化都不成立。本 PLAN 只看一個模組：`microsoft/vscode` repo 內建的 `extensions/git`（原始碼 MIT，不經 Marketplace），所以 T0152 的授權理由不一定適用，要重新查證。

## 候選路線（待 T1199 評估）

- A：在 BAT 執行原模組，另寫一層 `vscode` API 相容層（或用現成的相容實作）
- B：嵌入 VS Code 系列的網頁版畫面（openvscode-server / code-server 等）
- C：移植核心：搬 git CLI 包裝與解析邏輯到主行程，畫面用 React 重做
- D：不移植，參考它的設計，以現有 `electron/handlers/git.ts` 補功能
- E：維持現狀，交給外部 VS Code（「以 VS Code 開啟」）

## 拆單

| 工單 | 內容 | 狀態 |
|---|---|---|
| T1199 | 研究：可行路線、授權、API 依賴、功能差距、工作量與維護成本、推薦 | DONE（`6b0c606c`，D1146） |
| T1202 | PoC（路線 C）：移植 `git.ts` 的 status / add / reset / commit，Git 面板 stage / unstage / commit，本機與 headless 共用 | DONE（`5aa734d9`，D1157；經 T1207 進 main `44d579e9`，D1162；WSL 遠端與安裝版驗收 T1208 等 pre.8） |
| T1208 | 安裝版 `0.8.5-pre.8` 自動化驗收：WSL 遠端 Git 面板 stage → unstage → commit → amend（＋BUG-291） | DONE（`ct/T1208` `bea1556d`，D1166）：A 全 PASS |
| T1209 | 研究：fetch / pull / push 與認證（credential helper / SSH agent / askpass、資安） | DONE（`a97ab0d2`，D1173）：推薦第一階段「不需輸入」的 fetch / pull / push＋「拒絕回答」askpass＋錯誤說明（1.5～2.5 人週）；第二階段 BAT 內輸入密碼預設不做 |
| T1210 | 研究：逐段 / 逐行 stage 與 diff 檢視元件選型 | DONE（`54492e63`，D1170）：推薦 host 端重建 blob＋自製 diff、不新增相依；U-310：A 等 T1209 一起排序（D1172） |
| T1211 | 小修：衝突檔標示＋「在 VS Code 開啟」 | DONE（`ct/T1211` `b7d15622`，D1168；U-309：A 進 main `479eeb77`，D1171） |
| T1212 | 實作：fetch / pull / push 第一階段（不需輸入、拒絕回答 askpass、錯誤說明＋「在終端機開啟」、進度 / 逾時 / 取消、GPG A＋B） | DONE（`ct/T1212` `4398cb04`，D1175；U-312：A 進 main `aecd84d1`，D1176） |
| T1213 | 實作：逐段 stage / unstage P1（方案 C、兩份 diff、hunk 按鈕；rename 部分 unstage、未追蹤檔部分 stage 只能整檔） | DONE（`ct/T1213` `7ceb38f8`，D1177，API USD 6.86；U-313：A 進 main `5bf61ff1`，隨 `0.8.5-pre.9` 發佈，D1178）；後續 P2 逐行＋未追蹤檔部分 stage＋rename 部分 unstage |
| T1214 | 實作：提交按鈕左邊「AI 產生訊息」（staged diff、訂閱、Haiku、跟 repo 風格、填入不送出、遠端也支援） | DONE（`ct/T1214` `43c8f1af`，D1182，API USD 6.44；U-319：A 進 main `60343f7e`，D1183） |
| T1215 | 驗收：`0.8.5-pre.9` 安裝版 Git 面板（本機＋WSL；SSH 略過、Docker 不適用） | DONE（`ct/T1215` `8094bb58`，D1184）：兩次全 PASS；觀察 → BUG-292；spec 經合併工單 T1216（API USD 1.35）進 main `711b28bc`（D1186） |
| T1219 | 實作：逐行 stage / unstage P2＋未追蹤檔部分 stage＋rename 部分 unstage | DONE（`ct/T1219` `3d6f80ce`，D1192，API USD 5.75）：新 channel `git:stage-lines`；T1220 進 main 後經合併工單（模式 ②）合併 |
| T1220 | BUG-292：Linux 上 git 子程序 locale 改 `C.UTF-8` | DONE（`ct/T1220` `f9f5fce1`，D1190，API USD 2.43）：`ct-merge/T1220` 待 ff（U-321） |

後續選項（不開單）：BAT 內輸入密碼 / passphrase 的 askpass（T1209 報告第二階段，1.5～3 人週）——使用者明確提出「不想切到終端機輸入密碼」時再開單並做資安審查；🔴 主機金鑰確認一律不經 BAT。

## T1199 結論（2027-01-02）

報告：[`research/T1199-vscode-git-extension-reuse.md`](research/T1199-vscode-git-extension-reuse.md)

- **直接用（A / B）不划算**：模組用到 121 個 `vscode` 符號與 34 個 proposed API，變更清單、提交框、diff / merge 編輯器都由 workbench 畫；相容層的 git 套件已停更；嵌入 code-server 安裝檔多約 100～180 MB。
- **移植只搬 `git.ts` 划算（C）**：3,670 行、只用 7 個 `vscode` 符號、近 12 個月只改 33 次；其餘 67% 綁 UI 要重寫。
- **授權沒有阻礙**：Code - OSS 與 `extensions/git` 都是 MIT；要保留版權聲明、拿掉遙測、不用 Microsoft 發行的 VS Code Server 執行檔。
- **推薦**：短期維持現狀（E）；要在 BAT 補寫入型 git 功能時走 C。PoC（stage / unstage / commit）約 1～2 人週。
- 下一步交使用者決定（U-299）→ U-299：C（D1148）：現在開 PoC T1202。PoC 之後再決定 askpass（fetch / pull / push）、逐段 stage（要不要引入 diff 元件）與衝突處理。
- 2027-01-02 16:30：PoC 隨 `0.8.5-pre.8` 發佈（D1164），安裝版 WSL 遠端驗收 T1208 PASS（D1166）→ 下一步交使用者（U-308）。
