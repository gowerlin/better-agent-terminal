---
schema_version: 1
schema_kind: workorder
id: T1106
title: "研究：評估 GitHub PR #41（產出文件統整視圖、檔案參考中文路徑、非文字檔系統開啟、塔台訊息附件；含 CT 契約擴充建議）"
type: research
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-10T22:58:37+08:00"
updated_at: "2026-12-10T22:58:37+08:00"
depends_on: []
related:
  - "使用者指示（D849，2026-12-10）：「評估/處理 PR #41」"
  - "前例：T1093（PR #34～#38 / #40 評估）→ 參考實作 T1095 / T1102、留言後關閉（D817、D824～D826、D844）"
  - "相關不變式：CLAUDE.md「右側欄「待辦」分頁」「待辦分頁的契約 v2 清單與回答」（參考檔案連結 T0930 / T0934 / T0935 / T0936、已送出 T1102、專案前綴 T1073）「指揮塔總覽」「Dialog 不因點擊外部關閉」「遠端附件上傳暫存」；`docs/agent-guide/tower-inbox.md`、`docs/agent-guide/ct-tower-overview.md`"
affects_files:
  - _ct-workorders/T1106-research-github-pr-41-deliverables.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：只能寫本工單檔（`git commit --only _ct-workorders/T1106-research-github-pr-41-deliverables.md`）。不改產品程式、不改 BUG / PLAN 與 `_ct-workorders/_*` 檔。不切分支、不 push、不 checkout PR 分支到主 checkout（要跑 PR 的測試時只在暫存 worktree，結束後移除）。"
  - "🔴 GitHub 只讀：每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`；只用 `gh pr view` / `gh pr diff` / `gh pr checks` / `gh api` GET。🔴 不得留言、review、approve、merge、close、加 label、rerun workflow——對外動作一律由塔台交使用者決定（留言草稿寫在回報區）。"
  - "🔴 隱私（公開 repo，D176）：回報區提到貢獻者時用代稱「#41 提出者」，不寫真名；不貼家目錄、權杖。"
  - "🔴 不改 CT skill、不寫 CT repo：PR 的 CT 契約建議只評估、整理成給 CT 塔台的交接摘要草稿（寫在回報區），由塔台決定是否轉給 CT。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn。"
---

# T1106 — 研究：評估 GitHub PR #41

## 背景

外部 PR #41（`feat/deliverables-view-and-file-refs` → `main`，2 commits，33 檔，+4659 / −78，已 rebase 到 `285620ee`）新增「📦 產出文件」視圖（待辦分頁精簡區＋指揮塔獨立頁籤）、檔案參考解析補強（中文路徑、Markdown `file:///` 連結）、非文字檔以 `shell.openPath` 系統開啟（白名單、只限本機視窗）、塔台訊息 `📎` 附件篩選、選用設定 `inboxDeliverableActionLinks`；另附一大段 CT 契約擴充建議（工單 / 狀態檔 `deliverables[]`、`inbox_features: deliverables`、`deliverable_categories`、`ct-exec` / `check-frontmatter.py` 改動）。PR 說明已列 typecheck、相關 vitest 483 tests、vite build 通過。

本專案處理外部 PR 的慣例：評估後由本專案參考實作（commit 註明參考 PR），留言致謝後關閉（T1093 → T1095 / T1102）。本單只評估，不實作。

## 任務

1. **逐功能拆解**：把 PR 拆成可獨立採用的功能塊（至少：① 檔案參考中文路徑與 Markdown 連結；② 非文字檔系統開啟＋開啟所在資料夾＋舊版預覽橫幅；③ 塔台訊息 `📎` 徽章與篩選；④ 產出文件資料層與已閱追蹤；⑤ 方案 A 待辦區；⑥ 方案 B 指揮塔頁籤；⑦ `user_actions` / `reminders` 檔案關聯開關），每塊列：改了哪些檔、行數、依不依賴 CT 契約變更、使用者價值。
2. **不變式與回歸檢查**（逐條對 CLAUDE.md 與 `docs/agent-guide/`）：
   - 檔案參考：T0930 / T0934 / T0935 的規則（存在且在工作區根目錄之下才連、只用文字節點與 `<button>`、不新增事件 / IPC、收合摘要維持純文字、版號不算檔名）與 T0936（`command` 不得執行）是否仍成立；新規則會不會誤連（中文句子、網址、版號）。
   - 系統開檔：`shell.openPath` 走哪條 IPC（既有或新增？）、白名單判斷在 renderer 還是主行程（🔴 安全判斷只放 renderer 不可接受）、路徑是否限制在工作區內、遠端視窗（WSL / SSH / Docker、proxied channel）能不能被繞過、helper / PTY 權杖能否呼叫（`HELPER_CHANNEL_ROLES`）、有無符號連結 / 大小寫 / 8.3 短檔名 / ADS（`file.xlsx:stream`）繞過、日誌是否記路徑。
   - 待辦分頁：版本判定 `inboxVerdict`、「唯讀、不新增 channel」、`acquireDirWatch` 規則、`fs:stat` 次數與效能、未閱不計入標題數字、`localStorage` 的使用是否與既有 store 慣例一致。
   - 指揮塔：總覽「唯讀」規則、歸檔讀取的 I/O 量。
   - Dialog / Esc 規則（如有新 Dialog）、i18n 三語、`flushSync` 等其他節。
3. **CT 契約建議評估**：列出 PR 建議的 CT 端欄位與規則，判斷與現行契約 v2（`memory-protocol.md` § 契約 v2 欄位、`inbox_features` 演進方式）是否一致、哪些必要 / 可延後；整理一份給 CT 塔台的交接摘要草稿（只寫在回報區）。
4. **品質與驗證**：在暫存 worktree checkout PR head（`gh pr checkout` 只在暫存 worktree，或 `git fetch origin pull/41/head`），跑 `npm ci`、`npm run typecheck`、`npm run typecheck:electron`、`npm run test:unit`（記數量，與 main 基線比）、`npx vite build`；結束後移除暫存 worktree。看程式碼品質（重複的路徑解析、與既有 `inbox-file-refs.ts` 的整合方式、測試覆蓋）。
5. **建議**：每個功能塊給「採用（直接參考實作）/ 改寫後採用 / 延後（需 CT）/ 不採用」與理由、預估工單拆法與順序、風險；以及 PR 留言草稿（致謝、採用方式與差異、出處寫「commit 註明參考的 PR」）。

## 驗收

- 回報區：〈功能塊拆解〉〈不變式與安全檢查〉（逐條結論＋證據 `檔案:行`）〈CT 契約評估與交接摘要草稿〉〈驗證結果〉〈建議與拆單〉〈PR 留言草稿〉。
- 沒有對 GitHub 做任何寫入；沒有改產品程式；暫存 worktree 已移除。

---

## 回報區

> 由 Worker 填寫。
