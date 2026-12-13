---
schema_version: 1
schema_kind: bug
id: BUG-281
title: "檔案頁籤切換檔案的瞬間，預覽沿用前一個檔案的狀態（例：從不能預覽的卡片切到 md 時閃一下卡片與舊檔大小）"
status: CLOSED
severity: low
reproducibility: "每次切換都會有一次 render 用舊狀態；肉眼可見程度依檔案大小與機器速度而定"
created_at: "2026-12-13T15:13:12+08:00"
updated_at: "2026-12-13T16:44:00+08:00"
closed_reason: "T1134 進 `main`（merge `b0bf7ce1`），隨 `v0.8.3` 正式版發佈；驗證：使用者安裝 `v0.8.3` 實機驗收通過（2026-12-13，D934）"
impact:
  - file-tree
links:
  discovered_in: "T1130 Worker 實機觀察（回報區〈觀察〉第 2 點）；使用者要求候選開單（2026-12-13，D929）"
  related: [T1134, T1130, T1109, T1095]
---
# BUG-281 — 切換檔案時預覽閃一下前一個檔案的狀態

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（短暫閃爍，effect 跑完就正常） |
| 可重現 | 每次切換 |
| **狀態** | 🚫 CLOSED（`v0.8.3` 使用者實機驗收通過，D934） |
| 回報者 | T1130 Worker 觀察 |

## 現象

T1130 實機：從 `setup.ps1`（T1109 不能預覽的卡片）切到一個長檔名 `.md`，選取當下第一次 render 仍是 T1109 卡片、顯示 `setup.ps1` 的大小（21 B），接著 effect 跑完才渲染 Markdown。

## 原因（Worker 推測）

`src/components/FileTree.tsx` 的 `FilePreview` 沒有以檔案路徑當 `key`，切檔後第一次 render 用的還是上一個檔的 state（`content` / `imageUrl` / `unsupported` / `fileSize` / `loading` …），要等 `useEffect` 依新 `filePath` 重新讀取後才更新。

## 修正方向

T1134：切檔時不顯示前一個檔的狀態（例 `key={pathKey}` 或依路徑重設 state），但 T1095「背景 fs-watch 重新整理同一個檔時保留畫面與捲動位置」的規則不得改變。
