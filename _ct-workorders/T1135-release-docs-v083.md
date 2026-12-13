---
schema_version: 1
schema_kind: workorder
id: T1135
title: "發 `v0.8.3` 正式版：更版重點草稿＋CHANGELOG / release-note / README / package.json 版號"
type: docs
status: DONE
started_at: "2026-12-13T16:08:16+08:00"
updated_at: "2026-12-13T16:12:24+08:00"
completed_at: "2026-12-13T16:12:24+08:00"
session_ids:
  - "ffd1b5b0-c72d-43be-b400-ed6bdee87d29"
repo: better-agent-terminal
priority: P1
sizing: S
created_at: "2026-12-13T16:07:34+08:00"
depends_on: []
related:
  - "D930（改發 `0.8.3` 正式版）、D931（U-222：A）；release run `49085357350`（tag `v0.8.3` = `main` `092b6745`，塔台在等 CI）"
  - "格式範本：`v0.8.2` 的 GitHub Release body（`gh release view v0.8.2 -R gowerlin/better-agent-terminal --json body`）、CHANGELOG `## [0.8.2]` 段、`_ct-workorders/T1084-release-docs-v082.md`；規則 `_ct-workorders/_local-rules.md`〈更版重點（Release notes）必寫〉〈發佈後同步 repo 文件〉"
  - "本版新增（`0.8.3-pre.6` 之後，皆未經預覽版）：T1129 待辦分頁 ⏸ / 🙋「送出勾選」（勾選的題合成一則多行訊息送進塔台，塔台程式收不到多行時逐行送）；T1130 檔案頁籤預覽標題列「↗ 以應用程式開啟」；BUG-280（T1131）「在檔案管理員中開啟」改成開啟檔案總管並選取該檔、遠端視窗不顯示；BUG-281（T1134）切換檔案時預覽不再閃一下前一個檔；測試：T1133 新增送出勾選的實機 e2e spec（不必寫給使用者，可一句帶過）"
affects_files:
  - CHANGELOG.md
  - release-note.md
  - README.md
  - package.json
  - package-lock.json
  - _ct-workorders/_release-notes-v0.8.3.md
  - _ct-workorders/T1135-release-docs-v083.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只寫文件與版號：不改產品程式、不 push、不建 tag、不呼叫 `gh release create/edit`（GitHub Release 由塔台在 CI 綠後以你的草稿 `gh release edit --notes-file`）。所有 `gh` 指令帶 `-R gowerlin/better-agent-terminal`，只用唯讀指令。"
  - "🔴 公開 repo 去識別（D176，`_local-rules.md`〈公開 repo 去識別化〉）：客戶 / 外部專案 / 測試者用代稱，家目錄寫 `<使用者資料夾>`；不寫真名。"
  - "🔴 更版重點寫給使用者看：繁體中文、以使用者看得到的行為描述、附 BUG / PLAN / T 編號，不寫內部實作細節；本版沒有 codex 相關變更時不寫〈歡迎協助測試〉。結尾 `macOS 仍只提供 Apple Silicon（arm64）版。` 與 `**Full Changelog**: https://github.com/gowerlin/better-agent-terminal/compare/v0.8.2...v0.8.3`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1135 — `v0.8.3` 正式版的更版重點與 repo 文件

## 背景

使用者決定不發 `0.8.3-pre.7`，直接發 `0.8.3` 正式版（D930）。tag `v0.8.3` 已推送，`release.yml`（run `49085357350`）正在跑。塔台在 CI 綠後用你寫的草稿改寫 GitHub Release body，再 push 你的文件 commit。

## 任務

1. **更版重點草稿**：寫到 `_ct-workorders/_release-notes-v0.8.3.md`（只放 body，不含 frontmatter），格式照 `v0.8.2`：
   - 第一行：「版號 0.8.3，接續 `v0.8.3-pre.6`。這是 `0.8.3` 預覽版線（`0.8.3-pre.1`–`0.8.3-pre.6`）的正式版。」＋一段本版重點（2～3 句）。
   - `## 本版新增（`pre.6` 之後）`：related 第 3 點列的項目（使用者看得到的行為）。
   - `## 0.8.3 版本線重點（`0.8.3-pre.1`–`0.8.3-pre.6`）`：`### 新增` / `### 修正` / `### 更新`，從 CHANGELOG `[0.8.3-pre.1]`～`[0.8.3-pre.6]` 濃縮（重要的使用者可見項目；同類合併；附編號）。
   - `## 已知事項`：從各預覽版與 `v0.8.2`〈已知事項〉挑仍成立的（已被後續版本修掉的不要寫）；另寫一句：本版新增項目未經預覽版，BUG-280 / BUG-281 等使用者驗收。
   - 結尾兩行（見 memory_overrides 第 3 點）。
