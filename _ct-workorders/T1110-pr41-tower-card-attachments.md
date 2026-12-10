---
schema_version: 1
schema_kind: workorder
id: T1110
title: "參考 PR #41 自行實作 ③：塔台訊息卡 📎 附件徽章與「僅含檔案」篩選、收合預覽去 Markdown 格式（可見參考優先）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-10T23:08:01+08:00"
started_at: "2026-12-10T23:36:53+08:00"
updated_at: "2026-12-10T23:36:53+08:00"
depends_on:
  - T1108
  - T1109
related:
  - "T1106 評估（D851）功能塊 ③、建議表第 ③ 列（headPathRefs 與加亮行共用 `INBOX_FILE_REF_MAX` = 40）"
  - "參考：PR #41 head `69c7b1cf` 的 `src/components/inbox/TowerCardsSection.tsx`、`src/lib/tower-card-view.ts`、`src/styles/inbox.css`"
  - "不變式：CLAUDE.md「塔台回合訊息卡」（內容只以文字節點顯示、未讀數不進標題）、T0934（只查顯示出來的行）"
affects_files:
  - src/components/inbox/TowerCardsSection.tsx
  - src/lib/tower-card-view.ts
  - src/lib/inbox-file-refs.ts
  - src/styles/inbox.css
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/lib/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/tower-inbox.md
  - _ct-workorders/T1110-pr41-tower-card-attachments.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 從 T1108 / T1109 合併後的 `main` 開工（塔台合併後才派）。commit 訊息註明參考 PR #41。"
  - "🔴 可見的加亮行 / 展開內文的參考優先排入 `INBOX_FILE_REF_MAX`，收合卡片 head 路徑（📎 計數用）排在後面，不得擠掉原本會連結的行；📎 只算工作區內、不在 `_ct-workorders/` 的路徑參考。卡片內容仍只以文字節點顯示；收合摘要在 toggle `<button>` 內維持純文字（去 `**` 與 `[說明](路徑)` 語法只改字串）。"
  - "🔴 改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。不 push、不留言 PR。yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1110 — 塔台訊息卡 📎 附件

## 背景

「💬 塔台訊息」最多 30 則，要找帶附檔的那則不容易。PR #41 在收合列加 `📎 N`，並有「📎 僅含檔案 (N)」篩選，開啟後在收合列下方列出可點的檔案 chip；收合預覽去掉 `**粗體**` 與 Markdown 連結語法。T1106 評估：採用（小改），PR 把 head 路徑和加亮行放在同一個 40 個上限裡交錯排入，可能擠掉原本會連結的行。

## 任務

1. `📎 N` 徽章、「僅含檔案」篩選與檔案 chip（chip 點了經既有 `openFileInFilesTab`）。
2. 參考數上限：可見參考優先、head 路徑後補；超過上限時 📎 計數以實際確認存在的為準（寫明規則）。
3. 收合預覽去格式（`tower-card-view.ts`）。
4. 測試：上限情境（多張卡片 + 長加亮行）不擠掉可見連結；篩選開關；未讀數不受影響。文件：`docs/agent-guide/tower-inbox.md`〈回合訊息卡：UI 與面板塔台〉補一段，T0934「只查顯示出來的行」的說明同步修正。

## 驗收

- typecheck = 0、`test:unit` 全過、`vite build` OK；回報區〈相關通過案例〉含 T0934 / T1108 的連結測試。

---

## 回報區

> 由 Worker 填寫。
