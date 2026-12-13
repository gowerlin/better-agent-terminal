---
schema_version: 1
schema_kind: workorder
id: T1135
title: "發 `v0.8.3` 正式版：更版重點草稿＋CHANGELOG / release-note / README / package.json 版號"
type: docs
status: PENDING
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

（Worker 填寫）