2. **CHANGELOG.md**：在 `## [Unreleased]` 之後新增 `## [0.8.3] — <發佈日期>`（`Added` / `Fixed` / `Changed`，內容與草稿〈本版新增〉一致，附編號）；`[Unreleased]` 有已發佈的項目就移入。發佈日期以 `gh release view v0.8.3 -R gowerlin/better-agent-terminal --json publishedAt` 為準；release 還沒建立時寫今天 `2026-12-13`，回報區註明。
3. **release-note.md**：最上面新增 `## v0.8.3（<發佈日期>）`，內容 = 草稿。
4. **README.md**：檢查功能、安裝、平台支援、版號範例；「與 BMad Control Tower 協作」章節的整合點表與版本對照表是否需要改（例：新功能「送出勾選」需不需要列；表內寫預覽版號的條目改正式版號的慣例比照 PLAN-075 / D870）。需要才改，不需要在回報寫「README 無需更新」與理由。
5. `npm version --no-git-tag-version --allow-same-version 0.8.3`（同步 `package.json` 與 `package-lock.json`）。
6. 一個 commit：`docs: release notes for v0.8.3 (ct)`（含上述檔案與草稿檔）；不 push。

## 驗收

- 草稿檔存在、格式符合〈更版重點必寫〉；CHANGELOG / release-note 與草稿一致；`package.json` 版號 `0.8.3`。
- 去識別：對本次 commit 的新增行跑 `.private/` 的檢查樣式與金鑰樣式，0 命中。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **session_id**：ffd1b5b0-c72d-43be-b400-ed6bdee87d29
- **落點檢查**：PASS（C-0 `repo` = `better-agent-terminal` = `basename(REPO_ROOT)`；C-1 工單在 repo 內；C-3 `affects_files` 全部存在；C-2 無 `branch` 欄位）。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`CT_HOME` 未設定（不在 worktree）。
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；未向塔台提問。

### 產出

1. **更版重點草稿** `_ct-workorders/_release-notes-v0.8.3.md`（只有 body）：第一行＋本版重點；〈本版新增（`pre.6` 之後）〉T1129 送出勾選、T1130 以應用程式開啟、BUG-280、BUG-281、測試一句；〈0.8.3 版本線重點〉新增 / 修正 / 更新（從 CHANGELOG 與 GitHub `v0.8.3-pre.1`～`pre.6` body 濃縮，同類合併、附編號；外部 PR #34～#41 致謝一句，比照 `v0.8.2` 的 #25～#30）；〈已知事項〉；結尾兩行（Full Changelog 基準照工單 `v0.8.2...v0.8.3`）。沒有 codex 相關變更，不寫〈歡迎協助測試〉。
2. **CHANGELOG.md**：`## [Unreleased]` 之後新增 `## [0.8.3] — 2026-12-13`（Added / Fixed / Changed / Tests，`pre.6` 之後的項目與草稿〈本版新增〉一致，另附版本線摘要，格式比照 `[0.8.2]`）。`[Unreleased]` 原本是空的，沒有要移入的項目。
3. **release-note.md**：最上面新增 `## v0.8.3（2026-12-13）`，內容 = 草稿原文（以腳本插入，保留原本 LF 換行）。
4. **README.md**：需要更新，改兩處——
   - 「待辦分頁（BAT ↔ CT 契約 v2）」清單加一條「BAT `0.8.3` 起：送出勾選」。
   - 「版本對照」表末加一列：送出勾選 BAT `>= 0.8.3`、CT `>= v6.2.0`（只在 `inbox_features` 含 `dismiss` 時出現；CT `memory-protocol.md`〈回答格式與解析〉的「一則訊息有好幾行回答時逐行處理」沒有標版本，是 6.1.0 起的既有規則）。
   - 不改的部分與理由：功能、安裝、平台支援描述與本版相符；T1130 / BUG-280 / BUG-281 是檔案頁籤的小功能與修正，與 CT 無關、README 功能清單只寫到「內建檔案瀏覽器」層級，不需列；表內既有的 `>= 0.8.3-pre.N` 是 BAT 實際開始支援的版號，歷來（例 `0.8.2-pre.N`）正式版發佈後不改寫；D870 改的是 CT 欄位的預覽版號（CT 6.10.0-pre → 6.10.0），本版 CT 欄位沒有預覽版號要改。
