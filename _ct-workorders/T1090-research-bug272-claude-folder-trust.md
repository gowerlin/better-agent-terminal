---
schema_version: 1
schema_kind: workorder
id: T1090
title: "研究：BUG-272 claude Worker 派到新資料夾停在信任提示——claude CLI 有沒有只對該次 cwd 生效的信任方式（唯讀）"
type: research
status: PENDING
repo: better-agent-terminal
project: maintenance
priority: P3
sizing: S
created_at: "2026-12-10T19:53:54+08:00"
updated_at: "2026-12-10T19:53:54+08:00"
depends_on: []
related:
  - "BUG-272；T1087 回報區〈調查結論〉5 的 `launch-unconfirmed` 列與〈改善計畫〉4；U-175：B（D808）"
  - "對照：codex 派工信任 `src/lib/codex-dispatch-trust.ts`（T1038 / BUG-257，只信任該次 cwd、inline table）；agy 派工信任 `buildAgyPromptCommand`（T1037 / BUG-256，`--settings` 只放命令列）；CLAUDE.md「Worker 啟動確認（T0600，D154）」「BAT MCP shim」「BAT hooks 狀態」各節（claude 已用 `--settings=<file>` 注入 hooks、`--mcp-config=`）"
affects_files:
  - _ct-workorders/T1090-research-bug272-claude-folder-trust.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：只能寫本工單檔（`git commit --only _ct-workorders/T1090-research-bug272-claude-folder-trust.md`）。不改產品程式、不改 BUG-272 與任何 `_ct-workorders/_*` 檔。不切分支、不 push。"
  - "🔴 不改使用者的 claude 設定：不寫 `~/.claude.json`、`<使用者資料夾>/.claude/` 下任何檔、不改專案 `.claude/settings*.json`。實測只在暫存目錄、以暫時的 `CLAUDE_CONFIG_DIR`（指向暫存目錄）啟動 claude，不送 prompt、不開 turn，看完提示就 Ctrl+C；結束後刪除暫存目錄。不得用使用者正在用的 BAT 或其中的分頁實測。"
  - "🔴 隱私（公開 repo，D176）：不貼權杖、env 值、家目錄（寫 `<使用者資料夾>`）、真名。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1090 — 研究：claude Worker 的資料夾信任

## 研究目標

BAT 派 claude Worker 到 claude 沒信任過的資料夾時，claude 停在「信任這個資料夾？」提示（BUG-272）。codex、agy 派工已以「只對該次 cwd 生效」的方式自動信任；要決定 claude 能不能比照。

要回答：

1. claude CLI（BAT 內嵌版號與目前系統版各記一次）的資料夾信任存在哪裡（例：`~/.claude.json` 的 `projects.<path>.hasTrustDialogAccepted` 或其他）、何時出現提示、哪些啟動方式會跳過（`-p` / `--print`、`--dangerously-skip-permissions`、`--settings`、環境變數、managed settings 等）。以 `claude --help`、內嵌 CLI 的說明、官方文件與暫存目錄實測為依據。
2. 有沒有**只對該次 spawn cwd 生效、不寫使用者設定檔、不擴大權限**的方式；若只有「寫入 `~/.claude.json`」一種，評估風險（並行寫入、格式變動、使用者設定被改）。
3. 與 BAT 現有 claude 注入的相容性：`--settings=<dataDir>/bat-mcp/claude-settings.json`（只有 hooks）能不能帶信任設定、會不會影響 BAT hooks 的判定（`hooksStatus`）。
4. 建議：(a) 可安全自動信任 → 修法（位置、條件：只限 helper / 面板派工、使用者自訂參數已含相關設定時不加、resume 不加）與測試；(b) 不能 → 替代方案（例：`--wait-started` 回 `LAUNCH_UNCONFIRMED` 時在 stderr 或查詢回傳裡提示「可能停在信任提示」、文件說明）。

## 研究指引

- 先讀 codex / agy 的派工信任實作與 CLAUDE.md 對應節，比照其約束。
- 回報區：〈claude 的信任機制〉〈實測〉〈可行方案與風險〉〈建議〉。

---
