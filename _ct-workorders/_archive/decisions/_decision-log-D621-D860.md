# Decision Log 封存（D621～D860）
> 從 _decision-log.md 搬出，索引仍在熱檔。

### D860 2026-12-10 23:47 — CT 6.10.0-pre.1 已出（CT D1185）：PLAN-075 可開工，先問方案 A / B（U-193）

- **CT 通知**：工單 `deliverables[]` 正式條文（`work-order-template.md` § `deliverables`）與範例工單（mapping / 純字串簡寫 / 空清單三個 fixture）已在 CT 6.10.0-pre.1 版本目錄；內容同 CT 回覆 § 3，寫入端另擋反斜線與任何 `..` / `~`（讀取端不需更嚴）；讀取端做好後通知 CT 開 P3 聯合驗收。細節記在 PLAN-075〈元資料〉。
- **處置**：依 PLAN-075 先問使用者方案（U-193）；塔台推薦先做指揮塔頁籤（B）：工單產出是歷史資料、要查歸檔與版本，B 不受待辦分頁版本判定與塔台分頁影響、重開 BAT 也在；A（待辦分頁未閱精簡區）之後再加。

---
### D859 2026-12-10 23:45 — T1110 收單：塔台訊息 📎 直接合併進 main `cdfa32a2`；PR #41 參考實作三塊全部進 main

- **結論**（`ct/T1110` `b0390416` = validated，`Refs #41`）：📎 徽章、「僅含檔案」篩選、chip 經 `openFileInFilesTab`；`towerCardRefsToCheck` 顯示中的參照先排、📎 候選後補（≤ 40，超過不計入）；收合預覽去 `**` 與 `[說明](…)`。typecheck 0、`test:unit` 11320 passed、vite build OK；突變檢查（改回 PR 交錯排序 → 上限測試 2 failed）確認測試有效。
- **合併**（U-192：A，模式 ①，五條成立）：`ct-merge/T1110` merge `cdfa32a2`（parent1 `a3d57c2d` = 當下 `main`、parent2 `b0390416`）→ ff `main` = `cdfa32a2`，產品樹與 validated 相同。整合 worktree 已 detach；`git worktree remove` 時分頁還在關閉、目錄被占用，登記已移除、留下空目錄，隨後 rmdir 完成。`ct/T1110`、`ct-merge/T1110` 保留。
- **塔台補文件**：CLAUDE.md「塔台回合訊息卡」節補 📎 一行（`ecdd3b2b`，T1110 建議）。
- **後續**：未實機看徽章 / chip 版面（下次走場）。PR #41 參考實作 ①②③ 已全部進 main → 留言稿交使用者確認（T1112 不屬 PR #41）。

---
### D858 2026-12-10 23:43 — 使用者：T1107 功能可設定 → T1112（Settings → 通知開關，預設開）

- **使用者指示**：「T1107 功能建議可設定」。
- **塔台裁量**：預設開（維持剛合併的 T1107 行為）；關閉 = 回到 T1107 之前只 `window.focus()`，切分頁 / 打開待送照舊；設定點擊當下讀取。開 T1112（worktree 隔離）。與 T1110 同改三語檔，合併時處理（兩張皆以 `main` `01c8d8fd` 之後為 base）。

---
### D857 2026-12-10 23:36 — T1111 收單：T1108 ＋ T1109 ff 進 main `117cb7a3`；T1110 派工

- **T1111**（模式 ②，無衝突、無範圍外檔案）：`ct-merge/T1108` merge `fd48de7d`（parent1 `e857f1d0` = base_main、parent2 `a9e601a3` = T1108 validated）→ `5cc11611`（parent1 `fd48de7d`、parent2 `c62e6084` = T1109 validated）；在 `5cc11611` 上 typecheck 0 / 0、`test:unit` 11304 passed（無逾時）、vite build OK、e2e t1104 BUG-270 PASS。
- **SHA 比對五步**：① base_main `e857f1d0` ② heads 相符 ③ parents 相符 ⑤ `main` 期間只在 `_ct-workorders/**` 前進 → 整合分支再 `--no-ff` 併入 `main` → ④ ff `main` = `117cb7a3`，產品樹與 `5cc11611` 相同（U-192：A 授權，不 push）。整合 worktree 已 detach；`.bat-worktrees/…/T1108`、`T1109` 乾淨、已 remove；`ct/T1108`、`ct/T1109`、`ct-merge/T1108` 保留。`--close-worker T1111 --delay-ms 10000` exit 0。
- **T1110**：依賴已滿足，從 `main` 派工（worktree 隔離）。

---
### D856 2026-12-10 23:29 — CT 回覆 PR #41 契約：部分採納（CT 6.10.0 只納入工單 `deliverables[]`）→ 開 PLAN-075（BAT 讀取端）

- **CT 回覆**（BMad-Guide `_ct-workorders/_reply-2026-12-10-pr41-deliverables-contract.md`，ACCEPTED，CT D1184 / U-72：A）：採納工單 frontmatter 選用 `deliverables[]`、Worker 收尾寫入、自檢（皆修改後）；狀態檔版＋`inbox_features: deliverables`、`deliverable_categories` 延後；`user_actions` / `reminders` 的 `deliverable` / `file` 不採納。不加旗標（比照工單 `waiting_user`），`bat_contract` 2、`summary_version` 1 不變。與 T1106 唯一差異：`path` 允許 `_ct-workorders/research/**`。格式：每單 ≤ 20 筆、`path` ≤ 500、`summary` ≤ 300（BAT 超長截斷）、`series` `^[a-z0-9][a-z0-9-]{0,79}$` 由塔台指定、不收 `category` 別名。時程：CT PLAN-031 P1 T0661（6.10.0-pre.1 條文＋範例工單）今天派工，完成後通知 BAT → BAT P2 讀取端 → P3 聯合驗收 → P4 正式版。
- **處置**：HANDOVER 改 ACKNOWLEDGED；開 PLAN-075（PLANNED，等 CT T0661）；P2 開單前問使用者方案 A / B 先做哪個。PR #41 留言可轉述 CT 回覆 § 1。

---
### D855 2026-12-10 23:29 — T1108 / T1109 收單（DONE）；`main` 已含 T1107 產品變更 → 派合併工單 T1111

- **T1108**（`ct/T1108` `a9e601a3` = validated，`Refs #41`）：中文路徑段、Markdown 連結（顯示說明文字，U-190：A）、修「路徑後接中文」；typecheck 0、`test:unit` 11172 passed（第一輪 `headless-terminal.test.ts` 5 s 逾時、單獨重跑通過）、vite build OK。後續候選：指令欄 `<code>` 可加「不顯示 label」參數。
- **T1109**（`ct/T1109` `c62e6084` = validated）：檔案預覽非文字檔卡片「以系統程式開啟」＋「開啟所在資料夾」、主行程確認加入含巨集 Office（U-191：A），呼叫者清單在回報區；typecheck 0 / 0、`test:unit` 11272 passed（第一輪 3 個負載逾時重跑通過）、vite build OK。後續候選：檔案樹右鍵「Open in Explorer」在遠端視窗也顯示（既有）。
- **合併**：兩張 base `15f843a9` 之後 `main` 多了 T1107 的產品變更（判準第 1 條不成立）→ 依規則派合併工單 T1111（② 衝突解決：兩張合進 `ct-merge/T1108`，在結果上重跑 typecheck / unit / build / t1104 BUG-270）；通過 SHA 比對後依 U-192：A 由塔台 ff。`--close-worker T1108 / T1109 --delay-ms 10000 --worktree keep` exit 0。
- **觀察**：`test:unit` 全套負載逾時本 session 已出現 4 次（`headless-terminal`、`shared-conout`、`headless-blocked-state-e2e` ×2），單跑都過；留給週清查。

---
### D854 2026-12-10 23:14 — U-192：A，T1107 ff 進 main；本批 T1108～T1110 授權塔台直接合併

- **使用者回答**：「U-192：A」（選單被關閉後以文字回答）。
- **授權範圍**：T1108、T1109、T1110 符合 `merge-workorder.md` § 塔台直接合併判準五條時，塔台直接 `--no-ff` ＋ `main` `--ff-only`、事後回報；任一條不成立或有衝突 → 照規則改派合併工單並告知使用者。不 push（push 另問）。
- **T1107 合併（23:15）**：`ct-merge/T1107` merge `504027ea`（parent1 `58e66c66`、parent2 `061908f0` = validated）；期間 `main` 只在 `_ct-workorders/**` 前進 → 在合併分支再 `--no-ff` 併入 `main` 一次（`c30e18f1`）→ `main` ff = `c30e18f1`；`main` 產品樹與 `061908f0` 相同（`git diff` 排除 `_ct-workorders` 為空），不重跑驗收。整合 worktree 已 detach；`.bat-worktrees/…/T1107` 乾淨、已 remove；`ct/T1107`、`ct-merge/T1107` 保留。

---
### D853 2026-12-10 23:13 — T1107 收單：點草稿提醒由主行程還原並聚焦（PASS）；合併已備妥，ff 前問使用者（U-192）

- **結論**（`ct/T1107` `061908f0` = validated）：本機 IPC `window:bring-self-to-front`（只作用於 sender 視窗、無參數、不 proxied / 非 helper channel）沿用 `bringWindowToFront`；提醒 `onclick` 先呼叫、失敗退回 `window.focus()`；e2e t1104 BUG-270 ×2：背景 → `isFocused` true、最小化 → `isMinimized` false＋`isFocused` true（`front=focused` / `restored`），D1～D3 既有斷言成立；typecheck 0 / 0、`test:unit` 11174 passed、vite build OK。`App.tsx` 的 Web Notification（T1064）沒有點擊處理，不動。
- **後續候選（不開單）**：主行程 `createElectronNotifier`（`worker-alert:notify`、Claude 面板完成通知）點擊只 `show()` + `focus()`、沒有 `restore()`，最小化時可能不還原；真 toast 仍待人工點一次（看日誌 `front=`）。
- **合併**：五條判準成立（`main` 只在 `_ct-workorders/**` 前進、validated = head、無 out-of-scope / 衝突 / dirty）；整合 worktree `ct-merge/T1107` merge `504027ea`（parent1 `58e66c66` = 當下 `main`、parent2 `061908f0`）。auto-session `on` → 斷點 E，ff 前問使用者（U-192）。`--close-worker T1107 --delay-ms 10000 --worktree keep` exit 0。

---
### D852 2026-12-10 23:08 — U-190：A、U-191：A → PR #41 參考實作 T1108 / T1109 派工、T1110 待前兩張合併

- **使用者回答**（選單）：U-190：A（Markdown 連結只顯示說明文字、`title` 顯示路徑，改 T0930「文字不變」）；U-191：A（主行程開檔確認加入含巨集 Office 副檔名，影響所有開檔路徑）。
- **開單**：T1108（檔案參考中文路徑段＋Markdown 連結，修「路徑後接中文」回歸）、T1109（檔案預覽「以系統程式開啟」＋「開啟所在資料夾」、主行程巨集 Office 確認）、T1110（塔台訊息 📎，`depends_on` T1108 / T1109：同改 `inbox-file-refs.ts` 與三語檔）。皆 worktree 隔離、commit 註明參考 PR #41。`affects_files` 與 T1107 在 CLAUDE.md / `docs/agent-guide/` 重疊（不同小節），合併時依序處理。
- **CT**：CT 塔台回覆已收到 HANDOVER（CT D1180，評估方式交 CT 使用者 U-71；初步：狀態檔 `deliverables[]` 與熱檔大小預算衝突需上限 / 清理、工單欄位是否受 `inbox_features` 控制、`series` 由誰決定、與 adapter `delivery` 層 / 〈產出摘要〉分工；若做屬 CT 6.10.0）。並請 BAT 送 T1106 結論 → 已以跨 session 訊息送出。

---
### D851 2026-12-10 23:06 — T1106 收單：PR #41 ①②③ 改寫後採用、④～⑦ 等 CT；兩個取捨交使用者（U-190 / U-191）

- **結論**（`a34ba559`）：PR head `69c7b1cf` typecheck 0 / 0、`test:unit` 11175 passed（main 11158）、vite build OK；沒有改 `electron/**`，系統開檔沿用既有 `shell:open-path`（主行程 `handleOpenPath` 才是安全界線，helper / proxied 呼叫不到）。
- **要先修的問題**：① 路徑後直接接中文（`docs/a.md與 …`）整段失去連結（PR `PATH_SEG_TAIL` 回歸，base 正常）；③ 收合卡片 head 路徑與加亮行共用 40 個上限、可能擠掉原本會連的行；⑥ 方案 B 把整份 `_tower-state.md` 文字傳給 `parseTowerInboxLists`，狀態檔 deliverables 永遠讀不到；⑤ `useDeliverables` 在版本判定前就 `fs:stat`、方案 A 原地覆寫不復亮；超過 80 個候選不做存在檢查。
- **拆單建議**：T-a 檔案參考補強（修中文回歸）、T-b 檔案預覽「以系統程式開啟」＋「開啟所在資料夾」、T-c 塔台訊息 📎（可見參考優先）；④～⑦ 產出文件等 CT 回覆（HANDOVER 已送，D849）。T-a 與 T-c 都動 `inbox-file-refs.ts` → 依序。
- **交使用者**：U-190 Markdown 連結顯示 label 或原文（改 T0930「文字不變」）；U-191 主行程確認清單是否加巨集 Office 副檔名（影響所有開檔路徑；`.doc` / `.xls` / `.ppt` 舊格式也能帶巨集，PR 說的「嚴禁巨集檔」並不完全成立）。PR 留言草稿在 T1106 回報區，對應實作進 main 後再請使用者確認發布。
- **處置**：`--close-worker T1106 --delay-ms 10000` exit 0。

---
### D850 2026-12-10 23:00 — U-189：A，點草稿提醒通知改由主行程還原並聚焦視窗 → T1107

- **使用者回答**：「U-189：A」。
- **處置**：開 T1107（worktree 隔離，yolo）：新增本機 IPC 只作用於呼叫者自己的視窗、沿用 `bringWindowToFront`（BUG-183）；提醒 `onclick` 先呼叫它、失敗退回 `window.focus()`；盤點 `App.tsx` Worker／塔台提示通知；擴充 t1104 D2 斷言。進 `0.8.3-pre.2` 批次。

---
### D849 2026-12-10 22:58 — GitHub PR #41（產出文件視圖＋檔案參考增強＋CT 契約建議）→ 評估單 T1106

- **使用者指示**：「評估/處理 PR #41」。
- **PR 概況**：外部貢獻、2 commits、33 檔、+4659 / −78、MERGEABLE、已 rebase 到 `285620ee`；BAT 端含 `shell.openPath` 系統開檔（安全敏感）、待辦分頁與指揮塔新區塊、`localStorage` 已閱、新設定；另附 CT 契約擴充建議（`deliverables[]`、`inbox_features: deliverables`、`deliverable_categories`、`ct-exec` / `check-frontmatter.py`）。
- **處置**：照 T1093 前例先開唯讀研究單 T1106（功能塊拆解、不變式與安全檢查、CT 契約評估與交接草稿、PR head 驗證、採用建議與拆單、留言草稿）；不直接合併外部 PR、不對 GitHub 寫入；CT 端是否轉交等評估後由使用者決定。
- **追加（使用者 22:59「協調 CT 塔台參與」）**：同時把 PR 的 CT 契約建議交 CT 塔台（`BMad-Guide · Tower`）評估，BAT 端 T1106 並行；兩邊結論回來後一起定採用範圍與 PR 回覆。HANDOVER 檔 `_handover-2026-12-10-pr41-deliverables-contract.md`；ListAgents 與 `bat_list_terminals scope=towers` 都找不到 `BMad-Guide · Tower`（未在執行）→ 請使用者轉交。23:06 使用者開了 CT 塔台後，以跨 session 訊息送 `BMad-Guide · Tower`（`[752f47]`）成功（已進收件匣），等 CT `_reply`。

---
### D848 2026-12-10 22:57 — U-188：A，合併 T1104 / T1105 驗收 spec 進 main（模式 ①）

- **使用者回答**：「U-188：A」（選單被關閉後以文字回答；U-189 仍待回答）。
- **做法**：整合 worktree `../.ct-integration/better-agent-terminal` 依序 `ct-merge/T1105`、`ct-merge/T1104` `--no-ff` 後 `main` `--ff-only`；不 push。
- **結果（22:58）**：T1105 base_main `b5ef1fc4` → merge `755d65f6`（parent1 `b5ef1fc4`、parent2 `31e878f4` = validated）→ ff `main` = `755d65f6`；T1104 base_main `755d65f6` → merge `71bea9c2`（parent1 `755d65f6`、parent2 `319123ca`，spec sha256 與驗證時相同）→ ff `main` = `71bea9c2`。`b5ef1fc4..main` 只有兩個新 e2e spec（+1496 行），不重跑驗收。整合 worktree 已 detach；`.bat-worktrees/…/T1104`、`T1105` 乾淨、已 remove；分支 `ct/T1104`、`ct/T1105`、`ct-merge/T1104`、`ct-merge/T1105` 保留待使用者同意刪除。

---
### D847 2026-12-10 22:56 — T1104 收單：BUG-270 / 272 CLOSED；A-42 由自動驗收完成；合併與點通知前景待使用者決定（U-188 / U-189）

- **結論**（`ct/T1104` `319123ca`，只新增 `e2e/t1104-acceptance-pre1-a.spec.ts`；安裝版 `0.8.3-pre.1`，每案 2 輪）：BUG-270 PASS（D1 90 s 提醒內文逐字正確；D2 點提醒在前景 / 背景 / 最小化都切到塔台並打開「📨 待送」；D3 ↑ 保留、↓ 回原位放行、↑↓ 後不保留）；真 toast 點擊 SKIP（測試端無法產生通知點擊的 user activation）。BUG-272 PASS（T1 信任提示 ⚠️＋另一工作區列、T2 選 Yes 清除並淡化、T3 helper 派 Worker `unconfirmed` exit 8＋⚠️）。
- **殘留**：D2 模擬點擊時背景視窗沒到前景、最小化沒還原；點擊處理（`TerminalPanel.tsx` `onNotifyHoldReminder`）只呼叫 `window.focus()`、沒有主行程 `restore()` / `show()`。真 toast 的行為未知 → U-189。
- **Worker 事故（無害）**：開工時對安裝版執行 `BetterAgentTerminal.exe --version`，第二實例拿不到 lock 即結束，可能對使用者的 BAT 送了一次 `second-instance`（最多把視窗帶到前面）；未送鍵、未改設定。
- **合併判準**：T1104 / T1105 `dirty` / `conflicts` / `outOfScopeFiles` 皆空、`touchesCtWorkorders` false、`main` 只在 `_ct-workorders/**` 前進；T1104 回報的 `validated_sha` 是 base（驗證時 spec 未 commit），但 `319123ca` 的 spec sha256 `a761e1a9…7302a` 與 Worker 驗證時的檔案相同，且分支只多這一檔 → 塔台判第 2 條等同成立。auto-session `on`（非 yolo）→ 斷點 E：ff 前問使用者（U-188）。
- **處置**：BUG-270 / 272 → CLOSED（依 R-G003：已在測試環境以交付版實測）；`--close-worker T1104 --delay-ms 10000 --worktree keep` exit 0；A-42 依使用者 D845 指示由自動驗收完成、移除（macOS 項目照舊交 issue #39 回報者，BUG-269 維持 FIXED）。

---
### D846 2026-12-10 22:50 — T1105 收單：已送出卡片、snippet 停靠側欄 PASS（安裝版 `0.8.3-pre.1`）

- **結論**（`ct/T1105` `31e878f4`，只新增 `e2e/t1105-acceptance-pre1-b.spec.ts`，3 次都 `2 passed`）：T1102 已送出卡片 PASS（收合 / 展開、失敗不收合、未送出列不變；深色對比全過，膠囊文字 4.78 最低；280 / 500px 與工作區分頁都不溢出）；PR #35 snippet 停靠 PASS（左右側欄寬窄四種寬度面板寬 = 內容寬 ±0.33px、單一外框、停回分頁填滿）。淺色主題 SKIP：BAT 沒有淺色 UI 主題（`settings.theme` 沒有讀者），T1102「淺色主題對比」項目不存在。
- **塔台看截圖**：卡片版面清楚、已送出與未送出相鄰可分辨；snippet 窄側欄排版正常 → 版面觀感也判 PASS。
- **觀察（低優先候選，不開單）**：① 右側欄 220px 時分頁列的 `»`（`.right-sidebar-collapse`）凸出 3px 被切到（既有，與 #35 無關；左側欄有 ellipsis，右側沒有）；② 長回答讓收合卡片很高（400 字在 280px 高 475px），可考慮收合時限制行數。實際回答多是 `U-n：A` 短行，暫不做。
- **處置**：`--close-worker T1105 --delay-ms 10000 --worktree keep` exit 0。分支等 T1104 收單後一起合併（兩張同 base `b0a99241`）。A-42 剩 T1104 兩項。

---
### D845 2026-12-10 22:35 — `v0.8.3-pre.1` 自動化實機驗收：開 T1104 / T1105 平行派工（A-42）

- **使用者指示**（22:3x）：「v0.8.3-pre.1 已安裝, 安排自動化實機驗收」。
- **拆單**：T1104（BUG-270 草稿提醒 90 s 與點通知的三種視窗狀態、↑↓ 回原位；BUG-272 隔離實例真 claude 到 temp 新資料夾，⚠️ 出現 / 選 Yes 後消失）、T1105（T1102 已送出卡片：收合行為、深 / 淺色截圖與 WCAG 對比數值、窄寬不溢出；PR #35 snippet 停靠左右側欄寬窄量測、單一外框、停回分頁）。兩張都 `isolation: worktree`、只加 e2e spec、不改產品程式。
- **受測對象**：已安裝的 `v0.8.3-pre.1`（`BAT_E2E_EXECUTABLE`，隔離 runtime）；Playwright 啟動不了安裝版時改跑 source build（`main` 與 tag 產品碼相同，`git diff v0.8.3-pre.1 main` 只有文件）。
- **不在範圍**：macOS 項目（PR #36、BUG-269）交 issue #39 回報者；真 Windows toast 由作業系統點擊無法自動 → SKIP；版面觀感由塔台看截圖判斷。BUG-271 照 D844 走週清查。

---
### D844 2026-12-10 22:05 — `v0.8.3-pre.1` 發佈完成；GitHub PR #34～#38 / #40 留言後關閉、issue #39 留言

- **發佈**：run `48558047924` 重跑後全綠（macOS 拿到 runner）；GitHub Release `v0.8.3-pre.1`（prerelease，2026-12-10T14:02:02Z，4 個安裝檔與 `v0.8.2-pre.9` 同名同量級）＋ `server-bundle-v0.8.3-pre.1`。`gh release edit --notes-file` 更版重點（確認不是自動內容）→ `CHANGELOG.md` / `release-note.md` 加本版段、`README.md` 協作版本對照表加一列（CT 端不需升級）→ 去識別化檢查 0 → push `759f27a0..277c9892` → Pages run `48563266989` build / deploy / link-check 綠（lychee 1781 / 1781 成功、0 broken）、首頁版號 `0.8.3-pre.1`。NSIS 重裝驗收：由發版前的 W6 升級驗收（9 情境 PASS）涵蓋，不另跑本機重裝。
- **GitHub**（使用者指示「等發版沒問題後，回覆 Issue 與 PR」）：PR #34、#35、#36、#37、#38、#40 各留言（採用方式、與 PR 的差異、收錄版號；出處寫「commit 註明參考的 PR」）後關閉；issue #39 留言（BUG-269 改預設＋設定開關、請回報者以新版驗收；BUG-273 診斷日誌與 `sample` 請求），保持開啟。open PR 0、open issue 只剩 #39。
- **BUG**：BUG-269 / 270 / 271 / 272 維持 FIXED（已隨 `v0.8.3-pre.1` 發佈，待實機驗收後 CLOSED），待驗收清單列 A-42；BUG-273 OPEN 等資料。

---
### D843 2026-12-10 21:58 — `v0.8.3-pre.1` 第一次 CI：macOS build 拿不到 runner 被取消 → 重跑失敗的 job；發版後回覆 issue / PR（使用者指示）

- **CI**（run `48558047924`）：prepare、typecheck、tests、Windows / Linux build、三個 server-bundle 都 success；`build (macos-latest, mac)` cancelled，annotation「The job was not acquired by Runner of type hosted even after multiple attempts」（GitHub macOS arm64 容量不足，job 沒有執行任何步驟）→ `release` skipped，tag 與 Release 都沒有建立（`git ls-remote --tags` 確認）。非程式問題。
- **處置**：`gh run rerun 48558047924 --failed`（只重跑 macOS build 與後續 release）。
- **使用者指示**（21:4x）：「等發版沒問題後，回覆 Issue 與 PR」。留言稿已依最終實作改寫（出處改為「commit 註明參考的 PR」、#34 方案 C＋三點、#36 Command 採用、版號 `v0.8.3-pre.1`）：PR #34～#38、#40 留言後關閉（比照 D752），issue #39 留言、保持開啟（BUG-269 等回報者驗收、BUG-273 等資料）。發佈完成（更版重點、三文件、Pages、link-check）後才送出。

---
### D842 2026-12-10 21:35 — Windows 升級驗收 9 情境全 PASS → 觸發 `v0.8.3-pre.1`

- **驗收**：`windows-upgrade-acceptance.yml` run `48556704377`（A `48553803136`、B `48553811178`，皆從 `main` 建置）：prepare 與情境 1～9 全部 success。
- **發版**：`gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.3-pre.1` → run `48558047924`（版號線 `0.8.3-pre.N` 第 1 版，接續 `v0.8.2`）。CI 綠後依 L150：`gh release edit --notes-file` 更版重點（草稿已備）→ `CHANGELOG.md` / `release-note.md` / `README.md` → push → Pages 綠、首頁版號、link-check → 才回報發佈完成。NSIS 重裝驗收：本版改了安裝程式結束時寫的紀錄內容，已由 W6 升級驗收涵蓋，回報時寫明。

---
### D841 2026-12-10 21:12 — U-187：A，發 `v0.8.3-pre.1` 前先跑 Windows 升級驗收

- **理由**：T1089 改了安裝程式結束請求時寫的紀錄內容（`collectEndedTerminals`，多帶 recovery 前的 claude session id）；CLAUDE.md「Windows PTY holder」節：版本 N 的 quit 行為發佈後就改不了，改到時要跑 W6 `windows-upgrade-acceptance.yml`（只在 GitHub Windows runner，不在開發機）。
- **進度**：`desktop-build.yml`（`ref=main`）A `48553803136`、B `48553811178` 已觸發；兩者完成後以 `-f build_run_a=… -f build_run_b=…` 觸發 `windows-upgrade-acceptance.yml`（9 個情境）。通過後發 `v0.8.3-pre.1`（版號線 `0.8.3-pre.N`，`-pre.N` 最多到 pre.9）。

---
### D840 2026-12-10 21:12 — U-186：A，push `main`

- **push 前檢查**：fetch 後 `origin/main...main` = 0 / 93；`.private/` 對照表全部檢查樣式 0 筆；要推的 commit 新增行與 commit 訊息的金鑰樣式、家目錄路徑、真名 0 筆。
- **push**：`main` `eb781bf3..759f27a0`（T1086～T1103 的產品變更、`f5b75447` 文件修正與塔台記帳）。

---
### D839 2026-12-10 20:58 — U-185：A，T1102 ff 進 `main`；塔台直接修 `docs/log-self-check.md`；push 前檢查全 0

- **T1102**：`ct-merge/T1102` 先 `merge --no-ff main`（只多 `_ct-workorders/**`）→ `main` ff 到 `8da0a8bb`；產品樹與驗收過的 `c45fa1e4` 相同。整合 worktree 已 detach，`ct/T1102` worktree 已 remove；分支 `ct/T1102` / `ct-merge/T1102` 保留到使用者同意刪除。
- **文件小修**（塔台直接處理：文件、非邏輯）：`docs/log-self-check.md` 的 `[gpu] skia graphite` 說明改成新字串（`source=default / setting / env`、Settings 開關、env 優先），範例節註明是 0.8.2 以前的情境；產品 commit `f5b75447`（先於本塔台 commit）。
- **push 前檢查**：`.private/` 對照表全部檢查樣式對追蹤檔 0 筆；要推的 92 個 commit 新增行與 commit 訊息的金鑰樣式、家目錄路徑、真名 0 筆。
- **本 session R-G001 違規 2 次**（BUG-269 / 273 的 `updated_at`、D838 標題先手打時間）都已改成系統時間。

---
### D838 2026-12-10 20:46 — T1103 收單 DONE：T1102 在 `ct-merge/T1102` 合併、驗收全綠，ff 前斷點 E 交 U-185

- **結果**：merge `c45fa1e4`（parent1 `ec7de745` = `base_main_sha`、parent2 `9c877946` = T1102 `validated_sha`），無衝突（`CLAUDE.md`、`tower-inbox.md`、三語系由 git 自動合併，與塔台試算一致），範圍外檔案無。驗收在 `c45fa1e4`：typecheck 0 / 0、`test:unit` 11,157 passed / 626 檔、`vite build` exit 0、inbox 與 i18n 測試 18 檔 241 passed。
- **SHA 比對**：①～③ 成立；`main` 之後只多 `_ct-workorders/**` → ff 前在 `ct-merge/T1102` 合一次 `main`（第 5 步）。`--close-worker T1103` exit 0。
- **待決**：U-185。

---
### D837 2026-12-10 20:42 — U-184：A，T1101 ff 進 `main`；T1102 派合併工單 T1103

- **T1101 結果**：`ct-merge/T1101` 先 `merge --no-ff main`（`main` 只多 `_ct-workorders/**`，第 5 步）→ `main` ff 到 `ec7de745`；ff 後產品檔與驗收過的 `3fffa3e7` 完全相同（57 個）。整合 worktree 已 detach；`ct/T1088`、`T1095`～`T1100` 的 worktree 已 remove（無 `--force`，皆成功）；分支 `ct/T1088`、`ct/T1095`～`ct/T1100`、`ct-merge/T1101` 保留到使用者同意刪除。BUG-269 / 270 / 272 修正與 BUG-273 診斷、PR #35～#38 / #40 參考實作都已在 `main`。
- **T1102**：`git merge-tree` 對 `ec7de745` 試算無衝突，但 `main` 相對其 base 已多產品檔 → 模式 ②，派 T1103（重跑完整驗收）。`docs/log-self-check.md` 的 Skia 舊說明（D830）等 T1103 ff 後塔台直接改，避免讓 `main` 在合併期間多出產品檔。

---
### D836 2026-12-10 20:41 — T1101 收單 DONE：7 個分支在 `ct-merge/T1101` 合併、驗收全綠，ff 前斷點 E 交 U-184

- **結果**（Worker session `550f7d6b`）：依序 T1088 `599f85a2` → T1097 `32a38209` → T1098 `0e92fb9a` → T1099 `1ef55161` → T1095 `a4edf08d` → T1096 `65b1b366` → T1100 `3fffa3e7`；塔台以 `git log --first-parent` 核對每個 merge 的 parent1 = 前一個、parent2 = 各分支 `validated_sha`（第 1 個 parent1 = `base_main_sha` `37de4648`）。衝突只在 #7：`CLAUDE.md`（Logging 節：T1098 的 `[gpu]` 新句子＋T1100 新增一行）、`electron/main.ts`（兩個 import 都留）、`docs/agent-guide/logging.md`（Q-1，相鄰插入，兩邊都留）。範圍外檔案無（57 個變更檔都在 `affects_files`）。
- **驗收**（`3fffa3e7`）：typecheck 0 / 0；`test:unit` 11,151 passed / 626 檔，無失敗；`vite build` exit 0；8 個新測試檔單跑 102 passed；e2e t0787 2 passed（隔離實例）。
- **SHA 比對**：①～③ 成立；`main` 之後只多 `_ct-workorders/**` → ff 前在 `ct-merge/T1101` 再合一次 `main`（第 5 步）。`--close-worker T1101` exit 0。
- **待決**：塔台 `on`（非 yolo）→ 斷點 E，U-184。之後 T1102（PR #34）再派合併工單。

---
### D835 2026-12-10 20:40 — T1102 收單 DONE（PR #34 參考實作：已送出自動收合）；T1101 合併後接著合併

- **結果**（`d25bdf94`、`9c877946`，Worker session `2fb87a93`）：⏸ / 🙋 已送出（`sent` / `held`）的列收合成精簡狀態卡片（膠囊「✓ 已送出 · 時間」/「✓ 已排入待送」、「回答：…」、「修改 / 重送 ▾」），卡片視覺與三語系字串照 PR。三點補強：收合卡片在 `dismiss` 時保留批次勾選框；選項文字只在「選了該選項」時代換（以既有 `selection.other` 判斷，store 不加欄位）；展開後標記照 T0942 顯示整行（前綴下短形）。展開狀態以「展開時的那筆紀錄」判斷，任何新送出（含塔台選擇列、批次行）都會收合。送出路徑、`checkInboxAnswer`、IPC、`menu_open`、已送出紀錄 key、既有 `data-inbox-*`、`HeldAnswerReason`、只用文字節點全部不變；D412 / T1073 的文件、CLAUDE.md 一句與 7 個測試檔照新行為改。驗證（`9c877946`）：typecheck 0、`test:unit` 10,993 passed / 614 檔、`vite build` exit 0。
- **待驗收**：實機看一次卡片版面（深 / 淺色主題）——列入發版後待驗收。PR #34 的留言草稿要改寫成「採用方案 C＋三點補強」。
- **處置**：`--close-worker T1102 --worktree keep` exit 0；`ct/T1102` 與 T1101 的 T1088 / T1097 可能撞 locales / `tower-inbox.md` / CLAUDE.md，等 T1101 ff 後再派合併工單（模式 ②）。

---
### D834 2026-12-10 20:32 — T1101 Q-1（結構化提問）塔台答 A：第 3 個衝突檔 `docs/agent-guide/logging.md` 照解法合併

- **提問**：T1100 合併多出 `docs/agent-guide/logging.md` 衝突（T1096 改「單一 userData 目錄」行、T1100 在其上方插入停頓診斷段落，相鄰不重疊）；前六個 merge 乾淨（`65b1b366`），`CLAUDE.md`、`main.ts` 衝突與塔台試算相同。
- **判斷**：純文件相鄰插入、兩邊都保留、不改邏輯，屬模式 ② 衝突解決範圍（斷點 C，塔台直接裁決）。`--answer --choice 1` exit 0。
- **塔台檢討**：D832 的試算把 T1100 疊在 T1099 之後試、沒有疊上 T1095 / T1096，所以漏掉這個檔；之後試算照工單的實際順序串接。

---
### D833 2026-12-10 20:30 — 更正 D826：PR #34 已是方案 C 的實作，直接參考實作 T1102

- **來源**：使用者指出 PR #34 已有實作可參考（附 `6693cd7b` 連結）。查證：PR #34 只有一個 commit `6693cd7b`（2026-12-09，「auto-collapse sent items into compact status cards」），就是 T1093 評估的版本，也就是外部討論圖上的方案 C。D826「等作者改版 PR」是塔台誤判。
- **處置**：開 T1102（worktree）參考 PR #34 自行實作，補 T1093 指出的三點（收合時可批次放棄、自由回答等於代碼時照原文、收合後看得到實際送出的那一行），並修訂 D412（T0942）/ T1073 的文件與測試。base 為目前 `main`，與 T1101 內的 T1088 / T1097 可能撞 locales / `tower-inbox.md` / CLAUDE.md，合併時處理。

---
### D832 2026-12-10 20:28 — 批次合併工單 T1101（7 個分支，模式 ②）

