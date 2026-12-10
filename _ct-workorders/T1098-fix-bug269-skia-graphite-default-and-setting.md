---
schema_version: 1
schema_kind: workorder
id: T1098
title: "修 BUG-269：macOS 預設不再停用 Skia Graphite，保留 `BAT_SKIA_GRAPHITE=0` 反向逃生口，並在設定頁加開關（重開 BAT 生效）"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P1
sizing: M
isolation: worktree
created_at: "2026-12-10T20:10:48+08:00"
started_at: "2026-12-10T20:14:31+08:00"
updated_at: "2026-12-10T20:14:31+08:00"
depends_on: []
related:
  - "BUG-269；issue #39（回報者同機開 / 關對照）；T1093 回報區〈issue #39〉5（處置建議、要改的檔、風險與緩解）——動工前先讀；U-180：C（D821）：改預設＋設定頁開關都做"
  - "CLAUDE.md「Logging」節 T0669（BUG-164）：macOS 預設 `--disable-skia-graphite`（`decideSkiaGraphite`），🔴 不得改成第二個 `disable-features`；「單一 userData 目錄（BUG-119）」：🔴 `app-paths-bootstrap` 必須是 `main.ts` 第一個 import 且只 import 白名單模組，任何模組不得在 import 期呼叫 `app.getPath('userData')`；`electron/gpu-status-log.ts`、`electron/__tests__/skia-graphite-switch.test.ts`、`electron/__tests__/app-paths-bootstrap-order.test.ts`"
affects_files:
  - electron/gpu-status-log.ts
  - electron/main.ts
  - electron/app-paths-bootstrap.ts
  - electron/__tests__/
  - src/types/
  - src/stores/settings-store.ts
  - src/components/
  - src/locales/
  - docs/agent-guide/logging.md
  - CLAUDE.md
  - _ct-workorders/T1098-fix-bug269-skia-graphite-default-and-setting.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 決定順序（只有 macOS；Windows / Linux 永不加 switch，行為與日誌不變）：① 環境變數 `BAT_SKIA_GRAPHITE`：`0` → 停用、`1` → 不停用（env 優先，方便除錯）；② 設定值（預設 = 不停用）；③ 讀不到設定 → 不停用。停用時仍只 `app.commandLine.appendSwitch('disable-skia-graphite')`，🔴 不得改成第二個 `disable-features`。`[gpu] skia graphite: …` 日誌寫明來源（env / setting / default）。"
  - "🔴 設定開關：Settings 的進階（或外觀 / GPU 相關處）加「停用 Skia Graphite（macOS，重開 BAT 生效）」，只在 macOS 顯示，預設關；說明文字寫明何時要開（GPU 程序當機時）。switch 必須在 app ready 之前 append，所以啟動時要**同步**讀到這個值——🔴 不得違反 BUG-119 規則（`app-paths-bootstrap` import 白名單、不在 import 期取 userData）：做法自選並在回報區說明理由（例：在 `app-paths-bootstrap` 設好 userData 之後、以白名單內允許的方式同步讀 `settings.json` 的單一鍵；或 Settings 存檔時另寫一個只含這個鍵的小檔）。若找不到合規做法，停下以 Questions For Tower 問塔台，不要放寬白名單測試。`settings.json` 由 renderer 整份 `save()`（Detached workspace 節），新鍵要走既有 settings 型別與預設值。"
  - "🔴 測試：`skia-graphite-switch.test.ts` 改成新行為（darwin 預設不停用、env `0` / `1`、設定開 / 關、env 優先、讀不到設定、win32 / linux 永不加），既有 `main.ts` source guard 與「只有一個 `disable-features`」guard 維持；`app-paths-bootstrap-order.test.ts` 照過不放寬（若加檔進白名單須有充分理由並問塔台）。"
  - "🔴 文件：`logging.md` 的 `[gpu]` 判讀與 T0669 段、CLAUDE.md「Logging」節 T0669 那句改成新預設、env、設定開關（保留「不得改成第二個 `disable-features`」）；`main.ts` 的 T0669 註解同步。BUG-164 的背景保留為歷史。"
  - "🔴 改 `electron/**` → `npm run typecheck:electron` = 0；改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0；worktree 內先 `npm ci`。沒有 macOS 實機：回報區列出給回報者的驗收步驟（`[gpu]` 行、`gpu_compositing=enabled`、GPU 程序閒置 CPU、開關切換後重開的結果）。"
  - "🔴 撞檔：同時派出的 T1099（PR #36）也改 `electron/main.ts`（選單）；T1088 / T1097 改 locales 與 CLAUDE.md 其他節。只改必要行，回報區列出可能衝突的檔。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台。commit 到 `ct/T1098`，不 push、不合併。"
---

# T1098 — 修 BUG-269：Skia Graphite 改預設＋設定頁開關

## 背景

T0669（BUG-164）為避開 Electron 41 的 Graphite CHECK 當機，macOS 預設加 `--disable-skia-graphite`。issue #39 回報者在 Electron 45（Chromium 156）同機對照：預設時 GPU 合成整個退回軟體繪圖、GPU 程序閒置 76～100% CPU；`BAT_SKIA_GRAPHITE=1` 時 GPU 合成正常、平均約 7.5%，約 7 小時內沒有 GPU 崩潰。使用者決定（U-180：C）：改預設，且設定頁也加開關。

## 任務

1. `decideSkiaGraphite` 依 `memory_overrides` 第 1 點的順序決定；日誌寫明來源。
2. 設定頁開關（macOS 才顯示、預設關、重開生效），啟動時合規地同步讀到（第 2 點）。
3. 測試、文件（第 3、4 點）。

## 驗收

- typecheck 0 / 0；`npm run test:unit` 全過（記數量）；`npx vite build` exit 0。
- 回報區：讀設定的做法與理由、給回報者的 macOS 驗收步驟、可能衝突的檔。

---
