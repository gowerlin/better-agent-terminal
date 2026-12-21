---
schema_version: 1
schema_kind: workorder
id: T1169
title: "發 `v0.8.4` 正式版：更版重點草稿＋CHANGELOG / release-note / README / package.json 版號＋API 額度 Worker 已知限制補 P4 實測"
type: docs
status: PENDING
repo: better-agent-terminal
priority: P1
sizing: S
created_at: "2026-12-21T13:15:15+0800"
depends_on: []
related:
  - "D1053（使用者「若整合測試無誤 BAT 發 v0.8.4 正式版」）；整合測試 `tests.yml` run `50733747206`（`main` `2d233193`，塔台在等）；測試通過後塔台在 `2d233193` 打 `v0.8.4` tag 觸發 `release.yml`"
  - "格式範本：`v0.8.3` 的 GitHub Release body（`gh release view v0.8.3 -R gowerlin/better-agent-terminal --json body`）、CHANGELOG `## [0.8.3]` 段、`_ct-workorders/T1135-release-docs-v083.md`（上一次正式版的同類工單）；規則 `_ct-workorders/_local-rules.md`〈更版重點（Release notes）必寫〉〈發佈後同步 repo 文件〉"
  - "本版 = `0.8.4-pre.1`～`0.8.4-pre.6` 的正式版；`pre.6` 之後沒有產品程式變更（只有文件），所以沒有〈本版新增〉段。版本線內容以 CHANGELOG `[0.8.4-pre.1]`～`[0.8.4-pre.6]` 與各 GitHub Release body 為準"
  - "PLAN-079（API 額度 Worker）真 key 驗收：CT P4 全 PASS（CT D1277）＋BAT 端 T1168 DONE（D1052）；實測數字見 T1168 回報區與 D1051 / D1052（決策日誌）"
affects_files:
  - CHANGELOG.md
  - release-note.md
  - README.md
  - package.json
  - package-lock.json
  - docs/agent-guide/api-credit-mode.md
  - _ct-workorders/_release-notes-v0.8.4.md
  - _ct-workorders/T1169-release-docs-v084.md
renew_count: 0
credit: api
api_max_budget_usd: 8
worker_question_timeout: 0
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只寫文件與版號：不改產品程式、不 push、不建 tag、不呼叫 `gh release create/edit`（GitHub Release 由塔台在 CI 綠後以你的草稿 `gh release edit --notes-file`）。所有 `gh` 指令帶 `-R gowerlin/better-agent-terminal`，只用唯讀指令。"
  - "🔴 公開 repo 去識別（D176，`_local-rules.md`〈公開 repo 去識別化〉）：客戶 / 外部專案 / 測試者用代稱，家目錄寫 `<使用者資料夾>`；不寫真名、不寫 API key 任何片段。"
  - "🔴 更版重點寫給使用者看：繁體中文、以使用者看得到的行為描述、附 BUG / PLAN / T 編號，不寫內部實作細節；本版線有 codex 相關變更才寫〈歡迎協助測試〉（`_local-rules.md` D153 條件），沒有就不寫。結尾 `macOS 仍只提供 Apple Silicon（arm64）版。` 與 `**Full Changelog**: https://github.com/gowerlin/better-agent-terminal/compare/v0.8.3...v0.8.4`。"
  - "🔴 不另外執行 `claude -p`、`bat-batch` 或任何讀取 / 印出 key 的指令（本單本身可能以 API 額度 Worker 執行，那是 BAT 包裝程式的事，不在你的指令範圍）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1169 — `v0.8.4` 正式版的更版重點與 repo 文件

## 元資料

- **工單編號**：T1169
- **類型**：docs
- **狀態**：PENDING
- **優先級**：P1
- **建立時間**：2026-12-21 13:15 (UTC+8)

## 背景

使用者指示：整合測試無誤就發 `v0.8.4` 正式版（D1053）。`main` `2d233193` 的產品程式與 `v0.8.4-pre.6` 相同（之後只有文件與塔台檔），`pre.6` 的 release CI 全綠。塔台正在 `main` 跑 `tests.yml`；通過後在 `2d233193` 打 `v0.8.4` tag 觸發 `release.yml`，CI 綠後用你寫的草稿改寫 GitHub Release body，再 push 你的文件 commit。

## 任務

