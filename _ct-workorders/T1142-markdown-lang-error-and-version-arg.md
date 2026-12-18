---
schema_version: 1
schema_kind: workorder
id: T1142
title: "小修兩項：Markdown 預覽遇到沒註冊的程式語言不再記成 ERROR；第二實例帶 `--version` 等資訊參數時不在執行中的 BAT 開新視窗"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:07:39+08:00"
updated_at: "2026-12-18T10:07:39+08:00"
depends_on: []
related:
  - "T1138 回報區〈改善計畫〉1、2；U-227：C（D945）"
  - "T0825 / BUG-210（第二個實例在 whenReady 開頭 return）、T0823（`--installer-quit-request` 經 `second-instance`）"
affects_files:
  - src/components/FileTreeMarkdown.tsx
  - src/components/PathLinker.tsx
  - electron/main.ts
  - electron/__tests__/**
  - src/components/__tests__/**
  - docs/agent-guide/logging.md
  - _ct-workorders/T1142-markdown-lang-error-and-version-arg.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 (1) 畫面不變：已註冊語言照舊上色；沒註冊的語言照舊顯示純文字（逸出後）。只是不再呼叫會 `console.error` 的路徑。可補註冊 `powershell`、`dos`（別名 `batch` / `bat` / `cmd`）、`nginx`，`text` / `plaintext` 直接當純文字；新增語言不得造成 bundle 明顯變大（回報區寫增加的大小）。"
  - "🔴 (2) `second-instance`：`--installer-quit-request` / `--uninstall-quit-request` 的行為逐字不變（T0823 / T0860）；第二實例在 whenReady 開頭 return 的規則不變（`second-instance-startup.test.ts`）。只在 argv 含 `--version` / `-v` / `--help` / `-h` 這類資訊參數時不開視窗、不聚焦，記一行（只記旗標名，不記其他 argv）。其他參數照舊開 / 聚焦視窗。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1142 — Markdown 未註冊語言與 `--version` 第二實例（小修）

## 背景

T1138 週清查發現兩個不影響功能的小問題：

1. `src/components/FileTreeMarkdown.tsx`（約第 33～40 行）對 Markdown 預覽的程式碼區塊呼叫 `hljs.highlight(text, { language })`，語言沒在 `PathLinker.tsx` 註冊時 highlight.js 先 `console.error` 再丟例外，程式 catch 後顯示純文字——畫面正常，但 preload 把 renderer 的 `console.error` 轉成 `[ERROR]` 寫進日誌，一週 53 行（`powershell` 27、`batch` 15、`nginx` 10、`text` 1），讓清查誤判。
2. 執行 `BetterAgentTerminal.exe --version` 會因 single-instance lock 把參數交給執行中的 BAT，BAT 在 `second-instance`（`electron/main.ts` 約第 2690 行）開了新視窗；一週 2 次。

## 任務

1. (1) 先 `hljs.getLanguage(lang)`，沒有就直接當純文字（不呼叫 `highlight`）；照 memory_overrides 補註冊常見語言。測試：未註冊語言不呼叫 `console.error`、輸出是逸出後的純文字；已註冊語言照舊上色。
2. (2) 照 memory_overrides 處理資訊參數。測試：`--version` 不開視窗、installer-quit 請求照舊、一般第二實例照舊開 / 聚焦。
3. docs：`docs/agent-guide/logging.md` 若有第二實例日誌的說明，補一句資訊參數；沒有就不改，回報區說明。
4. commit 到 `ct/T1142`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋ `second-instance-startup.test.ts`、installer-quit 相關測試、Markdown 預覽既有測試全過。
- 實機（隔離實例 `--runtime=e2e-*`，不碰使用者正在用的 BAT）：預覽含 ` ```powershell ` / ` ```nginx ` / ` ```foo ` 區塊的 Markdown，debug 日誌沒有 `Could not find the language`；對隔離實例執行 `--version` 不開新視窗。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯
