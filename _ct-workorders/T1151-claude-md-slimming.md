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
tower_question: open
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
   - （Q-1 答 B 後修訂）改前每段 🔴 規則句（從 🔴 到該句結束）改後在 CLAUDE.md 逐字找得到；改前每個含 🔴 的整行原文，改後在 CLAUDE.md 或對應 `docs/agent-guide/*.md` 逐字找得到（列出比對方法、數量、例外清單，應為 0）；
   - 改前 CLAUDE.md 出現的 `docs/agent-guide/*.md` 連結改後都還在、且檔案存在；
   - 讀 CLAUDE.md 的測試全過。
5. commit 到 `ct/T1151`。

## 驗證

- `npm run test:unit` 全過（至少讀 CLAUDE.md 的測試全過，跑全套更好）；文件改動不需 typecheck / build，但若跑了請一併列出。
- 回報區寫 `base_sha` / `validated_sha` / `head_sha`、改前改後字元數、上列自我檢查結果。

---

## 回報區

### 待塔台決策

#### Q-1：含 🔴 的行要「整行逐字保留」，還是只保留 🔴 規則那一句？

- **提問時間**：2026-12-20T14:23:16+08:00
- **量測**（Python `len`，code points）：CLAUDE.md 共 126,231 字元；含 🔴 的行 203 行、合計 75,644 字元；不含 🔴 的行合計約 50,587 字元（其中標題、空行、docs 連結行、唯一實作位置都要保留）。
- **問題**：任務第 4 點寫「改前所有含 🔴 的行，改後在 CLAUDE.md 都還在（逐字比對）」。若照字面整行不動，只能從不含 🔴 的 5 萬字裡砍掉 2.6 萬字，幾乎每節的非 🔴 行都要砍到只剩唯一實作與連結，估計勉強落在 100k 上下、可能達不到；而且很多 🔴 行本身就是一長串細節（例：Antigravity P2、升級結束終端 holder 版、待辦分頁 T1021 等），整行留著違背「每節 3～12 行」。
- **選項**：
  - A：嚴格整行逐字保留所有 🔴 行，只改不含 🔴 的行；達不到 100k 就停在可達的最小值、回報 PARTIAL 與差距。
  - B：🔴 行可以改寫，但每一段 🔴 規則原文（從 🔴 到該句結束：`；`、`。`、閉括號或行尾）在 CLAUDE.md 逐字保留；同一行裡不屬於 🔴 句的細節可搬到 docs。自我檢查改成「改前每段 🔴 句在改後 CLAUDE.md 都能逐字找到」，並另列改前 🔴 行的整行原文是否都在 docs 檔裡（確保沒遺失）。
  - C：先照 A 做；A 達不到 100k 時，才對最長的幾條 🔴 行套用 B，回報裡列出套用 B 的行。
  - 其他
- **Worker 建議**：C。理由：優先守住工單寫明的整行比對；只有在數字上做不到時才放寬，且放寬的行逐條列出、整行原文搬進 docs，規則不會遺失。
- **影響**：決定可刪的範圍與第 4 點自我檢查的比對方法。
- **阻塞**：是（第 2 步開始動 CLAUDE.md 前需要知道）。