- **分支**：`ct/T1088` `e7dc3ffd`、`ct/T1097` `5f33d6a9`、`ct/T1098` `f23a9a32`、`ct/T1099` `c94b9458`、`ct/T1095` `05695c51`、`ct/T1096` `b0b158cd`、`ct/T1100` `bb2d5820`；`base_main_sha` `37de4648`。
- **試算**（`git merge-tree` 串接暫時 commit，只寫物件庫）：依 T1088 → T1097 → T1098 → T1099 → T1095 → T1096 乾淨；T1100 與 T1098 在 `CLAUDE.md`（Logging 節相鄰行）與 `electron/main.ts`（`gpu-status-log` import 附近與 Skia / 接線段）衝突 → 排在最後，工單寫明兩邊都保留的解法。
- **驗收**：一次完整驗收（typecheck ×2、`test:unit`、`vite build`、e2e t0787）＋各單新測試單跑；已知偶發（`shared-conout`、`headless-terminal` 5 s）單跑通過即記錄。ff 前斷點 E 交使用者。

---
### D831 2026-12-10 20:28 — T1097 收單 DONE：BUG-272 FIXED（`5f33d6a9`）

- **結果**（Worker session `4f09e424`）：`ClaudeTrustPromptWatcher`（BAT 寫入 claude 啟動命令後 5 分鐘、第一個 hook 前；同時認出兩個提示字串才算，常數附 claude 版本）→ attention 推送 `blockedReason: 'trust'`（優先序在 hook / osc 之後、tower 之前），renderer `isWaitingReason` 接上「等待使用者」⚠️，其他工作區與 detached 都看得到；T1057 Worker／塔台提示不為它響。查詢回傳（`terminal:get-state` / `list` / `wait`）、`TerminalBlockedTracker` 的 reason 值域、`--wait-started` 都不變（source guard）。驗證：typecheck 0 / 0、`test:unit` 11,017 passed / 617 檔、`vite build` exit 0。沒有實機驗證（列入發版後待驗收）。
- **偏離（塔台接受）**：`electron/main.ts`、`electron/remote/headless-entry.ts` 各多一行接線（超出 `affects_files`，比照 T0694 接法、有 source guard）；為配合既有 recovery source guard 調整 `claudeTrust.clearAll()` 位置（`5f33d6a9`）。Worker 把工單寫成 FIXED，塔台改 DONE（L177）。
- **後續候選**：契約 2 塔台本身停在信任提示時，Worker 的 `--submit` Enter 會替使用者回答（預設「No, exit」）——評估 notify-hold 是否也保留 `trust`（低：塔台通常開在已信任的 repo）。
- **處置**：BUG-272 → FIXED；`--close-worker T1097 --worktree keep` exit 0；進批次合併 T1101。

---
### D830 2026-12-10 20:24 — T1098 收單 DONE：BUG-269 FIXED（`f23a9a32`）

- **結果**（Worker session `511f3b80`）：macOS 依 env `BAT_SKIA_GRAPHITE`（`0` 停用 / `1` 不停用）→ 設定 `disableSkiaGraphite`（Settings 進階，只在本機 macOS 視窗顯示，遠端 profile 視窗不顯示——它的設定寫在遠端主機，本機讀不到）→ 預設不停用；Windows / Linux 不變。啟動時在 `main.ts` 本體以 bootstrap 匯出的 `resolvedUserData` 同步讀 `settings.json` 單一鍵：不在 import 期、不呼叫 `app.getPath('userData')`、白名單不動，與 `logger.readSettings` 先例一致——塔台接受。仍只有一個 `disable-features`；日誌帶 `source=`。驗證：typecheck 0 / 0、`vite build` exit 0、`test:unit` 第一輪全綠、`f23a9a32` 重跑 `headless-terminal.test.ts` 一個 5 s 逾時、單跑兩次通過（偶發，列觀察）。
- **後續**：`docs/log-self-check.md` 103–104、183–196 行仍是舊字串與舊建議 → 合併後塔台直接改（文件、非邏輯）；更版重點寫「macOS 預設不再停用 Skia Graphite；GPU 程序反覆當機時可在設定頁停用」。發版後請回報者依 T1098 回報區步驟驗收。
- **處置**：BUG-269 → FIXED；`--close-worker T1098 --worktree keep` exit 0；`ct/T1098` 進批次合併。

---
### D829 2026-12-10 20:24 — T1100 收單 DONE：BUG-273 診斷日誌（`bb2d5820`），BUG-273 改回 OPEN 等資料

- **結果**（Worker session `9c4e763c`）：`[main-stall]`（新檔 `electron/main-stall-monitor.ts`，1 s 計時器、≥ 2 s 記、`unref`、單調時鐘、source guard 無 `Date.now`）、`late pong` 帶毫秒（原字串不動）、`[renderer-longtask]`（`src/lib/long-task-log.ts`，≥ 1 s、1 s 內合併）、`[git] slow <子命令>`（包在既有 `execFileSync` 包裝外、只記子命令名、呼叫本身逐欄不變）。不改 heartbeat / recovery / git 行為逐條確認。驗證：typecheck 0 / 0、`test:unit` 11,007 passed / 616 檔、`vite build` exit 0。
- **處置**：BUG-273 → OPEN（R-G003：仍成立、要做，等合併發版後回報者卡頓當下的日誌＋ `sample`）；`--close-worker T1100 --worktree keep` exit 0；`ct/T1100` 進批次合併。CLAUDE.md 約 117k 字元（超過 100k 目標，原本就在 todo 候選）。

---
### D828 2026-12-10 20:23 — T1088 收單 DONE：BUG-270 FIXED（`e7dc3ffd`）

- **結果**（Worker session `e1bfc009`）：① 日誌：`draft cleared … cause=enter|ctrl-c|history`（含草稿存在秒數、設起類別、期間按鍵類別×次數）、hook 清除另記 `draft keys`、放行記 `release … release=<原因>`；② 事後偵測 `draft stale? … enter-without-submit`（只對 hook 塔台、附 `turn=`）；③ ↑↓ 回原位恢復「沒有草稿」——claude 2.1.331 一般與全螢幕模式實測成立才實作，另加「只在塔台回合確定未進行時套用」的保守保護（回合中 ↑ 會叫出排隊訊息）；④ 草稿提醒 5 分鐘 → 90 s，標題帶實際時間、內文說明類別與多久前、點通知帶出「📨 待送」（renderer 內 DOM 事件、只帶分頁 id，Q-1 條件全部符合）。三語系同步。
- **驗證**（`e7dc3ffd`）：typecheck 0 / 0；`test:unit` 11,036 passed / 615 檔；`vite build` 成功；e2e `t0787-notify-into-blocked-tower` 2 passed（隔離實例）；`notify-hold.test.ts` 未改全過。T0566 / T0788 / T0940 / T0964 / T0972 / T0978 / T0965 / T0968 / T1021 不變式逐條確認。
- **未實測 / 範圍外**：點系統通知能否把背景 BAT 帶到前景依 OS 而定（列入發版後待驗收）；Esc Esc / Ctrl+U 清空仍會留下過時草稿（T1086 方向 2，未做），可用 `draft stale?` 量發生率。`shared-conout.test.ts` 偶發失敗第 2 次出現（T1096 也有），單跑通過。
- **處置**：BUG-270 → FIXED；`--close-worker T1088 --worktree keep` exit 0；`ct/T1088` 進批次合併。

---
### D827 2026-12-10 20:23 — T1099 收單 DONE（PR #36 參考實作）

- **結果**（`8a0ff1c2` Hide 選單、`c94b9458` 快捷鍵，Worker session `33eb5af2`）：行為與 PR 相同；測試較嚴（App.tsx 恰好 3 個 window keydown handler 都經 `appShortcutModifier`、不再直接讀 `.metaKey` / `.ctrlKey`；選單展開位置與分隔線）。`main.ts` 只改 2 行（import＋`buildMenu()` 展開），與 T1098 的 GPU 區段不相鄰。驗證：typecheck 0 / 0、`test:unit` 10,997 passed / 616 檔、`vite build` exit 0。沒有 macOS 實機：驗收步驟列入發版後待驗收。面板自己的 `metaKey || ctrlKey`（Claude / Codex 面板、PathLinker 共 15 處）留待後續候選。
- **處置**：`--close-worker T1099 --worktree keep` exit 0；`ct/T1099` 進批次合併。

---
### D826 2026-12-10 20:22 — U-182：採 PR #34 作者在外部討論提出的方案 C（送出後自動收合），等作者改版 PR

- **來源**：使用者貼上外部討論群組的紀錄與 PR #34 作者畫的三方案對照圖（成員以代稱記錄，不寫姓名；圖中範例資料屬其他專案，不記錄）。作者的方案：A 順序調整＋分隔線、B 卡片容器＋已送出狀態、C 送出後自動收合（精簡狀態列，保留答案與「修改 / 重送」，焦點自然落在未作答的題目）；使用者與另一位成員選 C，作者表示會照 C 修改後送 PR。
- **判斷**：作者的 C 約等於 U-182 選項 B（收合、答案顯示選項文字、改選要先展開），即修訂 D412（送出後保留表單）與 T1073 的已送出顯示。視為 U-182 的答案。
- **處置**：塔台不自行實作，等作者更新 PR #34 後再評估（屆時一併修訂 D412 / T1073 文件與測試；檢查 T1093 指出的三點：收合時批次放棄、自由回答剛好等於選項代碼時的顯示、與 T1088 / T1097 撞 locales / `tower-inbox.md`）。

---
### D825 2026-12-10 20:18 — T1095 收單 DONE（PR #35 / #38 / #40 參考實作）；等批次合併

- **結果**（`161a43d9` #35、`9387d793` #38、`05695c51` #40，Worker session `f8f515a1`）：#35、#38 與 PR 相同（#38 多 2 個測試）；#40 照 PR，另加同檔背景刷新讀檔失敗保留舊內容（只有換檔或手動 ↻ 顯示錯誤），並有突變檢查。Worker 範圍內判斷：`File too large` 不算暫時性失敗、背景刷新也照常顯示——塔台接受（避免一直顯示過時內容）。commit 皆註明參考 PR、無外部 `Co-authored-by`。驗證在 `05695c51`：typecheck 0、`test:unit` 10,987 passed / 615 檔、`vite build` exit 0；T0667 上限與 flush 未改。
- **待驗收**：#35 是純 CSS，沒有自動化驗證——合併發版後列入待驗收清單（snippet 面板停靠左 / 右側欄拖寬拖窄、外框單線、回到分頁不變）。
- **處置**：`--close-worker T1095 --worktree keep` exit 0；照 D824 等批次合併工單。

---
### D824 2026-12-10 20:16 — T1096 收單 DONE（PR #37 參考實作）；合併延後與其他分支一起做

- **結果**（`b0b158cd`，Worker session `359747a5`）：桌面版登入 shell PATH 以每次隨機標記框住、只取最後一組、只丟非絕對項目並去重、換行 / CR / NUL 整段不用、沒有可用值走既有 Homebrew / nvm fallback（行為變更已寫明）；fish 用 `(string join : $PATH)`；不 import `crypto`（`Math.random` / `Date.now`，白名單不動）。commit 註明參考 PR #37、無外部 `Co-authored-by`。`typecheck:electron` 0；`test:unit` 全綠一次、commit 後重跑 `shared-conout.test.ts` 真 node-pty 案例偶發失敗 1 次、單獨重跑 23 / 23 通過（列觀察）。沒有 macOS 實機。
- **合併**：`main` 在 T1096 的 base（`5f799298`）之後已多 T1089 產品檔 → 直接合併判準第 1 條不成立，需模式 ②。其餘分支（T1088、T1095、T1097～T1100）也都會是這種情況 → 塔台決定等一批分支完成後派**一張**合併工單依序合併、跑一次完整驗收（比照 T1077），減少重複驗收。`--close-worker T1096 --worktree keep` exit 0。

---
### D823 2026-12-10 20:10 — U-183：A，issue #39 卡頓 → BUG-273＋只記錄的診斷工單 T1100

- **處置**：開 BUG-273（FIXING，medium，macOS 偶發 11～14 秒無回應、原因未明）；T1100（worktree）只加日誌不改行為：主程序事件迴圈停頓 `[main-stall]`、`late pong` 帶毫秒、畫面程序 `[renderer-longtask]`、git / gh 同步呼叫 `[git] slow <子命令>`（不記路徑與參數）。git handler 改非同步等有資料再決定。issue 回覆時請回報者下次卡住執行 `sample <主程序 PID> 10`。
- **U-182**：使用者問 A / B / C 的優缺點與推薦理由，題目保留待答。

---
### D822 2026-12-10 20:10 — U-181：A，PR #36 參考實作 T1099（macOS Hide 選單＋快捷鍵只認 Command）

- **處置**：T1099（worktree）：`buildMenu()` 在 darwin 加 `hide` / `hideOthers` / `unhide`；`App.tsx` 三個 window 快捷鍵 handler 經 `appShortcutModifier`（macOS 只認 Command、其他平台只認 Ctrl）。面板自己的 15 處 `metaKey || ctrlKey` 不在範圍。commit 註明參考 PR #36，不加外部作者 `Co-authored-by`。

---
### D821 2026-12-10 20:10 — U-180：C，BUG-269 改預設＋設定頁開關 → T1098

- **處置**：BUG-269 → FIXING；T1098（worktree）：macOS 預設不再加 `--disable-skia-graphite`；決定順序 env `BAT_SKIA_GRAPHITE`（`0` 停用 / `1` 不停用）→ 設定開關（macOS 才顯示、預設關、重開生效）→ 預設不停用。設定要在 app ready 前同步讀到，做法須遵守 BUG-119 的 bootstrap import 白名單與「不在 import 期取 userData」，找不到合規做法就問塔台。T1098 與 T1099 都改 `electron/main.ts`（不同段），合併時依序。

---
### D820 2026-12-10 20:10 — U-179：A，T1089 ff 進 `main`

- **結果**：`ct-merge/T1089` 先 `merge --no-ff main`（`main` 只多 `_ct-workorders/**`，收單 SHA 比對第 5 步）→ `main` ff 到 `4e7bd99f`；ff 前後產品檔差異正好是 T1089 的 9 個。整合 worktree 已 detach，`ct/T1089` worktree 已 remove；分支 `ct/T1089` / `ct-merge/T1089` 保留到使用者同意刪除。BUG-271 維持 FIXED，等發版後週清查以日誌驗收（D815）。

---
### D818 2026-12-10 20:08 — T1094 收單 DONE：T1089 已在 `ct-merge/T1089` 合併、驗收全綠，ff 前斷點 E 交 U-179

- **結果**（Worker session `ff0392f4`）：模式 ②，實際無衝突（`CLAUDE.md` 兩節由 git 自動合併，核對兩邊各保留自己的節）。merge `1222c8d7`（parent1 `6271eefa` = `base_main_sha`、parent2 `b42d0317` = T1089 `validated_sha`），變更檔 9 個 = T1089 `affects_files`，範圍外無。驗收跑在 `1222c8d7`：typecheck 0 / 0、`test:unit` 10,987 passed / 614 檔、`vite build` exit 0。
- **SHA 比對**：①～③ 成立；`main` 之後只多 `_ct-workorders/**` → ff 前在 `ct-merge/T1089` 再合一次 `main`（第 5 步）。`--close-worker T1094` exit 0。
- **待決**：塔台 `on`（非 yolo）→ 斷點 E，U-179。

---
### D817 2026-12-10 20:08 — T1093 收單 DONE：外部 PR 與 issue #39 評估；#35 / #38 / #40 → T1095、#37 → T1096 派工，其餘交 U-180～U-183

- **結果**（`fee73bff`，唯讀研究，Worker session `ec06aadb`）：6 個 PR 都可乾淨合併、各自測試在暫存 worktree 通過、都沒有 CI。#35 / #38 / #40 問題存在、實作正確 → 照 PR 參考實作（#40 加「同檔背景刷新失敗保留舊內容」）；#37 方向對但有兩個回歸風險（PATH 有非絕對項目就整個拒絕且不走 fallback、舊 fish 無 `string join -n`），改以 headless T0755 規則實作；#36 Hide 選單可採，macOS 只認 Cmd 會改變既有按法；#34 改了 D412 / T1073 定的已送出顯示，屬設計決定。issue #39：同機開 / 關對照顯示 Electron 45 上停用 Graphite 等於沒有 GPU 合成 → 建議 BUG-269 改預設＋反向逃生口 `BAT_SKIA_GRAPHITE=0`、不做設定頁開關；11～14 秒無回應原因未明，建議開 BUG＋只記錄的診斷工單（主程序事件迴圈停頓、`late pong` 毫秒數、renderer 長任務、git / gh 同步呼叫耗時）。
- **塔台處置**（U-176：A 已授權「可採的自行實作」）：T1095（#35＋#38＋#40，worktree）、T1096（#37，worktree）派工。commit 出處沿用 T1053 前例「Designed from the external PR #NN as a reference only.」，不加外部作者 `Co-authored-by`（D176）；T1093 留言草稿中「以 `Co-authored-by` 註明出處」的字句發布前改成「在 commit 註明參考的 PR」。
- **交使用者**：U-180 BUG-269 處置、U-181 #36 macOS 修飾鍵、U-182 #34 設計、U-183 issue #39 卡頓。#36 Hide 選單、BUG-269 會改 `electron/main.ts`（T1089 剛合併），在 T1094 ff 後再派。GitHub 留言與關閉 PR 在對應實作合入 `main` 後再請使用者確認。

---
### D816 2026-12-10 20:07 — T1090 收單 DONE：claude 沒有單次信任方式，BUG-272 修法交 U-178

- **結果**（`131e9c41`，唯讀研究，Worker session `74459bc5`；內嵌 2.1.331 與系統 2.1.339 實測一致）：信任只存在全域設定檔 `projects["<正斜線路徑>"].hasTrustDialogAccepted`；`--settings`、`--dangerously-skip-permissions` 都帶不進信任；只有未記載的內部 env（`CLAUDE_CODE_SANDBOXED`、`CLAUBBIT`）會跳過，但範圍是所有目錄且改其他行為。提示期間 claude 擋住所有 hooks，所以 `--wait-started` 回 `unconfirmed`。已信任 repo 的子目錄與 worktree（含 `.bat-worktrees`）不會提示。
- **建議**：(b1) `LAUNCH_SUSPECT_PATTERNS` 加信任提示字串、只記日誌；(b3) 文件寫已知限制；(b2) `--wait-started` 帶提示要與 CT 協調格式；方案 5（BAT 看到提示代按 Yes，永久信任、需 Settings 預設關）只在使用者要全自動時再議。不採寫使用者 `~/.claude.json` 與內部 env。
- **處置**：`--close-worker T1090` exit 0；BUG-272 維持 OPEN，修法交 U-178。給 CT 的備註（CT 驗收改用已信任 repo 的 worktree 可避開）待 U-178 後一併轉。

---
### D815 2026-12-10 20:06 — A-41：略過（BUG-271 實機驗收），改由發版後的週清查看日誌

- **回答**：A-41：略過；使用者附問「是指只剩塔台分頁沒在跑時關機，還是工單正在執行時？」（只是問題，照〈放棄／略過〉規則不當指示）。
- **說明給使用者**：兩種都算——關機時有任何 claude 分頁開著（塔台本身也是 claude 分頁）就會進「被中斷的 agent 分頁」；會不會碰到 BUG-271 取決於 Windows 先結束 PTY holder 還是先通知 BAT（T1087 實測 9 次中 4 次），使用者無法控制，所以實機驗收要碰運氣。且修正尚未發版，A-41 開得太早。
- **處置**：A-41 移除；BUG-271 維持 FIXED。驗收改為：修正進交付版後，週清查統計 `[session-end] … from-interrupted=<n>` 與下次啟動 `session=unknown` 的次數（holder 先死的關機仍應有 session）。

---
### D814 2026-12-10 20:03 — U-177：A，T1091 ff 進 `main`；T1089 之後走模式 ② 合併工單

- **T1091**：U-177：A → 合併期間 `main` 只多 `_ct-workorders/**` 記帳 commit（收單 SHA 比對第 5 步）→ 在 `ct-merge/T1091` 再 `merge --no-ff main` 後 `--ff-only`（結果見本條後補）。
- **T1091 結果**：`base_main_sha` `868b667b` → merge `9bea48d2`（parent1 `868b667b`、parent2 `ea38d382`）→ 第 5 步 `merge --no-ff main`（`main` 只多 `_ct-workorders/**`）→ `main` ff 到 `6271eefa`；ff 後相對 `bb22c1f5` 的產品檔只有 T1091 的 4 個。整合 worktree 已 detach；`ct/T1091` worktree 已 remove；分支 `ct/T1091` / `ct-merge/T1091` 保留到使用者同意刪除。
- **T1089**：T1091 進 `main` 後，`main` 相對 T1089 的 base 多了產品檔（CLAUDE.md、scripts、docs），直接合併判準第 1 條不再成立 → 依 merge-workorder 派模式 ② 合併工單（重跑驗收），ff 前同樣斷點 E。

---
### D813 2026-12-10 20:03 — T1089 收單 DONE：BUG-271 FIXED（`b42d0317`）

- **結果**（Worker session `63011615`）：根因成立（recovery 的 `clearAll` 先清 id，兩個結束紀錄的 `collect` 讀 `entries()` 只剩名稱；真 PtyManager 測試重現）。修法：共用 `collectEndedTerminals()`，`ClaudeSessionPersistence.endRecordEntries()` 對 null 的執行中 claude 分頁補 `InterruptedAgentsStore` 的 id（現值優先、agy 不補），日誌 `from-interrupted=<n>`；`PtyManager.getLastServerDeath()` ＋ `recoveryBeforeSessionEnd`（5 s、單調時鐘）在 `[session-end]` 多一行說明關機造成。ERROR 行字串與判死條件不變；「`session-end` 後停用死亡偵測」評估為不做（holder 比 `session-end` 早 20～40 ms 死，擋不到）。
- **驗證**：`typecheck:electron` 0；`test:unit` 10,981 passed / 614 檔（新增 9 項，含 recovery 順序 source guard）；`vite build` exit 0；不變式逐條確認。Worker 把工單寫成 FIXED，塔台改 DONE（BUG 是 FIXED，L177）。
- **塔台核對**：`--worktree-status` 五條判準在 T1091 ff 前成立（`outOfScopeFiles` []、`conflicts` []、`dirty` []）；`--close-worker T1089 --worktree keep` exit 0。
- **處置**：BUG-271 → FIXED；實機驗收列 A-41（Windows 關機後被中斷分頁有 session）。範圍外觀察（agy 分頁 id 在安裝程式結束紀錄被當成 claude id、關機 recovery 後 agy id 不補）列 todo 候選。

---
### D812 2026-12-10 20:03 — T1088 Q-1（結構化提問）塔台答 A：任務 4 擴大到必要的檔

- **提問**：點草稿提醒通知要打開「📨 待送」，清單是 `TerminalThumbnail` 內的 popover，需改 `affects_files` 以外的檔（`TerminalThumbnail.tsx` 監聽 window 事件、新檔 `src/lib/notify-hold-reminder.ts`＋測試，以及已改的 `types/notify-hold.ts`、`path-aware-channels.ts` 說明字串、`notify-hold-contract-tower.test.ts`、`electron.d.ts` 註解）。
- **判斷**：任務 4 本來就要求這個行為，屬範圍內的實作細節（斷點 C，塔台直接裁決）。`--answer --choice 1` exit 0。
- **條件**：window 事件只在本 renderer、不新增 IPC / helper / proxied channel、只帶分頁 id；只有持有分頁的視窗反應；新檔只放純函式；回報區列出所有超出 `affects_files` 的檔與理由。

---
### D811 2026-12-10 20:01 — T1091 收單 DONE＋模式 ① 合併準備（`ct-merge/T1091` `9bea48d2`），ff 前斷點 E 交 U-177

- **結果**（`ea38d382`，Worker session `64db3f89`）：**前提更正**——T1044 起重試就有日誌（helper 經 `onRetry` / `onDone` 寫 `connect-retry` 與 `connect-retry-end`），T1087〈改善計畫〉5 只看了 `_bat-connect-retry.mjs` 檔頭而誤判；T1087 期間 0 筆代表重試沒被觸發。本單補 `connect-retry-end` 的 `retries` 欄位、`connected` 也帶被拒錯誤碼、第一次就連上不寫的端到端測試、docs / CLAUDE.md 一句。保留逐次的 `connect-retry` 行（t1074 e2e 依賴；只在重試時出現），與工單「只寫一筆」的差異塔台接受。`npm run test:unit` 10,973 passed / 613 檔；只改 scripts 與文件，typecheck 不適用。
- **合併**：`--worktree-status` 五條判準全成立（`main` 只在 `_ct-workorders/**` 前進、`validated_sha` = head、`outOfScopeFiles` []、`conflicts` []、`dirty` []、主 checkout 髒檔與 `changedFiles` 不重疊）→ 模式 ①。整合 worktree `ct-merge/T1091`：`base_main_sha` `868b667b`，merge `9bea48d2`（parent1 `868b667b`、parent2 `ea38d382`），產品檔與 `ea38d382` 相同。`--close-worker T1091 --worktree keep` exit 0。
- **待決**：塔台 `auto-session: on`（非 yolo）→ 斷點 E，ff 交 U-177。T1087〈改善計畫〉5 的結論更正為「已有日誌，本期未觸發」。

---
### D810 2026-12-10 20:00 — T1092 收單 DONE：BAT 記憶體每小時取樣已排程到 2026-12-17

- **結果**（`5c414c5d`，Worker session `784f760b`）：`%LOCALAPPDATA%\BAT-mem-sampling\sample.ps1` 只讀 `Win32_Process` 欄位（命令列只在記憶體取 `--type=` 分類，不寫出），每次追加一列到 `samples.csv`；目前使用者的排程工作 `BAT-mem-sampling`（Interactive、Limited、每小時、錯過略過、`EndBoundary` 2026-12-17 23:59）。手動觸發 `LastTaskResult = 0`，第一列：主行程 Private 119.7 MB（與 T1042 同量級）、`bat_total_priv_mb` 969.9。
- **塔台核對**：只改工單檔；排程與移除指令齊全；判讀建議（依 `main_start` 分段算斜率、門檻 > 1 MB/小時或 handle 每天 > +500）交 12-17 清查。
- **已知限制**：`-WindowStyle Hidden` 在部分 Windows 11 設定下可能閃一下視窗；使用者覺得干擾可改 `conhost.exe --headless`。
- **處置**：`--close-worker T1092` exit 0；12-17 清查工單讀 CSV 後執行移除指令（`Unregister-ScheduledTask -TaskName 'BAT-mem-sampling'`、刪目錄）。

---
### D809 2026-12-10 19:53 — U-176：A，GitHub PR #34～#38、#40 與 issue #39 開研究工單 T1093

- **處置**：T1093（唯讀研究、yolo、不隔離）逐一評估 6 個 PR（依 D119 / D752：不直接 merge，可採的自行實作），並就 issue #39 提出 BUG-269 處置建議與「輸入法組字時 11～14 秒無回應」的下一步。致謝留言與 issue 回覆草稿寫在回報區，塔台先給使用者看，對外動作另行確認。Worker 不得對 GitHub 做任何寫入。

---
### D808 2026-12-10 19:53 — U-175：A、B、C、D，T1087 改善計畫四項全開