1. **更版重點草稿**：寫到 `_ct-workorders/_release-notes-v0.8.4.md`（只放 body，不含 frontmatter），格式照 `v0.8.3`：
   - 第一行：「版號 0.8.4，接續 `v0.8.4-pre.6`。這是 `0.8.4` 預覽版線（`0.8.4-pre.1`–`0.8.4-pre.6`）的正式版。」＋一段本版重點（2～3 句）。`pre.6` 之後沒有新的使用者可見變更，寫一句即可，不另開〈本版新增〉段。
   - `## 0.8.4 版本線重點（`0.8.4-pre.1`–`0.8.4-pre.6`）`：`### 新增` / `### 修正` / `### 更新`，從 CHANGELOG `[0.8.4-pre.1]`～`[0.8.4-pre.6]` 濃縮（重要的使用者可見項目；同類合併；附編號）。重點預期有：CT 讀檔上限與決策頁分批（PLAN-077）、訂閱 / API 額度分流（PLAN-078：API key 加密保存、「終端（API 額度）」分頁、片段、工作區預設、Claude Agent 面板 API 模式、`bat-batch`、API 預整理工具）、API 額度 Worker（PLAN-079：Settings「自動判斷使用 API 額度」預設停用、預算與帳單日、剩餘估計），以及 BUG-282～285。
   - `## 已知事項`：從各預覽版與 `v0.8.3`〈已知事項〉挑仍成立的（已修掉的不寫）；必寫：
     - API 額度 Worker 需要 Control Tower 6.12.0（目前是預覽版 `6.12.0-pre.2`，正式版發佈前請以 CT Portal 為準）；開關預設停用。
     - `--max-budget-usd` 是軟上限：第一輪就可能超過（P4 實測一輪約 USD 0.28～0.81），建議每張預算至少 USD 1；剩餘額度是 BAT 自己記帳的估計，請以 Console 為準。
     - BUG-282 FIXED 待驗收（週清查看日誌）、BUG-269 FIXED 待外部測試者A macOS 驗收、BUG-273 OPEN（等卡頓資料）——以 `_bug-tracker.md` 目前狀態為準。
   - 結尾兩行（見 memory_overrides 第 3 點）。
2. **CHANGELOG.md**：在 `## [Unreleased]` 之後新增 `## [0.8.4] — <發佈日期>`（比照 `[0.8.3]` 的版本線摘要寫法）；`[Unreleased]` 有已發佈的項目就移入。發佈日期以 `gh release view v0.8.4 -R gowerlin/better-agent-terminal --json publishedAt` 為準；release 還沒建立時寫今天 `2026-12-21`，回報區註明。
3. **release-note.md**：最上面新增 `## v0.8.4（<發佈日期>）`，內容 = 草稿。
4. **README.md**：檢查功能、安裝、平台支援、版號範例；「與 BMad Control Tower 協作」章節的整合點表與版本對照表是否需要改（慣例：BAT 欄的 `>= 0.8.4-pre.N` 是實際開始支援的版號，正式版發佈後不改寫；CT 欄若寫的是 CT 預覽版號，CT 正式版發佈前維持原樣）。需要才改，不需要在回報寫「README 無需更新」與理由。
5. **`docs/agent-guide/api-credit-mode.md`**（PLAN-079 候選，D1052）：在 API 額度 Worker 節的已知限制補 P4 實測：① `--max-budget-usd` 是軟上限，第一輪（ct-exec 載入 skill 與 CLAUDE.md）就可能超過，實測一輪 USD 0.28～0.81，建議每張 ≥ USD 1；② BAT 派工時不檢查剩餘額度（契約 C-3 沒有這個原因），CT 讀 `bat_whoami` 到派工之間調低預算時該張照原上限跑完，下一張才依新的剩餘判斷；③ 工作區 / 全域環境變數不會進 helper 派的 API Worker，所以只在那裡設 `ANTHROPIC_AUTH_TOKEN` 不會讓 `--credit api` exit 14（T1168 B-10）；④「等 `apiCost` final 才關分頁」的延後路徑只有單元測試、實機沒觸發過。只補事實，不改規則、不改 CLAUDE.md。
6. `npm version --no-git-tag-version --allow-same-version 0.8.4`（同步 `package.json` 與 `package-lock.json`）。
7. 一個 commit：`docs: release notes for v0.8.4 (ct)`（含上述檔案與草稿檔、本工單）；不 push。

## 驗收

- 草稿檔存在、格式符合〈更版重點必寫〉；CHANGELOG / release-note 與草稿一致；`package.json` 版號 `0.8.4`。
- `api-credit-mode.md` 已知限制含上述四點，沒有改到規則條文。
- 去識別：對本次 commit 的新增行跑 `.private/` 的檢查樣式與金鑰樣式，0 命中。

---

## 回報區

（Worker 填寫）
