---
schema_version: 1
schema_kind: workorder
id: T1106
title: "研究：評估 GitHub PR #41（產出文件統整視圖、檔案參考中文路徑、非文字檔系統開啟、塔台訊息附件；含 CT 契約擴充建議）"
type: research
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-10T22:58:37+08:00"
started_at: "2026-12-10T22:59:37+08:00"
updated_at: "2026-12-10T23:05:47+08:00"
completed_at: "2026-12-10T23:05:47+08:00"
session_ids:
  - "c3a94043-8de6-44e7-906f-642f86131590"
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

### 完成狀態

- **狀態**：DONE（研究單；只評估、未實作）
- **session_id**：c3a94043-8de6-44e7-906f-642f86131590
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 工單在 REPO_ROOT 下；C-3 `affects_files` 只有本工單（不適用）；C-2 工單無 `branch` 欄位。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`，`CT_HOME` 未設（非 worktree）。
- **評估對象**：PR #41 head `69c7b1cf004b3204ec21783ecb1b01ee55bf69b5`（2 commits：`f6edc99309`、`69c7b1cf00`），base `285620ee`；33 檔 +4659 / −78；**沒有改任何 `electron/**` 檔**。`285620ee..main` 的產品差異只有兩個 e2e spec（T1104 / T1105），單元測試基線可直接用 main。
- **對外動作**：無。GitHub 只用 `gh pr view` 與 `git fetch origin pull/41/head`（讀取），沒有留言、review、label、merge、close、rerun。

### 一句話結論

PR #41 的三塊「純 BAT」功能（① 檔案參考補強、② 非文字檔系統開啟、③ 塔台訊息 📎）值得改寫後採用，各有一個要先修的問題；④～⑦ 產出文件整套依賴 CT 契約新增欄位，在 CT 塔台核定契約前延後，而且方案 B 現有一個讓 `_tower-state.md` 的 deliverables 永遠讀不到的錯誤。建議拆 3 張不依賴 CT 的參考實作單，產出文件待 CT 決定後再開。

### 功能塊拆解

| # | 功能塊 | 改了哪些檔（+/−） | 依賴 CT 契約？ | 使用者價值 |
|---|---|---|---|---|
| ① | 檔案參考：中文路徑段、Markdown `[label](file:///…)` / `[label](相對路徑)` 連結 | `src/lib/inbox-file-refs.ts`（+62/−12）、`src/components/inbox/InboxRefText.tsx`（+7/−4）、`src/lib/__tests__/inbox-file-refs.test.ts`（+33） | 否 | 高：本專案塔台訊息常見中文路徑與 Markdown 連結，現在點不到；也修好 base 把 `D:/Projects/專案/a.md` 誤切成 `/a.md` 的問題 |
| ② | 非文字檔：檔案預覽卡片「以系統程式開啟」（白名單）＋「開啟所在資料夾」＋舊版預覽橫幅 | `src/lib/deliverable-open.ts`（+93，新）、`src/components/FileTree.tsx`（+120/−18）、`src/state/fileTreeRevealBus.ts`（+23/−1）、`src/state/openFileInFilesTab.ts`（+6/−2）、`src/styles/file-browser.css`（+94）、三語各一部分 | 系統開啟與開資料夾：否；舊版橫幅只由 ④～⑥ 觸發，實際上依賴 ④ | 中高：xlsx / docx 目前只顯示 "Preview not available"，要自己去檔案總管找 |
| ③ | 塔台訊息 `📎 N` 徽章、「📎 僅含檔案 (N)」篩選、收合預覽去掉 `**` 與 Markdown 連結語法 | `src/components/inbox/TowerCardsSection.tsx`（+82/−6）、`src/lib/tower-card-view.ts`（+11/−2）、`src/styles/inbox.css` 一部分 | 否 | 中：30 則訊息上限內找附檔比較快 |
| ④ | 產出文件資料層（解析工單 / 狀態檔 `deliverables[]`、`deliverable_categories`、series / 原地覆寫收合、`fs:stat`）與已閱追蹤（`localStorage`） | `src/lib/ct-deliverables.ts`（+520，新）、`src/lib/__tests__/ct-deliverables.test.ts`（+354）、`src/stores/deliverables-seen-store.ts`（+138，新）、`src/hooks/useDeliverables.ts`（+138，新）、`src/types/control-tower.ts`（+6）、`src/lib/tower-inbox.ts`（+35）、`src/components/inbox/InboxDataSource.tsx`（+29/−8）、`src/components/inbox/useInboxModel.ts`（+16/−1）、`src/stores/inbox-store.ts`（+20/−3） | **是**（工單 `deliverables[]`、狀態檔 `inbox_features: deliverables` + `deliverables[]`、`_tower-config.yaml` `deliverable_categories`） | CT 不寫就沒有任何資料（現在合併 = 使用者看不到差異） |
| ⑤ | 方案 A：待辦分頁「📦 產出文件」精簡區（分頁、僅未閱、版本抽屜、跳指揮塔） | `src/components/inbox/InboxDeliverablesSection.tsx`（+428，新）、`src/components/InboxPanel.tsx`（+53/−3）、`src/styles/inbox.css`（+360 的大部分） | 是（同 ④） | 同 ④ |
| ⑥ | 方案 B：指揮塔「📦 產出」頁籤（搜尋、含歸檔、依分類分組、分頁） | `src/components/ControlTowerDeliverablesView.tsx`（+798，新）、`src/components/ControlTowerPanel.tsx`（+107/−15）、`src/styles/control-tower.css`（+381） | 是（同 ④） | 同 ④ |
| ⑦ | `user_actions` / `reminders` 的 `deliverable` / `file` 檔案膠囊與反查徽章（設定 `inboxDeliverableActionLinks`，預設關） | `src/components/inbox/InboxLists.tsx`（+36/−3）、`src/components/SettingsPanel.tsx`（+15）、`src/stores/settings-store.ts`（+6）、`src/types/index.ts`（+2） | 是（兩個清單的新選用欄位） | 低～中，且只在 ④ 有資料後才有意義 |
| 共用 | 三語 `src/locales/{en,zh-TW,zh-CN}.json` 各 +65；UI 測試 `src/components/__tests__/deliverables-ui.test.tsx`（+491，涵蓋 ②③⑤⑥⑦） | — | — | — |

### 不變式與安全檢查

**檔案參考（T0930 / T0934 / T0935 / T0936）**

1. 存在且在工作區根目錄之下才連 → **仍成立**。新的 Markdown 連結與中文路徑最後都走既有 `resolveRefPath`（`src/lib/inbox-file-refs.ts:265-287`，拒絕 `//`、`~`、`..`、根目錄外、UNC），再由 `useInboxFileRefs` 用 `fs:stat` 確認存在。探針：`[x](../../etc/passwd.md)` 解析成 path 但被 `resolveRefPath` 擋；`[x](file://server/share/a.md)`、`[x](javascript:alert(1))` 不解析。
2. 只用文字節點與 `<button>`、不新增事件 / IPC → **成立**。`InboxRefText` 只多 `displayText` 分支（PR `InboxRefText.tsx:37-43`）；沒有新 IPC。
3. 收合摘要在 toggle `<button>` 內維持純文字 → **成立**。`tower-card-view.ts` `cleanPreviewInline` 只改字串，仍以文字節點顯示；`📎` 徽章與檔案 chip 在 toggle 按鈕之外（PR `TowerCardsSection.tsx` 224-257 行附近）。
4. 「文字不變」→ **行為改變（需塔台決定）**：Markdown 連結改顯示 `label`，原文 `[label](path)` 不再出現（`part.text` 保留供 round-trip，畫面顯示 `displayText`）。目標只能是工作區內存在的檔、`title` 顯示 `target.rel`，偽裝風險低，但與 T0930「文字不變」字面不同，採用時要同步改 `docs/agent-guide/tower-inbox.md`。
5. 版號不算檔名（T0935）→ **成立**：`升到 v0.8.3/v0.8.4 之後` 在 PR 與 base 都會被當成路徑候選，但檔案不存在不連（與 base 相同，不是新問題）。`比例 1/2 完成`、`and/or 與 TCP/IP`、`看 文件/說明.md`、`見 https://example.com/a/b.md` 都不解析（PR 與 base 相同）。
6. 🔴 **新回歸：路徑後面直接接中文會整段被吃掉而失去連結。** 探針（以 tsx 載入 PR 與 base 的 `inbox-file-refs.ts`，同一組 19 個句子）：`已更新 docs/agent-guide/tower-inbox.md與 CLAUDE.md` → base 連結 `docs/agent-guide/tower-inbox.md` 與 `CLAUDE.md`；PR 只剩 `CLAUDE.md`（路徑被切成 `…/tower-inbox.md與`，不存在而不連）。原因：PR 的 `PATH_SEG_TAIL`（PR `inbox-file-refs.ts:124`）允許任何非空白、非指定標點的字元，最後一段不在副檔名處停下。本專案中文回報常把路徑與中文黏著寫，採用前必須修（例：最後一段在「`.副檔名`＋非 ASCII」處截斷，或要求副檔名後是邊界）。`，`、`。`、`、` 之前的路徑 PR 仍正確。
7. T0936（`command` 不得執行）→ **成立**。⑦ 的膠囊一律 `openFileInFilesTab`（PR `InboxLists.tsx:860`、`:1081` 附近），不碰 `command`；PR 沒有任何地方對 `command` 呼叫 `shell.openPath`。

**系統開檔（②、③、⑤、⑥ 共用 `openDeliverableExternally`）**

8. 走哪條 IPC → **既有 `shell:open-path`，沒有新增**（PR 無 `electron/**` 變更）。`preload.ts:274` → `main.ts:3919-3925` `ipcMain.handle('shell:open-path')` → `handleOpenPath`（`electron/open-external-guard.ts:210-225`）。
9. 安全判斷在哪 → PR 的白名單 `SAFE_EXTERNAL_OPEN_EXTENSIONS` / `canOpenExternally`（`src/lib/deliverable-open.ts`）**只在 renderer**；但真正的界線仍是主行程既有的 `handleOpenPath`：只收絕對路徑、執行檔先跳主行程確認對話框（`open-external-guard.ts:18-27`、`198-203`），所以不是「安全判斷只放 renderer」。PR 的白名單是 UX 收窄，不是安全邊界——驗證了下面這個例子：
   - ADS：`docs/a.exe:x.pdf` 在 renderer 取到副檔名 `pdf` → 白名單放行並顯示按鈕；主行程 `effectiveExtension`（`open-external-guard.ts:39-43`）去掉 `:…` 得 `.exe` → 跳執行檔確認。renderer 單獨會被繞過，主行程擋得住。
   - 大小寫：renderer 一律小寫比較；主行程也小寫。成立。
   - 結尾點 / 空白（`a.pdf.`）：renderer 得空副檔名 → 不顯示按鈕。成立。
   - 8.3 短檔名：`EVIL~1.XLS`（實為 `evil.xlsm`）在 renderer 得 `xls` → 放行；主行程不把巨集 Office 當執行檔 → 直接交給 Excel（Excel 會提示副檔名與格式不符，巨集照 Office 的巨集設定）。另：`.doc` / `.xls` / `.ppt` 舊格式本身就能帶巨集，PR 說明「嚴禁含巨集 Office 檔」並不完全成立。若要真的擋，應在主行程把 `.xlsm .xltm .xlam .docm .dotm .pptm .potm .ppsm .ppam .sldm` 加進確認清單（影響所有 `shell:open-path` / `shell:open-external` 呼叫者，需塔台決定）。
   - 符號連結：以連結自身的副檔名決定開啟程式，指向 `.exe` 的 `report.pdf` 連結會以 PDF 程式開；`.lnk` / `.url` 在主行程確認清單內。`resolveRefPath` 是字面檢查，工作區內指向外部的目錄連結可讓參考落在外部（T0930 起就如此，非新問題）。
10. 路徑是否限制在工作區內 → 來源端是：deliverables 經 `resolveDeliverableRelPath`（PR `ct-deliverables.ts:238-245`，沿用 `resolveRefPath` 並排除 `_ct-workorders/`），塔台訊息附件經 `useInboxFileRefs`，FileTree 本來就在工作區內。主行程 `shell:open-path` 不限工作區（既有行為，Settings 開日誌資料夾等也用它）。
11. 遠端視窗 → 按鈕以 `useIsRemoteWindow` 隱藏（`src/hooks/useIsRemoteWindow.ts`）。注意它**偵測失敗或尚未回應時回 `false`**（fail-open），第一次 render 的瞬間遠端視窗也會當本機；後果只是用本機 shell 開一個遠端路徑（多半不存在、主行程記一行失敗），不能繞過主行程確認。既有 `PathLinker.tsx:359`、`MarkdownPreviewPanel.tsx:89`、FileTree 右鍵「在檔案總管開啟」本來就不分遠端（非 PR 引入）。
12. helper / PTY 權杖能否呼叫 → **不能**。`shell:open-path` 是 `ipcMain.handle`，不經 `registerHandler`、不在 `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`；`electron/remote/__tests__/headless-always-local.test.ts` 已守住。
13. 日誌是否記路徑 → PR 新程式不寫日誌；主行程只在 `openPath` 失敗時記完整路徑（`open-external-guard.ts:221`，既有行為）。

**待辦分頁（⑤、⑦）**

14. 版本判定 `inboxVerdict` → 畫面**成立**：`InboxDeliverablesSection` 在 `if (!model.applies) return …`（PR `InboxPanel.tsx:136`）之後才 render。但 `useDeliverables` 在 gate 之前無條件執行（PR `InboxPanel.tsx` 79-84 行附近），版本不符時仍會對候選檔做 `fs:stat`（最多 80 次）。採用時應在不適用時傳空輸入。
15. 「唯讀、不新增 channel」→ **成立**：只用 `fs:readFile` / `fs:stat` / `ctConfig.readSources`，`_ct-workorders/` 只讀；沒有寫任何 CT 檔。
16. `acquireDirWatch` → **成立**：沒有新的 `fs.watch`，沿用 `InboxDataSource` 的載入。
17. `fs:stat` 次數與效能 → 每次候選集合改變最多 80 次（`DELIVERABLES_STAT_MAX`，PR `ct-deliverables.ts:21`）。兩個問題：(a) 超過 80 個候選的項目 `statOf` 回 `undefined` 而不是 `null`（PR `ct-deliverables.ts:347-358`），不做存在檢查就顯示；(b) 方案 B 每次 `reloadAll` 都遞增 `refreshKey`（PR `ControlTowerPanel.tsx:711`），每個 `_ct-workorders/` 變更都重新 stat 全部候選；方案 A 沒有傳 `refreshKey`，候選集合不變時不重新 stat → **原地覆寫的檔 `mtimeMs` 不更新，PR 宣稱的「覆寫後自動復亮為未閱」在方案 A 不會發生**，要等候選集合改變。
18. 未閱不計入標題數字 → **成立**：分頁標題仍是 `model.actionCount`（`inboxTabBadge`），未閱只在區塊內與指揮塔頁籤徽章。
19. `localStorage` → 已閱紀錄寫 `bat:deliverables-seen:v1:<folder>`（PR `deliverables-seen-store.ts:12-40`），上限 300 筆、存路徑 key 與 mtime。與既有慣例不完全一致：待辦分頁的「已送出」紀錄 T1102 明定只在記憶體（`inbox-sent-store.ts`），但折疊狀態也用 `localStorage`（`InboxPanel.tsx:51-59`）。已閱需要跨重開保存，用 `localStorage` 合理，但應在 docs 寫明（與 inbox-sent 的「不持久化」區分）。

**指揮塔（⑥）**

20. 總覽唯讀 → **成立**（新頁籤只讀）。
21. 🔴 **錯誤：狀態檔 deliverables 在方案 B 永遠讀不到。** PR `ControlTowerPanel.tsx:541` 把整份檔案文字 `stateResult.content` 傳給 `parseTowerInboxLists`，該函式期待 frontmatter 物件（`tower-inbox.ts:495-496` 以 `asRecord` 取值，字串 → `{}`）；正確做法是 `parseTowerStateInbox(content)`（`ct-tower-overview.ts:175-187`，方案 A 經它取得）。型別是 `unknown` 所以 typecheck 抓不到；UI 測試的方案 B 案例直接 render `ControlTowerDeliverablesView` 傳入 groups，沒經過 `ControlTowerPanel`，所以測試也沒抓到。
22. 歸檔讀取 I/O → 勾「含歸檔」沿用既有 `loadArchivedOrders`（與工單頁籤「含歸檔」相同的讀取量；本 repo `_archive/workorders/` 目前 638 檔），只在勾選時讀；不是新增的 I/O 型態，但兩個勾選任一開著就會讀全部歸檔。

**其他節**

23. Dialog / Esc → 沒有新增 Dialog（`ModalOverlay`、`keydown`、`window.confirm` 在新檔都沒有出現），不適用。
24. i18n 三語 → 三檔各 +65 鍵；PR 跑的 `i18n-completeness.test.ts` 在全量單元測試中通過。
25. `flushSync`、`console.log` → 新檔都沒有使用。
26. 契約讀取的旗標 → 狀態檔 `deliverables` 有 `inbox_features: deliverables` 才讀（PR `tower-inbox.ts:606-610`），符合 CT 的能力旗標做法；但工單 frontmatter `deliverables[]` 不看任何旗標就讀（PR `types/control-tower.ts:143`）。欄位不存在 = 沒有資料，所以向下相容，但欄位名與形狀應先經 CT 核定再讓 BAT 讀。

### CT 契約評估與交接摘要草稿

**與現行契約 v2 的一致性**（`~/.claude/skills/control-tower/references/memory-protocol.md` 第 15、57-58、242 行：能力旗標加在 `inbox_features`、`bat_contract` 不升；欄位名、型別、語意要先雙方核定）：

| PR 建議 | 一致？ | 判斷 |
|---|---|---|
| `inbox_features` 加值 `deliverables` | 一致（同 `multi` / `menu` / `prefix` 的做法） | 有狀態檔 `deliverables[]` 才需要；可延後 |
| `_tower-state.md` 頂層 `deliverables[]`（含 `ref` / `created_at`） | 形狀可行，但**缺「誰寫、誰清」**：狀態檔是摘要，只增不清會一直變長；`created_at` 要依 R-G001 取系統時間 | 可延後；採用前要補清除規則與上限 |
| 工單 frontmatter `deliverables[]`（`path` / `summary` / `categories` / `series` / `version`，可寫純字串） | 不衝突（工單 schema 加選用鍵） | **最小必要集**：BAT 的產出文件只靠它就能運作；隨工單歸檔保存 |
| `user_actions[]` / `reminders[]` 加 `deliverable` / `file` | 不衝突（選用欄位，舊讀者忽略） | 可延後（對應 BAT ⑦，價值較低） |
| `_tower-config.yaml` `deliverable_categories`（字串或 `{ name, paths }`） | 不衝突；注意 BAT 指揮塔總覽的設定編輯（PLAN-073）一次只改一個純量鍵，這個清單型的鍵在總覽只能看、不能編 | 可延後；先只用工單的 `categories` 就夠 |
| `ct-exec` / `ct-done` 收尾寫 `deliverables[]` | 會增加每張工單的收尾負擔與誤寫 | 需定義「什麼算對人交付的文件」與上限；建議只在工單「預期產出」有列時才寫 |
| `check-frontmatter.py` 檢查 | 一致 | 跟著欄位一起做 |

**給 CT 塔台的交接摘要草稿**（由 BAT 塔台決定是否轉交；不含貢獻者資訊）：

> BAT 收到外部 PR #41，提議在 BAT 顯示「產出文件」（工單產出、給人審閱的檔案）。BAT 端實作已存在但未合併，需要 CT 決定是否擴充契約。請 CT 塔台評估：
> 1. 工單 frontmatter 新增選用 `deliverables[]`：每筆 `path`（必填，工作區相對、`/` 分隔、不得含 `..` 或指向 `_ct-workorders/`）與選用 `summary`（≤ 300 字）/ `categories`（字串或字串陣列）/ `series`（跨工單同系列鍵）/ `version`（顯示用）；可簡寫為純字串。這是 BAT 端運作的最小必要集。
> 2. `ct-exec` / `ct-done` 何時寫：建議只在工單「預期產出」列出對人交付文件時寫，程式碼變更與 `_ct-workorders/` 內部檔不寫；`check-frontmatter.py` 一併檢查型別。
> 3. （可延後）`_tower-state.md` 頂層 `deliverables[]` ＋ `inbox_features` 值 `deliverables`：給塔台自產、未開工單的文件；需補「誰寫、誰清」與筆數上限；`created_at` 取系統時間。
> 4. （可延後）`user_actions[]` / `reminders[]` 選用 `deliverable`（對 `series`）/ `file`（路徑）。
> 5. （可延後）`_tower-config.yaml` `deliverable_categories`（名稱清單，或 `{ name, paths }` glob 自動分類）。
> 全部維持 `bat_contract: 2`、`summary_version: 1`；沒有這些欄位時 BAT 行為不變。請回覆採納範圍與欄位定案，BAT 依定案實作讀取端。

### 驗證結果

暫存 worktree `D:/ct-pr41-tmp`（`git fetch origin pull/41/head:refs/ct-tmp/pr41`，detached 在 `69c7b1cf`），結束後 `git worktree remove` 並刪除暫存 ref；`git worktree list` 已無該路徑，主 checkout 沒有切換分支。

| Gate | PR head（`69c7b1cf`） | main 基線（`2bb71ec0`，產品碼同 `285620ee`） |
|---|---|---|
| `npm ci` | exit 0（749 packages；`electron-winstaller` install script 被擋屬預期）；另跑 `node node_modules/electron/install.js` exit 0 | （沿用主 checkout 既有 `node_modules`） |
| `npm run typecheck` | exit 0（0 errors） | — |
| `npm run typecheck:electron` | exit 0（0 errors） | — |
| `npx vitest run`（= `npm run test:unit`） | exit 0：Test Files 628 passed / 2 skipped；Tests **11175 passed / 49 skipped** | exit 0：Test Files 626 passed / 2 skipped；Tests **11158 passed / 43 skipped** |
| `npx vite build` | exit 0 | — |

- 差異：+2 測試檔、+17 通過。PR 多 6 個 skipped：PR worktree 的單元測試在 `npx vite build` 之前跑、沒有 `dist-electron`，依 CLAUDE.md「Packaging」節 `asar-runtime-deps.test.mjs` 等在沒 build 時會跳過 dist 相關項目；這是推論，未逐一比對 skipped 名單。
- 本單自加的探針（`refprobe.mts`，暫存在 scratchpad，未進 repo）證實〈不變式〉第 6 點的回歸與第 1、5 點的不誤連。
- 第 21 點（方案 B 讀不到狀態檔 deliverables）由程式碼閱讀確認（`asRecord` 對字串回 `null`），未實機執行。
- 程式品質：資料層有 13 個單元測試、UI 7 個；檔案參考測試 +33 行。與既有 `inbox-file-refs.ts` 整合得好（`resolveDeliverableRelPath` 重用 `resolveRefPath`，沒有另寫路徑解析）。`deliverable-open.ts` 的 `pathBasename` / `pathParentDir` 與 FileTree 既有的 `replace(/[\\/][^\\/]+$/, '')` 重複但很小。主要負擔是 UI 體積：兩個視圖＋CSS 約 2,400 行，方案 A 與 B 功能高度重疊。

### 建議與拆單

| # | 建議 | 理由 |
|---|---|---|
| ① | **改寫後採用** | 價值高、不依賴 CT；必須先修〈不變式〉第 6 點的「路徑後接中文」回歸，並決定 Markdown 連結顯示 label（改 T0930「文字不變」的文件）或維持原文 |
| ② | 系統開啟＋開啟所在資料夾：**改寫後採用**；舊版橫幅：**延後**（隨 ④） | 沿用既有 `shell:open-path`、不新增 IPC；renderer 白名單當 UX；文件寫清楚真正界線在主行程。是否把巨集 Office 副檔名加進主行程確認清單，另由塔台決定（影響所有開檔路徑） |
| ③ | **採用（小改）** | 先把可見行的參考排在前面再加 `headPathRefs`：PR 把收合卡片的 head 路徑也送進同一個 `INBOX_FILE_REF_MAX` = 40 上限（`inbox-file-refs.ts:48`），按卡片交錯排入，可能擠掉後面卡片原本會連結的加亮行；並更新 T0934「只查顯示出來的行」的文件 |
| ④～⑥ | **延後（需 CT）** | 沒有 CT 寫入就沒有資料；採用時要修第 14、17、21 點；建議方案 A、B 擇一先做（B 不受待辦分頁版本判定影響、可查歸檔；A 較接近「告知不打擾」） |
| ⑦ | **延後（需 CT），且排在最後** | 依賴兩個清單的新欄位，價值最低 |

建議拆單與順序（每張 commit 註明參考 PR #41）：

1. **T-a（P2，不需 CT）** 檔案參考補強：中文路徑段、Markdown `file:///` / 相對連結；修正路徑後接中文；測試納入本單探針的 19 個句子；同步 `docs/agent-guide/tower-inbox.md`「參考檔案連結」。
2. **T-b（P2，不需 CT）** 檔案預覽非文字檔卡片：「以系統程式開啟」（白名單、本機視窗）＋「開啟所在資料夾」，沿用 `shell:open-path`；保留 T1095 背景刷新不重設捲動。是否擴充主行程巨集 Office 確認，塔台另行決定（可併入或另開）。
3. **T-c（P3，不需 CT）** 塔台訊息 `📎` 徽章與「僅含檔案」篩選，可見參考優先；收合預覽去格式。
4. CT 塔台回覆契約後：**T-d** 產出文件資料層＋一個視圖（含修第 14、17、21 點），**T-e** 另一個視圖與舊版橫幅（視需要），**T-f** `user_actions` / `reminders` 關聯。

風險：① 的正則改動影響所有待辦清單與塔台訊息的連結，回歸面最大，需逐案比對 base；② 的系統開啟會把檔交給外部程式，必須維持主行程確認為唯一安全界線；④～⑦ 若在 CT 定案前合併，等於 BAT 單方決定 CT 欄位名稱。

### PR 留言草稿

> 感謝這份完整的 PR 與詳細說明（含 CT 契約擴充的整理），也謝謝補齊三語與測試。
>
> 我們評估後的處理方式：本專案的慣例是由維護端參考外部 PR 重新實作，commit 會註明參考本 PR，完成後關閉本 PR。
>
> - 會參考實作的部分（不需 CT 變更）：檔案參考的中文路徑與 Markdown `file:///` / 相對連結、檔案預覽的「以系統程式開啟」與「開啟所在資料夾」、塔台訊息的 📎 附件徽章與篩選。
> - 與本 PR 的差異：路徑後直接接中文（例 `docs/a.md與 …`）時，目前的規則會把中文併進路徑而失去連結，我們會改成在副檔名後停下；系統開啟維持由主行程的確認流程把關，前端白名單只用來決定是否顯示按鈕。
> - 產出文件（📦）視圖與 `deliverables[]` 等欄位牽涉 BAT ↔ CT 契約，需要先由 CT 端決定欄位與寫入規則，暫不納入；CT 定案後我們會再參考本 PR 的資料層與介面設計。評估時也看到指揮塔頁籤把整份 `_tower-state.md` 文字傳給 `parseTowerInboxLists`（應傳 frontmatter），會在之後實作時一併處理。
>
> 再次感謝！

### 遭遇問題

- 主 checkout 在本單執行中由他人提交到 `017c44a8`，且 `_ct-workorders/T1107-notify-reminder-click-brings-window-front.md` 有未提交變更；與本單無關，未動。本單 commit 只含本工單檔（`git commit --only`）。

### 互動紀錄

- [22:59] 開工；`CT_MODE=yolo`、`CT_INTERACTIVE=0`。全程沒有需要問塔台的判讀問題。
