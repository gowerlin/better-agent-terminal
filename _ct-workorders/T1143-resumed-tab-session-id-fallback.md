---
schema_version: 1
schema_kind: workorder
id: T1143
title: "BUG-282：一鍵恢復的 claude 分頁先記恢復用的 session id，沒回報 SessionStart 時關機紀錄也有 session"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-18T10:07:19+08:00"
started_at: "2026-12-18T10:07:42+08:00"
updated_at: "2026-12-18T10:07:42+08:00"
depends_on: []
related:
  - "BUG-282；T1138 回報區〈調查結論〉2「BUG-271 剩餘缺口」、〈改善計畫〉3；U-227：D（D945）"
  - "BUG-271 / T1089（`collectEndedTerminals`、`ClaudeSessionPersistence.endRecordEntries`）；T0766（被中斷的 agent 分頁、`claudeResumeArgs`）"
affects_files:
  - electron/claude-session-name-record.ts
  - electron/main.ts
  - electron/terminal-command-handlers.ts
  - electron/interrupted-agents.ts
  - electron/__tests__/**
  - docs/agent-guide/terminal-server-recovery.md
  - docs/agent-guide/upgrade-interruption.md
  - _ct-workorders/T1143-resumed-tab-session-id-fallback.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 SessionStart 回報的 id 永遠優先：暫定值只在還沒收到 SessionStart 時用；收到就覆蓋。暫定值只來自主行程自己的資料（被中斷清單或恢復請求對應的那一筆），不接受 renderer / helper 傳來的 session id。"
  - "🔴 不改：恢復流程本身（不自動 resume、不附 prompt、`--resume=<id>` 形式）、recovery 步驟與判死條件、BUG-271 的補回邏輯；`agentStarted` / `--wait-started` 的判斷不因暫定值改變（暫定值不是「已啟動」）。"
  - "🔴 日誌只記 session id 前 8 碼。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄（寫 `<使用者資料夾>`）。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1143 — 一鍵恢復的分頁先記 session id（BUG-282）

## 背景

BUG-282：從「被中斷的 agent 分頁」一鍵恢復的 claude 分頁，恢復當下 BAT 知道 session id，但 tracker 只在收到 SessionStart hook 時記 id。2026-12-11 有 2 個恢復的 Worker 到關機前都沒回報 SessionStart，結束紀錄（BUG-271 / T1089 的 `collectEndedTerminals`）補不回來，下次啟動列成 `session=unknown`。

## 任務

1. 先查兩條恢復路徑（使用者分頁經 renderer `startClaudeCliPty` 的 resume、其他分頁經 main `terminal:resume-interrupted-agent` → `createAgentPromptCommandBuilder` 的 `resume`）各自在哪裡知道 session id，回報區列 `檔案:行`。
2. 恢復時把該 session id 記成分頁的暫定值（`ClaudeSessionPersistence` 或同層的唯一位置），結束紀錄 / 被中斷清單在沒有 SessionStart id 時用它；收到 SessionStart 就覆蓋。
3. 可選：恢復後 N 秒（建議 60 s）內沒有 SessionStart，記一行 `launch-suspect … resumed without session-start`（只記前 8 碼），方便下次清查判斷 claude 有沒有真的啟動。
4. 測試：恢復後沒有 SessionStart → 結束紀錄帶暫定 id；有 SessionStart → 用回報的 id；非恢復的分頁行為不變。
5. docs：`terminal-server-recovery.md`「被中斷的 agent 分頁」或 `upgrade-interruption.md` 關機一節補一句。
6. commit 到 `ct/T1143`。

## 驗證

- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build` 成功；新測試＋ interrupted-agents / session-end / claude-session 既有測試全過。
- 實機做不到（需要 Windows 關機）就以單元測試涵蓋並寫明；驗收交下一次週清查看日誌。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`；結束後沒有殘留程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯
