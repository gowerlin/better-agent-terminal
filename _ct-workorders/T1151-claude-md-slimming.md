---
schema_version: 1
schema_kind: workorder
id: T1151
title: "CLAUDE.md 瘦身到 ≤ 100k 字元（T0595 目標）：細節移到 docs/agent-guide，保留所有必守規則與唯一實作位置"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
isolation: worktree
created_at: "2026-12-20T14:20:14+08:00"
started_at: "2026-12-20T14:22:32+08:00"
updated_at: "2026-12-20T14:22:32+08:00"
depends_on: [T1149]
related:
  - "T0595（CLAUDE.md 撰寫規則）；T1147 回報〈遭遇問題〉：合併後約 125k 字元；D978；使用者 2026-12-20「後續候選，可開單」（D982）"
affects_files:
  - CLAUDE.md
  - docs/agent-guide/**
  - _ct-workorders/T1151-claude-md-slimming.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴 T1149：本單在 `ct-merge/T1147` ff 進 `main` 之後才派（base 含合併後的 PLAN-078 小節）。"
  - "🔴 只改文件：`CLAUDE.md` 與 `docs/agent-guide/**`；不改程式、測試、設定。"
  - "🔴 不得遺失規則：每一條 🔴 必守規則在 CLAUDE.md 保留原文（T0595：必守規則在本檔與 docs 檔各留一份；搬細節時 docs 檔也要有該規則原文）；每節的「唯一實作位置（檔案 / 函式名）」與 docs 連結保留。`##` 標題一律不改名、不刪、不調順序（工單與 `_ct-workorders/_local-rules.md` 以標題引用）。"
  - "🔴 可搬走的只有：背景、歷史原因、實測數據、日誌格式、參數表、已知限制、驗證清單、工單 / BUG / 決策編號的沿革說明等細節；搬到該節既有的 `docs/agent-guide/<主題>.md`（沒有就新建並加進 `docs/agent-guide/README.md` 索引）。docs 檔已有相同內容就只刪 CLAUDE.md 那份。"
  - "🔴 有測試讀 CLAUDE.md 內容（例：`electron/__tests__/bat-mcp-launch.test.ts`、`notify-hold-*`、`pty-manager-heartbeat-recovery.test.ts`、`terminal-server-protocol-v1.test.ts`、`src/lib/__tests__/ct-config-edit.test.ts`、`inbox-file-refs.test.ts` 等，以 `grep -rl CLAUDE.md` 全部找出）：改前先列出它們斷言的字串，改後這些測試必須全過；不得為了通過而改測試。"
  - "🔴 公開 repo（D176）：回報區與 commit 不寫家目錄。不 push、不發版。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1151 — CLAUDE.md 瘦身（T0595 目標 ≤ 100k 字元）

## 背景

CLAUDE.md 每個 session 都會載入。T0595 規定上限 150k 字元、目標 ≤ 100k；PLAN-078 合併後約 125k 字元（UTF-8 約 186 KB）。各節多處把契約細節、實測、沿革寫在 CLAUDE.md，違反「每節 3～12 行、細節寫進 docs」的撰寫規則。

## 任務

1. 量測現況：總字元數（JS `length` 或 Python `len`，說明用哪個）、每個 `##` 節的字元數與行數，列出最大的 15 節。
2. 從最大的節開始，依 memory_overrides 把細節搬到對應 docs 檔，直到總字元數 ≤ 100,000；每節以 3～12 行為原則，必守規則原文全部保留。
3. 對照表：每個動到的節，原字元數 → 新字元數、搬到哪個 docs 檔哪一節。
4. 自我檢查：
   - 改前改後 `##` 標題清單完全相同（逐行 diff）；
   - 改前所有含 🔴 的行，改後在 CLAUDE.md 都還在（逐字比對，列出比對方法與結果）；
   - 改前 CLAUDE.md 出現的 `docs/agent-guide/*.md` 連結改後都還在、且檔案存在；
   - 讀 CLAUDE.md 的測試全過。
5. commit 到 `ct/T1151`。

## 驗證

- `npm run test:unit` 全過（至少讀 CLAUDE.md 的測試全過，跑全套更好）；文件改動不需 typecheck / build，但若跑了請一併列出。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`、改前改後字元數、上列自我檢查結果。

---

## 回報區

（Worker 填寫）
