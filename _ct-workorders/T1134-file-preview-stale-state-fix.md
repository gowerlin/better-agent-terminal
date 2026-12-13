---
schema_version: 1
schema_kind: workorder
id: T1134
title: "BUG-281：檔案頁籤切換檔案時，預覽不再沿用前一個檔案的狀態"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-13T15:13:12+08:00"
started_at: "2026-12-13T15:14:47+08:00"
updated_at: "2026-12-13T15:14:47+08:00"
depends_on: []
related:
  - "BUG-281"
  - "D929：使用者要求候選開單；D930：改發 `0.8.3` 正式版（取代 pre.7）"
  - "T1095（背景 fs-watch 重新整理保留畫面與捲動；`manualRefreshKey`）、T1109（不能預覽的卡片）、T1130（預覽標題列「↗ 以應用程式開啟」）"
affects_files:
  - src/components/FileTree.tsx
  - src/components/__tests__/file-tree-*.test.tsx
  - docs/agent-guide/terminal-links.md
  - _ct-workorders/T1134-file-preview-stale-state-fix.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 T1095 不回歸：背景 fs-watch 重新整理**同一個檔**時照舊保留顯示內容與捲動位置、讀取失敗保留上次內容；手動 ↻（`manualRefreshKey`）照舊。`file-tree-preview-scroll.test.tsx` 等既有測試不改斷言。"
  - "🔴 T1109 卡片、T1130 標題列按鈕、舊版橫幅（`OldVersionBanner`）、Markdown / Source 切換行為不變。"
  - "🔴 回報區與 commit 內的路徑：使用者家目錄一律寫 `<使用者資料夾>`（公開 repo，D176 / D918）。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1134 — 切換檔案時預覽不再沿用前一個檔案的狀態

## 背景

BUG-281：`FileTree.tsx` 的 `FilePreview` 沒有以檔案路徑當 `key`，切到另一個檔時第一次 render 仍用前一個檔的 state，例如從 T1109 卡片（`setup.ps1`，21 B）切到 md，先閃一下卡片與舊大小，effect 跑完才顯示 Markdown（T1130 實機觀察）。

## 任務

1. 讓切到**不同檔案**時，第一次 render 就不顯示前一個檔的內容 / 卡片 / 大小 / 錯誤（顯示載入中或空白皆可）。做法由你決定（例：`<FilePreview key={selectedFile.pathKey} …>`，或在 render 期依路徑重設 state）；選 `key` 時注意捲動容器 `previewBodyRef` 在 `FilePreview` 外面，確認捲動位置與 T1095 的保留規則的互動。
2. 同一個檔的背景重新整理、手動 ↻ 的行為不變（見 memory_overrides）。
3. 加測試：從卡片檔切到 md（或從 md A 切到 md B）時，切換後第一次 render 不含前一個檔的內容 / 卡片 / 大小；同檔背景重新整理照舊保留內容。
4. docs：若 `docs/agent-guide/` 有 T1095 預覽重新整理的說明（`grep -rn T1095 docs/agent-guide`），補一句切檔重設；沒有就不改 docs，回報區說明。
5. commit 到 `ct/T1134`。

## 驗證

- `npm run typecheck` = 0、`npx vite build` 成功；新測試＋ `file-tree-*.test.tsx` 全過。
- 實機（隔離實例 `--runtime=e2e-*` 或 dev，不碰使用者正在用的 BAT）：重現 T1130 的情境（卡片檔 → md），切換當下不再出現前一檔的卡片與大小；同檔被外部改寫時內容更新、捲動位置保留。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

（Worker 填寫）