- **A** → BUG-271（FIXING，medium）：關機時 Terminal Server 先死、結束紀錄遺失 claude session id；修正 T1089（worktree），含關機造成的 recovery 日誌。
- **B** → BUG-272（OPEN，low）：claude Worker 派到新資料夾停在信任提示；先研究 T1090（唯讀，claude 有沒有只對該次 cwd 的信任方式），有安全方式再開修正單。
- **C** → T1091（worktree）：helper 連線重試寫 bat-scripts 日誌，輸出與 exit code 不變。
- **D** → T1092：目前使用者的排程工作每小時唯讀取樣 BAT 記憶體到 2026-12-17（CSV 在 `%LOCALAPPDATA%\BAT-mem-sampling\`，不在 repo），下次週清查判讀；結束後移除排程。
- **撞檔**：T1088 / T1089 / T1091 都可能改 CLAUDE.md（各自的節），合併時依序處理。

---
### D807 2026-12-10 19:52 — T1087 收單 DONE（PLAN-067 第 3 次週清查）；要開哪些單交 U-175；GitHub 6 個 PR＋issue #39 交 U-176

- **結果**（`7c759831`，唯讀研究，Worker session `88bc624e`）：12-01 起日誌全部保留、無缺口、無新 dump；期間新功能（換新對話、關機結束紀錄、升級接回、問答、待送）紀錄正常，6 次升級全部接回 holder。新問題：關機時 Terminal Server 先死（9 次中 4 次）→ recovery 清掉 claude session id → 結束紀錄只剩名稱，12 個分頁只能用 `--resume` 選單（`SessionEndRecorder.collect()` 讀到已清空的 id）。小問題：claude Worker 派到新資料夾停在信任提示（`LAUNCH_UNCONFIRMED` 1 次）、helper 連線重試不寫日誌（T1044 無法驗證）、關機時的 recovery 記成 ERROR。BUG-270 次數交 T1086（已收）。
- **塔台核對**：狀態 DONE、只改工單檔；改善計畫第 1 項的程式位置有讀碼依據；T1042 的 5 項 4 項生效、1 項無法驗證。
- **處置**：PLAN-067 `last_review_at` → `2026-12-10T19:51:28+08:00`、`last_review_workorder: T1087`、〈清查紀錄〉加一列；reminder `weekly-log-review` 下次 12-17；`--close-worker T1087` exit 0。開單範圍交 U-175。
- **GitHub**（使用者 19:51 提醒）：open issue #39（日誌分析：BUG-269 的 macOS Skia Graphite，另提輸入法組字時 11～14 秒無回應）、open PR #34 / #40（同一位外部貢獻者）、#35～#38（#39 的提出者）。依 D119 / D752 慣例（先評估、可採的自行實作、留言致謝後關閉）交 U-176。

---
### D806 2026-12-10 19:50 — U-174：A，BUG-270 修正單 T1088

- **來源**：使用者回覆「U-174：A」（原生選單被使用者關掉，改以文字回答）。
- **範圍**：一張修正單 T1088（worktree 隔離 `ct/T1088`、yolo）：① 補日誌（草稿清除原因、草稿期間按鍵類別計數、放行原因）；② 事後偵測 `enter-without-submit`（只記錄）；③ ↑↓ 回到原位恢復「沒有草稿」——先在隔離環境實測 claude 一般 / 全螢幕模式，成立才做；④ 草稿保留提醒 5 分鐘 → 90 s，標題帶實際時間、內文說明草稿來源類別與時間並提示 Enter /「立即送出」。不做逾時自動放行（D228）、不做 Esc Esc（C 選項未採）。
- **BUG-270** → FIXING。

---
### D805 2026-12-10 19:48 — T1086 收單 DONE：BUG-270 原因是過時的草稿狀態；修正範圍交使用者（U-174）

- **結果**（`7e7dd8e5`，唯讀研究，Worker session `5f5527cf`）：19:32 被保留的是工作區A 塔台的 T2781 完成通知（不是本 repo 塔台）。19:30 一個 ↑ 鍵設起草稿，之後輸入框被清空但 BAT 看不到（只認 Enter / Ctrl+C / `user-prompt-submit`），草稿一直留著；使用者 Enter 時框是空的（之後沒有 submit hook）。12-03 起 6 次 `draft` 保留，4 次真草稿正常、2 次同型過時草稿拖到 5 分鐘提醒。
- **塔台核對**：狀態 DONE、只改工單檔、commit 存在；判定依據（對照組 hook 早於送出約 0.9 s、這兩次沒有 hook）合理；未驗證項（claude 全螢幕模式 ↑↓ / Esc Esc 實際效果）已標明。
- **處置**：BUG-270 維持 OPEN 並補記原因；`--close-worker T1086` exit 0（延遲 10 s）；修正範圍發 U-174。

---
### D804 2026-12-10 19:41 — U-173：A，開本週日誌清查工單 T1087（PLAN-067 第 3 次）

- **來源**：第一百五十八 session 開工，PLAN-067 上次清查 2026-12-03 16:56（T1042），今天滿 7 天，開工提示；使用者選 A。
- **處置**：開研究型工單 T1087，範本 T1042（範圍：2026-12-03 16:56 之後的 debug / bat-scripts 日誌、程序記憶體、CI 失敗）；yolo、`--no-interactive`、不隔離。BUG-270 由 T1086 專查，T1087 只記錄不重複深挖。收單後照 PLAN-067〈收單後〉更新 `last_review_at` 與〈清查紀錄〉。

---
### D803 2026-12-10 19:41 — U-172：A，Worker 通知卡在塔台待送 → 開 BUG-270＋研究工單 T1086

- **來源**：使用者 19:39 截圖（Windows 通知 19:37「塔台有 1 則通知等了 5 分鐘 / Claude CLI · Tower：塔台輸入框有你還沒送出的…」）並問為何 Worker 回報有時卡住、要到塔台按 Enter 才收到。
- **塔台說明**：這是 T0904 契約 2 塔台的通知保護（`draft` 保留）：BAT 判定塔台輸入框有未送出的草稿時，Worker 的 bat-notify 文字＋Enter 留在「📨 待送」；按 Enter 送出或清掉草稿後才放行。誤判草稿過去修過 BUG-227（提示中的單鍵）、BUG-235（claude 取走輸入框）。
- **處置**（使用者選 A）：開 BUG-270（OPEN，medium，待查）；研究工單 T1086 讀 debug 日誌找出當次 `draft set cause=<類別>`、保留與放行的時間線，判斷是誤判（BUG）還是確實有草稿（預期行為，只需改善提示），提出修正方向。唯讀、yolo、`--no-interactive`、不隔離。

---
### D802 2026-12-09 18:36 — 使用者指示：push `main`、刪除已合併的 `ct/*` / `ct-merge/*` 分支

- **來源**：第一百五十七 session 開工後使用者指示（兩項皆同意）。
- **push 前檢查**：`.private/` 對照表的 9 組檢查樣式對追蹤檔 0 筆；要推的 commit 新增行掃金鑰樣式（`sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`PRIVATE KEY`、`batcap.` 權杖）0 筆。
- **push**：`main` `1c3f2c7d..14dc26c4`（`608d72b4` D801、`14dc26c4` 開工記錄），之後 `main` = `origin/main`。
- **刪除分支**（`git branch -d`，皆已是 `main` 的祖先、遠端沒有）：`ct/T1074`～`ct/T1076`、`ct/T1078`～`ct/T1081`、`ct-merge/T1074`、`ct-merge/T1075`、`ct-merge/T1078`、`ct-merge/T1081`，共 11 個。
- **保留**：`ct/T0885`（Rust 評估，D307 保留不合併，worktree 仍在）、`ct/T0886`（node-pty Worker 研究，未合併，D521）；`.ct-integration` worktree（detached）不動。

---
### D801 2026-12-09 16:16 — 收 CT 塔台的 agy 沙箱代理測試（CT D1169 / T0655）：安裝版 helper 預設不被擋，結束待觀察

- **來源**：BMad-Guide 塔台跨 session 訊息（資訊性、不需回覆）。agy 1.5.27＋安裝版 BAT 0.8.2：不帶 `--sandbox` 時安裝版 helper 沒被擋（helper 自己回 `set-role: USAGE`）；帶 `--sandbox` 時沙箱裡連 node 都不能執行。`bat-scripts.log` 12-01～12-02 有 6 筆 `agent: antigravity` 的 `--set-role`，全部 `result OK`、`agentMenu ok`，用的都是安裝版目錄。
- **判斷**：T1081 被擋（EPERM）是因為那次的 `BAT_HELPER_DIR` 在 worktree 的 `scripts/`（agy 工作區外），回報區已記；安裝版在預設設定下不受影響，原本待觀察的問題已有答案。`--sandbox` 下 node 本身不能跑，塔台的任何 helper 與 CT 腳本都不能執行，BAT 端沒有可修的地方。
- **處置**：不支援「agy 帶 `--sandbox` 當塔台」（已知限制，不開單）；從 todo 移除這項待觀察。CT 測試在 `bat-scripts.log` 多出的 3 行 `set-role-without-terminal-id` 可忽略。不回覆 CT。
### D800 2026-12-09 12:31 — U-171：A，改寫本機未推送的 commit 去掉家目錄路徑後 push

- **做法**：`git filter-branch --prune-empty --tree-filter`（範圍只限 `origin/main..HEAD`，遠端歷史不動、不需 force push），只把 T1085 工單裡的 scratchpad 路徑換成 `<使用者資料夾>/…`；原本修正用的 commit 變空被移除。改寫前的 HEAD 留在本機分支 `backup/pre-deid-T1085`。
- **核對**：改寫前後最終 tree 完全相同（`git diff backup/pre-deid-T1085 HEAD` 無差異）；未推送的每個 commit diff 都不含家目錄路徑；去識別掃描 0 筆。
- **SHA 更新**：T1085 product commit `c33b8bc9` → `4dcbbc2d`；T1085 回報區、D798、狀態檔已改。
### D799 2026-12-09 12:30 — U-170：A（push），推之前掃描命中：未推送的 T1085 開單 commit 含家目錄路徑，暫停 push

- **經過**：push 前去識別掃描（工作樹＋未推送 commit 的金鑰樣式）命中 T1085 工單 `related` 的 scratchpad 完整路徑（塔台開單時寫入，含 Windows 家目錄）。已改寫為 `<使用者資料夾>/…`，工作樹掃描 0 筆；但未推送的 T1085 開單 commit diff 仍含原路徑，直接推會把它放進公開歷史。
- **處置**：依 D794 的改進（命中數 = 0 才推）暫停 push，交使用者決定（U-171）：改寫本機未推送的 commit 後再推，或照推。
- **改進**：塔台寫工單引用 scratchpad 檔時一律寫 `<使用者資料夾>/…` 形式，或把草稿放進 repo 再引用。
### D798 2026-12-09 12:24 — T1085 收單 DONE：日誌自行分析文件＋issue 範本＋README 連結（`4dcbbc2d`，D800 改寫前為 `c33b8bc9`）

- **收單**：`docs/log-self-check.md`（196 行）、`.github/ISSUE_TEMPLATE/log-analysis-report.yml`（js-yaml 解析 OK，未加 `config.yml`）、README〈除錯日誌〉加 2 行。草稿 17 個標籤全部有程式依據，另補 Terminal Server recovery 字樣、`[terminal-server]`、`[interrupted-agents]`、`[session-end]`；修正 `[gpu] feature status` 實際格式（`<功能>=<狀態>` 空白分隔）、skia graphite 行每個平台都有、設定名稱「設定 → 進階 → 除錯日誌」、版本看 Help → About、macOS Helper 程序名稱、`bat-scripts.log` 含完整命令列與通知文字（隱私規則同步）。去識別掃描 0 筆。
- **後續**：issue 範本與文件要 push 到 `main` 才生效（U-170）；`worker_auto_close` 已排程回收（exit 0）。
### D797 2026-12-09 12:20 — U-169：A，開 BUG-269（macOS `--disable-skia-graphite` 讓 GPU 合成退回軟體繪圖），先不派工

- **來源**：外部測試者回報（經使用者轉述）：Electron 45 上 macOS 預設的 `--disable-skia-graphite`（T0669 / BUG-164 為避開 Electron 41 Graphite 當機而加）讓 `gpu_compositing=disabled_software`、GPU 程序 `--use-gl=disabled`，視窗開著時 GPU 程序 76～100%；`BAT_SKIA_GRAPHITE=1` 後閒置 12～14%。只在一台 M2 Pro / macOS 27.2.1 驗過，對方正以逃生口實際使用半天觀察舊當機。
- **決定**：U-169 選 A（推薦）：開 BUG-269（OPEN，medium），記下數據與 T0669 來由；等對方實測結果與 GitHub issue，再決定改預設或在設定頁加開關，現在不派工。
- **備註**：回報者經使用者確認為外部測試者A（12:2x 補正 BUG-269、索引與狀態檔）。
### D796 2026-12-09 12:22 — U-168：B，日誌自行分析文件只出繁體中文版

- **來源**：U-168（tower-question）使用者直接回覆「U-168：B」。
- **決定**：T1085 照原範圍只做繁體中文版，不加英文版、不補執行中補充。
### D795 2026-12-09 12:19 — U-167：A，使用者自行用 AI 分析日誌的回報文件放 repo docs＋GitHub issue 範本＋README 連結（T1085）

- **來源**：外部測試者回報 macOS GPU 合成退回軟體繪圖（見 U-169），並提出其他使用者不方便提供完整日誌；使用者要一份 prompt / markdown，讓使用者用自己的 AI 分析後只回報分析結果。塔台先在 scratchpad 起草（日誌位置、可直接複製的 prompt、隱私改寫規則、報告格式、送出前檢查、macOS 範例）。
- **決定**：U-167 選 A（推薦；原生選單被使用者中斷後直接回覆）：放 `docs/log-self-check.md`、新增「日誌分析回報」GitHub issue 範本、README 回報問題處加連結，派 T1085（Worker 核對 prompt 列出的日誌標籤與判讀說明是否與程式一致）。
- **未決**：U-168（是否另出英文版）、U-169（macOS `--disable-skia-graphite` 回報怎麼記）仍開著；U-168 選 A 時以執行中補充加英文版。
### D794 2026-12-09 09:43 — 去識別漏網：T1084 回報區列出檢查樣式字詞，已隨 `a172d5c8` 推送，改寫後再推

- **經過**：push 前掃描印 `hits: 5`，但指令以 `掃描 | tail -1 && git push` 串接，掃描結果沒有擋住 push。命中的是 T1084 回報區一行：Worker 把 `.private/` 檢查樣式的字詞（含一個客戶簡稱與一個縮寫）逐一列出（違反〈公開 repo 去識別化〉「字詞檢查清單不要直接列出真名」）。
- **處置**：改寫該行為「`.private/` 的檢查樣式（全部組）」；工作樹 `git grep` 0 命中；推送。`e2ea365e` / `a172d5c8` 的歷史仍含原文——不 force push（Hard Boundaries），如需清除歷史交使用者決定。
- **改進**：之後 push 前的掃描以「命中數 = 0」作為 push 的條件（掃描腳本命中時 exit 非 0），不再用 `tail` 串接。
### D793 2026-12-09 09:40 — `v0.8.2` 正式版已發佈；BUG-266 / 267 CLOSED

- **CI**：Release run `48202941534` 全綠（prepare、typecheck、tests、server-bundle ×3＋manifest、三平台 build、release；choco skipped）。
- **Release**：`v0.8.2` 非 prerelease、GitHub Latest（2026-12-09T01:38:27Z），4 個安裝檔（`.exe` / win `.zip` / `.dmg` / `.AppImage`）；`server-bundle-v0.8.2` 7 個檔。
- **更版重點**：T1084 草稿 `_ct-workorders/_release-notes-v0.8.2.md` → `gh release edit --notes-file`，已確認不是自動內容；CHANGELOG `[0.8.2]`、release-note、`npm version 0.8.2`（`e2ea365e`）；README 無需更新（版本對照表已到 `0.8.2-pre.9`，CT 6.8.1 需求不變）。
- **NSIS 重裝驗收**：本版不需要（W6 `47085268124` 之後未改安裝程式路徑），直接以 .exe 安裝。
- **網站**：Pages run `48206824757`（`a172d5c8`）build / link-check / deploy 全綠，link-check 1775 成功 0 錯；首頁下載區版號 `0.8.2`。CT 已通知。
- **BUG**：266 / 267 隨本版發佈 → CLOSED；熱區 Open 0 / Fixing 0 / Fixed 0。
- **下一個預覽版線**：`0.8.3-pre.N`（發前確認）。
### D792 2026-12-09 09:12 — U-166：C，發 `0.8.2` 正式版（BUG-266 / 267）

- **來源**：使用者「266、267 已修復待下一版 -> 發版」；`0.8.2-pre.N` 已用到 pre.9，U-166 選 C（`0.8.2` 正式版，選單被使用者中斷後直接回覆「U-166：C」）。
- **關卡**：W6 `windows-upgrade-acceptance.yml` 最近一次 `47085268124`（12-03，head `c4bfa4dc`，已含 T1046 的 `upgrade-interruption.ts`）success；之後安裝程式 / holder / quit / upgrade-interruption 路徑沒有變更 → 不重跑。typecheck / tests 由 `release.yml` 關卡跑。
- **流程**：push `main` → 於 `main` 頂端打 `v0.8.2` tag 並 push（`release.yml`）；同時派 T1084 寫更版重點草稿與 CHANGELOG / release-note / README / `npm version 0.8.2`（照 `v0.8.0` 的格式：本版新增＋0.8.1～0.8.2 線重點＋已知事項）；CI 綠 → `gh release edit --notes-file` → 三文件 push → Pages / link-check → 通知 CT。
### D791 2026-12-09 08:47 — U-165：A，push `main`

- **來源**：U-165（tower-question，原生選單）使用者選 A（推薦）。D787 之後的 T1081 合併、BUG-268 結案與記帳 commit 推到 `origin`；push 前去識別掃描 0 筆。
### D790 2026-12-09 08:41 — BUG-268 CLOSED：linux-acceptance `48196157351` 兩版 t0806 F1～F6 PASS

- **證據**：run `48196157351`（`0.8.2-pre.9`，`main` `c0d05cba`）ubuntu-22.04 / 24.04 皆 success；兩份 `t0806-report.md` F1～F6 全 PASS（F6「Recovery prompt "keep"」）。
- **未結 BUG**：Open 0 / Fixing 0；FIXED 2（BUG-266 產品修正、BUG-267 spec 修正，皆已在 `main`，隨下一版發佈後結案）。
- **push**：D787 之後又有 T1083 合併與記帳 commit 未推送，不沿用 U-164 的授權，交使用者決定。
### D789 2026-12-09 08:31 — T1083 收單（DONE）：`ct/T1081` 併入 `main`（`0fbab0c0`）

- **SHA 比對**：base `4df006b9`；merge `e0a64b39` parent1 `4df006b9` / parent2 `a1540d9a`（= `validated_sha`）；`main` 期間只在 `_ct-workorders/**` 前進 → 整合分支 `--no-ff` 併 `main`（`0fbab0c0`，產品樹與 `e0a64b39` 相同）→ `main` ff。
- **驗收**（在 `e0a64b39`）：typecheck 0 / 0；spec＋fixture 嚴格型別檢查無錯；`t1081` 預設 1 skipped；`playwright --list` 241 tests / 132 files 無載入錯誤；範圍外檔案無。依「遇到問題再回報」直接 ff。
- **清理**：`ct/T1081` worktree 已移除；整合 worktree 已 detach。CT HANDOVER 已 RESOLVED（CT D1158）。
### D788 2026-12-09 08:29 — T1081 收單（DONE）：agy 塔台長形題號協作測試 J1～J13 PASS，已回 CT；合併工單 T1083

- **結果**：J1 成立、J2～J13 run1 / run2 全 PASS（agy 1.5.25 / 1.5.26、gemini-4-neon-high、CT 6.8.0）；證據 `%LOCALAPPDATA%/ct681-accept/bat-evidence/run1/`、`run2/`、`J-results.md`。已以跨 session 訊息回 `BMad-Guide · Tower`（CT 可把 ① 移到「已實測」）。
- **觀察**：① agy 沙箱擋下塔台的 `bat-terminal.mjs --set-role`（EPERM，helper 在 agy 工作區外；本次 helper 是 worktree 的 `scripts/`），塔台以 BypassSandbox 重試成功；安裝版 helper（`Program Files`）是否也被擋未驗 → 列入 todo 候選（下次 agy 塔台實機時確認）。② 測試專案 `auto_commit: on` 但 agy 塔台沒有 commit → 已轉 CT。
- **合併**：`ct/T1081` 只新增 `e2e/t1081-agy-tower-prefix.spec.ts`（opt-in `T1081_RUN=1`）與 `e2e/fixtures/agy-transcript.ts`，`merge-tree` 無衝突；`main` 在 base `15e8b5ff` 之後有 e2e / 產品變更 → 合併工單 T1083（模式 ②，typecheck＋spec 型別檢查＋預設 skip 確認）。
### D787 2026-12-09 08:27 — U-164：A，push `main` 並跑 linux-acceptance 驗 BUG-268

- **來源**：U-164（tower-question，原生選單）使用者選 A（推薦）。
- **動作**：push `main` 到 `origin`（`gowerlin/better-agent-terminal`）；`gh workflow run linux-acceptance.yml -R gowerlin/better-agent-terminal -f version=0.8.2-pre.9`（只驗收、不發版）。t0806 F1–F6 PASS → BUG-268 CLOSED。
### D786 2026-12-09 08:21 — T1082 收單（DONE）：`ct/T1078` / `ct/T1079` / `ct/T1080` 併入 `main`（`8d2a6ecb`）

- **SHA 比對**：base `2ea82f1d`；`264c6897`（p2 `2af62bbd`）→ `87137e22`（p2 `6a72ff28`）→ `e801a322`（p2 `ef35f9af`），parent2 都等於 Worker `validated_sha`；`main` 期間只在 `_ct-workorders/**` 前進 → 整合分支 `--no-ff` 併 `main`（`8d2a6ecb`，產品樹與 `e801a322` 相同）→ `main` ff。
- **驗收**（在 `e801a322`）：typecheck 0 / 0；`test:unit` 10,977 passed；e2e t1074 R1～R6、v072-pre6（含 ⑥b `completed`）、t1066 N1～N10 全部第一次通過；`e2e/linux/*.ts` 型別檢查 0；範圍外檔案無、無衝突。斷點 E 依「遇到問題再回報」直接 ff。
- **清理**：`ct/T1078` / `ct/T1079` / `ct/T1080` worktree 已移除；分支保留到使用者同意刪除；整合 worktree 已 detach。
- **push 前去識別掃描**（D176，`origin/main..main` 47 commits 的新增行與 commit 訊息）：只有 T1081 工單 2 處家目錄路徑 → 改寫成 `%LOCALAPPDATA%/ct681-accept/`；其餘 0 筆（含金鑰樣式）。
- **待使用者**：是否 push `main`，以及推送後跑 `linux-acceptance.yml`（`0.8.2-pre.9`）驗 BUG-268 的 t0806（U-164）。
### D785 2026-12-09 08:09 — T1079 收單（DONE）：BUG-267 → FIXED（spec 讀取競態）；T1078～T1080 合併工單 T1082

- **結論**：CLI 2.1.331 對併入同一回合的訊息有送 `completed`，在 `result` 前（CLI schema 原文＋假 API 時間戳）；⑥b settled 條件比 `completed` 落盤早約 30 ms，spec 讀太早。`pendingSends` 不殘留（`result` 刪 `started` 項、throw 時 finally 清）。
- **修正**：`ct/T1079` `6a72ff28`：⑥b 改等日誌出現 `completed` 再斷言（嚴格度不變）；單元測試加 2 項（`completed` 晚到 / 沒有）；docs 補時序；產品程式 0 行。v072-pre6 spec ×2 全 PASS、單元 30 / 30、`test:unit` 10,965 passed、typecheck 0。
- **合併**：`ct/T1078` / `ct/T1079` / `ct/T1080` 檔案互不重疊、各自與 `main` `merge-tree` 無衝突；`main` 在 base `08bb6a15` 之後多了 T1075 / T1076 的 e2e → 不符直接合併第 1 條 → 合併工單 T1082（模式 ②，三個分支一起，跑 typecheck、`test:unit`、受影響 e2e）。驗收全綠且無範圍外檔案 → 直接 ff（使用者「遇到問題再回報」）。
### D784 2026-12-09 08:07 — T1078 收單（DONE）：BUG-266 → FIXED（`ct/T1078` `2af62bbd`）

- **根因**（已查證）：接回的 PTY 由 `handleReplayList` 登記時沒有 `workspaceId`，要等該分頁自己的 `pty:create` 才補；claude 塔台分頁的 `pty:create` 晚於 Worker（或工作區沒顯示過就不送），`listDeclaredTowers(ws)` 找不到 → `tower-gone`。
- **修正**（Q-1：A）：存的塔台不在清單時，只有「塔台 PTY 執行中、已宣告、主行程不知其工作區」且「BAT 存的塔台分頁工作區 = Worker 工作區」才再綁；`main.ts` 一行接線 `savedWorkspaceOf`；headless 不接線、行為不變。單元測試 12 項、`test:unit` 10,970 passed、typecheck 0 / 0、e2e t1074 R1～R6 ×2（R6：Worker PTY 被結束後重建 → 綁塔台、`bat-notify` exit 0）。
- **候選（未開單）**：面板「▶ 執行」新派工的 `decidePanelWorkerRole` 同樣只比 `instance.workspaceId`，接回後塔台分頁還沒重送 `pty:create` 時可能判 `no-tower`（Worker 評估風險低）。
- **合併**：與 T1079 / T1080 一起開合併工單。
### D783 2026-12-09 08:03 — T1077 收單（DONE）：`ct/T1075` ＋ `ct/T1076` 併入 `main`（`a1f91fb6`）

- **SHA 比對**：① base `193bd052`；② heads `4f4e1a57`（T1075）/ `32325b75`（T1076）= Worker `validated_sha`；③ `d44da1da` parent1 `193bd052` / parent2 `4f4e1a57`、`cdfe94c4` parent1 `d44da1da` / parent2 `32325b75`；⑤ `main` 期間只在 `_ct-workorders/**` 前進 → 整合分支 `--no-ff` 併 `main`（`a1f91fb6`，產品樹與 `cdfe94c4` 相同、不重跑驗收）；④ `main` ff 到 `a1f91fb6`。
- **驗收**（在 `cdfe94c4`）：typecheck 0 / 0；e2e t1075（3）、t1076（1）、t1074（R1～R5）、t1066（N1～N10）全部第一次即通過；範圍外檔案無。斷點 E 依使用者「遇到問題再回報」直接 ff。
- **清理**：`ct/T1075`、`ct/T1076` worktree 已移除；分支與 `ct-merge/T1074`、`ct-merge/T1075` 保留到使用者同意刪除；整合 worktree 已 detach。
- **`ct/T1080`**：`main` 已多了 e2e 檔，不符直接合併第 1 條 → 等 T1078 / T1079 完成後與它們一起開一張合併工單。
### D782 2026-12-09 08:02 — T1080 收單（DONE）：BUG-268 → FIXED（spec 過時）；合併待 T1077 完成後做

- **判斷**：spec 過時，不是產品回歸——reload 後跳 Recovery 提示在 T1006 前就存在（T0110 / T0111），t0806 一直沒回答；T1006 起 B 的 `pty:create` 被 hold 才逾時。Windows 隔離實例重現與修正寫法 2 passed。
- **修正**：`ct/T1080` `ef35f9af`：t0806 reload 後回答「保留」（F1 加 B、F6 加 C 兩處），F1–F6 斷言不變；`docs/agent-guide/linux-ci-acceptance.md` 補陷阱一條；`e2e/linux/` 其他 4 份 reload 都在沒有分頁時，不受影響。
- **待辦**：合併（整合 worktree 目前由 T1077 使用，完成後再合併 `ct/T1080`）；Linux CI 實跑需要推送（`main` 或 `ct/T1080`）後 `gh workflow run linux-acceptance.yml … -f version=0.8.2-pre.9`，推送前問使用者。
### D781 2026-12-09 07:59 — T1078 Q-1 答 A；CT 測試檔就緒，派 T1081（agy 塔台長形題號協作測試）

- **T1078 Q-1**（BAT 通道 `--answer`，choice 1）：根因已查證（接回的 PTY 登記時沒有 workspaceId，塔台的 `pty:create` 比 Worker 晚到）。採 A：`registerPtyHandlers` 加選用 dep，從 BAT 存的分頁資料（`savedTabsFromRegistry`）取塔台工作區，只在塔台 PTY 執行中、宣告已還原、主行程不知道其工作區時使用；`electron/main.ts` 一行接線加進範圍。B（存進 `tower-roles.json`）不做：舊檔沒欄位，第一次升級接回仍失效。
- **CT T0651 收單**（CT D1155）：測試專案 `ct681-accept/proj-agy-xx/`、步驟檔 `agy-bat-test.md`、比對工具已就緒 → 派 T1081（隔離 BAT 實例＋真 agy、不改 agy 家目錄；J1～J13 判定回 CT）。
### D780 2026-12-09 07:55 — U-163：A，BUG-266 / 267 / 268 一起開修正單（T1078～T1080）

- **來源**：U-163（tower-question，原生選單）使用者選 A（推薦）。
- **派工**：T1078（BUG-266，重建的 Worker 再綁接回的塔台，改產品）、T1079（BUG-267，查 CLI 2.1.331 lifecycle，修產品或改 spec）、T1080（BUG-268，t0806 跟上 T1006 的 reload hold 或修回歸）；皆 yolo、worktree 隔離；BUG 三張 → FIXING。
- **注意**：BUG-268 的 spec 只在 Linux CI 跑；`linux-acceptance.yml` 驗證需要推送才能跑新 spec，推送前另問使用者。
### D779 2026-12-09 07:52 — T1076 收單（DONE）：PLAN-038 / 043 / 052 / 058 / 064 / 065 DONE；開 BUG-267 / 268；合併工單 T1077

- **結果**（盤點 25 項）：可驗項目 PASS——docker-acceptance `48186196381` 28 / 28、安裝版 V4.a、PLAN-058 假 API ⑦d / ⑦e / ⑦f、PLAN-064 linux-acceptance `48186184181` 兩版 `[font-check] ok`、新增 `e2e/t1076-font-check-not-linux.spec.ts`（原始碼與安裝版 pre.9 各 1 次）；macos-acceptance `48186191371` P1–P5 PASS（BUG-128 / 130，只記錄）。其餘 17 項需要真模型、作業系統層拖放、第二個 WSL、macOS client、Docker Desktop 真機或 UAC → 無法自動驗收。
- **PLAN 結案**（依 D776）：038 / 052 / 064 / 065 → DONE；043 → DONE，**Phase 3（W5～W8）未開單、延後**，要做時另開 PLAN；058 → DONE，⑥b 斷言失敗另開 BUG-267。未開單候選照舊留在 `todo`（PLAN-052 fetch-fingerprint / docker-acceptance 純函式測試、PLAN-058 卡片等待時可送出）。PLAN IN_PROGRESS 只剩 PLAN-067（常設週清查）。
- **新 BUG**（OPEN，low，待查）：BUG-267（併入同一回合的訊息只有 `queued` / `started`、沒有 `completed`，CLI 2.1.331，使用者可見行為正確）；BUG-268（Linux 驗收 t0806 4 / 4 失敗：reload 後被 Recovery hold，T1006 之後，spec 過時或回歸）。
- **只記錄**：linux-acceptance ubuntu-24.04 t0797 L1 PARTIAL（`--no-sandbox` 來自命令列，runner kernel `7.0.0-1018-aws`，未查）；`e2e/v071-pre2-acceptance.spec.ts` 版本寫死 `0.7.1-pre.2`。
- **合併**：`ct/T1075`、`ct/T1076` 都只動 e2e、`merge-tree` 無衝突，但 `main` 在 base 之後多了 T1074 的 e2e 檔（不符直接合併第 1 條）→ 合併工單 T1077（模式 ②，兩個分支一起，跑受影響 e2e）。驗收全綠且無範圍外檔案時，依使用者「遇到問題再回報」直接 ff（斷點 E 不另問）。
### D778 2026-12-09 07:41 — T1075 收單（DONE）：BUG-265 / 264 / 248 CLOSED、PLAN-073 DONE；合併延到與 T1076 一起

- **結果**：BUG-265（t1066 N9 ×2、新增 N10a / N10b，N1～N10 全過）、BUG-264（C2 / C4）、BUG-248（真 agy 1.5.25，G0～G5 ×2）、PLAN-073（C1 / C3 / C4）全 PASS；Worker 中途兩次 FAIL 都是測試寫法，已修正重跑。
- **PLAN-073 → DONE**：真 WSL / SSH 遠端寫入沒有可拋棄環境、無法自動驗收，依 D776 結案（實機未驗，遇問題開 BUG）；舊 bat-server 兩層停用由單元測試涵蓋。
- **合併**：`ct/T1075`（只動 `e2e/t1066-…spec.ts`、新增 `e2e/t1075-acceptance-ui.spec.ts`）不符直接合併第 1 條——`main` 在 base 之後多了 T1074 的 `e2e/fixtures/electron-isolation.ts` 與 spec（非 `_ct-workorders/**`）；`merge-tree` 無衝突。等 T1076 收單後開一張合併工單（模式 ②）一起併，跑受影響 e2e 確認，worktree `ct/T1075` 保留。
### D776 2026-12-09 07:20 — 清理舊 worktree；待驗項目改自動驗收（T1074～T1076），無法自動驗收的舊項目結案

- **來源**：使用者 2026-12-09「清的舊 worktree，安排自動驗收，無法自動驗收的舊的結案，遇到問題再回報」。
- **worktree**：移除 `ct/T1073`（已併入 `main`、乾淨，分支一併 `-d`）與 `../.ct-integration/better-agent-terminal`（detached `e730488b`，已在 `main`、乾淨）；`ct/T0885` 依 D307 保留。
- **自動驗收**（yolo、worktree 隔離、只加測試不改產品程式、不碰使用者的 BAT）：T1074 接回／升級／日誌類（BUG-259 / 263 / 260 / 261 / 262）；T1075 介面類（BUG-265 / 264 / 248、PLAN-073）；T1076 PLAN 待實機項目（PLAN-038 / 043 / 052 / 058 / 064 / 065，可觸發 `linux-acceptance.yml` / `docker-acceptance.yml` / `macos-acceptance.yml` 對 `0.8.2-pre.9`）。
- **結案規則**：PASS → BUG CLOSED / PLAN DONE；標「無法自動驗收」的項目依本裁示結案（BUG CLOSED、PLAN DONE，註明「實機未驗、依 D776 結案，遇問題重開」）；FAIL → 開 BUG，才回報使用者。
- **不納入**：PLAN-067 週清查（常設流程，照舊 12-10 提示）。
### D775 2026-12-08 18:04 — CT 6.8.0 正式版發佈；GitHub #32 關閉、PLAN-074 DONE

- **來源**：`BMad-Guide · Tower` 跨 session 通知（不需回覆）：`ct-v6.8.0`（2026-12-08 17:59 +0800，Latest，取代 6.7.0），條文與 pre.1 相同（頂層 `id_prefix`＋`inbox_features` `prefix`），正式寫明長形顯示需 BAT `>= 0.8.2-pre.9`、舊 BAT 顯示短形照常回答；Portal 相容表加 v6.8.0 → BAT `>= 0.8.2-pre.9`。另加只提示的自檢代碼 `v2-empty-list`（三個清單寫成 `[]` 時提示），讀者行為不變，T0647 實測 BAT 新舊版讀 `[]` 都正常 → BAT 不用改。`bat_contract` 仍 2、`inbox_features` 值同 pre.1。
- **GitHub #32**：依 D772 / D774 的安排留言（正式版、BAT 版號、行為、CT 說明連結、聯合驗收通過）並關閉。
- **文件**：README 版本對照表與 `docs/agent-guide/tower-inbox.md` 拿掉「目前 6.8.0-pre.1」字樣、改寫成 CT 6.8.0。
- **PLAN-074 → DONE**：T1073 隨 `v0.8.2-pre.9` 發佈、CT 聯合驗收 T0647 PASS、CT 正式版已出；`_backlog.md` 移到 Completed（IN_PROGRESS 8、DONE 26）。使用者實機看題號前綴仍可隨時做，有問題開 BUG。
### D774 2026-12-08 17:15 — PLAN-074 聯合驗收 T0647 全部 PASS（CT D1145）

- **來源**：`BMad-Guide · Tower` 跨 session 通知（不需回覆）。
- **結果**：CT 6.8.0-pre.1 測試塔台 R1～R7（設 XX、換 YY、清掉前綴、沒設前綴）＋Codex 一次，長形文字與回答解析符合條文、每次寫入 check-frontmatter PASS。BAT 端以實際狀態檔 11 份＋CT 範例 3 份＋壞樣本 4 份（`id_prefix` 小寫、放在 `next_ids` 下）跑 tag `v0.8.2-pre.9`（`b6d442f3`）與 `v0.8.2-pre.8`（`f81e176e`）的 parseTowerState / parseTowerStateInbox、InboxPanel、TowerOverview：新 15/15、舊 15/15 PASS（新版長形、送出短形；舊版全短形；壞樣本兩版都短形、skipped 0、不報錯）。T0643 § 5.3 版本組合矩陣 5 列 PASS。BAT 不需修改。
- **CT 小記錄（不影響判定）**：tag 上的 `package.json` 版號比 tag 落後一版 —— 本專案發版流程是 CI 以 `-f version` 打包、發佈後才在文件 commit 以 `npm version --no-git-tag-version` 同步版號，屬既有做法，不改。工單寫的 `e2824abc` 是 tag `b6d442f3` 的父 commit，產品碼相同。
- **下一步**：CT 發 6.8.0 正式版時會通知；屆時關 GitHub #32、PLAN-074 結案（使用者實機確認可並行，不擋結案以外的事）。
### D773 2026-12-08 16:54 — CT 已開 PLAN-074 聯合驗收單 T0647（CT D1143 / D1144）

- **來源**：`BMad-Guide · Tower` 跨 session 通知（不需回覆）。
- **CT 做法**：在 CT repo 外建「設前綴 XX」與「不設前綴」兩個測試專案，以 CT 6.8.0-pre.1 塔台實跑；把實際寫出的 `_tower-state.md` 交給 BAT tag `v0.8.2-pre.9` 與 `v0.8.2-pre.8` 的暫存 clone（放在 CT 驗收目錄）跑解析與 InboxPanel 渲染。使用者選全自動，不動本機 BAT、不動 BAT repo。
- **BAT 端**：不派工，等 CT 回報結果；有 BAT 端 FAIL 時 CT 會附證據路徑，屆時開 BUG。#32 照原安排等 CT 6.8.0 正式版。
### D772 2026-12-08 15:33 — 發 `0.8.2-pre.9`（PLAN-074 題號前綴）；#32 補版號、通知 CT 開聯合驗收

- **使用者**：「發布 0.8.2-pre.9」。
- **去識別化**（D176）：push 範圍新增行與 commit 訊息全部 0 筆 → push `main` `45c176f5..b6d442f3`。
- **發版**：`gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.2-pre.9` → run `48007332703`（headSha `b6d442f3`）全 job success；Release `v0.8.2-pre.9` prerelease、2026-12-08 15:28（UTC+8）、4 個安裝檔；`server-bundle-v0.8.2-pre.9` 7 個附件。本版沒有 codex 相關變更 → 不寫「歡迎協助測試」。
- **文件**：`gh release edit --notes-file` 改寫更版重點；三文件＋`package.json` / lock push `9dbd13ce`（README 版本對照表加 `0.8.2-pre.9` 一列，CT `>= v6.8.0`）。Pages run `48011104171` 綠（build / deploy / link-check），首頁版號 `0.8.2-pre.9`，link-check 1767、0 錯。
- **NSIS 重裝驗收**：本版不需要（未改安裝程式路徑）。
- **GitHub #32**：留言補版號與行為說明，保持 open（等 CT 6.8.0 正式版與聯合驗收）。
- **CT**：跨 session 通知 `BMad-Guide · Tower`（版號、讀法、長 / 短形顯示點、fixture、已知限制），請開聯合驗收單。
- **版號線**：`0.8.2-pre.N` 到 pre.9 用完（`-pre.N` 不發 pre.10）；下一版須換版號線，先問使用者。

---
### D771 2026-12-08 15:00 — U-162：A，T1073 合併回 `main`

- **回答**：U-162：A（使用者以原生選單回答）。
- **處置**：worktree 內 `git merge --no-edit main` → `e2824abc Merge branch 'main' into ct/T1073`（無衝突）；主 checkout `git merge --ff-only ct/T1073` → `main` = `e2824abc`。合併後在 `main` 跑待辦分頁相關測試（`tower-inbox*`、`inbox*`、`src/types/__tests__`）28 檔 362 個全過。未 push、未發版。
- **後續**：PLAN-074 維持 IN_PROGRESS；發 `0.8.2-pre.9`（或測試版）後通知 CT 開聯合驗收單、GitHub #32 補版號；`ct/T1073` worktree 保留（同 T1072 慣例，之後清理）。

---
### D770 2026-12-08 14:57 — T1073 收單（DONE）；Q-1 塔台答 A；合併待使用者決定（U-162）

- **Q-1**（14:55，BAT 問答通道 `--answer` exit 0）：`src/components/InboxPanel.tsx` 不在 `affects_files`，只加 3 個 prop 傳 `idPrefix` → 塔台答 A（範圍內，唯一接線點、改動最小）。
- **收單核對**：`ct/T1073` `fbe857e3`（base `a917dd5b`），15 檔 +721 / −22；worktree 乾淨；`git merge-tree` 對 `main` 無衝突。unit 10963 passed / 44 skipped（612 files）、`vite build` exit 0、typecheck 0 / 0、e2e t0913 1 passed（隔離 runtime）。新測試 28 個（含 CT 三份範例 fixture，`cmp` 相同）；不回歸清單全部通過、既有測試未改。
- **與工單字面差異**：`prefix` 以 `hasInboxPrefixFeature` 另讀，不加進 `INBOX_FEATURES`（既有 T0922 / T0968 測試斷言固定三值）→ 接受，判定仍唯一實作在 `tower-inbox.ts`。
- **顯示點**：題號、勾選框與選項群組 `aria-label`、批次放棄確認句、最近已結、總覽 `next_ids` 的 `user` / `action` 用長形；已送出行、輸入框、`⏸N`、`data-inbox-*`、已送出紀錄 key 維持短形。
- **處置**：Worker 分頁 `--close-worker T1073 --delay-ms 10000 --worktree keep` exit 0；合併回 `main` → U-162。

---
### D769 2026-12-08 14:45 — CT 6.8.0-pre.1 已出（GitHub #32 題號前綴）；PLAN-074 → IN_PROGRESS，派 T1073

- **來源**：BMad-Guide 塔台跨 session 通知。CT 6.8.0-pre.1（CT commit acb6d9a，只打包、沒安裝、沒建 Release）：正式條文在 `memory-protocol.md` § 契約 v2 欄位〈專案前綴〉、頂層欄位表、〈回答格式與解析〉〈前綴〉、相容規則；兩份範例狀態檔 `tower-state-v680-prefix.md` / `tower-state-v680-no-prefix.md`（check-frontmatter PASS）。
- **讀法**（CT 寫明）：`id_prefix` 是頂層字串鍵；只有 `inbox_features` 含 `prefix` 且值符合 `^[A-Z]{2,4}$` 才顯示 `<id_prefix>-<id>`；其他情況照短形、不報錯、不略過。`id` / `menu_open.ids` / `waiting_user` / `next_ids` 照舊短形；回答照舊 `U-48：A`；`bat_contract` 2、`summary_version` 1。6.8.0 起 `inbox_features` 一律含 `prefix`（沒設前綴時不寫 `id_prefix`）。check-frontmatter 新代碼 `v2-id-prefix` / `v2-id-prefix-misplaced` / `v2-id-prefix-ignored`。
- **處置**：PLAN-074 原定「等 6.8.0-pre.1 再派工」（D763）→ IN_PROGRESS；T1073（S，worktree 隔離，yolo）：解析放 `tower-inbox.ts`、`parseTowerStateInbox` 讀頂層鍵；顯示「這一題是誰」的地方加前綴、「送出的文字」維持短形；不改回答、選單交接、已送出紀錄 key、決策頁、IPC。
- **後續**：T1073 完成並有測試版或發版後通知 CT，CT 開聯合驗收單（設前綴／不設前綴 × 新舊 BAT，外加 Codex 塔台文字範本）；GitHub #32 屆時留言補版號。

---
### D768 2026-12-08 14:22 — U-161：A，GitHub #31 留言轉述 CT 6.7.0 並關閉

- **回答**：U-161：A（使用者以原生選單回答）。
- **處置**：`gh issue comment 31 -R gowerlin/better-agent-terminal --body-file` 轉述 6.7.0 的 C6 非 git 例外（仍是擋住項、自訂收工流程是外層）、升級後可拿掉暫時改法、CT 端未在非 git 專案實機跑過、BAT 不需升級；`gh issue close 31 --reason completed`，狀態 CLOSED。
- **剩餘**：#32 等 CT 6.8.0-pre.1（PLAN-074）。

---
### D767 2026-12-08 14:16 — 收到 CT 6.7.0 正式版通知；GitHub #31 轉述待使用者決定（U-161）

- **來源**：BMad-Guide 塔台跨 session 通知（不需回覆）。CT 6.7.0 穩定版取代 6.6.0（2026-12-08 14:10，Latest；公開站與 marketplace 同步）。
- **對 BAT 的影響**：沒有新的 BAT 門檻；`bat_contract` 仍是 2；`--set-role`、`inbox_features`、`menu_open` 都不變；Portal compat 沒加 BAT 列。
- **內容**：#31 收尾清單 C6 非 git 例外（改判「列出本次寫過的塔台檔＋驗證證據」，仍是擋住項；自訂收工流程是外層、CT 清單在最後一步；CT 端未在非 git 專案實機跑過，列 Known unverified）；扁平設定檔支援的文件補註（PLAN-073 詢問）；agy Worker `agentSessionId` 判讀（G13）；另首發 bmad7-guide v7.2.1（與 BAT 無關）。#32 照約定排 CT 6.8.0-pre.1（PLAN-074）。
- **待決**：GitHub #31 要不要轉述 6.7.0 並關閉 → U-161。
- **後續**：BAT README 版本對照表下次發版時檢查是否補 CT 6.7.0（不新增門檻，不急）。

---
### D766 2026-12-08 14:03 — 發 `0.8.2-pre.8`（BUG-265），GitHub #33 補版號後關閉

- **使用者**：開工面板待辦選「1」（push 未推的 14 個 commit、發 `0.8.2-pre.8`）。
- **去識別化**（D176）：`.private/` 檢查樣式＋金鑰樣式對 push 範圍新增行與 commit 訊息全部 0 筆 → push `main` `a54a4f20..f81e176e`。
- **發版**：`gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.2-pre.8` → run `47995660474`（headSha `f81e176e`）全 job success；Release `v0.8.2-pre.8` prerelease、2026-12-08 13:59（UTC+8）、4 個安裝檔；`server-bundle-v0.8.2-pre.8` 7 個附件。本版沒有 codex 相關變更 → 不寫「歡迎協助測試」。
- **文件**：`gh release edit --notes-file` 改寫更版重點；三文件＋`package.json` / lock push `501bee50`（README 版本對照表加 `0.8.2-pre.8` 一列）。Pages run `47998840734` 綠（build / deploy / link-check），首頁版號 `0.8.2-pre.8`，link-check 1763、0 錯。
- **NSIS 重裝驗收**：本版不需要（未改安裝程式路徑）。
- **GitHub #33**：留言補版號與修正說明後關閉（completed）；歡迎升級後仍遇到時回覆重開。
- **待驗收**：BUG-265（倒數最後幾秒切回分頁 / 縮放仍完成換新）；先前的 PLAN-073 / BUG-264 / 259 / 263 / 260 / 261 / 262 / 248 照舊。

---
### D765 2026-12-08 13:21 — U-159：A，T1072 合併回 `main`；U-160：A，GitHub #32 補留言

- **回答**：U-159：A、U-160：A（使用者以原生選單回答）。
- **處置**：`81e8ef70..main` 只有 `_ct-workorders/**` → 模式 ①：`main` 併進 `ct/T1072` 後 `main` `--ff-only`，移除 worktree 與分支。BUG-265 隨下一版發佈後驗收、#33 補版號再關。#32 補留言轉述 CT 6.8.0 定案（顯示前綴、編號欄位不變、舊 BAT 不受影響、決策編號儲存不變），BAT 在 CT 6.8.0 預覽版後跟進；issue 維持 open。另：CT D1134 確認 BAT 解析條件一致。

---
### D764 2026-12-08 13:19 — T1072 收單（BUG-265，`ct/T1072` `e3611884`）；合併交 U-159

- **核對**：工單 DONE；`ct/T1072` = `e3611884`（= validated / head SHA），`main...ct/T1072` 13 檔全在 `affects_files`；worktree 乾淨；unit 10935 passed / 610 files、`npx vite build` exit 0、兩個 typecheck 0；e2e t1066 N1～N9 PASS（N9：倒數最後 4 秒切分頁＋縮放 → `waiting-quiet` → `result=quiet waitedMs=6128` → 完整換新）。`--close-worker T1072 --delay-ms 10000 --worktree keep` exit 0。
- **設計**：新階段 `waiting-quiet`，`TOWER_NEW_CONV_QUIET_WAIT_MAX_MS` = 30 s；守門順序把「有視窗」移到「PTY 安靜」前（輸出成為唯一會等的項目）；守門取消時持有視窗留 30 s 通知＋一次系統通知；T1051〈六〉契約、swap hold、`notify-hold.test.ts` 不變。接受。
- **BUG-265**：FIXED，待合併與發版。
- **待裁示 U-159**：合併回 `main`；U-160：GitHub #32 是否貼 CT 提供的定案說明。

---
### D763 2026-12-08 13:19 — CT 定案 GitHub #32 格式（CT D1125～D1133，CT 6.8.0）；PLAN-074 → PLANNED

- **CT 回覆**：`id` 欄位不帶前綴；頂層新欄位 `id_prefix`（`^[A-Z]{2,4}$`）＋`inbox_features` `prefix`；顯示 `<id_prefix>-<id>`（例 `XX-U-48`）；回答照舊短形；決策編號儲存不變；`bat_contract` 仍是 2；BMad-Guide `_reply-2026-12-08-bat-issue32-id-prefix.md`。
- **處置**：PLAN-074 → PLANNED，記下格式與 BAT 端工作（解析 `id_prefix`、顯示，回答 / 選單交接 / 決策頁不改），工作量 S，等 CT 6.8.0-pre.1 正式條文與範例狀態檔再派工；已回覆 CT 評估，請條文寫明 `id_prefix` 在 frontmatter 頂層。

---
### D762 2026-12-08 13:02 — U-158：A，GitHub #31 / #32 / #33 留言送出（不關閉）

- **回答**：U-158：A（使用者以文字回答）。
- **處置**：`gh issue comment -R gowerlin/better-agent-terminal --body-file` 三則成功：#31 附 CT D1122 結論（6.7.0 非 git 專案 C6 改判、自訂收工流程在外層、暫時改法可沿用）；#32 已轉 CT、BAT 開 PLAN-074、相容要求列必要條件；#33 確認 BUG-265 與改法、修好後補版號。issue 都維持 open：#33 等修正發版後補版號再關；#31 等 CT 6.7.0；#32 等 CT 決定。

---
### D761 2026-12-08 12:57 — U-157：A，GitHub #32（待決題號與決策編號加專案前綴）轉 CT 訂契約，BAT 開 PLAN-074

- **回答**：U-157：A（使用者以原生選單回答）。
- **處置**：HANDOVER `_handover-2026-12-08-github-issues-31-32.md` 請 CT 決定格式與相容規則；BAT 開 PLAN-074（IDEA，low），列 BAT 端預計影響，契約定案再拆單。issue 留言草稿待使用者確認（U-158）。紀錄不寫 issue 中的客戶代號（D176）。

---
### D760 2026-12-08 12:57 — U-156：A，GitHub #31（收尾清單 C6 在非 git 專案永遠擋住）轉 CT 處理

- **回答**：U-156：A（使用者以原生選單回答）。
- **處置**：屬 CT `session-wrapup.md` 規則，寫入同一份 HANDOVER 請 CT 決定 C6 在非 git 專案的處理與「收工」觸發詞重疊的註明；issue 留言草稿待使用者確認（U-158）。

---
### D759 2026-12-08 12:57 — U-155：A，GitHub #33 → BUG-265（medium）→ T1072

- **回答**：U-155：A（使用者以原生選單回答）。
- **處置**：開 BUG-265（FIXING）與 T1072（worktree）：倒數結束只因輸出未安靜時先等安靜（有上限的新常數），重新檢查全部守門才送 `/clear`；超過上限取消（`output-active`）並在畫面留原因；等待期間使用者輸入、取消鈕、新回合等照舊取消；T1051〈六〉契約、notify-hold / swap hold 不變；CLAUDE.md「塔台自動換新對話」節的「任一不符一律取消」一併改寫。issue 留言草稿待使用者確認（U-158）。

---
### D758 2026-12-08 12:41 — 回覆 CT HANDOVER（CT D1117）：agy Worker 的 `bat_whoami` 一律帶 `agentSessionId`，不修改

- **CT 來訊**：agy Worker 自己 `bat_whoami` 的轉述沒有 `agentSessionId`，塔台 `bat_get_state` 有（BMad-Guide `_handover-2026-12-08-bat-agy-whoami-agentsessionid.md` `4ccd796`）。
- **查證**（唯讀）：`terminal:whoami` 自 T0988（`4d6cac65`，`v0.8.1-pre.7`）無條件展開 `agentSessionOf(pm, target)`，與 get-state 同一函式；未知為 `null`、鍵仍在；BAT MCP 原樣交出 JSON。差異是時間：agy conversation id 來自 BAT agy plugin `SessionStart`，Worker 開工當下可能尚未回報。判斷為 Worker 轉述省略 `null` 鍵。
- **處置**：不改程式、不開 BUG；回覆紀錄 `_reply-2026-12-08-agy-whoami-agentsessionid.md`（CLOSED）；建議 CT 以原始 JSON 判斷，取得缺鍵的原始輸出再回報。

---
### D757 2026-12-08 11:55 — 發 `0.8.2-pre.7`（PLAN-073、BUG-264）

- **使用者**：「發布 0.8.2-pre.7」。
- **去識別化**（D176）：`.private/` 檢查樣式＋金鑰樣式對 push 範圍（24 commits）新增行與 commit 訊息全部 0 筆 → push `main` `0c6e8d05..ca180ecf`。
- **發版**：`gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.2-pre.7` → run `47982553758`（headSha `ca180ecf`）。更版重點草稿已寫（新增：總覽直接修改 CT 設定；修正：BUG-264；已知事項含待驗收）；本版沒有 codex 相關變更 → 不寫「歡迎協助測試」。
- **NSIS 重裝驗收**：本版不需要（未改安裝程式路徑）。
- **結果**：run `47982553758` 全 job success；Release `v0.8.2-pre.7` prerelease、2026-12-08 12:20（UTC+8）、4 個安裝檔；`server-bundle-v0.8.2-pre.7` 7 個附件。`gh release edit --notes-file` 已改寫更版重點；三文件＋`package.json` / lock push `07608e79`（README：總覽功能、整合點表、版本對照表各一處）。Pages run `47986016609` 綠（build / deploy / link-check），首頁版號 `0.8.2-pre.7`，link-check 1759 成功 0 錯。
- **待驗收**：PLAN-073（總覽改 project / global 值與移除、WSL / SSH 遠端寫入）、BUG-264；先前的 BUG-259 / 263 / 260 / 261 / 262 / 248 照舊。
- **CT 回覆**（CT D1116）：已收到，CT 端不需動作；「兩種寫法都可、同檔不混用、`--save` 保留原格式、新檔寫 `control-tower:`」已寫進 CT 6.7.0-pre.3 的 `tower-config.md`（未發布），6.7.0 正式版發布時通知 BAT；三個自由輸入鍵改格式仍列下一版考慮。

---
### D756 2026-12-08 11:54 — U-154：A，T1071 合併回 `main`；PLAN-073 實作完成，待發版實機驗收

- **回答**：U-154：A（使用者以原生選單與文字回答）。
- **處置**：`07708eca..main` 只有 `_ct-workorders/**` → 模式 ①：`main` 併進 `ct/T1071` 後 `main` `--ff-only`，移除 worktree 與分支 `ct/T1071`。PLAN-073 維持 IN_PROGRESS，隨 `0.8.2-pre.7` 發佈後實機驗收（含 WSL / SSH 遠端寫入）通過才 DONE；BUG-264 同時驗收。

---
### D755 2026-12-08 11:51 — T1071 收單（PLAN-073 W2，`ct/T1071` `fad27fb4`）；合併交 U-154

- **核對**：工單 DONE；`ct/T1071` = `fad27fb4`（= validated / head SHA），`main...ct/T1071` 13 檔全在 `affects_files`；`electron/handlers/ct-config.ts` 只改檔頭註解；worktree 乾淨；unit 10896 passed / 610 files、元件測試 27、隔離實例 e2e E1–E4 PASS、`npx vite build` exit 0、兩個 typecheck 0。`--close-worker T1071 --delay-ms 10000 --worktree keep` exit 0。
- **補充設計（接受）**：project 整層不可寫時預設 global；鍵層級停用只停儲存 / 移除；「與下層相同」只在所選層有鍵時出現；`bad-adapter-id` 文字不寫死格式；舊 bat-server 第一次儲存被拒才停用（已寫進 docs 已知限制）。
- **CLAUDE.md**：「指揮塔總覽」節唯讀規則改寫（PLAN-073 例外＋必守規則），`##` 標題不變。
- **待裁示 U-154**：合併回 `main`；之後 PLAN-073 隨下一版 `0.8.2-pre.7` 發佈、遠端（WSL / SSH）寫入列實機驗收。

---
### D754 2026-12-08 11:36 — U-153：A，T1070 合併回 `main`，派 W2

- **回答**：U-153：A（原生選單被關閉，使用者以文字回答）。
- **處置**：`fbabce36..main` 只有 `_ct-workorders/**` → 模式 ①：在 T1070 worktree 把 `main` 併進 `ct/T1070`，`main` `--ff-only ct/T1070`，移除 worktree 與分支 `ct/T1070`；接著開 W2 並以 worktree 派工。BUG-264 隨下一版發佈後驗收。

---
### D753 2026-12-08 11:34 — T1070 收單（PLAN-073 W1，`ct/T1070` `b3e490f1`）；BUG-264 FIXED；合併交 U-153

- **核對**：工單 DONE；`ct/T1070` = `b3e490f1`（= validated / head SHA），`main...ct/T1070` 15 檔全在 `affects_files`；worktree 乾淨；unit 10864 passed / 609 files、`npx vite build` exit 0、兩個 typecheck 0；不新增依賴（js-yaml 已 bundle）。`--close-worker T1070 --delay-ms 10000 --worktree keep` exit 0。
- **補充設計（接受）**：移除 map 最後一個條目時一併刪 `control-tower:` 標頭（避免讀成 `null`）；保留字另讀「保留字」行；範圍只收正規整數（拒 `05`）。
- **BUG-264**：FIXED（`ctGlobalConfigPaths` 跟著 `CLAUDE_CONFIG_DIR`，讀寫共用），待合併與發版。
- **待裁示 U-153**：合併回 `main`（模式 ①：把 `main` 的工單紀錄併進 `ct/T1070` 後 `--ff-only`）並派 W2。

---
### D752 2026-12-08 11:20 — U-152：A，PR #25～#30 照草稿留言並關閉

- **回答**：U-152：A（使用者以文字回答）。
- **處置**：`gh pr comment --body-file` ＋ `gh pr close`（皆帶 `-R gowerlin/better-agent-terminal`）6 張全部成功；open PR 剩 0。留言內容：已在 `v0.8.2-pre.5` 以 PR 為參考自行實作、與 PR 的差異與理由、致謝（#29 只做剩下的焦點部分、#30 改做 Codex 預設模型）。

---
### D751 2026-12-08 11:20 — CT 回覆 PLAN-073 HANDOVER：扁平設定檔正式支援，T1070 不需調整

- **CT 回覆**（CT D1106，BMad-Guide `_reply-2026-12-08-bat-ct-config-edit.md` `0ac11ef`）：扁平與 `control-tower:` map 都正式支援（CT 沒有腳本解析設定檔），`tower-config.md` 只寫 map 是文件漏寫、6.7.0 系列補註；同檔混用時建議不自動改結構；執行中塔台要下次開工或 `*rescan` 才套用、`auto-session` 等下次 `--set-role`；三個自由輸入鍵改寫列入下一版考慮。
- **處置**：HANDOVER → CLOSED；T1070 加〈塔台補充（執行中 #1）〉（CT 確認、混用不改結構、W2 生效提示用語）。範圍與驗收不變。

---
### D750 2026-12-08 11:16 — U-151：A，GitHub PR #25～#30 留言致謝後關閉（草稿先給使用者看）

- **回答**：U-151：A（原生選單被關閉，使用者以文字回答）。
- **背景**：GitHub 只有 PR 的 commit 進到 base 分支才標 Merged；#25～#30 是參考後自行重寫（D701～D728，`v0.8.2-pre.5`），只能留言後 Close。
- **處置**：每張寫英文留言（哪些已實作與對應的 BAT 行為、哪些不採用與理由、`v0.8.2-pre.5` 連結、致謝），草稿先給使用者確認，同意後才 `gh pr comment` / `gh pr close`（對外動作）。

---
### D749 2026-12-08 11:16 — U-150：A，現在通知 CT 塔台（扁平設定檔、移除鍵、global 路徑、有效值寫法）

- **回答**：U-150：A（使用者以文字回答）。
- **處置**：跨 session 通知 `BMad-Guide · Tower`，正式紀錄 `_handover-2026-12-08-bat-ct-config-edit.md`。W1（T1070）不等回覆就派：設計是保留檔案原本的格式，與確認結果無關；CT 若要求改，塔台在 T1070 加〈塔台補充（執行中）〉。

---
### D748 2026-12-08 11:16 — U-149：A，PLAN-073 W1 → W2 依序、各自 worktree 隔離；派 W1 T1070

- **回答**：U-149：A（使用者以文字回答）。
- **處置**：開 T1070（W1 主機端：`src/lib/ct-config-edit.ts`、proxied `ct:update-config`、雜湊比對與原子寫入、BUG-264），`isolation: worktree` 派工；W2（畫面與文件）等 T1070 合併回 `main` 後再開單。

---
### D747 2026-12-08 11:16 — U-148：A，開 BUG-264（總覽 global 設定沒跟 `CLAUDE_CONFIG_DIR`），修正併入 W1

- **回答**：U-148：A（原生選單被關閉，使用者以文字回答）。
- **處置**：開 BUG-264（low，FIXING，T1070）；BUG-178 / T0730「global 不動」的判斷因 CT 6.0.0-beta.1 改路徑而過時。

---
### D746 2026-12-08 11:15 — T1069 研究收單（PLAN-073）：推薦逐行改寫＋`ct:update-config`，拆 W1 / W2；交 U-148～U-150；外部 PR 結案方式交 U-151

- **T1069**：DONE（`cc4f23f2`，只改工單檔，session `12808dd0`）；`--close-worker T1069 --delay-ms 10000` exit 0。收單快照略過（本 session 未跑 `*insights sessions`）。
- **研究結論**：js-yaml 重新輸出會丟光註解 → 零依賴逐行改寫單層鍵＋寫回前重新解析驗證（原型 14 案例 PASS）；新增一個 proxied `ct:update-config`（不進 `HELPER_CHANNEL_ROLES`、日誌不記值、雜湊比對防同時修改、暫存檔＋rename）；有效值從已安裝 CT `tower-config.md` 原始儲存格解析，3 鍵只能自由輸入；`methodology*` 一起開放。更正 D743 用語：CT `*config reset` 只改 session，BAT 的「移除此層設定」是刪檔案中的鍵（畫面不寫 reset）。
- **既有落差**：BAT global 候選固定 `<home>/.claude`，CT ≥ 6.0.0-beta.1 已改 `${CLAUDE_CONFIG_DIR:-~/.claude}`（BUG-178 / T0730 判斷已過時）。
- **待裁示**：U-148（是否開 BUG-264 並併入 W1）、U-149（W1 → W2 派工方式）、U-150（何時通知 CT）、U-151（GitHub PR #25～#30 結案方式，對外動作）。

---
### D745 2026-12-08 11:07 — U-147：A，PLAN-073 → IN_PROGRESS，開研究單 T1069 並派工

- **回答**：U-147：A（使用者以文字回答）。
- **處置**：PLAN-073 改 IN_PROGRESS；開研究單 T1069（唯讀，不隔離，yolo、不互動），研究現況、值檢查來源、保留註解的寫法、global 路徑（`CLAUDE_CONFIG_DIR`）、寫入通道與安全、同時修改、畫面、要改的 D184 唯讀規則，最後提出拆單。

---
### D744 2026-12-08 11:06 — U-146：A，PLAN-073 只寫檔＋畫面提示生效時機

- **回答**：U-146：A（使用者以文字回答）。
- **處置**：BAT 只寫設定檔，不通知執行中的塔台；儲存後畫面提示「執行中的塔台下次開工或重讀設定才生效」。不需要和 CT 訂新契約。U-147 仍待回答。

---
### D743 2026-12-08 11:06 — U-145：A，PLAN-073 編輯範圍 = project＋global，可改值也可移除該層設定

- **回答**：U-145：A（使用者以文字回答）。
- **處置**：PLAN-073 範圍定為 project 與 global 兩層都能在總覽改值，也能移除某層的設定、改回繼承下層的值（對應 CT `*config reset`）。U-146 / U-147 仍待回答。

---
### D742 2026-12-08 11:04 — U-144：B，開 PLAN-073（BAT UI 調整 CT global / project 設定，IDEA medium）

- **使用者**：`*plan`「讓 BAT 能直接在 UI 上調整 CT (global / project) 設定參數」，附總覽 `*config` 表截圖。
- **回答**：U-144：B（Medium）。原生選單被關閉，使用者以文字回答 U-144；U-145（編輯範圍）/ U-146（生效方式）/ U-147（下一步）仍待回答。
- **處置**：建 `PLAN-073-ct-config-edit-in-ui.md`（IDEA，功能想法）；記下會改掉 T0701 / D184 的總覽唯讀規則、值檢查以已安裝 CT 的 `tower-config.md` 為準、保留 YAML 註解、`CLAUDE_CONFIG_DIR` 下 global 路徑待核對、遠端要 proxied 寫入、執行中塔台不會自動重讀。

---
### D741 2026-12-07 03:53 — `v0.8.2-pre.6` 發佈（BUG-259 / 263）

- **使用者**：「發布 0.8.2-pre.6」。去識別化檢查 0 筆、金鑰樣式 0 筆 → push `main` `79cad457` → `pre-release.yml -f version=0.8.2-pre.6` run `47691678520` 全綠，release 2026-12-07 03:50（assets 4 個，與上一版相同；`server-bundle-v0.8.2-pre.6` 已發）。
- **更版重點**：`gh release edit --notes-file` 已改寫（修正 BUG-259 / 263、已知事項、Codex 協助測試）；三文件＋package.json 同步 push `af9cfa21`（README 整合點表加 pre.6 一列）；Pages `47694068704` 綠、首頁版號 `0.8.2-pre.6`、link-check 1754 成功 0 錯。
- **NSIS 重裝驗收**：本版不需要（未改安裝程式路徑）。
- **CT**：已跨 session 通知 BMad-Guide 塔台版號、兩個修正與待實機確認項目。
- **待驗收**：BUG-259 / 263 下次升級或 Recovery「保留」接回時看 Worker 的 `agent` / `agentKind` / `workorder` / `yolo`。

---
### D740 2026-12-07 03:18 — U-143：A，T1068 合併回 `main`

- **回答**：U-143：A（使用者以原生選單回答）。
- **處置**：在 T1068 worktree 把 `main` 併進 `ct/T1068`（只帶 `_ct-workorders/**`）後 `git merge --ff-only`，移除 worktree 與分支 `ct/T1068`。BUG-259 / 263 隨 `0.8.2-pre.6` 發佈後通知 CT（兩者都影響 CT 讀到的 Worker 資訊）。

---
### D739 2026-12-07 03:15 — T1068 DONE（`ct/T1068` `377d5403`），BUG-263 FIXED；U-143 合併

- **收單**：DONE、`validated_sha` = `head_sha` = `377d5403`（提交後重跑閘門）；unit 606 檔 / 10623 passed、build、兩個 typecheck 0；相關通過案例 11 組期望值未改。worktree 乾淨；`--close-worker T1068 --worktree keep` exit 0。和 `main` 只差 `_ct-workorders/**`。
- **方向調整（塔台接受）**：Worker 沒照工單建議在分頁存檔另存欄位，改成主行程自己的 `<userData>/worker-launches.json`、綁 pid（同 T0949 塔台宣告還原）：值不經 renderer、pid 不同（空 shell / ⏻ / recovery）不採用、在 `onSurvivingPtys` 同步寫回、不受 registry 快取時機影響。在工單「可調整並說明理由」授權內；多一個新檔 `electron/worker-launch-persistence.ts`（不在 `affects_files`，已說明）。`customEnv` / `workorder` 未動，`--close-worker` 歸屬路徑不變。
- **限制**：升級前由舊版 BAT 派出的 Worker 沒有紀錄，照 T1067 查詢 fallback。隔離實例接回實測未做 → 下一版實機確認 `bat_whoami` `yolo: true` / `agent` 與 log `[worker-launch] restored: …`。

---
### D738 2026-12-07 02:59 — U-142：B，開 BUG-263 並馬上修

- **回答**：U-142：B（使用者以原生選單回答）。
- **處置**：開 BUG-263（low）：接回存活 PTY 後 yolo Worker 失去 yolo 判定（`customEnv.CT_MODE` 不還原），codex Worker 與 PtyManager 內部（agy OSC / plugin 回報、recovery env）仍無 preset；開修正工單，在 T1067 合併進 `main` 後從 `main` 開分支。

---
### D737 2026-12-07 02:59 — U-141：A，T1067 合併回 `main`

- **回答**：U-141：A（使用者以原生選單回答）。
- **處置**：在 T1067 worktree 把 `main` 併進 `ct/T1067`（只帶 `_ct-workorders/**`）後 `git merge --ff-only`，移除 worktree 與分支 `ct/T1067`。

---
### D736 2026-12-07 02:49 — T1067 DONE（`ct/T1067` `f1343c41`），BUG-259 FIXED；U-141 合併、U-142 後續

- **收單**：狀態 DONE、`validated_sha` = `head_sha` = `f1343c41`；unit 605 檔 / 10608 passed、build、兩個 typecheck 0；相關通過案例 8 組期望值未改。worktree 乾淨；`--close-worker T1067 --worktree keep` exit 0。和 `main` 只差 `_ct-workorders/**`。
- **原因**：接回時 `handleReplayList` 只註冊 id；renderer 只在工作區變成作用中時重送 `pty:create` 補 preset，Worker 分頁存檔沒有 preset / workorder。BAT 塔台正常是因為所在工作區啟動時作用中；CT 塔台約 13 分鐘後恢復推斷是使用者切到該工作區。
- **修法**：`PtyManager.isReattached`（唯讀）＋查詢時以已存分頁的 preset / workorder、已還原的 agy id / BAT 注入的 claude session 名稱補空值，不寫進 `PtyInstance`、不覆寫現值。
- **未做**：隔離實例「保留」實測（Worker 無現成腳本，單元測試以真 PtyManager 覆蓋）→ 下一版實機升級接回時確認。
- **後續（待使用者）**：U-141 合併；U-142 接回後 yolo Worker 失去 yolo 判定（`customEnv.CT_MODE` 不還原）、codex Worker / PtyManager 內部（agy OSC、plugin 回報、recovery env）仍無 preset。

---
### D735 2026-12-07 02:36 — BUG-259 → FIXING，開修正工單 T1067（先查根因再修，worktree 隔離）

- **觸發**：使用者第一百五十一 session 指示處理 BUG-259（low）。
- **決定**：一張修正工單 T1067，在工單內先查接回存活 PTY 時 `agentPreset` / workorder 在哪一步遺失（T0108 replay 註冊、`created: false` 重送），再以 BAT 自己存的分頁資料補空欄位；不先開研究單（範圍小、方向已有線索）。
- **界線**：不改 PTY 生命週期、hold / `RECOVERY_PENDING`、holder 協定與 key、`TowerRolePersistence` 同 pid 規則、權杖與角色決定；必須動到就 PARTIAL 回報。不需要 W6 真實升級驗收。
- **派工**：`--mode yolo --no-interactive`、`--isolation worktree`、`--agent default`。修好後隨下一版發佈並通知 CT（BUG-259 由 CT 回報）。

---
### D734 2026-12-07 01:13 — CT 6.6.0 正式版發佈（CT D1059）；塔台換新對話 HANDOVER 結案

- **CT**：`ct-v6.6.0` 2026-12-07 01:07 發佈（Latest），marketplace `ct` / `ct-guide` 6.6.0。BAT README 對照表「需 CT >= v6.6.0」相符，不改。
- **CT 寫的 BAT 行為**：需 BAT `>= 0.8.2-pre.5` 且設定開啟（門檻值不看開關）；取消提示 = 倒數中打字或按取消；exit `3` / `12` 歸「其他」；守門不符取消、CT 不收通知；等不到宣告時保留通知、可「立即送出」。〈實機驗證〉引用 BAT 自動化測試，不寫 BAT 編號；CT 端塔台實機未跑，Known unverified 保留。issue `Control-Tower#2` 已關。
- **BAT 處置**：與 BAT 實作一致，不需動作。`_reply-2026-12-06-bat-tower-auto-new-conversation.md` → `CLOSED`。候選 #1（PR #25）整條鏈完成：T1051 → T1053 → T1064 → T1066，`v0.8.2-pre.5`。

---
### D733 2026-12-07 00:50 — U-140：A，`main` ff 到 `c8e09147`（T1066 e2e spec）；docs 補驗證；CT D1056 確認

- **合併**：`main` 只多 `_ct-workorders/**` → 在 T1066 worktree 把 `main` 併進 `ct/T1066`（`c8e09147`，bookkeeping）後 `git merge --ff-only`；ff 只帶進 `e2e/t1066-tower-new-conversation.spec.ts`。worktree 已移除、`ct/T1066` 已刪。
- **docs**：`docs/agent-guide/tower-new-conversation.md`〈已知限制〉的 Enter / 補全那一點改為已驗證（T1066 N4）；〈驗證〉加 e2e 一行，真人實機項目註明使用者裁示略過。
- **CT D1056**：6.6.0 正式版取消提示改為「倒數期間打任何字或按取消都會取消；`/clear` 之後打字不取消」，CHANGELOG 加〈實機驗證〉寫 BAT 0.8.2-pre.5 以自動化測試驗證；正式版發佈後通知 BAT 版號（定稿單 CT T0626）。
- **熱區**：沒有進行中工單；未結 BUG：BUG-259（OPEN）、BUG-248 / 260 / 261 / 262（FIXED 待驗）。

---
### D732 2026-12-07 00:38 — T1066 DONE：自動化驗收 N1～N8 全 PASS；BUG-241 CLOSED；N2 已轉 CT；U-140 待合併

- **結果**：既有 e2e t0787 2 passed（⑤ 通過，codex 情境也跑了）、t1055 ×3 全過、v072 過；新 spec `e2e/t1066-tower-new-conversation.spec.ts`（`ct/T1066` `a7278984`）N1～N8 全 PASS（連跑 2 次；第 1 次 N5 是測試自己關選單的寫法問題，修正後重跑）。沒有產品問題、沒有改產品程式。
- **重點**：N2 倒數中打字 → `ended … reason=user-input`、沒送 `/clear`；N4 補全清單同時有 `control-tower` 與 `-guide` 時執行的是 `control-tower`（docs〈已知限制〉最後一點可結案）；N5 換新期間 Worker 通知保留到宣告；N6 120 s 停滯 →「立即送出」；N7 Worker `Forbidden`；N8 門檻改值 whoami 跟上、範圍外不存。
- **BUG-241**：CLOSED（t0787 ⑤ 通過）。
- **CT**：N1～N8 結果與 N2 一句話已傳 BMad-Guide 塔台（CT D1054 已說 GA 不等 N2，趕得上就改取消提示）。
- **發版**：沒有產品變更 → 不發 `0.8.2-pre.6`（D731）。
- **觀察（低優先、不開單）**：同一則保留通知的兩行 `[notify-hold] held`，text 行的 `workorder=` 是 Worker 派工工單、enter 行是 `--source`；行為正確，只是日誌欄位來源不一致。
- **合併**：`ct/T1066` 只多 1 個 spec 檔，worktree 乾淨、範圍外 0、無衝突；`main` 之後只多 `_ct-workorders/**` → U-140（斷點 E）：A 把 `main` 併進 `ct/T1066` 後 ff，再補 docs〈已知限制〉〈驗證〉、移除 worktree、刪分支。

---
### D731 2026-12-07 00:13 — 使用者：略過真人驗收，能自動化的自動化，做不到的略過；CT 需要配合的要通知

- **T1066 改寫**：撤 A-40（真人 A1～A10、B2～B5）；改成 worktree Worker：跑既有 e2e t0787（BUG-241）、t1055（×3）、v072，新增 `e2e/t1066-tower-new-conversation.spec.ts`（隔離 BAT＋內嵌 claude＋fake API：N1 DISABLED、N2 打字取消、N3 取消鈕、N4 完整換新且確認執行的是 `control-tower` 不是 `-guide`、N5 換新期間 Worker 通知保留到宣告、N6 停滯與「立即送出」、N7 Worker 被拒、N8 門檻設定）。只加測試、不改產品程式。
- **略過（不驗、不擋）**：中鍵關分頁、連結底線外觀、關分頁焦點、Codex 預設模型、Worker／塔台提示的實際音效與系統通知、遠端與 detached 視窗；都有單元測試，更版重點已列為待驗收。
- **發版**：`v0.8.2-pre.5` 已發佈，之後 `main` 沒有產品變更；T1066 只加 e2e，不另發版。自動化若發現產品問題 → 開 BUG、修好後發 `0.8.2-pre.6`。
- **CT**：通知 BMad-Guide 塔台：BAT 不做真人驗收、S7／T4 的 BAT 端改由 T1066 e2e（N2～N6、N8）涵蓋，不需要為 BAT 寫真人步驟檔；N2 結果出來再傳。

---
### D730 2026-12-07 00:02 — A-39 完成；刪除已合併分支；開 T1066（v0.8.2-pre.5 實機驗收，#25 C）

- **A-39**：使用者回覆完成；安裝版 `0.8.2-pre.5`（exe FileVersion、`bat-terminal.mjs --version` 一致），23:57:59 啟動。
- **分支**：使用者同意刪除 → 本機 12 支以 `git branch -d` 刪除（`ct/T1053`～`T1058`、`T1060`、`T1061`、`T1064`、`ct-merge/T1062`、`T1063`、`T1065`），全部已在 `main`、遠端沒有副本；`ct/T0885`（未合併）不動。
- **T1066**：拆成 A（使用者自己試：中鍵、連結點擊、底線、焦點、Codex 預設模型、提示設定、開換新功能）、B（塔台＋使用者：B1 DISABLED、B2 打字取消、B3 按鈕取消、B4 完整換新、B5 停滯與「立即送出」）、W（B5 由新塔台派的 Worker：測試提問、Worker 呼叫被拒、e2e t0787 / BUG-241、日誌）。B4、B5 會清掉塔台對話，接續步驟寫在塔台狀態待辦。
- **B1**：塔台 00:00 呼叫 `--new-conversation --now` → exit `11` `DISABLED`；`bat_whoami` `towerAutoNewConversation` = `enabled: false`、25 / 30 / 60 → PASS。
- **A-40**：使用者做 A1～A10，回覆結果。

---
### D729 2026-12-06 23:57 — CT 回覆：0.8.2-pre.5 已核對，S7／T4 聯合驗收排在 CT A-17 之後

- **來源**：BMad-Guide 塔台跨 session 訊息（CT D1050／D1051，commit `6baa823`）。
- **CT 核對**：`v0.8.2-pre.5` tag 存在且為 prerelease，`80d06323` 包含在內；README 對照表「需 CT >= v6.6.0」與 CT 預定 GA 版號相同，不改。
- **CT 排程**（CT 使用者裁示 U-39：A）：① CT 使用者先跑 6.6.0-pre.2 隔離實測 A-17（S7、T4 不測）；② CT 判定後開準備單寫 S7／T4 步驟（前提 BAT 0.8.2-pre.5）；③ 步驟檔路徑傳給 BAT，BAT 依它對齊 BAT 端實機驗收單。
- **BAT 處置**：不需動作；#25 C 實機驗收單照 A-39 後開，S7／T4 等 CT 步驟檔再併入或另開；「打字可取消」實機結果出來後通知 CT（CT 收到才改取消提示）。

---
### D728 2026-12-06 23:00 — `v0.8.2-pre.5` 發佈（外部 PR #25～#30 參考實作）

- **CI**：Pre-Release run `47661406467`（headSha `549a4c0f`）全 job success（typecheck、unit tests、三平台 build、server-bundle、release）；Release `v0.8.2-pre.5` prerelease、2026-12-06 22:58（UTC+8）、4 個安裝檔；`server-bundle-v0.8.2-pre.5` 7 個附件。
- **更版重點**：`gh release edit --notes-file` 已寫（新增：塔台自動換新對話、Worker／塔台提示、Codex 預設模型、縮圖中鍵、OSC 8 底線；修正：連結重畫點擊；更新：關分頁焦點；已知事項含待驗收；歡迎協助測試（Codex））。`CHANGELOG.md` / `release-note.md` / `README.md`（CT 版本對照表加一列：自動換新對話需 CT `>= v6.6.0`）；`package.json` / lock 版號同步。
- **NSIS 重裝驗收**：本版不需要（未改安裝程式路徑），直接以 .exe 安裝即可。
- **待驗收**：A-39 使用者安裝後開 #25 C 實機驗收單；通知 CT 版號，雙方聯合驗收 S7（自動換新）/ T4（BAT 門檻）。仍 FIXED 待驗：BUG-260（下次升級）、BUG-261 / 262（12-10 週清查）、BUG-248、BUG-241（e2e t0787）。
- **相關**：D701 / D727 / U-139 / A-39

---
### D727 2026-12-06 22:32 — U-139：A → 發 `0.8.2-pre.5`（W6 不需要）

- **使用者回答**：U-139「A」。
- **W6 判斷**：`v0.8.2-pre.4..main` 沒有改 `build/installer.nsh`、electron-builder / NSIS 範本、PTY holder、`installer-quit-request.ts`、`upgrade-interruption.ts`；`electron/main.ts` 只多新功能的 handler 接線與 `cleanupAllProcesses` 一行 `towerNewConversation?.dispose()` → 照 `_local-rules.md`〈NSIS 重裝驗收只在需要時做〉不跑 W6，回報寫「本版不需要」。
- **去識別化**（D176）：`.private/` 檢查樣式 9 條＋金鑰樣式對 push 範圍（89 commits）新增行與 commit 訊息：只有「使用者帳號名」那條樣式命中 37 筆，全是允許的 `gowerlin` / `Gower_Labs`，其餘 0 → push `main` `35d10f2e..549a4c0f`。
- **發版**：`gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.2-pre.5` → run `47661406467`（headSha `549a4c0f`）。更版重點草稿已寫（新增：塔台自動換新對話、Worker／塔台提示、Codex 預設模型、縮圖中鍵、OSC 8 底線；修正：連結重畫點擊；更新：關分頁焦點；已知事項含待驗收；有 codex 變更 → 歡迎協助測試）。
- **相關**：D701 / D726 / U-139

---
### D726 2026-12-06 22:30 — `main` ff 到 `e730488b`（T1061 / T1064 / T1056 / T1057）；外部 PR 參考實作全部進 `main` → U-139

- **ff**：第 5 步併入 `main` 的工單紀錄 → `e730488b`；`main` `--ff-only ct-merge/T1065` = `e730488b`。整合 worktree `switch --detach`；四個 worktree 乾淨、已移除；分支保留到使用者同意刪。
- **進度**：PR #25（T1053 主機端、T1064 畫面）、#26（T1057）、#27（T1055、T1056）、#28（T1054）、#29 剩下部分（T1058）、#30 的想法（T1060、T1061）都已進 `main`，尚未發佈。
- **待裁示 U-139**：A 發 `0.8.2-pre.5`（含先前 FIXED 待驗的 BUG-260 / 261 / 262 / 248 / 241），之後開 #25 C 實機驗收單、通知 CT 版號、雙方聯合驗收 S7 / T4；B 先開 C 驗收單在隔離實例跑（e2e t0787 確認 BUG-241＋換新對話以內嵌 claude 對假 API），通過再發版；C 先不動。塔台推薦 A：新功能都預設關，實機驗收要真的塔台與使用者操作，發版後驗收比照既有「待驗收清單」流程。
- **相關**：D701 / D718 / D725 / U-139

---
### D725 2026-12-06 22:30 — U-138：A → `ct-merge/T1065` ff 進 `main`

- **使用者回答**：U-138「A」。
- **處置**：本筆 commit 後在整合 worktree 再 `merge --no-ff main`（只有工單紀錄）→ `main` `--ff-only ct-merge/T1065` → 整合 worktree `switch --detach` → 移除 T1056 / T1057 / T1061 / T1064 的 worktree（分支保留）。
- **相關**：D724 / T1065 / U-138

---
### D724 2026-12-06 22:29 — T1065 DONE：`ct-merge/T1065` 合併 T1061 / T1064 / T1056 / T1057，斷點 E → U-138

- **回報**：merge commit `081d334c`（`1bbdd08e` + `fceb9371`）、`f4981448`（+ `835e9f2b`）、`e1fffd1b`（+ `b3976030`）、`2b52d315`（+ `eb2c8623`）；真正有衝突標記的只有 `src/stores/settings-store.ts`（T1056、T1057 兩次，import 與 setter 插入點），兩邊保留、方法還原成完整函式；其他預估衝突檔 ort 自動合併。樹比對 42 檔 = 四支聯集，零 context 逐 hunk 反向套用 105 個 hunk 全 OK；範圍外無；locale 三檔合法 JSON、無重複 key、新增 50 鍵三語一致；`App.tsx` 3 個 `onRoleChanged` 都在 T1025 resync 之前。
- **驗證**：`test:unit` 第一次即全綠 604 檔 / 10596 項；`test:legacy` 472 項；兩個 typecheck = 0；`vite build` exit 0；e2e `v072-pre6-terminal-links` 通過；`t1055-link-click-redraw` 和 v072 一起跑的首跑失敗一次（`static settled #2` 沒開），單檔重跑 2 / 2 通過 → 判定偶發時序，未排除和 T1056 有關；再發生才開 BUG（比照 D218）。
- **塔台核對**：收單五步第 1～3 步符合。CLAUDE.md 實際 114,321 字元（Worker 回報的 166k 是 bytes），在 150k 上限內、超過 100k 目標（T0595 瘦身候選）。斷點 E：非 yolo → U-138。
- **相關**：D719 / D721 / D722 / D723 / T1065 / U-138

---
### D723 2026-12-06 22:21 — T1057 DONE：Worker／塔台事件音效與系統通知（`ct/T1057` `eb2c8623`）→ 合併工單 T1065

- **結果**：Settings → 通知「Worker／塔台提示」三種（Worker 提問、工單完成 ask / yolo、塔台回覆），各自音效 / 音量 / 試聽 / 系統通知，全部預設關（關閉時零 IPC、零日誌）。yolo 由 renderer 從 `terminal:role-changed` 的 `mode` 判斷；`terminal:notify` handler、payload、T0716 守門零 diff。主行程 4 個 `worker-alert:*` 只在本機（不 proxied、不進 `HELPER_CHANNEL_ROLES`）；讀音檔白名單 `path.resolve` 後全等、副檔名、≤ 5 MB 讀前讀後各檢；只由持有分頁的視窗提示。
- **驗證**（Worker 回報）：`test:unit` 599 檔 / 10515 項 0 失敗；`test:legacy` 472 項；兩個 typecheck = 0；`vite build` exit 0；新測試 85 項。
- **偏差（塔台接受）**：① T1025 source guard（`tower-role-restore.test.ts`）`onRoleChanged` 數量 2 → 3：新監聽放在 T1025 effect 之前，排序斷言不變，保護意圖不變。② yolo 只看塔台宣告；塔台沒宣告 mode、Worker 以 yolo 派出時視為 ask（回報時就提示），列已知限制，要涵蓋需改派工 payload（候選，未開單）。③ 路徑比對改成全等（比 PR 嚴）。
- **合併**：四支（T1061 / T1064 / T1056 / T1057）都完成；`main` × T1056 與 T1056 / T1064 / T1057 之間有 Settings 四件組、`App.tsx`、`TerminalPanel.tsx`、CLAUDE.md 插入點衝突 → 開合併工單 T1065（模式 ②，順序 T1061 → T1064 → T1056 → T1057，衝突兩邊都保留、locale 驗 JSON 與三語 key）並派工；ff 前問使用者。
- **相關**：D705 / D718 / D719 / D721 / D722 / T1057 / T1065

---
### D722 2026-12-06 22:18 — T1061 DONE：Codex 面板採用預設模型（`ct/T1061` `fceb9371`）

- **結果**：`codexPanelModel`（存的 `model` → 設定（只限新 session）→ `BAT_DEFAULT_CODEX_MODEL`）；`gpt-5.5` 預設值收斂成一個常數，主行程 `DEFAULT_CODEX_MODEL` 引用它；續接不套設定；新 session 在模型清單到時，模型不支援目前 effort 才校正一次（Q-1 A，`setEffort` 等 `startSession` 完成後才送）；Settings 提示三語改成也涵蓋面板；docs / CLAUDE.md 更新。
- **驗證**（Worker 回報）：新測試 21 項；`test:unit` 597 檔 / 10490 項通過（第一輪 2 筆負載逾時，與本單無關，重跑通過）；兩個 typecheck = 0；`vite build` exit 0。唯一可見差異：新 session 的模型不支援起始 effort 時多一次校正與一則系統訊息；設定留空＋`high` 不會發生。
- **塔台核對**：`--worktree-status T1061` `dirty` / `outOfScope` / `conflicts` 皆空；`--close-worker … --worktree keep` exit 0。等 T1057 完成後，T1056 / T1061 / T1064 / T1057 一起開合併工單（模式 ②）。
- **相關**：D708 / D720 / T1061

---
### D721 2026-12-06 22:17 — T1064 DONE：塔台自動換新對話 B 畫面（`ct/T1064` `835e9f2b`）

- **結果**：preload（`newConversationList` / `-Cancel` / 狀態事件）、store（剩餘時間 = `remainingMs` − 本視窗單調時鐘經過，不比主機時間）、倒數橫幅（取消鈕、停滯 / 失敗警告、無鍵盤 listener、不搶焦點）、縮圖 `🔄` / `🔄!`＋倒數覆蓋層（`pointer-events: none`）、「📨 待送」原因文字＋停滯時「立即送出」、提醒只在持有分頁的視窗發一次、Settings → 進階區塊（預設關、範圍外不存不夾值）、三語 40 鍵。主機端、channel、helper、`notify-hold.ts` 未改；沒有新 Dialog。
- **驗證**（Worker 回報）：新 UI 測試 28 項；`test:unit` 10491 通過、1 筆無關逾時（`tests/bat-terminal-msys.test.mjs`，單獨重跑通過）；兩個 typecheck = 0；`vite build` exit 0；9 個相關既有檔 98 項通過。
- **已知限制**：換新停滯但「📨 待送」沒有保留項目時沒有「立即送出」可按（主機 `sendNow` 需要佇列存在），只能等新塔台宣告或 PTY 結束；之後的通知會被保留、等使用者在出現保留項目時再按。列為候選（低），C 實機驗收時觀察。
- **塔台核對**：`--worktree-status T1064` `dirty` / `outOfScope` / `conflicts` 皆空；和 `ct/T1056` 有衝突（同一批 Settings / locales 插入點）；`--close-worker … --worktree keep` exit 0。等 T1057 / T1061 完成後開一張合併工單（模式 ②）。
- **相關**：D713 / D718 / T1064

---
### D720 2026-12-06 22:12 — T1061 Q-1：A，Codex 面板新 session 一律校正 effort 一次（只在模型不支援時改）

- **提問**：`addTerminal` 一律預填 `agentParams.effortLevel = high`，「分頁沒有存 effort 才校正」的條件永遠不成立（T1059〈2-6〉前提錯）。
- **答覆**：A（Worker 推薦）。新 session（非續接）在模型清單到時以 `codexEffortForModel` 校正一次，不看是否存過；只在模型不支援目前 effort 時改，和換模型時的 `autoCorrectCodexEffort` 一致；續接不動。補測試「設定空＋`high` → 不改」確認零變化；docs 寫明。BAT 問答 `--answer --choice 1`，工單已寫「塔台答覆 Q-1」。
- **相關**：D708 / T1059 / T1061

---
### D719 2026-12-06 22:09 — T1056 DONE：OSC 8 連結底線設定（`ct/T1056` `b3976030`，預設不改外觀）

- **結果**：Settings → 外觀「連結底線」（`default` / `dotted` / `dashed` / `solid` / `none`＋深淺 10～100%）。預設 `default`：不安裝 patch、不讀 xterm 內部；切回 `default` 時還原原本的 getter。只改「有 `urlId`、格子沒有自己的底線樣式」的格子，`ESC[4m` 連結維持 xterm 原樣（比 PR #27 保守）；找不到內部結構就跳過、只記一行。即時套用不新增 fit。
- **驗證**（Worker 回報）：`test:unit` 589 檔 / 10381 項通過；真 xterm 測試 26 項＋Settings UI 5 項；兩個 typecheck = 0；`vite build` exit 0；`terminal-file-links` / `terminal-link-click` / `terminal-tracking-links` 不受影響。
- **塔台核對**：`--worktree-status T1056` `dirty` / `outOfScope` 空；`conflicts` = `src/stores/settings-store.ts`（`main` 已有 T1060 的 `setCodexDefaultModel`，同一區塊插入）→ 需要合併工單模式 ② 解衝突；`--close-worker … --worktree keep` exit 0。等 T1057 / T1061 / T1064 完成後一起開合併工單，避免同一批 Settings 檔重複解衝突。
- **相關**：D705 / D715 / T1056

---
### D718 2026-12-06 22:05 — `main` ff 到 `80d06323`（T1060 / T1053）；通知 CT 介面定稿；派 T1064 / T1057 / T1061

- **ff**：第 5 步併入 `main` 的工單紀錄 → `80d06323`；`main` `--ff-only ct-merge/T1063` = `80d06323`。整合 worktree `switch --detach`；T1053 / T1060 worktree 乾淨、已移除；分支保留到使用者同意刪。
- **通知 CT**：回覆稿 `_reply-2026-12-06-bat-tower-auto-new-conversation.md`〈追記〉寫 T1051〈六〉定稿（指令、exit `0` / `13` / `11` / `12 <原因>` / `3` / `1`、stdout、`bat_whoami` 鍵、流程、Worker 通知放行、取消、契約版本、和提案只有相加差異、尚未發佈），`local_workorder` 更新；跨 session 通知 BMad-Guide 塔台。
- **派工**：T1064（#25 B 畫面，worktree）、T1057（#26 音效通知，依賴 T1053 已滿足）、T1061（Codex 面板；塔台補上：同時改 Settings 提示三語與 docs〈已知限制〉、CLAUDE.md，`affects_files` 加 `SettingsPanel.tsx` / `src/locales/` / `CLAUDE.md`）。與 T1056 並行，Settings 四件組在各自區塊插入，合併工單依序處理。#25 C 實機驗收（含 e2e t0787 確認 BUG-241）等 T1064 合併後開。
- **相關**：D701 / D713 / D716 / D717 / T1057 / T1061 / T1064

---
### D717 2026-12-06 22:04 — U-137：A → `ct-merge/T1063` ff 進 `main`

- **使用者回答**：U-137「A」。
- **處置**：本筆 commit 後在整合 worktree 再 `merge --no-ff main`（只有工單紀錄）→ `main` `--ff-only ct-merge/T1063` → 整合 worktree `switch --detach` → 移除 T1053 / T1060 的 worktree（分支保留）。之後通知 BMad-Guide 塔台介面定稿、開 #25 B、派 T1057 / T1061。
- **相關**：D716 / T1063 / U-137

---
### D716 2026-12-06 22:03 — T1063 DONE：`ct-merge/T1063` 合併 T1060 / T1053 無衝突，斷點 E → U-137

- **回報**：merge commit `ed0f5ac2`（`22e91a13` + `99f9e5c8`）、`73a8e8e2`（`ed0f5ac2` + `bbe0fbb1`）；樹比對 47 檔 = 兩支聯集，四個共同檔兩邊的 hunk 都在（`git apply -R --check`），範圍外無；`test:unit` 第一次即全綠 595 檔 / 10470 項；`test:legacy` 472 項；兩個 typecheck = 0；`vite build` exit 0。
- **e2e t0787 未跑**：spec 用內嵌真的 `claude.exe`（對假 API）當塔台、第二個測試用真 codex TUI，工單禁止執行 claude / codex → BUG-241 仍待另單確認（之後 #25 C 實機驗收單可一併跑）。
- **塔台核對**：收單五步第 1～3 步符合（parent 正確、兩支 head = `validated_sha`）。斷點 E：非 yolo → U-137。ff 前照第 5 步併入 `main` 的工單紀錄。
- **相關**：D712 / D713 / D715 / T1063 / U-137

---
### D715 2026-12-06 21:59 — `main` ff 到 `22e91a13`（T1058 / T1054 / T1055）；派 T1056、合併工單 T1063（T1060＋T1053）

- **ff**：收單五步第 5 步再併一次 `main`（只有工單紀錄）→ `22e91a13`（parent1 `277da124`、parent2 `863321c4`）；`git merge --ff-only ct-merge/T1062` → `main` = `22e91a13`（第 4 步符合）。整合 worktree `switch --detach`；T1054 / T1055 / T1058 的 worktree 乾淨、已 `worktree remove`；分支保留到使用者同意刪。
- **接著**：T1056（OSC 8 底線設定，依賴 T1055 已滿足）派工；合併工單 T1063（`ct/T1060` → `ct/T1053`，模式 ②，base `22e91a13`；e2e 跑 t0787 順便確認 BUG-241，跑不了寫原因）派工。
- **相關**：D711 / D714 / T1056 / T1063

---
### D714 2026-12-06 21:58 — U-136：A → `ct-merge/T1062` ff 進 `main`

- **使用者回答**：U-136「A」。
- **處置**：本筆 commit 後在整合 worktree 再 `merge --no-ff main`（只有工單紀錄）→ `main` `--ff-only ct-merge/T1062` → 收單五步第 4 步 → 整合 worktree `switch --detach` → 移除 T1054 / T1055 / T1058 的 worktree（分支保留到使用者同意刪）。結果補在下一筆。
- **相關**：D711 / T1062 / U-136

---
### D713 2026-12-06 21:30 — T1053 DONE：塔台自動換新對話 A（主機端＋helper，`ct/T1053` `bbe0fbb1`）

- **結果**：照 T1051〈五〉〈六〉自行實作。控制器 `electron/tower-new-conversation.ts`（不 import electron、本機與 headless 共用）；放行只認同一 PTY 新的 `--set-role tower`（新 `PtyManager.getTowerDeclarationCount`，⏻ / 重開還原 / pid 變更不算）；swap hold 在提示原因之後、停滯時才可「立即送出」；`emitKeypress` 未改、`notify-hold.test.ts` 未改；`authorizeHelperInvoke` 收 `now` / `countdownSeconds`（PR 的 `--countdown` 漏洞已補，有真 RemoteServer 測試）；helper exit `0` / `13` / `11` / `12 <原因>` / `3` / `1` 與 stdout 照定稿；`bat_whoami` 多 `towerAutoNewConversation`，MCP 仍全唯讀。
- **驗證**（Worker 回報）：`test:unit` 10384 項通過 0 失敗；`test:legacy` 472 項通過；兩個 typecheck = 0；`vite build` exit 0；headless 端到端測試涵蓋 exit `11` / `12 not-contract-tower` / `12 hooks-not-ok` / Worker `Forbidden`。既有守門只相加或逐字更新，沒有放寬。
- **注意**：① Worker 修正測試前，新 helper 測試的 `--help` 約 3 次寫進使用者真實的 `bat-scripts.log`（只有 `--help` 事件，無權杖 / 內容），測試已改用臨時目錄。② CLAUDE.md 加新小節後約 110.7k 字元（目標 ≤ 100k，加之前已超過），T0595 瘦身仍是候選。
- **塔台核對**：`--worktree-status T1053` `dirty` / `outOfScope` / `conflicts` 皆空；`git merge-tree` 和 `ct-merge/T1062`、`ct/T1060` 皆無衝突；`--close-worker … --worktree keep` exit 0。
- **下一步**：U-136 之後開合併工單（T1060＋T1053）；合併後依 T1051〈六〉通知 BMad-Guide 塔台，開 #25 B（畫面）；T1057 也等這次合併。
- **相關**：D702 / D704 / T1051 / T1053

---
### D712 2026-12-06 21:28 — T1060 DONE：Codex 預設模型 W1（`ct/T1060` `99f9e5c8`）；塔台接受兩條 source guard 的最小放寬

- **結果**：全域 `codexDefaultModel`；有值時 codex-cli 分頁（新開 / 還原 / 預設分頁 / ⏻）與派工（helper、「▶ 執行」、worktree 重組、headless）帶 `-m`；留空 / 無效時命令逐字不變；resume 與自訂參數已指定模型時不帶。daemon 查證：codex `daemon_startup.rs` 的 `config_exclusion` 不看 `-m`（寫進 docs）。
- **驗證**（Worker 回報）：`test:unit` 588 檔 / 10334 項通過（第 1 次 headless e2e 時序抖動 4 項，重跑通過）；兩個 typecheck = 0；`vite build` exit 0；既有 codex 派工 / 信任 / resume / daemon 測試期望值未改、`bat-mcp-launch` 5 / 4 / 1 未動。
- **偏差（塔台接受）**：`blocked-hooks-launch.test.ts` 與 `interrupted-agents-codex.test.tsx` 兩條 source guard 逐字釘住 `resumeCodexCliTab` 那一行（T1059 沒列到），只放寬成接受結尾 `, undefined, { resume: true })`，仍要求傳分頁 id、呼叫數 6 不變——是設計本身要求的改動，保護意圖不變。Settings 提示目前只寫 CLI / 派工，T1061 完成時要一併改三語提示與 docs〈已知限制〉。
- **塔台核對**：`--worktree-status T1060` `dirty` / `outOfScope` / `conflicts` 皆空；`git merge-tree ct-merge/T1062 ct/T1060` 無衝突；`--close-worker … --worktree keep` exit 0。合併：U-136 之後另開合併工單。
- **相關**：D708 / D709 / T1060 / T1061

---
### D711 2026-12-06 21:27 — T1062 DONE：`ct-merge/T1062` 合併 T1058 / T1054 / T1055 無衝突，斷點 E → U-136

- **回報**：模式 ② 實際無衝突；merge commit `d08b73d5`（`cc732067` + `379856fb`）、`c1b009f3`（`d08b73d5` + `4e4076d4`）、`277da124`（`c1b009f3` + `dd9362b1`）；樹比對 = 三支聯集 14 檔、範圍外無；`test:unit` 586 檔通過、1 檔偶發逾時（`headless-blocked-state-e2e.test.ts` T0600，和本次改動無關，單檔重跑 8 / 8 通過）；兩個 typecheck = 0；`vite build` exit 0；e2e t0531 / t0532 / t1055 / v072-pre6 4 支通過。
- **塔台核對（收單五步）**：第 1～3 步符合（`base_main_sha` `cc732067`、三支 head = 各自 `validated_sha`、parent 正確）。第 5 步：`main` 期間只在 `_ct-workorders/**` 前進 → 在整合 worktree `merge --no-ff main` → `bee833d5`（產品樹不變，不重跑驗收）。
- **斷點 E**：非 yolo（`auto-session: on`）→ U-136 問使用者是否 ff。ff 前若 `main` 又因工單紀錄前進，照第 5 步再併一次。
- **相關**：D706 / D707 / D710 / T1062 / U-136

---
### D710 2026-12-06 21:19 — T1055 DONE：連結列被重畫時的點擊補救（`ct/T1055` `dd9362b1`）→ 合併工單 T1062

- **結果**：新模組 `src/lib/terminal-link-click.ts`（`createRedrawnLinkClicks`）以三種連結的公開 hover / leave 追蹤，mouseup 時左鍵、`detail ≤ 1`、同一格、沒有新的拖曳選取、同一目標、且 gate 沒被這個事件用過，才呼叫原本的 activate 一次。`createLinkActivationGate` 多 `seen(event)`（只查不佔），既有呼叫端行為不變；不讀 xterm 內部。
- **驗證**（Worker 回報）：新測試 24 項（真 xterm，含「沒有本模組時重畫就不開」的對照）；`test:unit` 585 檔 / 10321 項通過；兩個 typecheck = 0；`vite build` exit 0；e2e `t1055-link-click-redraw`、`v072-pre6-terminal-links` 通過。〈待實機驗收〉：Windows＋PTY holder 下 Claude Code 全螢幕連結的一般點擊 / 拖曳 / 雙擊。
- **塔台核對**：`--worktree-status T1055` `dirty` / `outOfScope` / `conflicts` 皆空；`--close-worker … --worktree keep` exit 0。
- **合併**：T1054、T1055、T1058 都完成，`git merge-tree` 兩兩無衝突、`main` 自 base 起只多 `_ct-workorders/**` → 開合併工單 T1062（模式 ②，依序 T1058 → T1054 → T1055）並派工；ff `main` 前問使用者。T1056 等 T1062 進 `main` 後派。
- **相關**：D705～D707 / T1055 / T1062

---
### D709 2026-12-06 21:17 — T1060 Q-1：A，遠端 headless 派工也套用 Codex 預設模型（範圍加 `headless-entry.ts`）

- **提問**：headless 的 `readHeadlessTerminalSettings` 只挑 4 個欄位，不改則遠端視窗的 helper 派工與「▶ 執行」不帶 `-m`，遠端分頁卻會帶。
- **答覆**：A（Worker 推薦）。授權 `affects_files` 加 `electron/remote/headless-entry.ts`，只在該函式加 `codexDefaultModel` 一個欄位＋測試；T1053 也改同檔的接線區塊，本單不碰其他位置。BAT 問答 `--answer --choice 1` exit 0，工單已寫「塔台答覆 Q-1」。
- **相關**：D708 / T1060 / T1053

---
### D708 2026-12-06 21:13 — T1059 DONE（Codex 預設模型設計）：決策 1～5 塔台採推薦 A → T1060（W1）派工、T1061（W2）等 W1

- **研究結論**：Codex 有三套互不相通的模型來源（面板寫死 `gpt-5.5`、CLI 分頁 / 派工跟 Codex config、自訂參數 `-m`）；Claude `defaultModel` 沒有漏到 Codex（同 T1052）。設計：全域 `codexDefaultModel`，`-m` 接在 `withBatMcpLaunchArgs` 內部與 `createAgentPromptCommandBuilder` 內各一處，`bat-mcp-launch.test.ts` 5 / 4 / 1 計數不用改。
- **塔台裁示（斷點 C，皆為零回歸的推薦，使用者可改）**：決策 1 A 留空 = 現況（面板 `gpt-5.5`、CLI / 派工不帶）；決策 2 A 只做全域；決策 3 A resume 不帶；決策 4 A 白名單 `/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`（收 `:`，本機 provider tag）、不小寫化；決策 5 A 不做 Codex 獨立 effort。
- **開單**：T1060 W1（設定＋CLI 分頁 / 派工，worktree，現在派）；T1061 W2（面板，等 T1060 合併）。Settings 四件組與 T1053 / T1056 / T1057 同改，合併工單依序處理。
- **相關**：D705 / T1059 / T1060 / T1061

---
### D707 2026-12-06 21:12 — T1054 DONE：縮圖中鍵 = ✕（`ct/T1054` `4e4076d4`）

- **結果**：縮圖中鍵放開 → `handleCloseTerminal`（確認規則不變、不切焦點）；中鍵 `preventDefault` 只在有關閉 callback 時。比 PR #28 多修一點：右鍵選單與「📨 待送」是 portal，React 事件會沿元件樹冒泡，PR 的寫法在選單項目上按中鍵也會關分頁 → 以 `isMiddleButtonOnTab`（事件目標在縮圖 DOM 內）限制，有測試與突變檢查。docs `worker-tab-recycle.md`、CLAUDE.md「Worker 分頁回收」各補一行。
- **驗證**（Worker 回報）：新測試 6 / 6；`test:unit` 585 檔 / 10304 項通過；兩個 typecheck = 0；`vite build` exit 0。〈待實機驗收〉4 項（Windows 中鍵不自動捲動、agent / alt buffer 跳確認、選單項目上中鍵不關、detached 視窗）。
- **塔台核對**：`--worktree-status T1054` `dirty` 空、`outOfScope` 空、`conflicts` 空；`--close-worker … --worktree keep` exit 0。和 T1058 一起等 T1055 後開合併工單。
- **相關**：D705 / D706 / T1054

---
### D706 2026-12-06 21:12 — T1058 DONE：關掉焦點分頁後焦點優先回同工作區 Agent 分頁（`ct/T1058` `379856fb`）

- **結果**：`removeTerminal` 只在關的是焦點分頁時換焦點，候選改成同工作區第一個 Agent 分頁（沿用 `agentKindOfPreset`：claude / codex / agy 的 CLI 與面板），沒有就照舊第一個分頁；不跨工作區。✕、`--close-worker`、批次關閉都套用（U-135：B 的行為改變）。helper 派工的 Worker 分頁沒有 `agentPreset`，不算 Agent。
- **驗證**（Worker 回報）：`test:unit` 585 檔 / 10315 項通過；兩個 typecheck = 0；`vite build` exit 0；e2e t0531 / t0532 通過；既有 `workspace-store.*` 斷言未改。
- **塔台核對**：`--worktree-status T1058` `dirty` 空、`outOfScope` 空、`conflicts` 空、`ahead 1`；`--close-worker … --worktree keep` exit 0。合併等 T1054 / T1055 完成後一起開合併工單。
- **相關**：D705 / T1058

---
### D705 2026-12-06 21:05 — U-134：A、B、C、D；U-135：B、C → 開 T1054～T1059，第一批四張並行

- **使用者回答**：U-134「A、B、C、D」（#28 中鍵關分頁、#27 點擊補救、#27 OSC 8 底線設定（預設不改外觀）、#26 音效與系統通知）；U-135「B、C」（關分頁後焦點優先回 Agent、Codex 獨立預設模型設計單）。
- **開單**（全部參考 PR、自行實作，D701）：T1054 #28（S）、T1055 #27 點擊補救（M，條件對齊 T1030）、T1056 #27 底線設定（M，預設 `default`，依賴 T1055）、T1057 #26（L，yolo 判斷改在 renderer、T0716 守門不改，依賴 T1053）、T1058 焦點優先回 Agent（S，`closeTerminalNow` 也套用）、T1059 Codex 預設模型研究／設計（唯讀）。
- **派工**：T1054、T1055、T1058（worktree）與 T1059（唯讀）和 T1053 並行，彼此檔案不重疊；T1056、T1057 等前置合併後再派。合併由塔台依序開合併工單，Settings 四件組（`SettingsPanel.tsx`、`settings-store.ts`、`types/index.ts`、locales）依序合併。
- **相關**：D701 / D703 / D704 / T1052 / T1053～T1059

---
### D704 2026-12-06 21:04 — U-133：A → PR #25 照 T1051 自行實作，先開 T1053（A 主機端＋helper，worktree）

- **使用者回答**：U-133「A」（三張單依序：A 主機端＋helper → B 畫面 → C 實機驗收）。原生選單被使用者關掉，改以文字回答；U-134、U-135 尚未回答，留在 `awaiting_user`。
- **處置**：開 T1053（A），`isolation: worktree`（之後 U-134 的單可能並行）。設計以 T1051〈二〉〈五〉〈六〉與 D702 為準。B（畫面）、C（實機驗收）等 T1053 完成、合併後再開，依 A 實際的型別與事件寫。A 合併後依 T1051〈六〉把介面定稿通知 BMad-Guide 塔台。
- **相關**：D702 / D703 / T1051 / T1053

---
### D703 2026-12-06 21:00 — U-132：C（#25 等 T1052 一起排）；T1052 DONE（PR #26～#30 只當參考）→ U-133～U-135

- **使用者回答**：U-132「C 暫緩，等 T1052 結果一起排」。T1052 已完成，#25 改在 U-133 和其他 PR 一起決定。
- **T1052 結論**（回報區）：#28 縮圖中鍵關分頁：做（S，走既有 `handleCloseTerminal`）；#27：問題存在（T1030 只修了追蹤中＋Shift），部分做：一般點擊補救要對齊 T1030 的條件（同格、`detail ≤ 1`、沒有選取），底線設定是改 xterm 共用原型、預設應為 `default`（不改外觀）；#26：需求合理，改寫：yolo 判斷改由 renderer 從 `terminal:role-changed` 取得，不動 `terminal:notify` handler 與 T0716 守門、不搬 T1025 effect；#29：主體已由 T0531 / T0532 完成，PR 照收會出現兩個空狀態並重新引入 BUG-135、locale 重複 key → 不做（只剩「關 shell 後焦點優先回 Agent」可選）；#30：Codex 面板本來就沒有沿用 Claude 預設模型，PR 照收會讓 `bat-mcp-launch.test.ts` source guard 失敗、合法 Claude 模型 id（`sonnet[1m]`、Bedrock、Vertex）被靜默丟掉 → 不做（Codex 獨立預設模型可另開設計單）。Settings 四件組（`SettingsPanel.tsx`、`settings-store.ts`、`types/index.ts`、locales）多張單共用，依序做。
- **塔台補記**：T1052 收單時，塔台修正 D702 時間戳的 `git commit -am`（`28e2861f`）把 Worker 剛寫完、還沒 commit 的 T1052 回報一起提交；內容完整、未改動，不另修。之後塔台 commit 一律逐檔 `git add`，不用 `-a`。
- **待裁示**：U-133（#25）、U-134（#26～#28 要做哪些）、U-135（#29 / #30 要不要另開單）。是否回覆外部作者由使用者決定，塔台不對外動作。
- **相關**：D701 / D702 / T1051 / T1052 / U-132～U-135

---
### D701 2026-12-06 20:51 — 外部作者 PR #25～#30 已到：只當參考、不直接合併 → 研究 T1051（#25）、T1052（#26～#30）

- **使用者裁示**：「對方 PR 已發，請參考作法，而不是直接合併」。取代 D698「BAT 審查後合併」：PR 只當參考，BAT 依自己的規則自行實作。
- **PR 對應**：#25 塔台自動換新對話（候選 #1，41 檔）；#26 Worker / 塔台音效與系統通知；#27 連結點擊補救＋OSC 8 底線設定；#28 縮圖中鍵關分頁；#29 空工作區畫面＋關分頁後焦點；#30 跨供應商 `defaultModel` 防呆＋Codex `--model`。
- **處置**：開兩張唯讀研究單並行派工——T1051 讀 #25，對照回覆稿 §3、異議與 D699（PR 的 exit code `10` DISABLED / `11` UNSUPPORTED / `12` COOLDOWN / `13` IN_PROGRESS 和提案不同，要定稿）；T1052 逐一讀 #26～#30，判斷 BAT 是否真有該問題（#27 可能和 T1030 / BUG-255 重疊）。研究完由使用者逐一決定要做哪些，再開實作單。不在 PR 上留言、不關 PR（對外動作由使用者決定）。
- **相關**：D697 / D698 / D699 / D700 / T1051 / T1052

---
### D700 2026-12-06 20:37 — A-38 完成：使用者已請外部分支作者開 PR（候選 #1，每個功能一個 PR）

- **使用者回答**：「A-38：完成」。
- **處置**：A-38 移出 `user_actions`。作者的 PR（#1～#6 各一個，#7 不合併）進來後，每個 PR 開一張審查工單，合併與否由使用者逐一決定；#1 依回覆稿 §3、異議 2、3 與 D699 的承諾（`contextThresholdPct` 語意、名稱、5～95 範圍）審查。
- **相關**：D698 / D699 / A-38

---
### D699 2026-12-06 18:34 — CT 補充（CT D1042）：CT 讀 status line 的檔取得用量；BAT 確認 `contextThresholdPct` 語意與名稱

- **CT 補充**：CT 塔台改讀使用者 status line 寫的 `%TEMP%/claude-ctx-<session_id>.json`（`used_percentage` 以生效 auto-compact 視窗計算），BAT 不需做事；CT 6.6.0-pre.2 的門檻提醒只建議、不自動換新。
- **BAT 回覆**（回覆稿〈追記〉）：異議 1 在有該 status line 的機器上不再成立，收回「建議作者拿掉 `contextThresholdPct`」；(a) 語意 = 以生效 auto-compact 視窗為 100%，和 `used_percentage` 同基準；(b) 照候選設計保留名稱與 5～95 範圍，要改會在發佈前先通知 CT；提醒候選預設值 25 會蓋過 CT 自己的值。
- **相關**：D697 / D698 / CT D1042

---
### D698 2026-12-06 18:11 — U-131：A → 候選 #1 塔台自動換新對話：請作者開 PR，BAT 審查後合併

- **使用者回答**：U-131「A 請作者開 PR（推薦）」（原生選單）。
- **處置**：U-131 移出 `awaiting_user`；新增 A-38（使用者聯絡外部分支作者，請他只送 #1 的檔案與測試）；回覆稿〈追記〉補上裁示並通知 BMad-Guide 塔台。PR 進來後開審查工單，依回覆稿 §3 的提案與異議 2、3 審查；`0.8.2-pre.5` 不含此功能。
- **相關**：D697 / A-38 / CT HANDOVER 2026-12-06

---
### D697 2026-12-06 18:06 — CT HANDOVER「塔台換新對話」（外部分支候選 #1 `--new-conversation`）→ 回覆 Q-1～Q-8，Q-1 交使用者裁示（U-131）

- **來源**：BMad-Guide 塔台跨 session 訊息＋`_handover-2026-12-06-bat-tower-auto-new-conversation.md`（BMad-Guide `556ebde`）；使用者提供的外部分支候選文件（`localTuning_AGY` `128d133d`，原始碼拿不到）。
- **回覆**：`_ct-workorders/_reply-2026-12-06-bat-tower-auto-new-conversation.md`。Q-2 接受（`bat_whoami` 有沒有 `towerAutoNewConversation` 鍵）；Q-3 提案 exit `0` / `13` ALREADY_SCHEDULED / `11` DISABLED / `12` NOT_ELIGIBLE / `1`；Q-4 目前不能提供用量（hook 不讀 `transcript_path`、生效視窗只在使用者的 status line，BAT 不注入 `statusLine`）；Q-5 以同分頁的新 `--set-role tower` 解除 `swapHold`；Q-6 只送 `/control-tower`，補全清單要實機驗收；Q-7 理解正確、取消不必通知；Q-8 不升契約。
- **異議**：兩邊都還沒有用量來源；「打字可取消」未證實；BAT 送 `/clear` 前再擋 `blocked`。
- **待裁示**：U-131 是否採納、走作者 PR 還是自行實作（塔台推薦請作者開 PR）。候選 #2～#7 不在本 HANDOVER 範圍，另議。
- **相關**：CT issue `gowerlin/Control-Tower#2`、T0788 / D228（通知保護）、T0590 / T0905（hook 規則）

---
### D696 2026-12-03 19:19 — 使用者「T1050 完成」→ 收單 PASS：A-37 完成、PLAN-072 DONE

- **Worker 回報**（`87cd5cc0`，唯讀）：S5 重開機前日誌最後一行 `[session-end] reasons=shutdown ptys=3 claude-sessions=3 result=written`、之後無 `[quit]`；S6 重開機後 `record found` → orphan 清理 3 個 PTY → `[shutdown-interruption] detected: evidence=session-end … ended-ptys=3 agent-tabs=3` → 3 個 claude 分頁列入 → notice shown，無 `[upgrade-interruption]`、`session-end-record.json` 已刪；S7 不適用；S8 wsl-keepalive 一般等級 `ended by session end (0x40010004)`、無 `[ERROR]`。
- **塔台**：填 T1050〈使用者案例〉S1–S5′（D695）與〈結論〉PASS；A-37 自 `user_actions` 移除；PLAN-072 → DONE、`_backlog.md` 移到 Completed（IN_PROGRESS 7 / DONE 25）。
- **不開單**：Worker 觀察 wsl-keepalive 在 session end 後仍排 30 s 重啟計時（行程隨即結束、無實際重啟）→ 低優先候選，記在 `todo`。
- **相關**：A-37 / T1050 / PLAN-072 / T1046 / T1047 / D693 / D695

---
### D695 2026-12-03 19:18 — U-130：A → T1050 使用者案例 S1–S5′ 全部符合預期

- **S1**：使用者開工時傳 toast 截圖「Windows 關機或重新開機時結束了 3 個終端，包括其中執行中的指令與 agent；分頁已用新的 shell 重新開啟。3 個 agent 分頁已中斷，按此查看」→ 關機版文字（不是升級版），符合。
- **U-130：A**：S2（對話框關機版標題、列出分頁、每列 resume）、S3（縮圖 ⏸、說明是關機中斷）、S4（一般 claude 分頁 resume 接回原對話）、S5′（沒有升級 / Recovery 提示）全部符合。原生選單被 BAT 以 Esc 關閉、回答走待辦分頁文字。
- **接著**：T1050 Worker（19:17 派工、`started:`）跑 S5–S8 讀日誌；回報後塔台填 T1050〈使用者案例〉結果欄（Worker 執行中不同時改同一檔）與〈結論〉，全 PASS → A-37 完成、PLAN-072 DONE。
- **相關**：A-37 / T1050 / PLAN-072 / D694

---
### D694 2026-12-03 18:58 — A-37「沒有出現提示」：當時尚未重開機；開驗收工單 T1050，使用者重新開機驗收

- **使用者回報**：「A-37: 再打開 BAT，沒有出現提示」。
- **塔台查證**（只看時間與版本，不讀日誌內容）：BAT 安裝版 `0.8.2-pre.4`；上次開機 2026-12-03 17:16:25，之後沒有 1074 / 6006 關機事件；18:54:07 安裝程式請求程序的小日誌、18:54:33 新版啟動 → 那次是升級重啟（holder 接回，終端沒被中斷），本來就不會有關機提示；`session-end-record.json` 不存在（沒關過機）。A-37 不算失敗，維持未完成。
- **使用者**：「塔台產生驗收案例, 然後我重開機」→ 開 T1050（verification）：重開機前基準（版本、開機時間、pid 檔 17:17:51、本工作區 1 個 agent 分頁 = 塔台 `047db73a`、`claude-sessions.json` 2 筆、`wsl.exe` 2 個）、使用者案例 S1–S4＋S5′（toast、清單、縮圖 ⏸、一鍵 resume、不該出現的升級 / Recovery 提示）、自動案例 S5–S8（Worker 唯讀讀日誌：`[session-end] … result=written`、`[shutdown-interruption] detected: evidence=…`、boot-time 備援、wsl-keepalive 一般等級）。A-37 改指 T1050。
- **重開機後**：新塔台依 `todo` 第一行接手（問 S1–S4 → 派 T1050 Worker → 結 A-37 / PLAN-072）。
- **相關**：A-37 / T1050 / PLAN-072 / T1046 / T1047

---
### D693 2026-12-03 18:49 — `v0.8.2-pre.4` 發佈（W6 `47085268124` 九情境 PASS）

- **驗收鏈**：desktop-build A `47082177754`（`v0.8.2-pre.3`）、B `47082184941`（`main` `c4bfa4dc`）皆 success → W6 `47085268124` 情境 1～9 全 success → Pre-Release `47086385419`（headSha `c4bfa4dc`，與 B 同一 commit）全 job success；Release `v0.8.2-pre.4` prerelease、2026-12-03 18:47（UTC+8）、4 個安裝檔；`server-bundle-v0.8.2-pre.4` 7 個附件。
- **更版重點**：`gh release edit --notes-file` 已寫（新增 PLAN-072；修正 BUG-260 / 261 / 262、wsl-keepalive；已知事項含待驗收）。`CHANGELOG.md` / `release-note.md` / `README.md`（除錯日誌保留規則、CT 版本對照表加一列）同步；`package.json` / lock 版號同步 `0.8.2-pre.4`。
- **待驗收**：A-37（裝 `0.8.2-pre.4` 後開著 claude 分頁關機一次，PLAN-072）；BUG-260 等下次升級看 `connect-retry-end result: connected`；BUG-261 / 262 由下次每週日誌清查（2026-12-10）確認。
- **NSIS 重裝驗收**：W6 已在 GitHub Windows runner 以真的安裝程式涵蓋升級與接回，本機不另跑。
- **相關**：PLAN-072 / BUG-260 / BUG-261 / BUG-262 / T1044～T1049

---
### D692 2026-12-03 18:03 — 使用者「push 並發 0.8.2-pre.4」→ 去識別化檢查、push、desktop-build ×2、W6 全情境，全 PASS 才發版

- **使用者**：push 並發 `0.8.2-pre.4`；18:02 另同意刪已合併分支（33 支本機分支已以 `git branch -d` 刪除）。
- **去識別化**（D176）：`.private/` 檢查樣式 9 條、push 範圍新增行的金鑰樣式、commit 訊息皆 0 筆 → push `main`（`19646436..c4bfa4dc`）。
- **W6 需要跑**（更正塔台 17:59 回覆「NSIS 重裝驗收這版不需要」）：T1046 改 `electron/upgrade-interruption.ts`（`finish` 拆分）與 `main.ts` `startTerminalServer` 孤兒清理段，T1045 改 `main.ts` 安裝程式結束請求程序的日誌改名，都在 CLAUDE.md「Windows PTY holder」與 `_local-rules.md`〈NSIS 重裝驗收只在需要時做〉列的範圍內。照 D525 前例：desktop-build A `47082177754`（`-f ref=v0.8.2-pre.3 -f checks=false`）、B `47082184941`（`-f ref=main -f checks=false`）→ `windows-upgrade-acceptance.yml` 全情境 → 全 PASS 才 `pre-release.yml -f version=0.8.2-pre.4`；任一情境失敗就停下回報，不發版。
- **相關**：PLAN-072 / BUG-260 / BUG-261 / BUG-262 / T1044～T1049

---
### D691 2026-12-03 17:59 — U-129：A → `ct-merge/T1049` ff 進 `main` `8c7f0961`（PLAN-072 #1 / #2）

- **U-129：A**（使用者從選單選推薦項）。
- **執行**：⑤ `92526691..main` 只有 `_ct-workorders/**` → 整合分支 `merge --no-ff main`（產品檔相對 `36d68b3c` 無差異）→ `git merge --ff-only ct-merge/T1049` exit 0 → ④ `main` = `ct-merge/T1049` = `8c7f0961` ✓。
- **清理**：整合 worktree `switch --detach`；`git worktree remove` T1046 / T1047（皆乾淨）。分支 `ct/T1044`、`ct/T1045`、`ct/T1046`、`ct/T1047`、`ct-merge/T1048`、`ct-merge/T1049` 保留到使用者同意再刪。不 push。
- **PLAN-072**：實作全部進 `main`，維持 IN_PROGRESS 直到下一版實機關機驗收（T1046〈待實機驗收〉，發版後列 `user_actions`）。
- **相關**：T1049 / T1046 / T1047 / PLAN-072

---
### D690 2026-12-03 17:58 — T1049 合併收單（`ct-merge/T1049` `36d68b3c`，驗證全綠、無範圍外檔案）→ 斷點 E U-129

- **T1049 DONE**（模式 ②，實際無衝突）：依序 `--no-ff` 合併 `ct/T1047`（`89cb1699`）、`ct/T1046`（`36d68b3c`）；22 個產品檔 = 兩支聯集；`electron/main.ts`、CLAUDE.md 確認 T1045 與 T1046 的改動都在；範圍外檔案無。驗證在 `36d68b3c`：unit 10303 passed（第一次全綠）、兩個 typecheck = 0、build；e2e `t0578` / `t0821` / `t1046` 5 passed。
- **SHA 比對**：① `base_main_sha` = `92526691` ✓；② `ct/T1047` = `f92db4e7`、`ct/T1046` = `c4c2719f`，皆 = 原工單 `validated_sha` ✓；③ `89cb1699` parents = `92526691` / `f92db4e7`、`36d68b3c` parents = `89cb1699` / `c4c2719f` ✓；⑤ `main` 之後只多 `_ct-workorders/**` → ff 前在整合分支 `merge --no-ff main`。
- **斷點 E**：auto-session `on`（非 yolo）→ 暫停，U-129（模式 ② 的 yolo 自動條件本來就成立）。
- 塔台核對：session 快照已寫；`--close-worker` exit 0。
- **相關**：T1049 / T1046 / T1047 / PLAN-072

---
### D689 2026-12-03 17:51 — T1046 收單（`ct/T1046` `c4c2719f`，PLAN-072 #1）；派合併工單 T1049（`ct/T1047`＋`ct/T1046`，模式 ②）

- **T1046 DONE**：(a) win32 每個視窗掛 `session-end`，一個行程只同步寫一次 `session-end-record.json`（0600，例外吞掉、不 `preventDefault`、不 flush-save），下次啟動在 `startTerminalServer()` 前讀一次即刪；(b′) 孤兒清理時以 `bootTimeFromUptime` 對舊 pid 檔 mtime，寬限 `SHUTDOWN_BOOT_GRACE_MS` = 30 s。只在孤兒清理路徑採用；有升級 notice 時以升級為準、紀錄不用（升級 notice 逐字不變）。notice 選用 `kind: 'shutdown'`（不帶 = 升級，舊 notice 相容）；`InterruptedAgent.cause` 加 `shutdown`；toast / 對話框 / 縮圖三語，文字用 D684 的單一句子。驗證：unit 10250 passed、兩個 typecheck = 0、build；新測試 53 個；e2e `t1046`（隔離實例對自己的視窗送 `WM_ENDSESSION` → 重開看到 toast）＋`t0821` / `t0578` 不回歸，5 passed。既有測試期望值一個都沒改。
- **塔台接受的偏離**：`kind` 只有 `'shutdown'`、升級不帶 `kind`（工單寫 `upgrade` / `shutdown`）—— 帶 `kind: 'upgrade'` 會改 4 處升級 notice 的 `toEqual` 期望值，違反不回歸；寬限取 30 s（工單寫「數秒」）理由成立。
- **已知限制**（照收）：只有 Windows；沒有任何視窗（只剩系統匣）時只剩 (b′)；direct 模式不列；登出也顯示「關機或重新開機」。CLAUDE.md 約 107.9k 字元（T0595 目標 100k，本單前已超過）。
- **待實機驗收**（下一版發佈後列為 `user_actions`）：有 claude 分頁時真的關機一次後開 BAT，看到 toast＋清單、一鍵 resume 成功、日誌 `[session-end] … result=written` 與 `[shutdown-interruption] detected: evidence=session-end`。
- **塔台核對**：session id 已在 `session_ids`；session 快照已寫；`--close-worker … --worktree keep` exit 0。
- **合併**：`git merge-tree` main × T1046、main × T1047、T1046 × T1047 皆無衝突；但 T1046 與 `main` 上的 T1045 都改 `electron/main.ts`、CLAUDE.md，合併結果沒人驗證過 → 派 T1049（模式 ②，依序 `ct/T1047`、`ct/T1046`，完整驗證＋e2e `t1046` / `t0821` / `t0578`）。ff 前照斷點 E 問使用者。
- **相關**：T1046 / T1047 / T1049 / PLAN-072

---
### D688 2026-12-03 17:43 — U-128：A → `ct-merge/T1048` ff 進 `main` `9daa5f57`（BUG-260 / 261 / 262）

- **U-128：A**（使用者從選單選推薦項）。
- **執行**：⑤ `8a7881d2..main` 只有 `_ct-workorders/**` → 整合分支 `merge --no-ff main`（產品檔相對 `3fef43ec` 無差異，不重跑驗收）→ 主 checkout `git merge --ff-only ct-merge/T1048` exit 0 → ④ `main` = `ct-merge/T1048` = `9daa5f57` ✓。產品變更 22 檔進 `main`。
- **清理**：整合 worktree `switch --detach`；`git worktree remove` T1044 / T1045（皆乾淨，exit 0）。分支 `ct/T1044`、`ct/T1045`、`ct-merge/T1048` 保留到使用者同意再刪。不 push。
- **BUG-260 / 261 / 262**：維持 FIXED，待下一版（`0.8.2-pre.4`）；BUG-260 另待升級實機看 `connect-retry-end result: connected`。
- **相關**：T1048 / T1044 / T1045 / BUG-260 / BUG-261 / BUG-262

---
### D687 2026-12-03 17:37 — T1048 合併收單（`ct-merge/T1048` `3fef43ec`，驗證全綠）→ 斷點 E U-128；T1047 收單（`ct/T1047` `f92db4e7`），等 T1046 一起合併

- **T1048 DONE**（模式 ②）：依序 `--no-ff` 合併 `ct/T1045`（`348ed18b`）、`ct/T1044`（`3fef43ec`），無衝突（CLAUDE.md 兩節 hunk 不相鄰）；產品檔 22 個 = 兩支聯集、單邊檔逐檔與分支相同；範圍外只有 T1044 的 `bat-terminal-close-worker.test.ts`（D686 已授權）。驗證在 `3fef43ec`：unit 10243 passed、legacy 472、兩個 typecheck = 0、build、`verify:helpers` OK。
- **SHA 比對**：① `base_main_sha` = `8a7881d2` ✓；② `ct/T1045` = `46f97361`、`ct/T1044` = `faa12f8e`，皆 = 原工單 `validated_sha` ✓；③ `348ed18b` parents = `8a7881d2` / `46f97361`、`3fef43ec` parents = `348ed18b` / `faa12f8e` ✓；⑤ `main` 已前進到 `d16d2393`，`8a7881d2..main` 只有 `_ct-workorders/**` → ff 前在整合分支 `merge --no-ff main` 一次（產品樹相同，不重跑驗收）。
- **斷點 E**：auto-session `on`（非 yolo）＋有範圍外檔案 → 暫停，U-128。
- **T1047 DONE**（PLAN-072 #2）：`0x40010004` → 一般 LOG＋30 s 後重啟（重啟次數與放棄上限照舊），其他結束碼逐字不變；新測試 6 案、unit 10204 passed、build、兩個 typecheck = 0；三個既有 keep-alive 測試未改。session 快照已寫、`--close-worker … --worktree keep` exit 0。
- **T1047 合併**：等 T1046 完成後，與 T1046 開一張合併工單一起進 `main`（T1048 ff 後 `main` 會有產品變更，T1047 不再符合直接合併判準第 1 條）。
- **相關**：T1048 / T1044 / T1045 / T1047 / PLAN-072

---
### D686 2026-12-03 17:32 — T1044 收單：BUG-260 FIXED（`ct/T1044` `faa12f8e`）；派合併工單 T1048（`ct/T1045`＋`ct/T1044`，模式 ②）

- **T1044 DONE**（重派接手第一次 Worker 的改動）：新共用模組 `scripts/_bat-connect-retry.mjs`，只有 `ECONNREFUSED` 才重試（1 → 2 → 4 → 8 s，總約 90 s），連上後的失敗不重試、同一則不重送、用完後 stderr / exit code 與原本逐字相同；套用在 `bat-notify` 全部模式與 `bat-terminal --close-worker` / `--answer`，其他模式只試一次。新 helper 已列進 `build.extraResources` 與 `serverBundleHelperScripts`（`verify:helpers` OK）。驗證：unit 10220 passed、legacy 472、build、兩個 typecheck = 0、新測試 23 / 23。
- **範圍外 1 檔**：`electron/__tests__/bat-terminal-close-worker.test.ts`（原「cannot connect」案例重試後要等 90 s，加縮短 preload 與一個斷言）→ 塔台接受，理由合理、未改其他案例。
- **塔台核對**：tracker 移列後 `parseBugTracker` 讀真實檔 OPEN 1 / FIXED 5、無重複；session 快照已寫；`--close-worker … --worktree keep` exit 0。
- **合併**：`--worktree-status` 兩支 `conflicts: []`、`dirty: []`；`git merge-tree ct/T1044 ct/T1045` 無衝突；`main` 自 base 只多 `_ct-workorders/**`。T1044 範圍外不空 → 直接合併判準第 3 條不成立，且兩支合併後沒有人驗證過 → 派 T1048（模式 ②，依序 `ct/T1045`、`ct/T1044`，跑完整驗證含 legacy 與 `verify:helpers`）。ff `main` 前照斷點 E 暫停問你。
- **候選（未開單，low）**：`scripts/verify-server-bundle.js` 的 tarball helper 抽查清單沒有 `_bat-connect-retry.mjs`（也沒有 `bat-hook.mjs`）；建置前的 `verify-helper-bundle.js` 已擋漏打包，這只是第二道抽查。BUG-260 實機驗收等下次升級（holder 保留）看 `connect-retry-end result: connected`。
- **相關**：T1044 / BUG-260 / T1045 / T1048

---
### D685 2026-12-03 17:30 — U-127：A → PLAN-072 開 T1046（關機結束紀錄＋開機時間判斷）、T1047（wsl-keepalive 關機結束碼），並行派工

- **U-127：A**（使用者從選單選推薦項）：照 T1043 推薦開兩張。
  - T1046（P2，M，worktree）：(a) `session-end` 同步寫結束紀錄、下次只在孤兒清理路徑讀一次即刪；(b′) 沒有紀錄時以開機時間晚於舊 pid 檔 mtime 判斷重開；notice 加 `kind`、`InterruptedAgent.cause` 加 `shutdown`、三語提示（D684 共用一句）。不改 NSIS / holder / quit 路徑 → 不需 W6；真實關機列待實機驗收。
  - T1047（P3，S，worktree）：`0x40010004` → 一般 LOG＋延後 30 s 重啟。
- **重疊檢查**：T1044（`scripts/*`、`package.json`）、T1046、T1047 三者 `affects_files` 不重疊；T1046 與已完成待合併的 `ct/T1045` 都改 `electron/main.ts` 與 CLAUDE.md，但位置不同（lock 檢查附近 /「Logging」vs 孤兒清理、視窗建立 /「升級結束終端的提示與說明」）→ 照派，合併工單處理。
- **相關**：PLAN-072 / T1043 / T1046 / T1047 / T1045

---
### D684 2026-12-03 17:27 — T1043 研究收單（PLAN-072）：推薦關機結束紀錄＋開機時間判斷＋wsl-keepalive 結束碼，拆單交 U-127

- **結論**（`c850ab35`）：Electron 45 的 `session-end` 一次就廣播給所有視窗（含隱藏、最小化），handler 內同步寫檔完整，之後程序立刻結束（`before-quit` / flush-save 都不會跑）；`powerMonitor` `shutdown` 在 Windows 不觸發；holder / Terminal Server 是 detached 程序，收不到任何關機通知。
- **方向**：(a) `session-end` 同步寫結束紀錄、下次只在孤兒清理路徑讀一次即刪；(b′) 沒有紀錄時以開機時間晚於舊 pid 檔 mtime 判斷重開（補斷電／藍屏）；(c) wsl-keepalive 遇 `0x40010004` 記 LOG、延後 30 s 重啟。單純 (b)（凡孤兒就列）不推薦。兩張實作單：#1 (a)＋(b′)（worktree、不需 W6）、#2 (c)。
- **17:15 這次重開**：System 1074 由電源鍵觸發的有序關機，沒有 6008 / 41；對 BAT 來說與每晚關機相同。
- **塔台裁量**（scope 內，不交使用者）：提示文字有序關機與非預期重開共用一句（「Windows 關機或重新開機時結束了 N 個終端…」），不分兩種說法。
- **候選（未開單）**：塔台重新宣告後自動再綁重建的 Worker 分頁（T1010 延伸；本次 `NOT_OWNER` 是設計結果，非 BUG-259）。
- **待使用者**：U-127 拆單方式。
- **相關**：T1043 / PLAN-072 / T1010 / BUG-259

---
### D683 2026-12-03 17:24 — T1045 收單：BUG-261 / 262 FIXED（`ct/T1045` `46f97361`）；等 T1044 完成後一起合併

- **T1045 DONE**（重派後 4 分鐘完成，接手第一次 Worker 留下的未提交改動，修正 3 處）：
  - BUG-261：保留規則改成 14 天內全留＋至少 10 個一般啟動檔＋100 MiB / 200 檔上限；第二實例與安裝程式請求程序在 lock 檢查後把已開的日誌改名 `.second-instance.log` / `.installer-quit.log`，不佔名額；不動啟動順序（T0485、`app-paths-bootstrap` 限制不受影響）。
  - BUG-262：重建 Worker 的角色日誌改在建立後記，`created: false` 記 `created=false (unchanged…)`；角色、權杖、env 不變。
  - 驗證：unit 579 檔 / 10214 passed、build、兩個 typecheck = 0；〈相關通過案例〉7 組 PASS。
- **塔台核對**：`ct/T1045` 一個 commit、worktree 乾淨；tracker 移列後重複列檢查為空、`parseBugTracker` 讀真實檔 126 筆（OPEN 1 / FIXING 1 / FIXED 4）；session id 已在 `session_ids`；session 快照已寫（`2026-12.json`）；`--close-worker … --worktree keep` exit 0。
- **合併**：T1044 與 T1045 都從 `ad334ef6` 分出，`main` 之後只有塔台記帳 commit；兩張改的檔不重疊。等 T1044 收單後開一張合併工單把兩支一起帶進 `main`（比照 T1040），不先單獨合併 T1045。
- **相關**：T1045 / BUG-261 / BUG-262 / T1044

---
### D682 2026-12-03 17:20 — 意外重開機中斷 T1043 / T1044 / T1045，三張原地重派續做

- **事件**：約 17:15 意外重新開機（使用者告知）。BAT 17:17:50 重開，日誌 `orphan PID … detected`、`Cleaned 8 orphan PTY process(es)`；同版本、無中斷提示；三個 Worker 分頁還原成空 shell（`bat_get_state` 回 `NOT_OWNER`），塔台換成新 session `047db73a…`。
- **檢查**：T1043 只有 `IN_PROGRESS` 標記、回報區空；`ct/T1044` 未提交 8 檔（+55 / −22）；`ct/T1045` 未提交 3 檔＋2 個新測試（+156 / −11）；三張皆無 commit。
- **處置**（使用者「三張工單請檢查狀態並重派」）：三張工單各補〈塔台補充（執行中 #1）〉（中斷說明、worktree 現場；T1043 把這次非預期重開當成 PLAN-072 的樣本納入方向 (b)）；`--close-worker` 三張皆 exit 3（BAT 重開後找不到舊分頁）→ 照常重派 `--mode yolo --no-interactive`，T1044 / T1045 `--isolation worktree` 沿用原 worktree（`reused`），三張 `started:` 17:20:11 / 13 / 15。
- **待使用者**：手動關三個舊的空 Worker 分頁（標題同為 `Claude CLI · Worker · T1043` / `T1044` / `T1045`，閒置、沒有 claude 的那三個）。
- **相關**：T1043 / T1044 / T1045 / PLAN-072 / BUG-259

---
### D681 2026-12-03 17:06 — T1042 收單（PLAN-067 第 2 次清查）；U-126：A、B、C、D → 開 PLAN-072、BUG-260 / 261 / 262

- **T1042 結論**（`d53c1654`）：期間新功能沒有錯誤紀錄；4 次升級全部接回 PTY holder；BUG-216 / 217 確認已修；記憶體與 T0892 同量級。debug 日誌 11-25～11-29 已輪替，未覆蓋。
- **U-126：A、B、C、D**（使用者全選）：
  - A → PLAN-072（PLANNED medium）：Windows 關機後被中斷的 agent 分頁可一鍵恢復，併 wsl-keepalive 關機不記 ERROR（改善 1＋4）；先研究 T1043。
  - B → BUG-260（OPEN low）：升級空檔 helper 連線被拒，Worker 完成通知失敗（改善 2）。
  - C → BUG-261（OPEN low）：debug 日誌保留不到一週（改善 3）。
  - D → BUG-262（OPEN low）：重建 Worker 的角色決定日誌在 PTY 仍存活時也記（改善 5）。
- **PLAN-067**：`last_review_at` = T1042 `completed_at`，下次 2026-12-10 到期。
- **給 CT 的提醒**（非 BAT）：塔台不能用 `bat-notify` 寫 Worker 分頁；Pages 的 release notes 避開 Vue 會當成標籤的文字。
- **相關**：T1042 / PLAN-067 / PLAN-072 / BUG-260 / BUG-261 / BUG-262

---
### D679 2026-11-30 19:55 — CT T0612 判定 0 FAIL → BUG-256 / 257 / 258 CLOSED；更正 D678「再開合併工單」

- **CT 判定**（CT T0612 / D1001，跨 session）：16 項中 PASS 10、PASS＋記錄 1、記錄 3、未觸發 2，CT 端 0 FAIL；C-1-2 PASS（CT BUG-009 修正有效）。三項發現與 CT 另外發現的 ④ 都屬模型偶發或 CT 條文，不屬 BAT。
- **結案**：BUG-256 / 257 / 258 → CLOSED（`closed_reason`：交付版 `v0.8.2-pre.3`＋T1041＋CT T0612）；`_bug-tracker.md` 三列移到 CLOSED、統計 Fixed 2 / Closed 119；以 vitest 載入 `parseBugTracker` 讀真實 tracker：三張 CLOSED、BUG-259 OPEN、BUG-248 FIXED（L179）；`bug-tracker.test.ts` 12 passed。
- **更正 D678**：docs 補句（T1036 `new-pty-initial-size.md` / CLAUDE.md、T1037 CLAUDE.md agy P3、`claude-session-name.md`、`helper-query-channels.md`）已在 T1040 第 4 步完成並進 `main`（D675），**不需要**再開合併工單；D678 是照過時的待辦寫的。
- **README**：對照表已有 CT `>= v6.5.2` 搭 BAT `>= 0.8.2-pre.3`（D676），不改；CT 6.5.2 Release 發布後 CT 會通知。
- **BUG-259**：`helper-query-channels.md`〈已知限制〉已記 T0108 replay 的 PTY 沒有 `customEnv` / workorder，與 CT 回報的 `workorder` 鍵消失一致 → 補進 BUG 單。
- **相關**：D676 / D678 / T1040 / T1041

---
### D678 2026-11-30 19:38 — T1041 收單 DONE（BAT 端 0 FAIL）；已通知 CT 判定

- **結果**：E-1～E-8、X-3b-1～4（BUG-258）、C-1-4（BUG-257）、G-2a / G-2b（BUG-256，含半形空白）、C-1-1 / C-1-3 PASS；X-3b-5、G-2-4 未觸發；C-1-2 交 CT。commit `28481857`（BUG-256 / 257 / 258〈驗證紀錄〉）、`94d70662`；結果在 `ct652-accept/results-652/`。
- **收尾**：`--close-worker T1041 --delay-ms 10000` exit 0；跨 session 通知 CT（含 3 項交 CT 的發現、checklist 回饋）。
- **後續**：BUG-256 / 257 / 258 等 CT 判定後 CLOSED；再開合併工單（docs 補句：T1036 `new-pty-initial-size.md` / CLAUDE.md、T1037 CLAUDE.md agy P3 的 5.1 分流、`claude-session-name.md:171`、`helper-query-channels.md:24`）。低優先：`ct-accept-act.mjs` 對非作用中分頁先切換或報錯（偏差 1 第二次）。
- **相關**：D672 / D677 / T1035 / T1041

---
### D677 2026-11-30 18:45 — CT 小聯合驗收備妥（CT T0611 / D999）→ 開 T1041 並派工

- **CT 通知**（跨 session）：checklist `ct652-accept/checklist-652.md`（SHA-256 相符，塔台已核）三項 X-3b（BUG-258）、G-2（BUG-256，含半形空白路徑）、C-1（Codex 塔台建決策日誌）＋C-1-4（BUG-257）；三個隔離目標都是 6.5.2。
- **決定**：照 D672 由 BAT 跑，範本 T1035，交付版 `v0.8.2-pre.3` win.zip、隔離實例；T1035 的偏差（送錯分頁、E-4 在真實環境跑 `codex --version`、Read 觸發 sonar hook）寫進 memory_overrides。完成後塔台通知 CT 判定，再開合併工單（D672 待辦）。
- **BUG-259**：CT 附新資料（T0611 Worker 分頁升級接回後 `agentKind` / `agentSessionId` null、沒有 `workorder` 鍵，`--close-worker` 仍 exit 0）→ 補進 BUG 單，不回覆。
- **相關**：D672 / D676 / T1035 / T1041

---
### D676 2026-11-30 18:29 — `v0.8.2-pre.3` 已發佈；已通知 CT

- **發佈**：pre-release run `46395705648` attempt 1 全綠（含 typecheck / tests / 三平台 build / server-bundle），GitHub Release `v0.8.2-pre.3`（prerelease、4 個安裝檔，2026-11-30T10:26:25Z）＋`server-bundle-v0.8.2-pre.3`。更版重點已 `gh release edit`；CHANGELOG / release-note / README 對照表（`>= 0.8.2-pre.3`，CT `>= v6.5.2`）/ `package.json` 於 `04c6f3d3` push（去識別化 0 命中）。Pages run `46400227206` 進行中。
- **CT**：跨 session 通知版號、四個 BUG 內容、BUG-256 的 5.1 實測（修正前 JSON 被拆、修正後 5.1 / pwsh 7 各 3 種 cwd 全 `settings parse: OK`；真 agy 收 ` ` 待 G-2 確認）；CT 準備小聯合驗收後通知 BAT 開驗收單（D672）。
- **待驗收（實機）**：BUG-248 / 256 / 257 / 258 FIXED → 小聯合驗收 X-3b / G-2 與日常使用後結案。
- **相關**：D672 / D675 / T1036～T1040

---
### D675 2026-11-30 17:58 — U-125：A → `ct-merge/T1040` 進 `main` `f24edddf`；發 `0.8.2-pre.3`

- **五步**：① base `c93287f4`；② 四分支 head = 各 `validated_sha`；③ merge 鏈正確（D674）；⑤ `main` 期間只多 `_ct-workorders/**` → 整合分支 `merge --no-ff main` = `f24edddf`（產品樹 = `4be9f079`）→ `--ff-only` → ④ `main` = `f24edddf`。清理：整合 worktree detach、`T1036`～`T1039` worktree 移除。
- **發版**：去識別化 → push → `pre-release.yml -f version=0.8.2-pre.3`；W6 不需要（D674）；發佈後通知 CT 版號＋BUG-256 的 5.1 實測輸出（T1037 回報區）＋BUG-258，CT 準備小聯合驗收（D672）。
- **相關**：T1040 / D672 / D674

---
### D674 2026-11-30 17:52 — T1040 收單 DONE（`ct-merge/T1040` `4be9f079`），斷點 E＋發版 U-125

- **核對**：四個 merge commit 依序 T1036 → T1037 → T1039 → T1038（`565593e4`，parent2 `51c7bf81`）＋文件 commit；`terminal-command-handlers.ts` 1 個衝突區塊（面板派工 `[panel-dispatch]` 日誌行與 T1038 相鄰行），兩邊都保留、未改寫邏輯；範圍外只有已授權的 `src/types/ct-dispatch-prompt.ts`；完整 unit 第一次全綠 577 檔 / 10198 passed；五個指名測試檔 67 passed；typecheck 0 / 0、build 0、`verify:helpers` OK；e2e t0592 ×2＋t0621 ×1 passed。`main` 自 base 只多 `_ct-workorders/**`。
- **發版判斷**：`v0.8.2-pre.2..ct-merge/T1040` 沒有改 installer / holder / Terminal Server / quit → W6 / NSIS 不需要。
- **斷點 E＋發版**：合併一起問發 `0.8.2-pre.3`（CT 6.5.2 搭配，D672）→ U-125。
- **回收**：`--close-worker T1040 --delay-ms 10000` exit 0。
- **相關**：T1036～T1040 / BUG-248 / 256 / 257 / 258 / D672 / D673

---
### D673 2026-11-30 17:45 — T1038 收單 DONE（`ct/T1038` `51c7bf81`），BUG-257 FIXED；合併工單 T1040（T1036～T1039）

- **T1038**：`src/lib/codex-dispatch-trust.ts`（inline table＋TOML literal string，參數不含 `"` → 5.1 不拆；含 `'` 退回 basic string）；helper / 面板 / worktree 派工的 codex 非 resume 命令加信任 `-c`，自訂參數有 `projects` 或沒有 cwd 時不加；日誌 `codex trust … trusted=…`。新測試 16（含 bash / pwsh 7 / 5.1 / cmd 實跑 argv）；完整 unit 10158 passed；typecheck 0 / 0、build 0；e2e t0621（3a 未信任 repo → `started`、3b 自訂 `projects` → 不加、exit 8）與 t0592 通過。已知限制：手動 codex 分頁、Hooks need review、Open restricted 仍不送信號；舊 bat-server 面板 fallback 不加；5.1 下路徑含 `'` 可能被拆（同 agy H-6）。README 發版時補。
- **合併**：四分支 base 皆 `9499bdbe`，`main` 只多 `_ct-workorders/**`；`merge-tree` 只有 T1038 × T1039 在 `terminal-command-handlers.ts` 衝突 → T1040（模式 ②）依序合 T1036 → T1037 → T1039 → T1038 並解衝突；另以獨立 commit 補文件（T1036 `onPtySpawned` → `new-pty-initial-size.md`＋CLAUDE.md 半句；T1037 → CLAUDE.md agy P3 一句；CT T0609 指出的兩處過時文件）。T1037 範圍外 `src/types/ct-dispatch-prompt.ts` 視為已授權（塔台路徑筆誤）。e2e 跑 t0621 / t0592。ff 前斷點 E。
- **回收**：`--close-worker T1038 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-248 / 256 / 257 / 258 / T1036～T1040 / D666～D672

---
### D672 2026-11-30 17:44 — CT D996：CT 6.5.2 搭 BAT 0.8.2-pre.3；pre.3 後小聯合驗收

- **CT**（跨 session，使用者 U-29：A）：CT T0610 先定稿 6.5.2（不打包），BAT 版號用佔位 `〔BAT-PRE3〕`；auto-session 面板 Worker 一節照 BUG-258 規則、PowerShell 5.1 一節寫實測症狀＋`〔BAT-PRE3〕` 起已修正。
- **pre.3 發佈後**：BAT 通知 CT 版號＋5.1 實測輸出；CT 準備小聯合驗收三項（X-3b 面板派工 yolo 自動 `--submit`、G-2 PS 5.1 派 agy Worker、Codex 塔台回答 `U-1` 後建決策日誌 = CT BUG-009 補驗），BAT 跑、CT 判定，通過後 CT 發 6.5.2。
- **相關**：BUG-256 / BUG-258 / T1037 / T1039 / D671

---
### D671 2026-11-30 17:42 — CT T0609 判定收單（CT D995，HANDOVER RESOLVED）；回覆 CT 第 4 點

- **CT 端**：35 項，PASS 31、FAIL 1（X-2-2 Codex 塔台沒建決策日誌，CT BUG-009）、記錄 3；R-1 PASS；BAT 交 CT 發現 1 屬實（CT BUG-008，`check-frontmatter.py` 放過壞 YAML），2 / 3 / 5 為 checklist 問題，E-7 為驗收步驟問題。BAT 欄位 0 改動。
- **給 BAT 的事項**：① BUG-259：helper 派出的 Worker 也會（`9990badb…`），CT 塔台分頁 17:40 已自行恢復（疑 hook 補回）→ 已補進 BUG-259；② 過時文件 `docs/agent-guide/claude-session-name.md:171`、`helper-query-channels.md:24` 仍寫「角色不持久化、接回要重新 `--set-role`」（與 BUG-230 / 254 相反）→ 合併工單一起改；③ BUG-256 發版時通知 CT 版號＋5.1 實測輸出；④ 面板 Worker `CT_MODE` → 已回覆：T1039 已做（綁定塔台的 `--mode`，受限 / 未宣告不注入，renderer 值丟掉），隨 `0.8.2-pre.3`；⑤ 下輪 E-4 之後的 codex 指令也在隔離實例跑。
- **相關**：T1035 / T1037 / T1039 / BUG-256 / 258 / 259 / D658 / D661

---
### D670 2026-11-30 17:38 — T1038 Q-3：2（只補 `bat-mcp-shim.md`，README 留給發版）

- **答覆**（BAT 通道，exit 0）：`affects_files` 加 `docs/agent-guide/bat-mcp-shim.md`（「codex 共用 daemon」表格補派工 codex 的新 `-c`）；README 版本對照表等發版時塔台同步。塔台補充 #1 提到 README 卻沒加進範圍，屬塔台疏失。
- **相關**：BUG-257 / T1038 / D666 / D669

---
### D669 2026-11-30 17:35 — T1038 Q-2：1（改寫 e2e t0621 案例 3）

- **問題**：`e2e/t0621-codex-osc-state.spec.ts` 案例 3 依賴「未信任 repo → 信任畫面 → exit 8」，BUG-257 修正後會變 `started`。
- **答覆**（BAT 通道，exit 0）：1——`affects_files` 加該 e2e；案例 3 拆 3a（預設派工 → started）／3b（自訂參數已含 projects 信任設定 → BAT 不加、仍 exit 8；路徑避開「.」或用 inline table，確保測的是「已含 projects 就不加」）；其他案例期望值不改；跑 t0621 與 t0592。理由：codex 升版必跑的 e2e 不能留已知會失敗的案例。
- **相關**：BUG-257 / T1038 / T0621 / D666

---
### D668 2026-11-30 17:32 — T1039 收單 DONE（`ct/T1039` `df23c8ff`），BUG-258 FIXED

- **修法**：`panelWorkerCtMode` / `applyPanelWorkerCtMode`（`electron/panel-worker-role.ts`）：面板 Worker 綁定塔台 → 以 `getTowerMode(塔台)`（`--set-role --mode`）注入 `CT_MODE`，yolo 另 `CT_INTERACTIVE=0`；受限 / 未宣告 → 不注入；renderer 帶來的 `CT_MODE` / `CT_INTERACTIVE` 一律丟掉（唯一行為差異：工作區環境變數手設的 `CT_MODE` 不再到面板 Worker）。helper 派工、權杖角色、重建路徑、⏻ 不變。
- **核對**：單元 31 / 31；完整 unit 10145 passed；typecheck 0 / 0、build 0；隔離實例 Playwright 點面板「▶ Execute」三次（yolo / ask / 兩個塔台受限）env 正確，假 codex、不啟動模型。範圍外無；與 `ct/T1037` 同檔 `merge-tree` 無衝突。
- **已知限制**：重建的面板 Worker 不重新注入；舊 bat-server fallback 沒有 `CT_MODE`。驗收：合併後以 yolo 塔台面板派真 Worker 看是否自動 `--submit`（下次聯合測試 X-3b 重跑）。
- **回收**：`--close-worker T1039 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-258 / T1039 / T1007 / T1037 / D662

---
### D667 2026-11-30 17:31 — T1037 收單 DONE（`ct/T1037` `a995c88c`），BUG-256 FIXED

- **原因**：`detectShellFamily` 把 `pwsh` 與 `powershell` 都回 `pwsh`，5.1 與 7 產生同一個單引號字串；5.1 不跳脫原生參數內層 `"`、被 `CommandLineToArgvW` 吃掉。
- **修法**：`isWindowsPowerShell`（執行檔名）＋ builder 選用欄位 `windowsPowerShell`；5.1 時 JSON 內空白改 ` `、`"` 依 Windows 命令列規則跳脫，再照舊 `quoteArgForShell(…, 'pwsh')`；呼叫端只加傳遞（helper / 面板派工 / 面板 prompt handler / 舊 host fallback）；不是 5.1 時 options 物件與修改前相同。H-6 語意不變。
- **核對**：新測試 13；完整 unit 10151 passed；typecheck 0 / 0、build 0；node-pty 開真的 5.1 / pwsh 7.6 分頁 × 3 種 cwd（含空白、單引號、中文）6 / 6 JSON 完整。真 agy 對 ` ` 未實測（標準 JSON），列入下次 G-2 重跑。
- **範圍**：`src/types/ct-dispatch-prompt.ts`（塔台把路徑誤寫成 `src/lib/`，塔台疏失）→ 合併時視為已授權；CLAUDE.md「Antigravity CLI」P3 補一句由合併工單做。
- **回收**：`--close-worker T1037 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-256 / T1037 / T1035 / D664

---
### D666 2026-11-30 17:28 — U-124：A（T1038 派工時信任該次資料夾）；T1036 收單 DONE（BUG-248 FIXED）；開 BUG-259

- **U-124**（T1038 Q-1，安全取捨交使用者）：codex 0.172.0 在信任畫面不送任何 OSC（T0619 已知限制）→ 使用者選 A：helper / 面板派工的 codex 命令加 `-c 'projects={"<spawn cwd>"={trust_level="trusted"}}'`（inline table、只信任該次 cwd、不寫設定檔、worktree 以最終 cwd 重組、自訂參數已含 `projects` 不加、手動分頁 / resume 不加）。代價：等於 BAT 替使用者信任派工資料夾的 codex 專案設定（codex 說可能自動執行）；該資料夾設過 untrusted 會在該 session 被蓋掉。T1038 工單加〈塔台補充（執行中 #1）〉（擴 `affects_files` 含 `terminal-command-handlers.ts`）並跨 session 提醒 Worker。
- **T1036**（`ct/T1036` `711ab4b8`）：結果行清除條件改為 `exit` / `new-pty`（`pty-replay.ts` 新增 `onPtySpawned`）/ `recovery` / `dismissed`，不再訂閱 hooks 狀態；hooks 已生效時文案改「hooks 已生效；BAT MCP 仍需 ⏻」。重現測試修正前失敗、完整 unit 10155 passed、typecheck 0 / 0、build 0；範圍外無、無衝突。隔離實機未跑（建議下次聯合驗收 R-3 重跑）。docs `new-pty-initial-size.md` / CLAUDE.md 一句未補（塔台補充寫了但沒加進 `affects_files`，塔台疏失）→ 合併工單補。
- **BUG-259**（low，OPEN）：CT 回報升級接回後 CT 塔台分頁 `agent` / `agentKind` / `agentSessionId` 變空；BAT 塔台分頁同次升級正常（塔台 `bat_whoami` 確認）。待查，下一批。
- **相關**：BUG-248 / BUG-257 / BUG-259 / T1036 / T1038 / D662 / D665

---
### D665 2026-11-30 17:26 — A-36：完成 → BUG-254 CLOSED；通知 CT（R-1 / CT A-5）

- **依據**：使用者實機從 `v0.8.2-pre.1` 升級到 `v0.8.2-pre.2`（NSIS＋PTY holder 自動接回）後，待辦分頁塔台欄看得到塔台。
- **處置**：BUG-254 FIXED → CLOSED；`user_actions` 移除 A-36；跨 session 通知 CT 塔台聯合測試 R-1 完成（CT 端 A-5）。
- **相關**：BUG-254 / T1025 / T1035 / D658 / D661

---
### D664 2026-11-30 17:22 — T1037 Q-1：A（agy builder 加選用欄位，呼叫端只加傳遞；擴 `affects_files`）

- **Worker 實測**（5.1.28000 / pwsh 7.6.10，node 印 argv）：現行 `'{"trustedWorkspaces":[...]}'` 在 5.1 到達成 `{trustedWorkspaces:[...]}`；內層 `\"`＋空白寫成 ` ` 的版本在 5.1 完整到達（空白、單引號、中文路徑 `JSON.parse` 正確），但給 pwsh 7.3+ 會壞 → 必須依 shell 分流；目前呼叫端只傳 family `pwsh`（5.1 與 7 相同）。
- **答覆**（BAT 通道，exit 0）：A——加 `terminal-command-handlers.ts`、`control-tower-launch.ts`、`ct-dispatch-prompt.ts`；判斷來源一律 `resolveDispatchShell` 已解析的 shell（執行檔名分 5.1 / 7），不在 consumer 推導；不帶欄位逐字不變；與 T1039 同檔不同段落，只改傳遞行、衝突交合併工單。不選 B（延後到另一單）、C（改 `ShellFamily` 影響所有 consumer、5.1 其他命令有回歸風險）。
- **相關**：BUG-256 / T1037 / T1039 / D662

---
### D663 2026-11-30 17:20 — T1036 Q-1：A（`pty-replay.ts` 加 `onPtySpawned` 訂閱點）

- **Worker 查證**：⏻ 走 `pty:restart`（kill＋create 同 id），主行程把舊程序 exit 當過期丟掉、不送 `pty:exit`；renderer 唯一知道新 PTY 已 spawn 的地方是 `pty-replay.ts` 的兩個 `requestPtySizeSync` 呼叫點；沒有 PTY pid / generation 查詢 API；`registerPtySizeSyncSink` 每 id 一個 sink 不能共用。
- **答覆**（BAT 通道，exit 0）：A——`affects_files` 加 `src/lib/pty-replay.ts`；只新增 `onPtySpawned(listener)`、兩點旁通知、listener 例外吞掉；兩個函式的回傳 / 步驟 / `requestPtySizeSync` 不變；store 訂閱 `onPtySpawned`＋`pty:exit`＋recovering＋✕。工單加〈塔台補充（執行中 #1）〉。理由：B 讓 ⏻ 後結果行不自動清，違背修法目的；A 改動小、是 T1019 已指出的訂閱點。
- **相關**：BUG-248 / T1036 / T1019 / T0572 / D662

---
### D662 2026-11-30 17:16 — U-123：A、B、C、D → T1036～T1039

- **使用者**：U-123：A、B、C、D（四項都修）。
- **T1036**（BUG-248 續，P3、S）：結果行只在換 PTY / PTY 結束 / ✕ 清除，同一 PTY 的 hooks 狀態變化不清（判斷換 PTY 不靠 hooks 狀態）。
- **T1037**（BUG-256，P3、S）：查 5.1 實際 argv，修法擇一（5.1 內層雙引號跳脫 / `--settings <檔案>`）；pwsh 7 / cmd / bash 命令逐字不變、H-6 語意不變。
- **T1038**（BUG-257，P3、M）：先查 codex 0.172.0 在信任畫面送什麼；A 補 OSC 解析 / B 派工時信任落點（需問塔台）/ C 不從輸出猜（問塔台）/ D 已知限制。
- **T1039**（BUG-258，P2、M）：面板派工綁定塔台時，以該塔台 `--set-role --mode` 宣告的模式注入 `CT_MODE`（主行程決定、renderer 值不採信）；restricted / 未宣告不注入。
- **並行**：四單同時派；`electron/terminal-command-handlers.ts` 只有 T1039 改（T1038 若要改派工命令先問塔台）。完成後一張合併工單。
- **相關**：BUG-248 / 256 / 257 / 258 / T1035 / D661

---
### D661 2026-11-30 17:12 — T1035 收單 DONE（聯合測試 BAT 端判定）；BUG-250 / 253 / 255 CLOSED、BUG-248 退回 FIXING、開 BUG-256 / 257 / 258；U-123

- **T1035**（commit `563ad5df` / `35b0db62`，直接在 `main`）：8 個隔離實例＋真 claude / agy 1.5.20 / codex 0.172.0；交付版 `v0.8.2-pre.2` win.zip SHA-256 = Release digest。BAT 端：M-1～M-8、M-3、G-1、G-3、X-1～X-4、R-2、R-4～R-7 PASS；G-2 記錄（PS 5.1 信任 JSON 被拆）；**R-3 FAIL（部分）**；E-7 交 CT（E-4 後在真實環境跑 `codex --version`，真實 `~/.codex/tmp` 一次寫入，偏差）。結果 `ACC651/results-651/BAT-judgement.md`；已通知 CT 開判定單。`codex-home` 已清理。
- **CLOSED**：BUG-250（M-2 claude＋R-4 agy）、BUG-253（R-5 真 agy 6 / 6）、BUG-255（R-7）。
- **BUG-248 → FIXING**：執行中的 agy 熱載入 plugin hooks → hooks 狀態變 ok → 結果行被 `cause=hooks-status` 清掉，但 BAT MCP 仍要 ⏻（T1019 清除條件太寬）。
- **新 BUG（OPEN）**：BUG-256（low，PS 5.1 agy 派工信任 JSON 被拆）、BUG-257（low，Codex 信任資料夾畫面不算等你）、BUG-258（medium，面板「▶ 執行」Worker 沒有 `CT_MODE`，yolo 塔台收不到完成通知）。
- **觀察**：elicitation 對話框第一個按鍵就清除 `elicitation`（保留靠殘留 `menu_open` 撐到回合結束）；驅動 `ct-accept-act.mjs` 對隱藏分頁送字會進錯分頁（低優先）；T1035 期間塔台觀察 T1035 的 Worker 直接在 `main` commit（非 worktree 單，符合工單規則）。
- **待使用者（U-123，多選）**：A 修 BUG-248 清除條件；B 修 BUG-256；C 修 BUG-257；D 修 BUG-258。
- **相關**：T1035 / BUG-248 / 250 / 253 / 255 / 256 / 257 / 258 / D658 / D660

---
### D660 2026-11-30 14:24 — CT T0608 收單（CT D992）→ 開 BAT 聯合測試驗收單 T1035

- **CT**（跨 session）：準備完成，checklist `ACC651/checklist-651.md`（SHA-256 `2b81ff16…`）與 8 個工具檔 SHA-256；三個目標的 CT skill 都換成 6.5.1；`codex-home` 有登入檔複本、`config.toml` 無 ct plugin。
- **T1035**（research、P2、L、yolo，非隔離 worktree——驗收單只寫工單 / BUG 驗證紀錄 / `e2e/manual/`）：照 checklist § 1 → S1 → S2 → S3 → S4（R-2 穿插）→ S6（R-3～R-7）；交付版 `v0.8.2-pre.2` win.zip＋`launchIsolated`；Claude / agy / Codex 三套隔離；M-3 elicitation 用 t0757 MCP；X-3 面板點擊無法自動化時經塔台請使用者點；結果 `results-651/`；BUG-248 / 250 / 253 / 255 補驗證紀錄。
- **相關**：D658 / D659 / CT D990–D992 / T1002 / T1011

---
### D659 2026-11-30 14:22 — `v0.8.2-pre.2` 發佈；BUG-249 / 251 / 252 CLOSED；通知 CT

- **發版**：pre-release `46362735876` attempt 1 全綠（tests、typecheck、server-bundle ×3＋manifest、build ×3、release）；GitHub Release `v0.8.2-pre.2`（prerelease，2026-11-30T06:20:35Z，資產 4 個）；`server-bundle-v0.8.2-pre.2` 已發。`gh release edit --notes-file` 換上更版重點（新增：捲動至底部按鈕、agy 全螢幕滾輪；修正：BUG-253 / 255 / 254 / 251 / 252；已知事項）。
- **repo 文件**（`bca73f0c`）：CHANGELOG `[0.8.2-pre.2]`、release-note 最上方、README（agy 模式表「點連結」改 Shift＋點擊、版本對照表 `>= 0.8.2-pre.2` 一列）、`package.json` / lock `0.8.2-pre.2`；push 前去識別化 0。W6 / NSIS 不需要（D657）。
- **BUG-249 / 251 / 252 CLOSED**：CI Test gate 第一次即全綠（BUG-249 的結案條件「下次發版第一次 Test gate 沒有 `ERR_STREAM_PUSH_AFTER_EOF`」成立；251 / 252 的「CI Test gate 綠」成立）。
- **CT**：已通知版號與時間（D658 ⑥）；聯合測試等 CT T0608 收單後開 T1035。R-1（BUG-254）→ 使用者實機從 pre.1 升 pre.2 時驗（A-36）。
- **相關**：D657 / D658 / BUG-249 / 251 / 252 / 253 / 254 / 255

---
### D658 2026-11-30 14:03 — CT HANDOVER：CT 6.5.1 × BAT 0.8.2-pre.2 聯合測試，BAT 回覆六點

- **CT**（跨 session，CT D990 / PLAN-024，BMad-Guide `_handover-2026-11-30-ct651-bat082pre2-joint-test.md` DRAFT）：A 選單交接 M-1～M-8、B agy G-1～G-3、C Codex X-1～X-4、D pre.2 迴歸 R-1～R-2；分工照 6.5.0（CT 準備 T0608 → BAT 隔離實機自動化 → CT 判定），`ACC651/` = `<使用者資料夾>/AppData/Local/ct651-accept/`。
- **BAT 回覆**：① 同意，加 BAT 項 R-3（BUG-248）、R-4（BUG-250 agy）、R-5（BUG-253 真 agy）、R-6（T1029 滾輪）、R-7（BUG-255）——取代 D637 的「下一版自動驗收」；② R-1 只能走 NSIS 升級＋holder 接回，隔離 source build 做不到、真安裝程式不在開發機跑 → 以使用者實機升級 pre.1 → pre.2 驗（看待辦分頁＋`[tower-role] window ready: sent N`），W6 斷言另議；③ CODEX_HOME 放 BAT 主行程 env（或工作區 env），skill 裝 `CODEX_HOME/skills/`（判斷順序 T0710 有單元測試）；④ permission 用預設權限模式＋需核准的 Bash；elicitation 用 `e2e/t0757` 的 stdio MCP 經測試工作區 `.mcp.json` 掛上；⑤ PS 5.1 可（settings `shell: "powershell"`）；⑥ pre.2 發佈後通知，BAT 驗收單預定 T1035、結果 `results-651/`。
- **相關**：D637 / D657 / BUG-248 / 250 / 253 / 254 / 255 / T1029

---
### D657 2026-11-30 13:54 — T1034 收單 DONE → `ct-merge/T1034` 進 `main` `c1984d53`；發 `0.8.2-pre.2`

- **T1034**：`3a80568d`（parent1 base `6b969212`、parent2 `ct/T1032` `86e6de72`）→ `45c42d23`（parent1 `3a80568d`、parent2 `ct/T1033` `45df8748`）；無衝突、範圍外無；完整 unit 第一次全綠 573 檔 / 10143 passed；`exited-pty-release.test.ts` 單獨 3 × 22 / 22；typecheck 0 / 0、build 0、`verify:helpers` OK。
- **斷點 E**：驗收全綠、無範圍外檔案；使用者 D654「先修 BUG-251、BUG-252 再發版」已涵蓋合併與發版 → 不另開 U-n，直接 ff。五步：⑤ `main` 期間只多 `_ct-workorders/**` → 整合分支 `merge --no-ff main` = `c1984d53`（產品樹 = `45c42d23`）→ `--ff-only` → ④ `main` = `c1984d53`。清理：整合 worktree detach、`T1032` / `T1033` worktree 移除。
- **發版判斷**：`v0.8.2-pre.1..main` 沒有改 `build/installer.nsh`、PTY holder、`installer-quit-request.ts`、`upgrade-interruption.ts`、`electron/terminal-server/**`（`upgrade-interruption.md` 只是文件）→ W6 / NSIS 重裝驗收不需要（D331）。版號 `0.8.2-pre.2`（D631 版號線）。
- **本版內容**：BUG-253（T1026 跟到底＋捲動至底部按鈕）、BUG-254（T1025 升級接回後重送塔台宣告）、BUG-255（T1030 追蹤中 Shift＋點擊開連結）、T1029（agy 全螢幕滾輪＋兩種模式文件）、BUG-251 / 252（測試偶發）。
- **相關**：T1032 / T1033 / T1034 / D654 / D656

---
### D656 2026-11-30 13:48 — T1032 收單 DONE（`ct/T1032` `86e6de72`），BUG-251 FIXED；合併工單 T1034（T1032＋T1033）

- **原因**：不是 powershell 慢或測試競態——node-pty 1.1.0 Windows 在 shell 結束後排 1000 ms flush 計時器，conout 每有資料就重設；附著主控台的 ping 每約 990 ms 輸出一次 → 計時器一直被重設，`pty:exit` 晚 1–60 s 才發（診斷：shell 結束後 59669 / 11270 / 13262 / 59618 / 16251 / 1125 ms）。產品端 `releaseExitedPty` 沒問題。
- **修正**（只改測試）：ping 輸出 `-RedirectStandardOutput` 到暫存檔、仍 `-NoNewWindow` 附著主控台（驗的仍是 T0983 F4 選項 D）；等 exit 移進 `try`，失敗時 `finally` 也結束 ping。斷言不變；不跳過、不 retry、不拉長逾時。
- **驗證**：修正前單一測試 10 次 4 次失敗；修正後 10 / 10、整檔 12 / 12、完整 unit 3 / 3（10133 passed）；typecheck 0 / 0、build 0。
- **產品觀察**（候選，未開單）：Windows 分頁 shell 自己結束後，若附著的背景程序持續在 1 s 內輸出，分頁要等它安靜才顯示已結束（node-pty 上游行為）；目前沒有使用者回報。
- **合併**：T1032、T1033 各自判準成立、檔案不重疊，但一起合時第二條判準 1 不成立 → T1034（模式 ②）＋完整驗證；ff 前斷點 E。之後發 `0.8.2-pre.2`。
- **回收**：`--close-worker T1032 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-251 / T1032 / T1033 / T1034 / T0983 / D654 / D655

---
### D655 2026-11-30 13:35 — T1033 收單 DONE（`ct/T1033` `45df8748`），BUG-252 FIXED；合併等 T1032

- **改法**（只改測試）：`readlink` 讀不到記 `null`；`persistentExtraFds` 只算兩次取樣（隔 200 ms）都在、目標讀得到且相同的 fd；`expect` 與錯誤訊息用同一組取樣；加純函式測試（所有平台）與 Linux 正式負向測試（不經 guard 繼承長存 fd → 抓到）。未提交對照：拿掉 guard → 抓到 `/dev/ptmx`。
- **驗證**：WSL Ubuntu-24.04 該檔 25 / 25、完整 unit 10122 passed；Windows 完整 unit 第 2 次 10142 passed（第 1 次 `headless-blocked-state-e2e.test.ts` 3 失敗，當時 WSL 測試並行、單獨重跑 2 × 8 / 8）；typecheck 0 / 0、build 0。範圍外無、無衝突。
- **觀察**：`headless-blocked-state-e2e.test.ts` 在高負載下已兩次逾時（T1019、T1033），CI 尚未出現；再出現（特別是 CI）就開 BUG。
- **回收**：`--close-worker T1033 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-252 / T1033 / T1032 / D654

---
### D654 2026-11-30 13:24 — 使用者：先修 BUG-251、BUG-252 再發版 → T1032、T1033

- **使用者**：「先把 BUG-251、BUG-252 修掉，再發版」。
- **T1032**（BUG-251，P3、worktree、yolo）：先查 `exited-pty-release.test.ts`「a process still attached…」逾時原因並重現（單檔 / 完整負載），修測試的等待條件或流程；不跳過、不 retry、不單純拉長逾時（調逾時要附實測分佈先問塔台）；產品端問題先問塔台。驗收：單檔 ≥ 10 次＋完整 unit ≥ 3 次 0 失敗。
- **T1033**（BUG-252，P3、worktree、yolo）：只改測試判斷——`readlink` 讀不到 / 不持續存在的暫時 fd 不算繼承，保留抓真繼承 fd 的能力（負向對照），錯誤訊息與比對用同一次取樣；不改產品 guard、不放寬 `ALLOWED_FDS`。在本機 WSL Ubuntu-24.04 實跑（該檔 ≥ 20 次＋完整 unit 1 次），WSL 不可行時寫明並改以 CI 驗。
- **之後**：兩單完成 → 合併工單（T1029 / T1030 同模式）→ 發 `0.8.2-pre.2`（本批未改安裝程式 / holder / quit 路徑，W6 預計不需要，發版前再確認 diff）。
- **相關**：BUG-251 / BUG-252 / T1032 / T1033 / D628 / D632

---
### D653 2026-11-30 13:23 — 斷點 E U-122：A → `ct-merge/T1031` 進 `main` `f7d24f2f`

- **五步**：① base `0106d6ca`；② `ct/T1029` `64bbd522`、`ct/T1030` `9150371d` = 各 `validated_sha`；③ merge 鏈正確（D652）；⑤ `main` 期間只多 `_ct-workorders/**` → 整合分支 `merge --no-ff main` = `f7d24f2f`（產品樹 = `e1c00b65`，不重跑驗收）→ `merge --ff-only ct-merge/T1031` → ④ `main` = `f7d24f2f`。
- **清理**：整合 worktree `switch --detach`；`.bat-worktrees/…/T1029`、`T1030` 乾淨 → `git worktree remove`。分支保留到使用者同意刪除。不 push。
- **相關**：T1029 / T1030 / T1031 / D652

---
### D652 2026-11-30 13:22 — T1031 收單 DONE（`ct-merge/T1031` `e1c00b65`），斷點 E U-122

- **核對**：`860d81a9`（parent1 base `0106d6ca`、parent2 `ct/T1029` `64bbd522`）→ `e1c00b65`（parent1 `860d81a9`、parent2 `ct/T1030` `9150371d`）；無衝突（ort 自動合併 CLAUDE.md、`TerminalPanel.tsx`）；範圍外無；完整 unit 第一次全綠 572 檔 / 10139 passed；typecheck 0 / 0、build 0、`verify:helpers` OK。`main` 自 base 只多 `_ct-workorders/**`。
- **斷點 E**：驗收全綠、無範圍外檔案（yolo 可自動 ff），auto-session `on` → 問使用者（U-122）。
- **回收**：`--close-worker T1031 --delay-ms 10000` exit 0。
- **相關**：T1029 / T1030 / T1031 / BUG-255 / D651

---
### D651 2026-11-30 13:16 — T1030 收單 DONE（`ct/T1030` `9150371d`），BUG-255 FIXED；合併工單 T1031（T1029＋T1030）

- **原因**：不是滑鼠回報攔下連結——xterm Linkifier 在追蹤中也收得到事件；agy 全螢幕會重畫，Linkifier 在重畫時清掉連結且滑鼠不換格就不再查，所以點擊時沒有連結。不重畫的程式本來就能點。沒有追蹤但會清列重畫的程式同樣留不住（本單不處理，記後續候選）。
- **修正**：新純模組 `src/lib/terminal-tracking-links.ts`：追蹤中 Shift＋左鍵同格放開 → 向 xterm 已註冊的 link provider 查該格連結、呼叫連結自己的 `activate`（沿用 T0713 開啟路徑與 scheme；讀 xterm 內部 `_linkProviderService`，形狀不符就關閉並記一行）；Shift 滑過顯示手指 / OSC 8 tooltip；三條開啟路徑共用去重 gate（同一事件只開一次）。只觀察事件，不 preventDefault、不改送進 PTY 的滑鼠回報。
- **核對**：新測試 22（真 xterm）；完整 unit 10125 passed 一次全綠；typecheck 0 / 0、build 0；隔離實例 4 種假程式修正前 / 後對照（重畫程式 0 → 4/4）；既有 e2e 4 個（T0713 / T0571 / T0568 / T0672）passed。真 agy 啟動畫面沒有網址，未能真點（沒送訊息、沒改使用者 agy 設定；agy 在使用者 `~/.gemini/antigravity-cli/log/` 留 2 份啟動 log）。
- **合併**：T1029、T1030 各自判準全成立，但兩單都動 `TerminalPanel.tsx` / CLAUDE.md、合併後產品樹沒一起驗 → T1031（模式 ②）一起合並跑完整驗證；兩兩無衝突。
- **後續候選**：一般畫面會清列重畫的程式也套用點擊時查 provider（會改一般畫面點擊路徑，需評估）；macOS Shift＋點擊會同時送點擊給程式（docs 已知限制）；下一版自動驗收（D637）加：agy 全螢幕滾輪手感、回覆含網址時 Shift＋點擊。
- **回收**：`--close-worker T1030 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-255 / T1029 / T1030 / T1031 / T0713 / T0571 / D649 / D650

---
### D650 2026-11-30 13:13 — T1029 收單 DONE（`ct/T1029` `64bbd522`）；合併等 T1030

- **做法**：T0698 改表驅動 `WHEEL_REPORT_PROFILES`：codex `{每 1 行 1 個, 上限 8}` 不變、agy `{每 2 行 1 個, 上限 6}`（真 agy 1.5.20 校準：一次 k 個回報 → 1/3/5/7/10/12/12 行，k ≥ 6 封頂）。agy 全螢幕滑鼠一格 1 → 5 行（3 / 3）；codex 修改前後回報數逐項相同；normal buffer 不接管。連續滑動約一般模式 1.2–1.5 倍（agy 自身加速，已寫 docs）。
- **文件**：README（agy 兩種模式）、`antigravity-cli.md`、`terminal-wheel-reports.md`、CLAUDE.md 一句。
- **核對**：完整 unit 10116 passed 一次全綠、typecheck 0 / 0、build 0；新測試 13 個；真 agy 只送 1 則訊息。範圍外檔案無、無衝突、worktree 乾淨。`main` 只多 `_ct-workorders/**` → 可走模式 ①，但與 T1030 一起合（兩單都動 `TerminalPanel.tsx` / CLAUDE.md）。
- **已知限制**：helper agy Worker 分頁不接管（無 `agentPreset`）；macOS / 實體觸控板未實測。
- **回收**：`--close-worker T1029 --delay-ms 10000 --worktree keep` exit 0。另：使用者回報的「往上還原」提示經塔台查證是 LINE.exe 的系統提示框卡住，與 BAT 無關。
- **相關**：T1028 / T1029 / T1030 / T0698 / D649

---
### D648 2026-11-30 12:47 — T1028 收單 DONE（研究）；使用者 agy 設定已改全螢幕；開 BUG-255；後續交使用者（U-121）

- **設定**：全螢幕 = `~/.gemini/antigravity-cli/settings.json` `"altScreenMode": "always"`（切回 native 時 agy 刪掉此鍵）；已備份 `settings.json.bak-20261130-123130` 後只改此鍵（塔台確認檔內有該鍵、備份存在）。正在跑的 agy 分頁要重開才生效。
- **實測**：全螢幕 resize 12 / 12 停在底部（無 `CSI 3J`、按鈕不出現）；BAT 的 OSC 狀態、選單紀錄＋Esc 交接（agy 把 Esc 當 Skip，回答以新訊息送達＝T0965 既有設計）、`agent-menu: ok`、縮圖、plugin、回合訊息卡、右鍵 / Shift＋拖曳 / 貼上都 PASS；**連結點不開 FAIL**（→ BUG-255）；滾輪一格 1 行（xterm 每事件 1 回報、agy 每回報 1 行；agy 符合 T0698 四條件、只差 preset；agy 對連續回報有自己的加速，套用需重新校準上限）。一般模式＋`clearScrollbackOnResize: false`：不清 scrollback 但每次 resize 重複印對話。
- **BUG-255**（low，OPEN）：滑鼠追蹤中終端連結點不開。
- **上游候選**（agy）：全螢幕無可點的 Jump to bottom；一般模式 resize 整段重印；`ask_question` 的 Esc = Skip。
- **待使用者（U-121，多選）**：A agy 全螢幕套用 T0698 多行滾輪回報（先實測校準上限）；B 修 BUG-255（Shift＋點擊開連結）；C README / docs 補兩種模式的取捨（T1028 草稿）。
- **收尾**：worktree 無變更；`--close-worker T1028 --delay-ms 10000 --worktree keep` exit 0（關閉後移除 worktree）。
- **相關**：T1028 / BUG-253 / BUG-255 / T0698 / T0713 / D646 / D647

---
### D646 2026-11-30 12:25 — 使用者：把 agy Rendering Mode 改成全螢幕並實測 → T1028

- **使用者**：「把 Rendering Mode 改成 full screen (altscreen)，然後實測」。
- **工單**：T1028（research、P2、worktree、yolo）：先在測試家目錄以 `/config` 確認 `altScreenMode` 實際值（不猜）→ 備份使用者 `settings.json` 後只改這一鍵；隔離實例以 `main`（含 T1026）＋真 agy（最多 2 則短訊息）實測 resize、OSC 狀態 / 選單 Esc 交接 / `agent-menu` / 縮圖 / plugin、滑鼠與選取；選做 `clearScrollbackOnResize: false`。不改產品程式與 repo 文件（只寫草稿）。
- **判斷**：改使用者自己的 agy 設定屬使用者明確授權的範圍；值先實測確認、備份、只改一鍵，可還原。
- **相關**：D645 / BUG-253 / T1026

---
### D645 2026-11-30 12:22 — 查證：agy 1.5.20 有全螢幕（alt screen）渲染模式

- **使用者**：查 agy 是否支援「全螢幕 / alt screen」選項。
- **查法**（塔台直接查，唯讀）：`agy --help`（命令列沒有相關旗標）＋掃 `agy.exe` 內嵌字串（設定鍵、changelog）。
- **結果**：
  - `/config` 有 **Rendering Mode**，選項 `full screen (altscreen)`（舊名 `no flickering (altscreen)`）；設定鍵 `altScreenMode`（`settings.json`，型別 `AltScreenMode`，有 `Valid` / `Effective`；JSON 實際值未確認）。預設不是全螢幕（changelog：「The default `Rendering Mode` is unchanged」）。
  - 全螢幕模式下 agy 自己有捲動位置提示（例 `... 25 lines .. 2 turns`）、提示列固定在底部、滑鼠選取 / 點擊展開。
  - 另有設定鍵 `clearScrollbackOnResize`（布林，`settings.json`）：名稱上就是 BUG-253 的 `CSI 3J`；設為 false 的效果未實測。
- **影響**：使用者把 agy 切到全螢幕即可得到 claude 那樣的行為；BAT T1026 對 alt buffer 不動作，不衝突。BAT 的 agy 功能（OSC 7501 狀態 / 選單紀錄、縮圖讀畫面 T1013、agy plugin）在 agy 全螢幕模式下未實測。
- **後續候選**（未開單）：驗 BAT 功能在 agy 全螢幕模式與 `clearScrollbackOnResize: false` 下是否正常，並在 docs / README〈agy〉補一句建議；BAT 不替使用者改 agy 設定（派工的 `--settings` 只放信任清單，H-6）。
- **相關**：BUG-253 / T1024 / T1026 / D644

---
### D644 2026-11-30 12:17 — 斷點 E U-120：A → `ct-merge/T1027` 進 `main` `cb860e66`

- **五步**：① base `989ae8b4`；② `ct/T1025` `2eebb0bf`、`ct/T1026` `99f8796e` = 各 `validated_sha`；③ merge 鏈正確（D643）；⑤ `main` 期間只多 `_ct-workorders/**` → 整合分支 `merge --no-ff main` = `cb860e66`（產品樹 = `6bf843cc`，不重跑驗收）→ `merge --ff-only ct-merge/T1027` → ④ `main` = `cb860e66`。
- **清理**：整合 worktree `switch --detach`；`.bat-worktrees/…/T1025`、`T1026` 乾淨 → `git worktree remove`。分支保留到使用者同意刪除。不 push。
- **使用者另問**（同回合）：「是否是 claude 無 scrollbar（full screen）模式與 agy 不同」→ 是，T1024 的結論即此（claude CLI alt screen 自己管捲動與 Jump to bottom；agy 畫在一般 buffer＋xterm scrollback，resize 時 `CSI 3J` 整段重印）。
- **相關**：T1025 / T1026 / T1027 / D643

---
### D643 2026-11-30 12:16 — T1027 收單 DONE（`ct-merge/T1027` `6bf843cc`），斷點 E U-120

- **核對**：merge 鏈 `f16fb7e6`（parent1 base `989ae8b4`、parent2 `ct/T1025` `2eebb0bf`）→ `6bf843cc`（parent1 `f16fb7e6`、parent2 `ct/T1026` `99f8796e`）；無衝突；完整 unit 第一次全綠 570 檔 / 10104 passed；typecheck 0 / 0、build 0、`verify:helpers` OK；build 後補跑讀 dist 的 2 檔 35 項全過。範圍外 `electron/preload.ts`、`src/types/electron.d.ts`（新 IPC 的 preload 方法＋型別）。`main` 自 base 只多 `_ct-workorders/**`。
- **斷點 E**：範圍外檔案非空＋auto-session `on` → 問使用者（U-120）。
- **回收**：`--close-worker T1027 --delay-ms 10000` exit 0。
- **相關**：T1025 / T1026 / T1027 / BUG-253 / BUG-254 / D642

---
### D642 2026-11-30 12:11 — T1026 收單 DONE（`ct/T1026` `99f8796e`），BUG-253 FIXED；合併工單 T1027（T1025＋T1026）

- **T1026**：純模組 `src/lib/terminal-stick-to-bottom.ts`＋`TerminalPanel.tsx` 接線＋「捲動至底部」按鈕（只 normal buffer、不在底部時顯示、無快捷鍵）。新測試 27 項（真 xterm 21＋元件 6）；完整 unit 第一次 1 failed＝T1013 source guard（dispose 順序）→ `99f8796e` 修 → 10095 passed 全綠；typecheck 0 / 0、build 0。隔離實例：pwsh 6 種 resize × 2 = 12 / 12 在底部（修正前偏 5 列）、假 agy 12 / 12（修正前 6 / 6 最上方）、alt screen 與真 claude CLI 不出現按鈕、按鈕不擋捲軸、焦點回 xterm。第二版補「DOM scroll 早於 ResizeObserver」的漏洞（clientHeight 變了就開守護）。
- **已知限制**：使用者已往上捲時 agy 的 `CSI 3J` 重印仍停在重印第一列（按鈕會出現）；守護期間（resize ≤ 1.5 s、`3J` ≤ 1 s）看不到的使用者捲動會被拉回；macOS / Linux 未實測。
- **合併**：T1025 範圍外 2 檔（新 IPC 的 preload 方法＋型別）→ 判準第 3 條不成立；T1026 判準全成立，但一起合只跑一次完整驗證 → T1027（模式 ②）；兩分支無衝突（都改 CLAUDE.md 不同節）。ff 前斷點 E。
- **後續**：下一版自動驗收（D637）加 BUG-253（真 agy 長對話 resize、按鈕）；選用：回報 agy 上游（無 Jump to bottom、每次 resize `CSI 3J` 整段重印）；升 xterm 6 時重跑 `terminal-stick-to-bottom.test.ts`。
- **回收**：`--close-worker T1026 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-253 / BUG-254 / T1024 / T1025 / T1026 / T1027 / D639 / D640

---
### D641 2026-11-30 11:55 — CT 6.5.1 發佈（BUG-250 兩點寫入條文），HANDOVER 結案

- **CT 通知**（跨 session）：CT 6.5.1（`ct-v6.5.1`，Latest，CT D986–D989）——兩步寫入順序（建議，Edit ② 後不自檢、下一個動作就開選單）＋〈競態〉四個條件（照 BAT D633 建議）；格式 / 契約 / BAT 最低版號不變，`0.8.2-pre.1` 標為選用。
- **BAT 處置**：`_handover-2026-11-30-menu-open-write-gap.md` → CLOSED；README 對照表已含 CT 6.5.1 建議那句，不再改。本塔台 session 仍以啟動時載入的 CT 6.5.0 規則運作，但寫入順序已照 6.5.1 做；下次開工 `ct_version` 依當時載入的 skill 更新。
- **相關**：BUG-250 / D621 / D623 / D633

---
### D640 2026-11-30 11:40 — T1025 收單 DONE（`ct/T1025` `2eebb0bf`），BUG-254 FIXED；合併等 T1026

- **原因**（使用者日誌）：holder 接回在視窗建立前就還原 4 個塔台；`did-finish-load` 重送有送（`window loaded: sent 4`，.304），但 React 的 `terminal:role-changed` 監聽在 .327 才註冊，晚 23 ms → 沒人收。T0949 實機只驗 Recovery「保留」（使用者回答提示後才還原，renderer 早已在聽），holder 自動接回路徑只有主行程測試。
- **修正**：renderer 工作區載入後（`profileReady`）呼叫本機 IPC `terminal:resend-tower-roles`，主行程只對該視窗重送所有塔台的 `role-changed`（冪等）；不是 helper channel、不 proxied；`--set-role` 契約、還原條件、hooks 狀態不變。
- **核對**：重現測試修正前 4 failed、修正後通過；完整 unit 第一次 1 failed＝真問題（新 IPC 用常數，BUG-095 guard 只認字面值）→ `2eebb0bf` 修 → 第二次 10076 passed 全綠；typecheck 0 / 0、build 0。範圍外 `electron/preload.ts`、`src/types/electron.d.ts`（新 IPC 必要的一個方法）→ 合併工單；與 T1026 一起。
- **後續**：W6 spec 加「升級後畫面有塔台宣告」斷言（下一批）；BUG-254 實機驗收併入下一版自動驗收（D637）。
- **回收**：`--close-worker T1025 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-254 / T1025 / T0949 / T0861 / D635

---
### D639 2026-11-30 11:36 — U-119：A → T1026（終端分頁跟到底＋回到最下面按鈕，所有分頁、只在一般畫面）

- **使用者**：U-119：A（推薦）。
- **工單**：T1026（P2、M、worktree、yolo）：純模組 `src/lib/terminal-stick-to-bottom.ts`，`TerminalPanel.tsx` 只接線；不採信 resize / `CSI 3J` 造成的 DOM scroll、只讀偵測 `CSI 3J`（不吃序列）、alt buffer 不動；按鈕只在 normal buffer 且不在底部時顯示、不加快捷鍵（不攔 Ctrl+End / Shift+End）；不改 fit 時機、滾輪回報、縮圖、`reading`；不送真 agy 訊息。CLAUDE.md 加小節＋新 docs。
- **並行**：T1025 進行中（不同檔；CLAUDE.md 不同節）。
- **相關**：BUG-253 / T1024 / T1026 / D638

---
### D638 2026-11-30 11:35 — T1024 收單 DONE（研究，無產品改動）；BUG-253 修法交使用者（U-119）

- **結論**：可穩定重現、不是外部測試者B 特有（真 agy 1.5.20、80 行回答、6 種 resize 中 4 次停在最上方；假 agy 6 / 6）。agy 每次 resize 送 `CSI 2J`＋`3J`＋`H` 並整段重印；`3J` 讓 xterm scroll 區縮成一屏、瀏覽器把 scrollTop 夾成 0，這個非同步 DOM scroll 被 xterm 5.5 當成使用者捲到頂（`isUserScrolling`），之後不再跟到底。另：所有 normal buffer 分頁（含 pwsh）視窗變大時會停在底部上方約 5 列。claude CLI / codex 預設（alt screen）不受影響。「Jump to bottom」是 claude CLI 自己的；BAT 終端分頁沒有回到底部入口。
- **方案**：A 記住是否在最下方、resize 與 `CSI 3J` 後補捲到底（所有終端分頁、只 normal buffer）；B 終端分頁「回到最下面」浮動按鈕（不加快捷鍵，不攔 Ctrl+End / Shift+End）；C 升 xterm 6（不建議）。Worker 建議 A＋B。
- **塔台判斷**：A＋B 影響所有終端分頁並新增 UI 元件，屬產品方向 → 交使用者決定（U-119）。
- **收尾**：worktree 無變更；`--close-worker T1024 --delay-ms 10000 --worktree keep` exit 0（分頁關閉後移除 worktree）。session id 由 Worker 記在工單。
- **相關**：BUG-253 / T1024 / D634 / D636

---
### D637 2026-11-30 11:33 — 使用者：A-34 / A-35 改到下一版以自動驗收工單做（可用實際 agy）

- **使用者**：「等下一版 A-34,35 再安排自動驗收，可用實際 agy 驗」。
- **處置**：`user_actions` 移除 A-34 / A-35（不再是使用者要做的事）；`todo` 加一條：下一版發佈後開自動驗收工單（安裝版、隔離實例、可用實際 agy），驗 BUG-248、BUG-250（claude＋agy 塔台的「選單將開」）、BUG-254（升級接回後畫面有塔台宣告）與 BUG-253（若已併入）。BUG-248 / 250 維持 FIXED 到該工單驗收。
- **相關**：BUG-248 / BUG-250 / BUG-253 / BUG-254 / D633

---
### D636 2026-11-30 11:30 — T1024 Q-1：A（對真 agy 送 1 則短訊息量長對話的 resize 重畫）

- **T1024 已查到**（Worker 提問附記）：BAT 端機制已以假 agy 重現——放大視窗時 DOM scroll 讓 xterm 誤判使用者往上捲，agy 的 `CSI 3 J` 把 viewport 設成 0 後停在最上方；真 agy 啟動畫面每次 resize 都 `CSI 2 J`＋`3 J`＋`H` 從頂端重畫。只差長對話時 agy 是否整段重印。
- **答覆**（BAT 通道 `q-ebdf31df-…`，`--answer` exit 0）：A，只此 1 則（隔離實例、測試用 agy 資料夾、不改使用者 agy 設定）；同一則回答後量完所有 resize，不再送第二則；fixture 去識別化；送不成就照 B 標「長對話未實測」。理由：1 則短訊息成本低，能決定方案（整段重印 vs 只畫一屏）。
- **相關**：BUG-253 / T1024 / D634 / D635

---
### D635 2026-11-30 11:28 — 「Jump to bottom」是 claude CLI 自己的；升級接回後畫面沒有塔台宣告 → BUG-254、T1025

- **T1024 補充**：使用者截圖確認「移到最下面」是 claude CLI TUI 的 `Jump to bottom (ctrl+End) ↓`，不是 BAT 元件 → T1024〈塔台補充（執行中 #1）〉：方案分「agy 缺這個提示（上游差異）」與「BAT 是否提供自己的回到底部入口、不攔 claude 的 ctrl+End」；跨 session 提醒 Worker 重讀。
- **BUG-254**（medium，FIXING）：使用者安裝 `v0.8.2-pre.1` 自動重啟接回後，待辦分頁顯示「沒有已宣告的塔台分頁」；`bat_whoami`（11:26）主行程 `role: tower`、`towerContract: 2` → 主行程已還原、renderer 沒收到。疑 T0861 接回路徑與 T0949 `did-finish-load` 重送的時序。→ T1025（P2、M、worktree、yolo；先以日誌查證，規則變更問塔台）。
- **現場與驗收**：日誌已保留現場；派工後塔台重新 `--set-role` 一次，讓使用者能做 A-34 / A-35（A-35 走待辦分頁回答，目標依畫面的塔台清單）。
- **相關**：BUG-253 / BUG-254 / T1024 / T1025 / T0949 / T0861

---
### D634 2026-11-30 11:15 — 外部測試者B 回報 agy 分頁 resize 跑到最上方 → BUG-253、研究單 T1024

- **回報**（使用者轉述，11:13）：agy 分頁重新渲染（視窗最大化 / 縮小）時跳到 session 最上方；agy 沒有像 claude 那樣「移到最下面」的按鈕；尚未確認是否只有他的環境。
- **塔台初查**：BAT 的「移到最下面」按鈕只在 Claude / Codex Agent 面板（`ClaudeAgentPanel.tsx` / `CodexAgentPanel.tsx`），終端分頁沒有；使用者說的 claude 按鈕可能是 claude CLI 自己 TUI 的，待查。agy 在一般 buffer 原地重畫（T1013），resize 時 reflow＋agy 重畫都可能改捲動位置。
- **決定**：開 BUG-253（medium，FIXING）→ 研究單 T1024（P2、worktree、yolo；先查證＋隔離實例重現＋對照 claude / codex / pwsh，提出 2～3 個方案，不改程式）。併入原後續候選「agy 長對話捲動手感」。外部測試者一律用代稱（D176）。
- **相關**：BUG-253 / T1024 / T1013 / T0986 / PLAN-071

---
### D633 2026-11-30 11:10 — `v0.8.2-pre.1` 發佈；網站確認；通知 CT 塔台版號與條文比對

- **發版**：pre-release `46342010826` attempt 2 全綠（tests、typecheck、server-bundle ×3＋manifest、build ×3、release）；GitHub Release `v0.8.2-pre.1`（prerelease，2026-11-30T03:07:57Z，資產 4 個）；`server-bundle-v0.8.2-pre.1` 已發。`gh release edit --notes-file` 換上更版重點（修正：BUG-250、BUG-248、塔台派出的 agy Worker 縮圖、BUG-249；已知事項）。
- **repo 文件**（`90255f7f`）：`CHANGELOG.md` `[0.8.2-pre.1]`、`release-note.md` 最上方、`README.md`（說明一段＋版本對照表一列，CT 欄註明 `menu_open` `>= v6.4.0`、6.5.1 建議）、`package.json` / lock `0.8.2-pre.1`；push 前去識別化 0。
- **網站**：Pages `46345253319` build / link-check / deploy success，lychee 1725 / 1725、0 errors；首頁版號 `0.8.2-pre.1`。
- **NSIS 重裝驗收**：未改 `build/installer.nsh` / quit；holder key 變更已由 W6 `46341427480` 九情境涵蓋 → 不需要另跑（D331）。
- **CT 通知**（跨 session，D623 待辦）：版號 `v0.8.2-pre.1`；條文比對：寫入順序一致；〈競態〉建議補四個條件（只保留在 `menu_open.ids` 的 `U-n`、只在回合進行中、`opened_at` 5 分鐘到期後照送且之後 `stale` 不 Esc、claude / agy 都適用）。
- **待驗收**：BUG-248 / 250 使用者實機（A-34 / A-35）；BUG-249 CI Test gate 已綠（attempt 2 的 tests 通過）但第一次因 BUG-252 失敗 → BUG-249 看下次發版第一次 Test gate 是否沒有 `ERR_STREAM_PUSH_AFTER_EOF`。
- **相關**：D631 / D632 / D623

---
### D632 2026-11-30 10:42 — W6 九情境 PASS → pre-release `46342010826`；Test gate 偶發失敗 → 重跑失敗 job、開 BUG-252

- **W6**：`46341427480`（A `46339672859` = `v0.8.1-pre.9`、B `46339676619` = `main`）prepare＋情境 1–9 全 success（10:37）。
- **pre-release**（`-f version=0.8.2-pre.1`，10:37 觸發）：typecheck、server-bundle ×3＋manifest 綠；`tests / unit-tests` 失敗 → build / release skipped（沒有發佈任何東西）。失敗 1 項：`pty-spawn-fd-guard-linux.test.ts`「two shells…」把 `readlink` 失敗（已關閉）的暫時 `fd 3` 算成繼承（同一訊息裡先算的 fd 清單只有 0–2）；其餘 10080 passed。
- **判定**：測試判斷偶發，與本版無關（本版沒改 Linux PTY 路徑；T0806 起的測試）→ 塔台決定 `gh run rerun --failed`（attempt 2，build / release 隨之重跑）；開 BUG-252（low，OPEN），下一批修正時與 BUG-251 一起處理。使用者 10:42 問「CI 有錯?」，回報此判斷。
- **相關**：D631 / BUG-252 / BUG-251 / T0806

---
### D631 2026-11-30 10:14 — 使用者「發版」＋U-118：A → 新版號線 `0.8.2-pre.N`，先 push、desktop-build ×2、W6，全 PASS 才發 `0.8.2-pre.1`

- **版號**：`0.8.1-pre.9` 用完（pre 最多到 9，_local-rules〈版號線〉）→ U-118：A `0.8.2-pre.1`（不發正式版：BUG-248 / 250 待實機、PLAN-065 等待驗）。
- **去識別化**（push 前）：`.private/` 對照表全部檢查樣式＋金鑰樣式掃 `origin/main..main` 新增行與 commit 訊息（3,878 行）→ 全部 0 筆。
- **順序**：push `main` → desktop-build A（`-f ref=v0.8.1-pre.9 -f checks=false`，使用者目前安裝版的 holder key）、B（`-f ref=main -f checks=false`，T1020 新 key）→ `windows-upgrade-acceptance.yml` 全情境 → 全 PASS 才 `pre-release.yml -f version=0.8.2-pre.1` → 更版重點、三文件、Pages → 通知 CT 塔台版號（D623）。
- **相關**：D630 / D525 / T1020

---
### D630 2026-11-30 10:11 — 斷點 E U-117：A → `ct-merge/T1023` 進 `main` `914a7ecd`

- **五步**：① base `17685974`；② `ct/T1019` `d3837b1b`、`ct/T1020` `535e7d5e`、`ct/T1022` `9bf71bfa` = 各 `validated_sha`；③ merge 鏈 parent 正確（D629）；⑤ `main` 期間前進到 `60d07cdd`，`17685974..main` 只有 `_ct-workorders/**` → 整合分支 `merge --no-ff main` = `914a7ecd`（產品樹 = `b74b0716`，不重跑驗收）→ `merge --ff-only ct-merge/T1023` → ④ `main` = `914a7ecd`。
- **清理**：整合 worktree `switch --detach`；`.bat-worktrees/…/T1019`–`T1022` 皆乾淨 → `git worktree remove`。分支 `ct/T1019`–`T1022`、`ct-merge/T1023`（及 `ct/T1017`、`ct-merge/T1017`）保留到使用者同意刪除。不 push。
- **發版待辦**：W6（T1020 改 Terminal Server）；更版重點：塔台派出的 agy Worker 縮圖不重複（T1017）、agy plugin 安裝結果留到重開（BUG-248）、選單將開時待辦分頁回答會保留（BUG-250）、測試偶發修正（BUG-249）；發版後通知 CT 塔台版號（D623）；BUG-248 / 250 實機、BUG-249 看 CI Test gate。版號線：`0.8.1-pre.9` 已用完，下一版前與使用者確認。
- **相關**：T1017–T1023 / BUG-248 / 249 / 250 / D629

---
### D629 2026-11-30 10:10 — T1023 收單 DONE（`ct-merge/T1023` `b74b0716`），斷點 E U-117

- **核對**：三個 merge commit 的 parent 鏈正確（`5cdd0db7` ← base `17685974` + `ct/T1019`；`b7abdb44` + `ct/T1020`；`63c6956c` + `ct/T1022`）；第 4 步 `b74b0716` 修 4 處「U-117：A」（`git grep` 產品檔 0）；21 檔 = 三分支聯集；完整 unit **第一次全綠** 567 檔 / 10069 passed；typecheck 0 / 0、build 0、`verify:helpers` OK；無範圍外檔案、無衝突。
- **斷點 E**：模式 ② 驗收全綠且無範圍外檔案，yolo 可自動 ff；本專案 auto-session 是 `on`（非 yolo）→ 暫停問使用者（U-117）。`main` 之後只多 `_ct-workorders/**` → ff 前在整合分支 `merge --no-ff main` 一次。
- **回收**：`--close-worker T1023 --delay-ms 10000` exit 0。
- **相關**：T1019 / T1020 / T1021 / T1022 / T1023 / D628

---
### D628 2026-11-30 10:03 — T1020 收單 DONE（`ct/T1020` `535e7d5e`），BUG-249 FIXED；合併工單 T1023（三分支）；開 BUG-251

- **T1020**：`releaseExitedPty` 先 `blockLateConoutConnect`（conout 尚未連線 → 只對該 PTY 的 `connectSocket` no-op；形狀不符 → 照舊並回 `released:late-connect-unguarded`）；新測試 10 項；修正後壓力 180 輪 0 uncaught（EPIPE 也 0）、remote 目錄 8 / 8、完整 unit 連續 3 次中 2 次全綠（第 3 次 `exited-pty-release.test.ts` 真 node-pty 逾時，base 單檔 8 次 5 次失敗 → 既有偶發）。
- **產品影響更正**：Terminal Server 與 direct 主行程有 `uncaughtException` handler，只記一行、不結束（塔台在 Q-1 答覆寫「影響所有分頁」是錯的）；Windows headless bat-server 會 stop、exit 1、所有遠端分頁結束（只有 SSH 到 Windows 主機才走到）。BUG-249 維持 low。
- **BUG-251**（low，OPEN）：`exited-pty-release.test.ts`「a process still attached…」本機偶發逾時，下一批修正時開工單。
- **合併**：三分支各自 `conflicts: []`、`outOfScopeFiles: []`、`dirty: []`，兩兩 `merge-tree` 無衝突；`ct/T1019` / `ct/T1020` 判準第 1 條不成立（`main` 有 T1017 產品檔）→ 合併工單 T1023（模式 ②）一次合 `ct/T1019`、`ct/T1020`、`ct/T1022`（含 T1021），並以獨立 commit 修正 4 處「U-117：A」。ff 前斷點 E 問使用者。
- **發版提醒**：T1020 改 Terminal Server 程式 → holder key 變 → 發版前跑 W6；CLAUDE.md「關閉分頁時的程序樹」節可補一句 T1020（T1020 後續建議 2，未做）。
- **回收**：`--close-worker T1020 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-249 / BUG-251 / T1020 / T1023 / D622

---
### D627 2026-11-30 09:47 — T1022 收單 DONE（`ct/T1022` `9bf71bfa`，含 T1021），BUG-250 FIXED；「不是回歸」有證據

- **agy 時間線**（使用者安裝版日誌，agy 塔台 `408eb4b1…`）：CT 07:39:44 寫 `menu_open`（U-28）→ 07:41:32 待辦分頁回答 `sent reason=none`（agy working → 排隊）→ 07:42:39 OSC `kind=question`（距 `opened_at` 175 s）→ 07:42:49 再回答 → 一次 Esc → 72 ms 後 OSC `working` → 送達。⇒ 與 claude 同一個「選單將開」空窗；選單開著時的 Esc 對 agy 正常。
- **T1021 涵蓋 agy**：agy 回合以 OSC `working` / `idle` 判斷（11 個回合全部 `ended (osc idle)`），`menuPendingFor` 成立；不需 agy 專屬程式。本單加 agy 重現測試 7 個（T1021 前 6 failed）、隔離實例假 agy 修正前 FAIL / 修正後 PASS（1 個 Esc、一行回答）；完整 unit 10043 passed 一次全綠、typecheck 0 / 0、build 0。
- **是否回歸：否**。`v0.8.1-pre.5..main` 動 `notify-hold.ts` 的 3 個 commit 都只碰「已有 prompt / 選單紀錄」路徑；「沒有 prompt / 紀錄 / 草稿 → 直接送」從 T0965 起未變。驗收（T0969 claude、T1002 T2 / T3 / T7 agy、T0970 / T0974 / T0984 / T1011）都是選單開著時才作答（驅動等 `reason=question`），空窗那格從未驗；空窗在驗收時也存在（40–44 s），實際使用時塔台寫完 `menu_open` 又做別的事（19 s / 175 s）更容易落入。
- **已知限制**：空窗 > 5 分鐘（`NOTIFY_HOLD_MENU_OPENED_BEFORE_MS`）到期即送、之後 `stale` 不 Esc；CT 6.5.1 寫入順序（D623）會縮短空窗。
- **合併判準**：`outOfScopeFiles: []`、`conflicts: []`、`dirty: []`、`behind` 3（只 `_ct-workorders/**`），可走模式 ①；塔台決定仍與 `ct/T1019`、`ct/T1020` 同一張合併工單一起合（`ct/T1019` 需合併工單，合一次只跑一次完整驗證）。待 T1020。
- **回收**：`--close-worker T1022 --delay-ms 10000 --worktree keep` exit 0（T1021 worktree 也保留，合併後一起清）。
- **相關**：BUG-250 / T1021 / T1022 / D621 / D623 / D624 / D626

---
### D626 2026-11-30 09:31 — BUG-250 agy 塔台也有 → 退回 FIXING、T1022（以 T1021 為基礎）；回答「為何回歸」

- **使用者**：agy 塔台從待辦分頁回答也沒關掉選單；這功能之前驗收正常，為何回歸。
- **塔台目前的判斷（依 T1021 證據）**：claude 塔台這次不是程式回歸——T0969 等驗收驗的是「選單已開時回答」（BUG-236 情境），「`menu_open` 已寫、選單還沒開」的空窗從未有規則也沒驗過；這次被碰到是因為本塔台寫 `menu_open` 後又跑了自檢（19 s 空窗，CT 寫法偏差，已轉 CT，D621 / D623）。agy 是否同一原因、或另有缺口（T1021 的 `menuPendingFor` 要 `isAgentTurnActive`，agy 的回合訊號未查證）→ T1022 查證並以證據回答〈是否回歸〉，不推測。
- **工單**：T1022（P2、M、worktree、yolo；開工先在 worktree 合併 `ct/T1021`，在其上改；規則變更須問塔台）。BUG-250 FIXED → FIXING（原問題在 agy 未解）。
- **合併計畫更新**：`ct/T1022` 含 `ct/T1021`；等 T1020、T1022 完成後一張合併工單合 `ct/T1019`、`ct/T1020`、`ct/T1022`（含 T1021）。
- **相關**：BUG-250 / T1021 / T1022 / T0969 / T0993 / D621 / D624

---
### D625 2026-11-30 09:30 — T1019 收單 DONE（`ct/T1019` `d3837b1b`），BUG-248 FIXED；併入三分支合併

- **原因**：不是安裝後 hooks 狀態重算（使用者日誌：安裝到 ⏻ 之間狀態沒變）；結果只存在 `InboxHooksHint` 元件 state，提示行被卸載（待辦讀取中 / 閘門、切工作區再切回、待辦在主區時切頁）就消失、「安裝」又出現。隔離實例以切工作區重現。
- **修正**：結果改存 `src/stores/agy-plugin-install-store.ts`（記憶體），留到 PTY 結束、⏻ / recovery 後 main 再送 hooks 狀態、或 ✕；塔台分頁成功文字寫明要 ⏻ 重開塔台分頁與重開後是否自動再執行 `/control-tower`；三語系。
- **核對**：`validated_sha` = `head`；新測試 15 項（修正前 7 failed）；相關 10 檔 / 165 過；typecheck 0 / 0、build 0；隔離實例修正前後截圖對照（真 agy 只裝進測試家目錄）。第一次完整 unit 2 failed＝`headless-blocked-state-e2e.test.ts` harness 5 s 逾時（無關，同檔單跑 3 × 8 / 8；第 2 次另有 `ERR_STREAM_PUSH_AFTER_EOF` ×3＝BUG-249；第 3 次全綠）。當時本機 3 個 Worker 並行，負載高。
- **合併判準**：`outOfScopeFiles: []`、`conflicts: []`、`dirty: []`，但 `main` 自 base 已併入 T1017 產品檔 → 第 1 條不成立 → 與 T1021、T1020 同一張合併工單。
- **觀察**：並行 Worker 時全量 unit 有多種負載逾時（`docker-bundle-volume`、`headless-blocked-state-e2e`）；合併工單的完整驗證在 Worker 單獨執行時跑。
- **相關**：BUG-248 / T1019 / D618 / D624

---
### D624 2026-11-30 09:27 — T1021 收單 DONE（`ct/T1021` `4eb07f86`），BUG-250 FIXED；合併等 T1019 / T1020 一起

- **收單核對**：DONE；`validated_sha` = `head` = `4eb07f86`；新測試 20 個（修正前 10 失敗 / 修正後 20 / 20）；相關既有 39 檔 / 729 全過；typecheck 0 / 0、`vite build` 0；第一次完整 unit 1 failed＝`docker-bundle-volume.test.ts` 真 `sh` probe 5 s 逾時（無關，單檔 163 / 163，記觀察）。隔離實例 e2e 未做（後續建議 1）。session id `ffcf5b57`。
- **做法**：`menuPendingFor` 保留（日誌 `reason=menu-pending`，對視窗原因沿用 `question` → 待辦分頁「已排入待送」）；選單出現後 `menuSeen` 不再等；回合結束 / `opened_at` 超過 5 分鐘 / 立即送出放行；`menuEscPreview` 在將開狀態回 `via: 'menu'`。
- **更正**：Worker 把 Q-1 記成「U-117：A」（不存在，U-117 是待用編號）→ 工單 / BUG-250 已改；程式註解與 docs 4 處在合併工單一併改成「T1021 Q-1：A」。
- **合併判準**：`behind` 7（只有 `_ct-workorders/**`）、`conflicts: []`、`dirty: []`，範圍外 `CLAUDE.md`（塔台答覆授權但 `affects_files` 漏列）→ 第 3 條不成立 → 合併工單；塔台決定等 T1019 / T1020 完成後一張合併工單合三條分支、跑一次完整驗證（省兩次 Worker 與驗證）。
- **回收**：`--close-worker T1021 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：BUG-250 / T1021 / D620 / D621

---
### D623 2026-11-30 09:23 — CT 塔台 ACCEPTED menu_open 空窗建議（CT D986，併入 CT 6.5.1）

- **CT 回覆**（跨 session 訊息，`BMad-Guide · Tower`）：兩項建議採納為「建議」（沒照做不算違規，T1021 仍會保住回答）；寫入順序 Edit ① `awaiting_user` → 自檢 → Edit ② 加 `menu_open` → 立刻開選單；〈競態〉補新 / 舊 BAT 的行為。正式紀錄 BMad-Guide `_reply-2026-11-30-menu-open-write-gap.md`（`947a3e2`）。
- **BAT 處置**：HANDOVER 改 ACCEPTED 並補記回覆；待辦：含 T1021 的預覽版發佈後通知 CT 塔台版號，並比對 CT 條文與 BAT docs〈選單交接〉。本塔台即日起照這個兩步順序寫。
- **相關**：BUG-250 / T1021 / D621

---
### D622 2026-11-30 09:21 — T1020 Q-1：A（修產品 `releaseExitedPty`，擴充 `affects_files`）

- **T1020 查證**：BUG-249 原因在產品——Windows PTY 在 node-pty conout READY 前被 `releaseExitedPty`（T0983）釋放，晚到的 READY 對已 destroy 的 `_outSocket` `connect()`，Node 依 `readable=false` 標成 ended，ConPTY 第一個畫面 `push` → `ERR_STREAM_PUSH_AFTER_EOF`（另有 worker 端 `write EPIPE`），node-pty rethrow → uncaught。壓力 60 輪 11 個、最小腳本 100% 重現、自然 8 次 1 次。
- **答覆**（BAT 通道 `q-dca7d7bd-6a0d6fe9…`，`--answer` exit 0）：A。只在 `releaseExitedPty` 讓釋放時還沒連線的 PTY 晚到的 READY 不連線；形狀檢查不符照舊；`pty.kill()` 不呼叫、T0540 順序、共用 conout 規則、node-pty 1.1.0 不變；工單加〈塔台補充（執行中 #1）〉擴 `affects_files`（`process-tree.ts`、`electron/__tests__/`、`pty-process-tree.md`）與驗收。理由：Terminal Server 行程的 uncaught 影響所有分頁，只修測試會藏住產品 bug。
- **待定**：回報〈產品影響〉後重判 BUG-249 嚴重度（現 low）。發版前：Terminal Server 程式改了 → holder key 變 → 跑 W6（同 `v0.8.1-pre.6`）。
- **相關**：BUG-249 / T1020 / T0983 / BUG-238 / T0887 / T0889

---
### D621 2026-11-30 09:15 — T1021 Q-1：A（BAT 新增「選單將開」回答保留 `menu-pending`）；CT 空窗建議寫 HANDOVER

- **T1021 查證**：回答 09:06:55.381 送出，比 `ask-user-question` hook 早 566 ms；塔台寫 `menu_open`（09:06:36）後又跑兩個工具呼叫，19 s 後才開選單。BAT 沒有選單紀錄 → 直接寫入 → claude 排隊。不是回歸；「重新送出」日誌裡沒有第二次 `tower-inbox:answer`；提示行判斷與 Esc 判斷一致。
- **答覆**（BAT 通道 `q-dca7d7bd-…`，`--answer` exit 0，choice 1）：A——契約 2 塔台、回答帶 `menu`、`U-n` 在 `ids`、`opened_at` 5 分鐘內、尚無選單紀錄、回合進行中 → 保留；選單出現走 T0968 Esc；`stop` 沒開選單或 5 分鐘 → 照常送出；「立即送出」可放行。提示行沿用既有字串；待辦分頁顯示「已排入待送」；`menuEscDecision` / `checkInboxAnswer` / `NOTIFY_HOLD_*` / Worker 通知不改；沒有 `menu` 資訊時逐字不變。屬 scope 內修法（只多一種只限回答的保留），塔台直接裁決（記憶 tower-decide-breakpoint-c）。
- **CT 端**：本塔台寫 `menu_open` 後還跑了自檢，偏離「`menu_open` 只在開選單前那次寫入」的用意 → 本 session 起先自檢再單獨一次 Edit 加 `menu_open`、立刻開選單。HANDOVER `_handover-2026-11-30-menu-open-write-gap.md`（ADVISORY）給 CT 塔台，ListAgents 找不到 CT 塔台 → 請使用者轉交。
- **相關**：BUG-250 / T1021 / D620

---