5. **package.json / package-lock.json**：`npm version --no-git-tag-version --allow-same-version 0.8.3` → `v0.8.3`。

### 已知事項的取捨

- 保留（仍成立）：BUG-273（OPEN）；Ctrl+W / vim 模式仍可能誤判草稿（pre.5）；產出文件需 CT 6.10.0、CT 6.10.1 建議（pre.6）；`v0.8.2` 的升級 / 降級、agy、PowerShell 5.1 單引號、Codex 手動分頁信任、關機提示只支援 Windows、遠端 bat-server、macOS 未公證；CT 版本列加上「放棄與送出勾選 6.2.0」「產出文件 6.10.0」、建議改 6.10.1。
- 新增：本版新增項目未經預覽版，BUG-280 / BUG-281 待使用者驗收，BUG-269 / BUG-271 仍是 FIXED 待驗收；送出勾選逐行退回時超過 8 題的限制（`docs/agent-guide/tower-inbox.md`〈送出勾選〉已知限制）。
- 拿掉（已修或不再需要）：pre.1～pre.4 的「Esc Esc / Ctrl+U 清空仍會被保留」（BUG-278 已修並 CLOSED）、pre.1 的「已送出收合改變顯示」（改成更新項目說明）、pre.2 的「CT 6.10.0 目前是 pre.1」；`v0.8.2` 的「從 `0.8.0` 升級時 BUG-239 Terminal Server 修正要重開才套用」與「自動換新卡住時沒有立即送出」「舊位置 CT 設定檔不搬移」三條為精簡省略（仍成立但與本版無關、影響面小）。如塔台要保留，可直接加回草稿。

### 驗證

- 草稿格式：對照 `_local-rules.md`〈更版重點（Release notes）必寫〉與 `v0.8.2` body，第一行、各節、結尾兩行齊全。
- 一致性：release-note.md 新段 = 草稿全文；CHANGELOG `[0.8.3]` 的 `pre.6` 後項目（T1129 / T1130 / BUG-280 / BUG-281 / T1133）與草稿〈本版新增〉一致。
- `package.json` `"version": "0.8.3"`。
- 去識別：對本次 commit 的所有新增行（`git diff -U0 HEAD`，含草稿檔與本工單，排除 package-lock.json）跑 `.private/T0676-deid-mapping.md` 的全部檢查樣式＋金鑰樣式（`_local-rules.md`〈公開 repo 去識別化〉列的七種）：0 命中（回報填完後重跑一次，見〈Commit〉）。
- 未跑 build / test：本單只改文件與版號，不涉及產品程式。

### 發佈日期

- `gh release view v0.8.3 -R gowerlin/better-agent-terminal --json publishedAt` → `release not found`（16:11 查詢時 release run `49085357350` 仍 `in_progress`），依工單寫今天 `2026-12-13`。若 release 建立後 `publishedAt` 換算台灣時間不是 12-13，塔台需改 CHANGELOG 與 release-note.md 兩處日期。

### Commit

- 一個 commit `docs: release notes for v0.8.3 (ct)`，含 CHANGELOG.md、release-note.md、README.md、package.json、package-lock.json、`_ct-workorders/_release-notes-v0.8.3.md`、本工單；未 push、未建 tag、未呼叫 `gh release create/edit`。hash 見塔台收單時的 `git log -1`（本回報在 commit 前寫成，依反序收尾不自填）。

### 遭遇問題

- 無。（`v0.8.2` 草稿的 Full Changelog 基準是 `v0.8.2-pre.9...v0.8.2`，本單依工單 memory_overrides 寫 `v0.8.2...v0.8.3`。）

### 互動紀錄

- 無（yolo，未提問；執行期間沒有塔台補充段落）。
