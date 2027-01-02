# Decision Log 封存（D861～D1188）
> 從 _decision-log.md 搬出，索引仍在熱檔。

### D1187 2027-01-02 19:13 — 第一百八十八 session `*clear` 收尾

- 使用者：「*clear」。收尾清單 C0～C6、S1、W1～W5；C3 回查改寫 frontmatter `todo` 的 pre.8 條目（PLAN-081 下一步已定）、PLAN-081 條目（T1209～T1216 都已結）、新增「下一版」條目（T1214＋BUG-292、版號線先問使用者），基本資訊的主軸 / 工單 / 測試基線。S1：本 session〈立即待辦〉逐筆紀錄原文追加到 `_archive/tower-state/2026-12-30_2027-01-02-immediate-todo.md`，原處折成一行摘要；PLAN-033：第一百八十四～一百八十五 session 快照 → `_archive/state-snapshots/2026-Q4-d.md`（INDEX 197），新增第一百八十八 session 收工快照。
- 本 session 的使用者偏好：暫停提問用文字、不開原生選單（既有記憶，U-311 又被中斷一次）。

---

### D1186 2027-01-02 19:10 — U-320：A：T1215 spec 進 main

- 使用者：「U-320：A」。SHA 比對 ⑤：`3d9e701c..main` 只改 `_ct-workorders/**` → 整合 worktree `--no-ff main` → `711b28bc`，產品樹與 `240e7459` 相同；`--ff-only` 成功，④ `main` = `711b28bc`；整合 worktree detach；`worktree remove` T1215；`git branch -d ct/T1215 ct-merge/T1215`。未 push。

---

### D1185 2027-01-02 19:09 — T1216 收單：合併 T1215

- 核對：status DONE；`session_ids` 已寫（`f7e19665…`）；`apiCost.final` true → `api_cost_usd: 1.35`（20 輪）。收單 SHA 比對：① `base_main_sha` = `3d9e701c`；② `head_sha` = `ct/T1215` = `8094bb58`（T1215 `validated_sha`）；③ `240e7459` parent1 `3d9e701c`、parent2 `8094bb58`。合併結果相對 base 只有 `e2e/t1215-acceptance-pre9-git-panel.spec.ts`（範圍外檔案無、無衝突）。驗收跑在 `240e7459`：typecheck 0 / 0、`test:unit` 732 檔 12,756 項過、`test:legacy` 33 檔過、vite build 0、playwright `--list` 載入 2 個測試。`main` 從 base 起只在 `_ct-workorders/**` 前進（⑤ 可在整合分支再合併一次後 ff）。`--close-worker T1216` exit 0。
- 斷點 E（非 yolo，模式 ② 一律暫停）→ U-320。

---

### D1183 2027-01-02 18:53 — U-319：A：T1214 進 main

- 使用者：「U-319：A」。SHA 比對 ⑤：`fa50b558..main` 只改 `_ct-workorders/**` → 整合 worktree `--no-ff main` → `60343f7e`，產品樹與 `30082db5` 相同；`--ff-only` 成功，④ `main` = `60343f7e`；detach、`worktree remove` T1214、`git branch -d ct/T1214 ct-merge/T1214`。未 push、未發版；下一版（要換版號線，先問使用者）更版重點寫「AI 產生 commit 訊息」，發版後安裝版驗收真的 Claude 呼叫。

---

### D1182 2027-01-02 18:52 — T1214 收單：Git 面板 AI 產生 commit 訊息

- 核對：status DONE；`ct/T1214` = `validated_sha` = `43c8f1af`（24 檔 +1,470 / −18，全部在 `affects_files`）；worktree 乾淨；`session_ids` 已寫（`38eb408b…`）；`apiCost.final` true → `api_cost_usd: 6.44`（84 輪）。關卡：typecheck 0 / 0、`test:unit` 732 檔 12,756 項過、`test:legacy` 33 檔過、vite build 0；新測試 35 項全用假 SDK。`--close-worker T1214 --worktree keep` exit 0。收單快照未寫。
- 實作：host `git:commit-context`（numstat、diff 截 60,000 字、最近 20 則標題；proxied、path-aware、拒 helper）；本機 `git-ai:commit-message` / `git-ai:cancel`（`ipcMain.handle`）；SDK `claude-haiku-5-5`、`maxTurns: 1`、`tools: []`、`settingSources: []`、`persistSession: false`、cwd 暫存目錄、60 s 逾時、env 只經 `sdkSpawnEnv`（不帶 API key）；畫面「✨ AI 訊息」在提交按鈕左邊、填入不送出、已有文字頁內確認。
- 偏差接受：不用 `senderIsLocalWindow`（會擋遠端 profile 視窗，與 U-318：A 衝突），改綁定發起的 BAT 視窗。CLAUDE.md 為了字數精簡「Child Process Spawning」「Sub-agent」「React Rendering」「Status Line」措辭，塔台逐行核對規則不變（99,987 → 99,963）。
- 合併：模式 ①，五條判準成立。base `fa50b558` → `ct-merge/T1214` `--no-ff` → `30082db5`（parent1 `fa50b558`、parent2 `43c8f1af`），產品樹與 `43c8f1af` 相同。斷點 E → U-319。
- 未實測：真的 Claude 呼叫（訂閱、Haiku、中文 repo 風格）、遠端實機、CLI 子程序取消是否立即結束 → 下一版發佈後的安裝版自動化驗收。

---

### D1181 2027-01-02 18:37 — A-71：完成 → T1215；T1214 派工

- T1214 派工（18:37）：`--agent claude-cli --isolation worktree --credit api --max-budget-usd 15.21 --wait-started 30000` exit 0、`started:`；`ct/T1214` base `33e33de2`。
- 使用者：「A-71：完成」。核對：安裝版 exe ProductVersion `0.8.5.0`、`bat-terminal.mjs --version` = `v0.8.5-pre.9`、`resources/scripts/bat-git-askpass.sh` 存在。本機環境：WSL Ubuntu-24.04 有；Docker 伺服器查不到 → Docker 段不適用。
- T1215（使用者偏好自動化驗收）：照 T1208 做法只新增 opt-in spec，隔離 runtime、WSL 測試 bat-server（同版 server bundle）、暫存裸 repo 與 `127.0.0.1` SSH 伺服器；A 本機（fetch / pull / push、被拒、分歧、發佈、未知主機 / 密碼金鑰 1 s 內失敗＋「在終端機開啟」預填不執行、逐段、衝突、截圖）、B WSL（同上＋bundle 內 askpass 755、遠端「在 VS Code 開啟」停用）、C SSH 選做。`type: verification` 不符 API 判斷表 → 訂閱；`isolation: worktree`；與 T1214 不撞檔（只有 e2e spec）。

---

### D1180 2027-01-02 18:36 — Git 面板 AI 產生 commit 訊息 → T1214

- 使用者需求：「在提交按鈕左邊，增加一個針對 stage 用 AI 產生 commit 提交訊息的功能（填入不送出）」。U-315：A（跟 Claude 面板相同的訂閱登入，不用 API 額度 key）、U-316：A（跟 repo 最近約 20 則 commit 風格）、U-317：A（Haiku `claude-haiku-5-5`）、U-318：A（遠端視窗也支援：host 取 staged diff 與最近 commit，本機主行程呼叫 Claude）。
- 塔台定的共同規則（範圍內）：diff 截斷（例 60 KB）、二進位只列檔名、送出前 `redactTerminalSecrets`；一次性無工具 `query`（`maxTurns: 1`、不載入使用者 / 專案設定、`cwd` 暫存目錄）；產生用本機 IPC、host 取內容用 proxied channel，都不進 `HELPER_CHANNEL_ROLES`；提交框已有文字先頁內確認；日誌不記 diff 與訊息；測試不呼叫真的 Claude。
- 派工：API 額度 Worker（`bat_whoami` 剩 USD 47.03；期末放寬 `periodEndsAt` 2027-01-05 ≤ 3 天、47.03 ≥ 2 × 15.21；`sizing: M` implementation、不需實機、無 Workflow）。上限 USD 15.21、`worker_question_timeout: 0`、`isolation: worktree`。

---

### D1179 2027-01-02 18:30 — `v0.8.5-pre.9` 發佈

- CI run `53282085585` attempt 1：`build (macos-latest, mac)` 以「The job was not acquired by Runner of type hosted even after multiple attempts」「macOS arm64 runners may experience longer queue times」取消，其他 job 全綠、release skipped；`gh run rerun --failed` attempt 2 全綠、release 建立（publishedAt 2027-01-02T10:27:39Z，prerelease；四個安裝檔大小與 pre.8 相同；`server-bundle-v0.8.5-pre.9` 7 個附件）。
- `gh release edit --notes-file` 寫入更版重點（新增：fetch / pull / push、不經手密碼的拒絕回答 askpass、逐段暫存、衝突標示；更新：簽章 commit 180 s；已知事項：遠端需 bat-server 同版、SSH / Docker 未實機、只能整檔的情況、GCM 視窗 60 s）。CHANGELOG `[0.8.5-pre.9]`、release-note 最上方、README 三處 Git 面板描述、`npm version 0.8.5-pre.9` → `3b1b8226`，push 前掃描 0 筆。Pages run `53284794435` 綠（build / deploy / link-check），link-check 1902 / 0 錯，首頁 0.8.5-pre.9。NSIS 重裝驗收：本版不需要。
- 下一步：A-71（安裝 pre.9）→ 安裝版自動化驗收工單（SSH / Docker 遠端 Git 面板 fetch / pull / push 與逐段 stage、askpass 腳本在安裝目錄與 server bundle 可執行、實機版面）。`0.8.5-pre.N` 線已用完，下一版要換版號線並先問使用者。

---

### D1178 2027-01-02 18:04 — U-313：A；U-314：A：T1213 進 main、發 `0.8.5-pre.9`

- 使用者：「U-313：A」「U-314：A」。T1213：SHA 比對 ⑤ `786d15c8..main` 只改 `_ct-workorders/**` → 整合 worktree `--no-ff main` → `5bf61ff1`，產品樹與 `8ad3aeab` 相同；`--ff-only` 成功、④ `main` = `5bf61ff1`；detach、`worktree remove` T1213、`git branch -d ct/T1213 ct-merge/T1213`。
- push 前掃描（D176，`.private/` 對照表全部樣式＋金鑰樣式）：追蹤檔只命中 3 行 `_decision-log.md` 的 `gower` 誤判說明（已在 `origin/main`，同 D895）；42 個 commit 新增的行與 commit 訊息 0 筆。push `f0839b1b..5bf61ff1`。
- 觸發 `pre-release.yml -f version=0.8.5-pre.9`（run `53282085585`，head `5bf61ff1`）。`0.8.5-pre.9` 是這條預覽版線最後一版（`-pre.N` 最多到 pre.9），下一版要改版號線並先與使用者確認。NSIS 重裝驗收：本版不需要（沒改 `build/installer.nsh`、holder、quit 路徑；T1212 只在 `extraResources` 加一個 helper 腳本）。
- 發版後：安裝版自動化驗收（SSH / Docker 遠端 fetch / pull / push 與逐段 stage、askpass 腳本在安裝目錄與 server bundle 可執行、實機版面）。

---

### D1177 2027-01-02 18:01 — T1213 收單：逐段 stage / unstage P1

- 核對：status DONE；`ct/T1213` = `validated_sha` = `7ceb38f8`（`6d85372b` host、`7ceb38f8` 畫面與 docs；24 檔 +1,647 / −30，全部在 `affects_files` 內）；worktree 乾淨；`session_ids` 已寫（`0ef7da58…`）；API 花費 `apiCost.final` true → `api_cost_usd: 6.86`（上限 15.21，76 輪）。關卡：typecheck 0 / 0、`test:unit` 729 檔 12,717 項過、`test:legacy` 33 檔過、vite build 0。T1210 §4.3 案例全部有單元或真 git 測試（CRLF 三組合、index CRLF 後開 autocrlf、末行無換行、Big5、二進位、`git mv`、`100755`、部分 unstage、STALE）；只能整檔 13 種原因。CLAUDE.md 99,991 → 99,987。`--close-worker T1213 --worktree keep` exit 0。收單快照未寫。
- 合併：模式 ①，五條判準成立（`main` 只在 `_ct-workorders/**` 前進、validated = head、無範圍外檔、`merge-tree` 無衝突、兩邊乾淨）。base `786d15c8` → `ct-merge/T1213` `--no-ff` → `8ad3aeab`（parent1 `786d15c8`、parent2 `7ceb38f8`），產品樹與 `7ceb38f8` 相同。斷點 E（非 yolo）→ U-313。
- 未實測：實機視窗、遠端視窗逐段操作、舊 bat-server 停用、macOS / Linux 真 git、sparse / encoding / 子模組的真 git 測試、長 diff 效能 → 發版後安裝版自動化驗收。後續：P2 逐行（純函式已支援行層級）＋未追蹤檔部分 stage＋rename 部分 unstage。
- 發版（U-314）：`main` 上 T1211 / T1212 / T1213 未發版、未 push 35 個 commit；預覽版線下一版 `0.8.5-pre.9` 是這條線最後一版。

---

### D1176 2027-01-02 17:42 — U-312：A：T1212 進 main；開 T1213 逐段 stage P1

- 使用者：「U-312：A」。SHA 比對 ⑤：`dd190318..main` 只改 `_ct-workorders/**`（`d79d3d5d`）→ 整合 worktree `git merge --no-ff main` → `aecd84d1`，產品樹與 `ecde94fb` 相同；`git merge --ff-only ct-merge/T1212` 成功，④ `main` = `aecd84d1`。整合 worktree `switch --detach`；`worktree remove` T1212；`git branch -d ct/T1212 ct-merge/T1212`。未 push。
- T1213（PLAN-081 逐段 stage P1，依 D1174 的順序）：T1210 報告 §7 兩個決策點由塔台照報告建議定案：P1 與 P2 分開；rename 的部分 unstage、未追蹤檔的部分 stage 在 P1 只能整檔。
- 派工：API 額度 Worker。判斷表：`api_credit_worker` 未設（`auto`，BAT 開關開著）；`bat_whoami` 可用（剩 USD 53.89、本期 200）；第 5 條期末放寬成立（`periodEndsAt` 2027-01-05 00:00 距今 ≤ 3 天、53.89 ≥ 2 × 15.21）→ `sizing: M` 的 implementation 可派；不需實機、無 Workflow、非 Renew。上限 USD 15.21（implementation × Opus 係數 1）；`worker_question_timeout: 0`；`isolation: worktree`。

---

### D1175 2027-01-02 17:41 — T1212 收單：Git 面板 fetch / pull / push 第一階段

- 核對：status DONE；`ct/T1212` = `validated_sha` = `4398cb04`（33 檔，+2,953 / −48）；worktree 乾淨；`session_ids` 已寫（`b4162833…`）；關卡：typecheck 0 / 0、`test:unit` 726 檔 12,667 項過、`test:legacy` 33 檔過、vite build 0、`verify:helpers` OK。自動化驗收：Windows（Git for Windows ssh、內建 OpenSSH）與 WSL 的 fetch / pull / push 成功、被拒、分歧、遠端不存在、http 帳密各情境全部符合；報告 §3 S1 / S2 原本卡住的兩個情境加上拒絕 askpass 後 1 s 內失敗。`--close-worker T1212 --worktree keep` exit 0。收單快照未寫。
- 範圍外 4 檔（`electron/remote/__tests__/path-aware-channels-coverage.test.ts`、`scripts/__tests__/` 三檔寫死的 helper 清單）屬塔台漏列，補進 `affects_files`（比照 T1180）。偏差接受：進度改視窗輪詢 400 ms（推送事件列可選後續）、只出 `.sh` 不出 `.cmd`（避免 `cmd.exe` 解析伺服器送來的提示；Windows OpenSSH 執行不了 `.sh` 時一樣 77 ms 失敗）、askpass 種類加 `unknown`。
- 合併：模式 ①。判準五條：① `main` 從 `d9bdeda9` 起只在 `_ct-workorders/**` 前進；② `validated_sha` = head；③ 補列後無範圍外檔、分支不含 `_ct-workorders/`；④ `merge-tree` 無衝突；⑤ worktree 與主 checkout 乾淨。base `dd190318` → 整合 worktree `ct-merge/T1212` `--no-ff` → `ecde94fb`（parent1 `dd190318`、parent2 `4398cb04`），產品樹與 `4398cb04` 相同，不重跑驗收。斷點 E（非 yolo）→ U-312。
- 未實測：SSH / Docker 遠端實機、macOS、GCM GUI、GUI pinentry 180 s、OpenSSH < 8.4、實機版面 → 發版後安裝版自動化驗收單。下次發版更版重點要寫 fetch / pull / push。

---

### D1174 2027-01-02 16:58 — U-311：A：先做 fetch / pull / push 第一階段

- 使用者：「U-311：A」（中斷原生選單後以文字回答）。PLAN-081 依序：T1212 fetch / pull / push 第一階段（T1209 報告 §7.3）先做；收單後再開逐段 stage P1（T1210），P2（逐行）之後再決定。兩張都改 `electron/git/vscode-git/git.ts` / `bat-git-service.ts`，依序避免衝突。
- T1212：`implementation`、`sizing: L`、`isolation: worktree`；不符合 API 額度 Worker 判斷表第 3 條（只收 `sizing: S`），派訂閱 Worker。範圍過大時的停止條件寫在工單（後端＋基本畫面先過關卡，其餘列 PARTIAL）。SSH / Docker 遠端實機留給發版後的安裝版自動化驗收單（使用者偏好自動化驗收）。

---

### D1173 2027-01-02 16:54 — T1209 收單：fetch / pull / push 與認證研究

- 核對：status DONE；`a97ab0d2` 只含工單與報告（`_ct-workorders/research/T1209-git-remote-ops-auth.md`，已列 `deliverables`）；`session_ids` 已寫（`5b7aba12…`）；沒有產品變更、沒有裝相依；PoC 全在暫存目錄、已刪；報告掃描沒有家目錄路徑、真名、權杖。收單快照未寫。`--close-worker T1209 --delay-ms 10000` exit 0。
- 結論：目前（`GIT_TERMINAL_PROMPT=0`、沒有 askpass）多數情境會立即失敗，只有 Windows 內建 OpenSSH（`core.sshCommand` 指向它）在未知主機 / 有密碼的金鑰時卡到 timeout；既有 credential helper / agent 可用的情境（Windows＋GCM https、金鑰在 agent 的 ssh、WSL 借 Windows GCM 等）不需 BAT 介入。「拒絕回答」askpass 讓所有組合在約 0.13 s 內失敗並分得出原因。
- 推薦：第一階段「不需輸入」的 fetch / pull / push（移植 VS Code 三個指令與錯誤判斷、拒絕回答 askpass、`--progress`、閒置＋總上限 timeout 與取消、pull 分歧時問策略、發佈分支、錯誤說明＋「在終端機開啟」預填指令、GPG 選項 A＋B、改寫 docs〈已知限制〉），【估】1.5～2.5 人週；第二階段 BAT 內輸入密碼預設不做（1.5～3 人週，要做時另做資安審查），塔台採納，記在 PLAN-081 後續選項。
- 依 U-310：A（D1172），兩份研究的實作順序交使用者（U-311）。

---

### D1172 2027-01-02 16:49 — U-310：A：逐段 stage 等 T1209 收單後一起排序

- 使用者：「U-310：A」。T1210 推薦的 P1（逐段 stage / unstage）、P2（逐行）先不開單；T1209（fetch / pull / push 與認證）收單後，塔台把兩份研究的實作單一起排出 PLAN-081 的順序交使用者決定，避免兩張同時改 `electron/git/vscode-git/git.ts` / `bat-git-service.ts`。

---

### D1171 2027-01-02 16:49 — U-309：A：T1211 進 main

- 使用者：「U-309：A」。收單 SHA 比對：① base = `7348b797`；② `validated_sha` = `ct/T1211` = `b7d15622`；③ `472f3d01` 的 parent1 = `7348b797`、parent2 = `b7d15622`；⑤ 合併後 `main` 多了 4 個塔台 commit（`f1718df7`、`54492e63`、`57a99c22`、`46a75a70`），`7348b797..main` 只改 `_ct-workorders/**` → 在整合 worktree `git merge --no-ff main` 產生 `479eeb77`，產品檔與 `472f3d01` 相同（排除 `_ct-workorders` 的 diff 為空），不重跑驗收；`git merge --ff-only ct-merge/T1211` 成功，④ `main` = `479eeb77`。
- 清理：整合 worktree `switch --detach`；`worktree remove` T1211（不加 `--force`）；`git branch -d ct/T1211 ct-merge/T1211`。未 push。
- 下次發版更版重點要寫：Git 面板標示衝突檔、「在 VS Code 開啟」。

---

### D1170 2027-01-02 16:46 — T1210 收單：逐段 stage 研究

- 核對：status DONE；`54492e63` 只含工單與報告（`_ct-workorders/research/T1210-git-partial-stage-diff.md`，已列 `deliverables`）；`session_ids` 已寫（`e9ce1ecb…`）；沒有產品變更、沒有裝相依。收單快照未寫。`--close-worker T1210` exit 0。
- 結論：推薦方案 C（host 端重建 index blob）＋自製 React diff 檢視（擴充 `DiffView`），不新增前端相依；不推薦 Monaco（約 3 MB＋worker）、diff2html、`@git-diff-view/react`；CodeMirror 6 merge 留作「之後要在 diff 裡編輯工作檔」的備選。分階段：P1 逐段 stage / unstage 1～1.5 人週、P2 逐行 1～2 人週、P3 選做 1～2 人週。
- 交使用者（U-310）：塔台推薦等 T1209 收單後一起排序（兩者都會改 `electron/git/vscode-git/git.ts` / `bat-git-service.ts`）。

---

### D1169 2027-01-02 16:45 — 第一百八十七 session `*clear` 收尾

- 使用者：「*clear」。收尾清單 C0～C6、S1、W1～W5；S1：第一百八十六、一百八十七 session 的起手式逐筆紀錄原文封存到 `_archive/tower-state/2026-12-30_2027-01-02-immediate-todo.md`，原處改成〈立即待辦〉＋一行摘要；PLAN-033：Session 183 快照 → `_archive/state-snapshots/2026-Q4-d.md`（INDEX 196），新增第一百八十六～一百八十七 session 收工快照。
- 使用者偏好寫進 frontmatter `todo`：需要實機驗收時優先安排自動化驗收工單（A-69 先例）。
- 換新時 T1209 / T1210 研究仍 IN_PROGRESS（Worker 照常回報到本分頁，新塔台收單）；U-309 待答。

---

### D1168 2027-01-02 16:43 — T1211 收單：衝突檔標示

- 核對：status DONE；`ct/T1211` 只有 `b7d15622`（9 檔，全在 `affects_files`），`validated_sha` = `head_sha`；`session_ids` 已寫（`f236d6d7…`）；沒改 `electron/**` / IPC / CLAUDE.md；typecheck ×2 = 0、test:unit 724 檔 / 12,572、vite build 成功；API USD 3.47（47 回合，上限 15.21）→ 補記 `api_cost_usd`。收單快照未寫。
- Worker 判斷（接受）：遠端視窗「在 VS Code 開啟」停用並說明（`shell:open-in-editor` 是本機 handler）；開面板目前的 `cwd`（worktree 時開該 worktree）；衝突檔獨立一組、狀態 `!`、不再同時出現在已暫存 / 變更；未追蹤維持 `U` 加說明；提示列不分辨 merge / rebase（不新增 IPC 讀不到）。
- `--close-worker T1211 --worktree keep` exit 0；五條判準成立（behind 3 只有 `_ct-workorders/**`、主 checkout 髒檔只有 T1209 / T1210 工單、與 changedFiles 無交集）→ 模式 ①：`ct-merge/T1211` 從 `7348b797` → `472f3d01`（parent1 `7348b797`、parent2 `b7d15622`）。ff 待 U-309。

---

### D1167 2027-01-02 16:32 — U-307：A；U-308：A、B、C：T1208 進 main，PLAN-081 開三張

- U-307：A：第 5 步（`87c490ca..main` 只有 `_ct-workorders/**`）→ 整合分支再 `--no-ff` 合併 main → `--ff-only` → main = `230e4406`；`bea1556d` 是祖先。清理 T1208 worktree 與 `ct/T1208`、`ct-merge/T1208`；整合 worktree detached 在 main。
- U-308：A、B、C（推薦 A）：T1209 研究 fetch / pull / push 與認證（不碰使用者憑證、暫存 HOME、不連真實遠端）；T1210 研究逐段 stage 與 diff 元件（不裝套件、量大小用 `npm view`）；T1211 衝突檔標示＋「在 VS Code 開啟」（只改 renderer，不新增 IPC）。三張 `affects_files` 不重疊（兩張研究只寫各自工單與報告）。
- API 額度：T1211（implementation、S、只單元測試）→ `bat_whoami` 剩餘估計 USD 57.36 ≥ 15.21 → `credit: api`、`worker_question_timeout: 0`；T1209 / T1210 是 research → 訂閱。

---

### D1166 2027-01-02 16:30 — T1208 收單：WSL 遠端 Git 寫入與 BUG-291 安裝版驗收 PASS

- 核對：status DONE；`ct/T1208` 只有 `bea1556d`（新增 `e2e/t1208-acceptance-wsl-git-write.spec.ts`）、`validated_sha` = `head_sha`；`session_ids` 已寫（`512d08ff…`）；沒有產品變更；使用者的 BAT（6 程序）與 WSL bat-server（MainPID 不變）沒被動到；WSL `/tmp` 與 Windows 無殘留。收單快照未寫。
- 結果（第 3 次在 HEAD 全 PASS；第 1 次 A4 失敗是 spec 讀日誌的方式錯，已修）：A1 勾兩檔 stage → 取消一檔 → commit，`git diff --cached` / `git log` / `git status` 與畫面一致，commit 訊息（中文、特殊字元、emoji、空行）逐位元相同；A2 amend 正確改寫 HEAD；A3 只轉 cwd，檔案路徑給視窗形式時 host 不轉換、不暫存；A4 `[git-write]` 只在執行 git 的 server 端（16 行，只有 op / 檔數 / 毫秒 / 結果）；B 新版信任畫面 `launch-suspect` 265 ms、`blocked reason=trust`、縮圖 ⚠️，沒有模型回合。
- → BUG-291 CLOSED（`closed_reason` 寫驗證依據）；PLAN-081 PoC 驗收完成。備註：Git 面板把未追蹤檔標成 `U`（VS Code 寫法），不是缺陷。證據截圖含 WSL 使用者名與主機名，不公開。
- `--close-worker T1208 --worktree keep` exit 0。`bat_worktree_status`：behind 3 全是 `_ct-workorders/**`、範圍外 0、衝突 0、dirty 0 → 模式 ①：`ct-merge/T1208` 從 `87c490ca` `--no-ff` → `155a8131`（parent1 `87c490ca`、parent2 `bea1556d`）。ff 待 U-307；PLAN-081 下一步 U-308。

---

### D1165 2027-01-02 16:17 — A-70：完成 → 派 T1208

- 使用者回答 A-70：完成。塔台核對：`bat-terminal.mjs --version` = `v0.8.5-pre.8`、exe ProductVersion `0.8.5.0`、`resources/package.json` `0.8.5-pre.8`。
- T1208 補寫派工版號 0.8.5-pre.8 與 server bundle `server-bundle-v0.8.5-pre.8`；`depends_on` T1207 已進 main。verification 類、需實機，不符 API 額度條件 → 訂閱；`isolation: worktree`。

---

### D1164 2027-01-02 16:16 — `v0.8.5-pre.8` 已發佈

- 使用者：「發 0.8.5-pre.8」。push 前掃描命中專案A 真名 → U-306：A 改寫未 push 歷史（D1163）後再掃一次，只剩 origin/main 既有的 2 筆 `gower` 誤判（D895）；金鑰 0。
- push `543b0c8f..d560137d`；`gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.5-pre.8` → run `53268032972`。attempt 1：`release` job 的「Create server bundle release」HTTP 500（desktop release 已建、tag `server-bundle-v0.8.5-pre.8` 已建、release 沒有；githubstatus 全部正常）→ `gh run rerun --failed` → attempt 2 全綠。`v0.8.5-pre.8` 16:09（4 檔，同 pre.7）、`server-bundle-v0.8.5-pre.8` 16:13（7 檔，同 pre.7）。
- 更版重點以 `gh release edit --notes-file` 寫入（新增 Git 面板 stage / commit〔PLAN-081〕、修正 BUG-291、更新診斷日誌、已知事項）；CHANGELOG（2027-01-02）、release-note、README（Git 檢視可 stage / commit、技術棧補移植來源）、`npm version` → `ce7c9390` push（再掃描 0 新命中）；Pages run `53270878489` 綠（build / deploy / link-check），link-check 1897 / 0 錯，首頁 0.8.5-pre.8。NSIS 重裝驗收不需要（未改安裝程式路徑）。README BAT ↔ CT 對照表不需改（契約不變）。
- 下一步：A-70 安裝 pre.8 → T1208。

---

### D1162 2027-01-02 15:38 — U-305：A：T1202 合併進 main

- 使用者回答 U-305：A。第 5 步再做一次（ff 前 main 多了塔台 commit，只有 `_ct-workorders/**`）→ 整合分支 `--no-ff` 合併 main → `--ff-only` → main = `44d579e9`；第 ④ 步：`5aa734d9` 是 main 的祖先。不重跑驗收（產品樹與 T1207 驗收時相同）。
- 清理：`worktree remove` T1202、`branch -d ct/T1202 ct-merge/T1202`；整合 worktree detached 在 main、乾淨。保留中的 worktree 只剩 T0885 / T1136 / T1137（既有決策）。
- 本 session 產品改動全部在 main（T1200 spec、T1202、T1204、T1205），未發版、未 push。下一步：發 `0.8.5-pre.8` → 安裝 → 派 T1208。

---

### D1161 2027-01-02 15:37 — T1207 收單：T1202 合併驗收通過

- 核對：status DONE；`session_ids` 已寫（`7d03ad18…`）；API 花費 USD 1.25（`bat-p-worker` end `usd=1.254…`、17 回合、exit 0，上限 3.27）→ 補記 `api_cost_usd: 1.25`。
- SHA 比對：① `base_main_sha` = `1077c03b`；② `ct/T1202` head = `5aa734d9` = `validated_sha`；③ merge `22a8be2b` parent1 `1077c03b`、parent2 `5aa734d9`；⑤ `1077c03b..main` 只有 `_ct-workorders/**` → 整合分支再 `--no-ff` 合併 main → `99579137`（與 main 差異只有 T1202 的 32 檔）。第 ④ 步在 ff 後做。
- 驗收（在 `22a8be2b`）：typecheck ×2 = 0、test:unit 723 檔 / 12,558 通過、test:legacy 33 檔 / 472、單跑 8 檔 286 項、vite build 成功；CLAUDE.md 99,991 字元；衝突無、範圍外無；整合 worktree 乾淨。
- `--close-worker T1207 --delay-ms 10000` exit 0。ff 待斷點 E（U-305）。

---

### D1160 2027-01-02 15:35 — A-69：略過，改自動驗收 T1208

- 使用者回答「A-69：略過 安排自動驗收」。A-69 從 `user_actions` 移除。
- T1208（verification、M、worktree、訂閱）建檔 PENDING：隔離安裝版實例＋WSL `/tmp/bat-e2e-t1208` 以同版 server bundle 起測試專用 bat-server（照 T0836 / T0763 做法，不動使用者的 `~/.local/bat-server` 與 profile），A：WSL 遠端 Git 面板 stage → unstage → commit＋amend；B：BUG-291 安裝版派工到新資料夾看 `launch-suspect` 與 ⚠️。
- 派工時機：T1207 合併進 main、`0.8.5-pre.8` 發佈並安裝後（遠端要有含 T1202 的 server bundle）。已寫進 frontmatter `todo` 第一條。

---

### D1159 2027-01-02 15:33 — U-304：A：T1205 進 main，派 T1207 合併 T1202

- 使用者回答 U-304：A。第 5 步再做一次（ff 前 main 又多了塔台 commit，只有 `_ct-workorders/**`）→ 整合分支 `--no-ff` 合併 main → `--ff-only` → main = `1077c03b`；第 ④ 步：`c40b8bf0` 是 main 的祖先。不重跑驗收（產品樹與 T1206 驗收時相同）。清理：`worktree remove` T1205、`branch -d ct/T1205 ct-merge/T1205`；整合 worktree detached 在 main、乾淨。
- T1207（chore / merge、模式 ②、base `1077c03b`）：`bat_worktree_status`（`source: exited`）預測 `conflicts: []`、`dirty: []`，`outOfScopeFiles` 4 個是 T1202 的允許連帶修改，已列進 T1207 `affects_files`。API 額度：`bat_whoami` 剩餘估計 USD 58.62（使用者把安全邊際從 20% 調低）≥ 3.27 → `credit: api`、`worker_question_timeout: 0`。

---

### D1158 2027-01-02 15:31 — T1206 收單：T1205 合併驗收通過

- 核對：status DONE；`session_ids` 已寫（`c161ffb9…`）；API 花費 USD 1.32（`bat-p-worker` end `usd=1.3198…`、19 回合、exit 0，上限 3.27）→ 補記 `api_cost_usd: 1.32`。
- SHA 比對：① `base_main_sha` = `d2d22986`；② `ct/T1205` head = `c40b8bf0` = `validated_sha`；③ merge `77b2f81b` parent1 `d2d22986`、parent2 `c40b8bf0`；⑤ main 之後 `d2d22986..main` 只有 `_ct-workorders/**` → 整合分支再 `--no-ff` 合併 main → `fcd881c9`（與 main 差異只有 T1205 的 4 檔）。第 ④ 步在 ff 後做。
- 驗收（在 `77b2f81b`）：typecheck ×2 = 0、test:unit 719 檔 / 12,503 通過、單跑 T1204 / T1205 相關 5 檔 56 項全過、vite build 成功；衝突無、範圍外無、CLAUDE.md 未改；整合 worktree 乾淨。
- `--close-worker T1206 --delay-ms 10000` exit 0。ff 待斷點 E（U-304）；之後整合 worktree 才能給 T1202 的合併工單用。

---

### D1157 2027-01-02 15:28 — T1202 收單：Git 面板寫入 PoC

- 核對：status DONE；`ct/T1202` 只有 `5aa734d9`（32 檔）；`validated_sha` = `head_sha`；`session_ids` 已寫（`a2814a40…`）。`bat_worktree_status` `outOfScopeFiles` 4 個（`docs/agent-guide/notify-hold.md`、`remote-tower-notify.md`、`terminal-server-recovery.md`、`electron/remote/__tests__/path-aware-channels-coverage.test.ts`）：都屬工單〈允許的連帶修改〉（CLAUDE.md 三行原文逐字移到 docs、path-aware source guard 補 fixture），塔台接受。`conflicts: []`、`dirty: []`。
- 驗收：隔離實例本機 stage 兩檔 → 取消一個 → commit，`git log` / `git status` 與畫面一致；helper / Worker 權杖被拒、路徑逃出被拒、非 repo 與舊 bat-server 停用並說明；既有 Git 面板不回歸；typecheck ×2 = 0、test:unit 720 檔 / 12,535、test:legacy 33 / 33、vite build 成功；移植檔保留 MIT 聲明＋來源 `3d82c900`，`LICENSE.txt` 與上游逐位元組相同；沒有新增相依；CLAUDE.md 99,991 字元（新增「Git 面板的寫入操作（PLAN-081 / T1202）」一節）。收單快照未寫。
- Worker 範圍內的判斷（接受）：多一個唯讀 `git:changes`（既有 `git:status` 分不出已暫存）、unstage 用上游 `revert('HEAD', paths)`、amend 有做、逾時在 Windows 收整棵程序樹（避免回報逾時但 commit 仍進去）、移植檔保留上游排版。已知限制：沒有 askpass（GPG 要密碼會 60 s 逾時）、只做整檔、衝突檔沒有特別提示。
- WSL 遠端實機未驗（Worker 做不到；headless harness 真 wss＋真 git 已通過）→ A-69（發版後）。`--close-worker T1202 --worktree keep` exit 0。
- 合併：`9ae7ef05..main` 含 T1204 產品檔 → 判準第 1 條不成立 → 模式 ②；整合 worktree 正由 T1206 使用，T1206 ff 進 main 後再派 T1207（T1202 改 CLAUDE.md、T1205 沒改，預期無衝突）。

---

### D1156 2027-01-02 15:26 — T1205 收單，BUG-291 FIXED，派合併工單 T1206

- 核對：Worker 寫 `status: FIXED`，照 L177 改成 DONE（工單終態用 DONE，FIXED 是 BUG 狀態），文末加〈塔台收尾補記〉。`ct/T1205` 只有 `c40b8bf0`（4 檔，全在 `affects_files`），`validated_sha` = `head_sha`；`session_ids` 已寫（`dbb0eb20…`）；CLAUDE.md 未改（常數名沒變）。typecheck ×2 = 0、信任提示測試 23 / 23、test:unit 716 檔通過、vite build 成功（test:unit / build 跑在 commit 前相同內容的工作樹）。隔離實例（開發建置、內嵌 claude 2.1.354）派工到新資料夾：`launch-suspect … pattern="claude folder trust" after=921ms`、`blocked reason=trust`、縮圖 ⚠️，沒選 Yes、`session-start` 0、無殘留。收單快照未寫。
- BUG-291 → FIXED（開發建置實測；安裝版驗收等發版）。repository / 家目錄變體只有字串 fixture，未實測。
- `--close-worker T1205 --delay-ms 10000 --worktree keep` exit 0。`bat_worktree_status`：`conflicts: []`、`outOfScopeFiles: []`、`dirty: []`，但 `eeb0349a..main` 含 T1204 的產品檔 → 判準第 1 條不成立 → 模式 ② 合併工單 T1206（`base_main_sha` `d2d22986`）。
- API 額度 Worker：`bat_whoami` `apiCreditWorker` supported / enabled / keyStored、剩餘估計 USD 29.94 ≥ 合併工單上限 USD 3.27 → `credit: api`、`worker_question_timeout: 0`。

---

### D1155 2027-01-02 15:19 — U-303：A：T1204 合併進 main

- 使用者回答 U-303：A。第 5 步：`eeb0349a..main` 只有 `_ct-workorders/**` → 整合分支再 `--no-ff` 合併 main → `97dfeac9`（與 main 差異只有 T1204 的 10 檔）→ `--ff-only`，main = `97dfeac9`，`b026d6a2` 是 main 的祖先。不重跑驗收（產品樹與 `validated_sha` 相同）。
- 清理：`git worktree remove` T1204 worktree、`git branch -d ct/T1204 ct-merge/T1204`；整合 worktree detached 在 main。未 push、未發版。

---

### D1154 2027-01-02 15:18 — T1204 收單：日誌小修三項

- 核對：status DONE；`ct/T1204` 只有 `b026d6a2`（10 檔，全在 `affects_files`），`validated_sha` = `head_sha`；`session_ids` 已寫（`64423e49…`）；CLAUDE.md 未改；typecheck ×2 = 0、test:unit 719 檔 / 12,505 通過、vite build 成功。收單快照未寫。
- 內容：B `[renderer-longtask] ~<ms>ms right=<分頁> terminals=<n> orders=<n>`（只放行列舉與數字，讀 localStorage 與 store 快照、不讀檔不 IPC）；C `electron/mem-usage-log.ts` 每 6 小時 `[mem] main ws= private= handles= renderer … windows= terminals= uptime=`（Windows handle 以 `execFile` powershell＋30 s timeout，Linux `fds=`，macOS 省略；失敗只記 code；`unref`；headless 不接線）；D MutationObserver 只記 #1 與每 100 次。已知限制寫進 docs（Markdown 預覽蓋右側欄、detached / 遠端視窗的 `right=` 是主視窗值）。
- `--close-worker T1204 --delay-ms 10000 --worktree keep` exit 0。`bat_worktree_status`：behind 6 全是 `_ct-workorders/**`、`outOfScopeFiles: []`、`conflicts: []`、`dirty: []` → 模式 ①：`ct-merge/T1204` 從 `eeb0349a` `--no-ff` → `a61c902d`（parent1 `eeb0349a`、parent2 `b026d6a2`）。ff 待斷點 E（U-303）。

---

### D1153 2027-01-02 15:17 — U-302：A：BUG-291 修正單 T1205

- 使用者回答 U-302：A。BUG-291 OPEN → FIXING。
- T1205（bugfix、S、`isolation: worktree`）：照 T1203〈建議方向〉1～5：標記組（舊 `Quick safety check`＋`Yes, I trust this folder`、新 `Files here can run code without asking`＋`Yes, I trust this`），`CLAUDE_TRUST_PROMPT_CLI_VERSIONS` 補 2.1.354 / 2.1.358，新版 fixture 與反例測試，docs 升版檢查改成實際擷取畫面，隔離實例派工到新資料夾確認 `launch-suspect` 與 ⚠️（不選 Yes、不進模型回合）。T1097 不變式不變。
- API 額度 Worker：判斷表第 3 條不成立（要實機實測）→ 訂閱。`affects_files` 與 T1202 重疊 `CLAUDE.md`：T1205 只在常數改名時改一句、字數不增，合併時留意。

---

### D1152 2027-01-02 15:15 — T1203 收單：信任提示偵測失效的根因 → BUG-291

- 核對：status DONE；`3b2a3cdb` 只含工單檔；`session_ids` 已寫（`ebf84146…`）；沒有產品變更、沒有殘留。收單快照未寫。
- 根因（【事實】，ConPTY 擷取餵給產品 watcher 原始碼）：claude 2.1.345 的畫面有 `Quick safety check`，2.1.354 / 2.1.358 改成 `Trust this folder? … Files here can run code without asking … Yes, I trust this folder`；`CLAUDE_TRUST_PROMPT_MARKERS` 要兩個都出現 → 判定不到。arm 路徑、輸出來源、ANSI、逾時都正常；12-25 兩次派工就是停在新版信任畫面。執行檔仍含舊字串，所以「執行檔含字串」不能當升版檢查。
- 與工單的差異：Worker 沒起隔離 BAT 實例，改在 ConPTY＋產品原始碼層重現（根因在那一層已確定），建議實機派工驗收放到修正單。塔台接受。
- 開 BUG-291（OPEN，low）；`--close-worker T1203` exit 0。處理方式交使用者（U-302）。

---

### D1151 2027-01-02 15:05 — U-301：A、B、C、D：T1201 改善計畫全做

- 使用者回答 U-301：A、B、C、D（塔台推薦 A、B）。
- A → T1203（research、M、訂閱、不隔離、repo 只寫工單）：以隔離 runtime 派工到全新暫存資料夾重現 claude 信任提示，查 `ClaudeTrustPromptWatcher` 有沒有 arm、比對有沒有命中；不動使用者的 BAT 與 Claude 信任設定。
- B、C、D 三項都是只改日誌、互相獨立 → 併成一張 T1204（implementation、M、`isolation: worktree`、訂閱）：`[renderer-longtask]` 行尾附右側欄分頁 / 分頁數 / 工單數（只有數字與列舉）、主行程每 6 小時 `[mem]`（只有數字、只在本機、`unref`）、`[render] MutationObserver` 只記 #1 與里程碑。CLAUDE.md 不改（T1202 同時在改、接近上限），細節只寫 `docs/agent-guide/logging.md`。
- 兩張都不符 API 額度 Worker 條件（research / M）。與 T1202 的 `affects_files` 只在測試目錄重疊（新增檔）。

---

### D1150 2027-01-02 15:03 — T1201 週清查收單

- 核對：status DONE；`3ffede92` 只含工單檔；`session_ids` 已寫（`30cee346…`）；沒有產品變更。收單快照未寫（本 session 未跑統計腳本）。
- 結論：T1180 三項降噪全生效（6.9 → 1.1 MB / 天，每 hook −70～77%）、全新啟動 `version=` 14 / 14；3 次升級全部接回 holder；ERROR / WARN 都是 BUG-288（`pre.4`）、BUG-289（`pre.6`）的原始事件；系統硬重開 1 次，開機時間判斷正確；`--close-worker` / `--answer` 漏帶 `--notify-id` 0 次（CT 6.14.0 文件修正生效）；CI 最終 0 失敗、取消 6 次都是 macOS runner；`sk-ant-` / `batcap.` 0。BUG-282 無資料。新問題候選（低）：12-25 兩次 `--wait-started` exit 8，行為像 claude 信任提示但 T1097 沒有記錄。BUG-273 +1 筆 renderer 4.05 s（已補進 BUG 單）。
- PLAN-067：`last_review_at` = `2027-01-02T15:02:44+08:00`、`last_review_workorder` = T1201、清查紀錄加一列、〈下次清查加查〉加記憶體同條件取樣與無資料項；reminder 下次 2027-01-09。`--close-worker T1201` exit 0。改善計畫 1～4 交使用者（U-301，可複選）。

---

### D1149 2027-01-02 15:01 — U-300：A：T1200 合併進 main

- 使用者回答 U-300：A。SHA 比對第 5 步：`main` 在 `7edb85a3` 之後前進，`git diff --name-only 7edb85a3..main` 只有 `_ct-workorders/**` → 整合分支 `ct-merge/T1200` 再 `--no-ff` 合併 main → `3f242b10`（與 main 差異只有 `e2e/t1200-acceptance-pre7.spec.ts`），`git merge --ff-only ct-merge/T1200` → main = `3f242b10`（第 4 步成立，`13f6046c` 是 main 的祖先）。不重跑驗收（產品樹與 `validated_sha` 相同）。
- 清理：`git worktree remove` T1200 worktree（不加 `--force`）、`git branch -d ct/T1200 ct-merge/T1200`；整合 worktree 改為 detached 在 main。未 push。

---

### D1147 2027-01-02 14:58 — T1200 收單：pre.7 安裝版驗收 PASS，BUG-289 / 290 CLOSED

- 核對：status DONE；分支 `ct/T1200` 只有 `13f6046c`（新增 `e2e/t1200-acceptance-pre7.spec.ts`），`validated_sha` = `head_sha`；工單回報在 main `7edb85a3`；`session_ids` 已寫（`d6f9af79…`）；使用者的 BAT 前後 6 個程序不變、沒有殘留。收單快照未寫（本 session 未跑統計腳本）。
- 結果：V、B0、B（繼續等待）、A（重新載入接回同一 PTY）、C（卡住期間派工 / `--close-worker`，重載後 `resend created=1 close=1`）全 PASS；第 1 次失敗是 spec 自己的切行問題，修後兩次全 PASS。→ BUG-289 CLOSED（A / B）、BUG-290 CLOSED（C），`closed_reason` 寫驗證依據。可選後續：`t1189` spec 的 `debugLog()` 同樣寫法（不影響其判斷），改它時一併修。
- `--close-worker T1200 --delay-ms 10000 --worktree keep` exit 0。`bat_worktree_status`：behind 7 全是 `_ct-workorders/**`、`outOfScopeFiles: []`、`touchesCtWorkorders: false`、`conflicts: []`、`dirty: []`，主 checkout 沒有重疊髒檔 → 模式 ①：整合 worktree `ct-merge/T1200` 從 `7edb85a3` `--no-ff` 合併 → `5db648e5`（parent1 `7edb85a3`、parent2 `13f6046c`，差異只有該 spec）。ff 進 main 待斷點 E（U-300）。

---

### D1146 2027-01-02 14:55 — T1199 收單：VS Code git 延伸模組評估

- 核對：status DONE；`6b0c606c` 只含工單與報告兩個路徑；`deliverables` 報告存在；`session_ids` 已寫（`ec2d12c7…`）；沒有產品變更、沒有 push。收單快照未寫（本 session 未跑統計腳本，不影響收單）。
- 結論：直接用（相容層 / 嵌入網頁版）不划算（121 個 `vscode` 符號、34 個 proposed API、UI 全在 workbench；codingame git 套件 1.85.2 已 deprecated；code-server unpacked 178.8 MB）；只移植 `git.ts`（3,670 行、7 個 `vscode` 符號、近 12 個月 33 次 commit）划算；MIT，T0152 的 Marketplace 理由不適用。推薦短期維持現狀，要補寫入功能時走路線 C（PoC 約 1～2 人週）。
- Worker 分頁 `--close-worker T1199 --delay-ms 10000` exit 0。PLAN-081 維持 IDEA，方向交使用者（U-299）。

---

### D1145 2027-01-02 14:47 — 週清查 T1201（PLAN-067 第 6 次）

- 開工提示「日誌清查已 8 天未做（上次 2026-12-25，T1179）」，使用者：「開這週的日誌清查工單」。
- T1201（research、S、訂閱、不隔離、唯讀；研究型不符 API 額度 Worker 條件）：範圍接續 T1179 截止 2026-12-24 20:14Z；重點 T1180 三項降噪與 `version=`、BUG-282、BUG-288 reload hold、BUG-289 `[renderer-unresponsive]`、BUG-290 補送、指揮塔讀檔、停頓診斷（BUG-273）、`front=` 加查、記憶體再觀察、CI 失敗與取消；排除同時進行的 T1200 隔離實例（`--runtime=e2e-t1200*`）。

---

### D1144 2027-01-02 14:45 — A-68：完成 → T1200 安裝版驗收

- 使用者回答 A-68：完成。塔台開工時已核對 `bat-terminal.mjs --version` = `v0.8.5-pre.7`、exe ProductVersion `0.8.5.0`。
- 開 T1200（verification、M、`isolation: worktree`、訂閱）：新增 `e2e/t1200-acceptance-pre7.spec.ts`，隔離 runtime 對安裝版驗收 BUG-289（卡住 → 提示 → 重新載入接回同一 PTY；繼續等待不重載）與 BUG-290（卡住期間派工 / `--close-worker`，重載後補送）。A、B PASS → BUG-289 CLOSED；C PASS → BUG-290 CLOSED。不符 API 額度 Worker 條件（M、verification）。

---

### D1143 2027-01-02 14:44 — A-67：完成：pre.7 回覆檔已轉交

- 使用者回答 A-67：完成。`_reply-2026-12-30-bat-085-pre7-ct617-joint-acceptance.md` 已轉交 BMad-Guide 塔台；CT 6.17.0-pre.1 聯合驗收由 CT 塔台開，BAT 等通知。

---

### D1142 2027-01-02 14:42 — `*PLAN`：VS Code git 延伸模組用到 BAT 的研究

- 使用者：「研究有沒有辦法直接使用或移植 vscode 的 git 延伸模組到 BAT」。
- PLAN-014 / T0152（2026-04）否決的是載入任意 VS Code 延伸模組（Marketplace 條款、Extension Host 工作量）；本題只看 `microsoft/vscode` 內建、原始碼 MIT 的 `extensions/git`，授權理由要重新查證 → 另開 PLAN-081（IDEA，Low），不重開 PLAN-014。
- 研究工單 T1199（research、M、訂閱、不隔離、唯讀）：路線 A～E（相容層執行原模組、嵌入網頁版、移植核心、參考設計補現有 handler、維持現狀）各評授權、工作量、遠端支援、維護成本；實量 `vscode` API 依賴；報告 `_ct-workorders/research/T1199-vscode-git-extension-reuse.md`（給人看）。14:44 派工 `started:`。

---

### D1141 2026-12-30 23:14 — `v0.8.5-pre.7` 已發佈

- run `52756351783` attempt 4 全綠（macOS server-bundle 拿到 runner）；`v0.8.5-pre.7` 23:07、`server-bundle-v0.8.5-pre.7` 23:10 建立。
- 更版重點以 `gh release edit --notes-file` 寫入；CHANGELOG（2026-12-30）、release-note、README 版本對照（`ctDecisionIndexArchive`，CT `>= v6.17.0` 預覽中）、`npm version` → `543b0c8f`；push 前去識別化與金鑰掃描 0 命中；Pages run `52777961208` 綠、link-check 1891 / 0 錯、首頁 0.8.5-pre.7。NSIS 重裝驗收不需要（未改安裝程式路徑）。
- BMad-Guide · Tower 不在 ListAgents 與 `bat_list_terminals scope=towers` → 寫 `_reply-2026-12-30-bat-085-pre7-ct617-joint-acceptance.md`，請使用者轉交（A-67）；安裝 pre.7 後排 BUG-289 / 290 驗收（A-68）。

---

### D1140 2026-12-30 23:02 — U-298：A：pre.7 CI 再 rerun 一次

- 第一百八十六 session 開工查：run `52756351783` attempt 3 仍 failure，只有 `server-bundle (darwin-arm64, macos-15)` cancelled；githubstatus Actions `degraded_performance`，事件「Delays in Actions runner group updates」仍 investigating。
- 使用者回答 U-298：A：現在 `gh run rerun 52756351783 -R gowerlin/better-agent-terminal --failed` 一次；仍排不到 runner 就停下等事件解除，不再重跑。

---

### D1139 2026-12-30 22:15 — U-297：C：pre.7 暫停到下個 session

- 使用者回答 U-297：C。main 已 push（`515abd4b` 起，產品內容 T1190～T1198）；`v0.8.5-pre.7` 與 `server-bundle-v0.8.5-pre.7` 都還沒建立。
- 下個 session：先看 GitHub Status 事件是否解除 → `gh run rerun 52756351783 -R gowerlin/better-agent-terminal --failed`（只重跑 macOS server-bundle 與之後的 manifest / release；run 太舊無法重跑時改重新 `gh workflow run pre-release.yml -f version=0.8.5-pre.7`）→ 其餘照 U-295：A。更版重點與 CHANGELOG 草稿已存本機 `.private/handoff/notes-0.8.5-pre.7.md`、`changelog-0.8.5-pre.7.md`（gitignore）。

---

### D1138 2026-12-30 22:12 — GitHub Actions 事件，pre.7 等事件解除

- run `52756351783` attempt 3：`server-bundle (darwin-arm64, macos-15)` 13:55:53Z～14:10:53Z `cancelled`（同樣拿不到 runner）；Release 仍未建立。
- GitHub Status（chrome-live 只讀）：進行中事件「Delays in Actions runner group updates」，12:44 UTC 起調查，14:01 UTC 更新仍在調查 → 三次都落在事件期間，原因在 GitHub 端。
- 不再自行重跑 → U-297：等事件解除後重跑。

---

### D1137 2026-12-30 21:56 — U-296：B：macOS runner 容量不足，再重跑

- 使用者請塔台用 chrome-live 代看（只讀）：帳單總覽無警告、無應付金額（12 月 Actions 用量 USD 98.32 全數 included usage 折抵，公開 repo）；預算頁 Actions / Codespaces / Git LFS / Packages 都是 `$0 / $0`「Usage blocked」（只擋付費用量，公開 repo 標準 runner 不受影響）。被取消 job 的 annotation：`The job was not acquired by Runner of type hosted even after multiple attempts`、`Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times.` → 原因是 GitHub 端容量，不是帳號或額度。
- 使用者回答 U-296：B → `gh run rerun 52756351783 --failed`（attempt 3）exit 0。

---

### D1136 2026-12-30 21:48 — pre.7 CI：macOS runner 兩次排不到

- run `52756351783` attempt 1：只有 `server-bundle (darwin-arm64, macos-15)` `cancelled`（無步驟）→ 依 pre.4 / pre.5 前例 `gh run rerun --failed`。attempt 2：同一 job 13:31:51Z 開始、13:46:51Z `cancelled`、無步驟；其他 job 綠，`server-bundle-manifest`、`release` 沒跑，`v0.8.5-pre.7` 與 `server-bundle-v0.8.5-pre.7` 都還沒建立。
- 剛發生過帳號層 Actions 停用（D1134 / D1135），macOS 分鐘數倍率高，可能仍受額度或帳單限制 → 不再自行重跑，U-296 交使用者決定。

---

### D1135 2026-12-30 21:08 — A-66：完成，重新觸發 0.8.5-pre.7

- 使用者回答 A-66：完成。查證：重新觸發 `gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.5-pre.7` exit 0，run `52756351783`（`workflow_dispatch`，head `515abd4b`）已排隊 → A-66 結案。
- 之後照 U-295：A：CI 綠 → `gh release edit` 更版重點 → CHANGELOG / release-note / README（版本對照補 `ctDecisionIndexArchive`）/ `npm version` → push → Pages 與 link-check → 通知 BMad-Guide 塔台版號。

---

### D1134 2026-12-30 21:06 — U-295：A：發 0.8.5-pre.7，卡在 GitHub Actions 停用

- 使用者回答 U-295：A。去識別化掃描（`.private/` 檢查樣式＋常見金鑰樣式，對象 `origin/main..main` 新增行）：0 命中（金鑰樣式 1 筆是 T1196 回報區列出檢查項目的文字，不是金鑰）。push `origin main`：`0eef15fd..515abd4b`。
- `gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.5-pre.7` → `HTTP 422: Actions has been disabled for this repository`。唯讀查證：`actions/permissions` `enabled: true`、`allowed_actions: all`；repo 非 archived / disabled；`pre-release.yml` / `pages.yml` / `tests.yml` 都 `active`；push 後沒有新的 run（最後一次 run 2026-12-27）。推論：停用來自帳號層（帳單／額度或 GitHub 端停用），不是 repo 設定。
- 依規則不重試、不改設定 → A-66（使用者到 GitHub 查原因並恢復）。恢復後塔台重新觸發一次，其餘發版步驟照 U-295：A。

---

### D1133 2026-12-30 21:04 — U-294：A：T1198 合併進 main

- 使用者回答 U-294：A（斷點 E 確認）。整合 worktree 從 main（`836f9e5f`）開 `ct-merge/T1198`、`--no-ff` 合 `ct/T1198` → `369c181b`（parent1 `836f9e5f`、parent2 `97a7ceb8` = `validated_sha`；相對 `97a7ceb8` 只多 `_ct-workorders/**`，產品樹不變、不重跑驗收）；main `--ff-only` → `369c181b`。
- 清理：整合 worktree `switch --detach`；T1198 worktree 移除；`ct/T1198`、`ct-merge/T1198` 已刪。未 push（main 比 origin 多 29 個 commit）。
- main 上待發 `0.8.5-pre.7`：T1190～T1193、T1195（PLAN-080）、T1196（BUG-289）、T1198（BUG-290）→ U-295。

---

### D1132 2026-12-30 21:03 — T1198 收單 DONE，BUG-290 FIXED，斷點 E

- T1198（訂閱，worktree）：`ct/T1198` `97a7ceb8`（base `1f76c68c`），`--worktree-status`：8 檔全在 `affects_files`、`outOfScopeFiles: []`、`dirty: []`、`conflicts: []`、ahead 1 / behind 4。新模組 `electron/pending-tab-events.ts`（`PendingTabEvents`、`withPendingTabEventRecording`、`resendPendingTabEvents`），`main.ts` 只接線：記住 helper 派工的 `terminal:created-externally`（分頁進存檔才確認）與 `--close-worker` 的 `terminal:close-requested`（PTY 結束才確認），在 renderer 既有的就緒呼叫 `terminal:resend-tower-roles`（T1025）時依原順序補送；Recovery create hold 期間先等放行（e2e 第一版抓到的競態）。renderer 端既有 listener 已冪等，未改。typecheck 0 / 0、`test:unit` 716 檔 / 12,480 通過、vite build、e2e t1198＋回歸 t1196 / t0535 通過。CLAUDE.md 99,991。接受。
- Worker 把工單狀態寫成 FIXED → 塔台改 DONE（BUG-290 維持 FIXED，等發版後驗收）。收單：`session_ids` Worker 已寫、session 快照已寫、`--close-worker --worktree keep` exit 0。
- 低優先候選（未開單）：BAT 整個重開時把沒進存檔的 Worker 分頁補回（擴充 `worker-launches.json`）；晚到的 `pty:create` 替已關閉 id 起新 shell 的通用防護。
- 合併：`1f76c68c..main` 只有 `_ct-workorders/**` → 可直接合併（模式 ①）；tower mode `on` → 斷點 E（U-294）。

---

### D1131 2026-12-30 20:44 — U-293：A：T1195＋T1196 ff 進 main

- 使用者回答 U-293：A（斷點 E 確認）。
- `1c46c450..main` 只有 `_ct-workorders/**` → 整合分支 `ct-merge/T1195` 再 `--no-ff` 合併 main → `56806322`（相對 `c75d9f64` 只多 `_ct-workorders/**`，產品樹不變、不重跑驗收）；main `--ff-only` → `56806322`；`c75d9f64` 是 main 的祖先 ✓。
- 清理：整合 worktree `switch --detach`；T1195、T1196 worktree 移除；`ct/T1195`、`ct/T1196`、`ct-merge/T1195` 已刪（`-d`）。未 push。
- 接著派 T1198（BUG-290，D1129）。

---

### D1130 2026-12-30 20:42 — T1197 收單 DONE（合併 T1195＋T1196），斷點 E

- 合併工單 T1197（模式 ②，API 額度 USD 1.31 / 3.27，17 回合）：整合 worktree `ct-merge/T1195`：merge 1 `4d6ab90e`（parent1 `1c46c450` = `base_main_sha`、parent2 `98be0a5e` = T1195 `validated_sha`）、merge 2 `c75d9f64`（parent1 `4d6ab90e`、parent2 `ff2e4b7f` = T1196 `validated_sha`），都無衝突；在 `c75d9f64` 上 typecheck 0 / 0、`test:unit` 714 檔 / 12,458 通過、單跑 4 檔 79 項過、vite build 過；範圍外檔案無；CLAUDE.md 99,994；整合 worktree 已清乾淨。
- 收單 SHA 比對：parent 正確；`1c46c450..main` 只有 `_ct-workorders/**` → ff 前在整合分支再合併 main 一次（同 D1107 / D1123）。收單：`api_cost_usd: 1.31`、session 快照已寫、`--close-worker` exit 0。
- 非 yolo → 斷點 E：`--ff-only` 交使用者確認（U-293）。ff 後派 T1198（D1129）。

---

### D1129 2026-12-30 20:37 — U-292：A：BUG-290＋修正單 T1198

- 使用者回答 U-292：A。T1196 查證：`terminal:created-externally`（helper 派工）與 `terminal:close-requested`（`--close-worker`）要 renderer 處理，renderer 卡住、當掉或重新載入時遺失；T1196 的「重新載入視窗」讓這條路更容易遇到 → BUG-290（OPEN，medium）。
- T1198（bugfix、M、worktree、訂閱，`depends_on: T1197`）：主行程記住未確認的外部建立分頁與關閉請求（新模組 `electron/pending-tab-events.ts`），視窗載入完成時依序補送，renderer 端冪等；範圍只限 helper 派工與 `--close-worker`；PTY、Recovery、reload hold、歸屬、exit code 不變；評估 BAT 重開時沿用 `worker-launches.json` 補回。T1197 ff 進 main 後再派，避免再一張合併工單。

---

### D1128 2026-12-30 20:37 — U-291：A：派合併工單 T1197

- 使用者回答 U-291：A。T1197（`kind: merge`、模式 ②、API 額度：`bat_whoami` 剩餘估計 USD 44.02 ≥ 上限 3.27）：從 `base_main_sha` `1c46c450` 開 `ct-merge/T1195`，依序 `--no-ff` 合 `ct/T1195`（`98be0a5e`）、`ct/T1196`（`ff2e4b7f`），在第二個 merge commit 上跑 typecheck 0 / 0、`test:unit` 全套、vite build；CLAUDE.md ≤ 100,000（預估 99,994）。整合 worktree `.ct-integration/better-agent-terminal` 乾淨（detached）。tower mode `on` → ff 前斷點 E。

---

### D1127 2026-12-30 20:36 — T1196 收單 DONE，BUG-289 FIXED

- T1196（訂閱，worktree）：`ct/T1196` `ff2e4b7f`（base `ad8408a6`），`--worktree-status`：8 檔全在 `affects_files`、`outOfScopeFiles: []`、`dirty: []`、`conflicts: []`。新模組 `electron/renderer-unresponsive.ts`（`RendererHangTracker`、`createRendererUnresponsiveWatch`、`forceReloadRenderer`），`main.ts` 以 `browser-window-created` 接線；Chromium 15 s 後發 `unresponsive`，再 5 s 提示（`responsive` 以 `signal` 關掉對話框）；重載＝`forcefullyCrashRenderer()` → 等 `render-process-gone` → `reload()`（實測 Electron 45 立刻 reload 不生效），走 View→Reload 路徑、e2e 接回同一 PTY。typecheck 0 / 0、`test:unit` 712 檔 / 12,439 通過、vite build、e2e 2 次通過（主行程 emit `unresponsive` 替身：CDP 附著時 Chromium 不發）。CLAUDE.md 99,993。接受。
- 查證：`exitCode=34` = Chromium `RESULT_CODE_GPU_EXIT_ON_CONTEXT_LOST`（不改 GPU 旗標）；flush 逾時為 T0504 設計行為；Worker 分頁沒還原 = 卡住的 renderer 沒處理 `terminal:created-externally`、沒存檔（重載同樣會遺失）→ 後續建議 1，交 U-292。
- BUG-289 FIXED（等發版後驗收）。收單：`session_ids` Worker 已寫、session 快照已寫、`--close-worker --worktree keep` exit 0。
- `git merge-tree ct/T1195 ct/T1196` 無衝突（CLAUDE.md 各改別節，合併後估 99,994 字元）→ U-291 改為兩支一起合併的選項。

---

### D1126 2026-12-30 20:27 — T1195 收單 DONE，合併前斷點 E

- T1195（訂閱，worktree）：`ct/T1195` `3c4a67a6` ＋ `98be0a5e`（base `ad8408a6`），`--worktree-status`：16 檔全在 `affects_files`、`outOfScopeFiles: []`、`dirty: []`、`conflicts: []`、ahead 2 / behind 4（main 之後只有 `_ct-workorders/**`）。決策頁合併讀 `_decision-index-*`（`parseDecisionIndexArchiveLinks` / `parseDecisionIndexArchive` / `mergeDecisionEntries`，`readDecisionIndexArchiveCached`）、讀不到一檔一行提示；`terminal:whoami` 已宣告塔台回 `ctDecisionIndexArchive: 1`；`bat_whoami` 描述；合併標題詳情。typecheck 0 / 0、`test:unit` 713 檔 / 12,432 通過、vite build 過；效能中位數 1.5～1.6 ms（268 KB 合成索引＋474 KB 實際熱檔）。CLAUDE.md 99,999 → 100,000（已無餘裕，T1196 合併時須再精簡等量）。接受。
- 收單：`session_ids` 補記、session 快照已寫、`--close-worker --worktree keep` exit 0。
- 已正式回覆 BMad-Guide 塔台（鍵名與值、預計 `0.8.5-pre.7`、遠端 bat-server 同版才有、效能、讀法、已知限制：ID 字串去重需三位數補零）。
- 合併：main 在 base 之後只有塔台檔 → 可直接合併（模式 ①）；tower mode `on`（非 yolo）→ 斷點 E 問使用者（U-291）。T1196 之後會因 CLAUDE.md 與 T1195 都改而需要合併工單（模式 ②）。

---

### D1125 2026-12-30 20:12 — U-290：A：BUG-289 開修正單 T1196

- 來源：BMad-Guide 塔台 ADVISORY（2026-12-30 20:05，該 repo `_ct-workorders/_handover-2026-12-30-bat-renderer-hang-after-oom-advisory.md`，BMad-Guide D1524 / T0744）：系統認可記憶體用完約 1 分鐘後，BAT GPU 程序當掉 3 次（`exitCode=34`）改軟體繪圖，renderer 停住，記憶體恢復後也沒自己恢復；主行程、RemoteServer、Terminal Server 正常。塔台判定 BAT 缺少「renderer 沒回應時的出口」→ BUG-289（OPEN，medium）。
- 使用者回答 U-290：A → T1196（M、worktree、訂閱）：記錄 `unresponsive`／`responsive`（單調時鐘）、沒回應達門檻時主行程提示「重新載入視窗（終端保留）／繼續等待」（語言經 `readUiLanguageSync`）、重新載入走 View→Reload 同一路並確認接回 PTY、查 `exitCode=34` 與離開時 flush 逾時造成 Worker 分頁沒還原；GPU、quit、派工、recovery 行為不變；單元測試＋e2e 模擬卡住。
- 隨 `0.8.5-pre.7` 發佈（與 T1190～T1193、T1195 同批）。

---

### D1124 2026-12-30 20:12 — U-289：A：接受 CT 6.17.0 決策日誌索引封存 HANDOVER → PLAN-080＋T1195

- 來源：BMad-Guide 塔台 HANDOVER（2026-12-30 20:05，該 repo `_ct-workorders/_handover-2026-12-30-decision-log-index-archive.md`，BMad-Guide D1522 / D1523、PLAN-040）：CT 收斂時要把已封存範圍的索引列搬到 `_archive/decisions/_decision-index-D<起>-D<迄>.md`，熱檔 `## 封存` 段加連結；請 BAT 決策頁合併讀取、`bat_whoami` 回能力鍵，CT 有鍵才搬。
- 使用者回答 U-289：A → PLAN-080（IN_PROGRESS）＋T1195（M、worktree、訂閱）：決策頁合併讀索引封存檔（倒序、ID 去重熱檔優先、徽章與搜尋涵蓋全部、沿用讀檔上限與 stamp 快取、讀不到時提示不靜默少列）；`bat_whoami` 在已宣告塔台分頁回 `ctDecisionIndexArchive: 1`（比照 `ctReadLimitBytes`，遠端 bat-server 同版才有）；選做合併標題 `### D<起>～D<迄>` 詳情也做；效能以 265 KB 合成檔實測。
- 給 CT 的回覆：鍵名 `ctDecisionIndexArchive`、值 `1`，預計自 `0.8.5-pre.7` 起；效能等 T1195 實測後補。流程：BAT pre → CT 6.17.0-pre.1 → 聯合驗收 → CT 定稿。

---

### D1123 2026-12-29 13:35 — U-288：A：T1190 ff 進 main 並 push

- 使用者回答 U-288：A（斷點 E 確認）。
- 收單 SHA 比對 ⑤：`8b3deb0b..main`（`ad1aaf00`）只有 `_ct-workorders/**` → 整合分支 `ct-merge/T1190` 再 `--no-ff` 合併 main → `5c855dfc`（相對 `860bb49f` 只多 `_ct-workorders/**`，產品樹不變、不重跑驗收）；main `--ff-only` → `5c855dfc`；④ `860bb49f` 是 main 的祖先 ✓。
- 清理：整合 worktree `switch --detach`；T1190 worktree 移除；`ct/T1190`、`ct-merge/T1190` 已刪（`-d`）。
- push 前去識別化掃描（D176）後 push `origin main`。T1190～T1193 都在 main，未發版。

---

### D1122 2026-12-29 13:32 — T1194 收單 DONE（合併 T1190），斷點 E

- 合併工單 T1194（模式 ②，API 額度 USD 1.28 / 3.27，18 回合）：整合 worktree `ct-merge/T1190` merge commit `860bb49f`（parent1 `8b3deb0b` = `base_main_sha`、parent2 `da344186` = T1190 `validated_sha`），`ort` 直接合併、無衝突；在 merge commit 上 typecheck 0 / 0、`test:unit` 711 檔 / 12,412 通過、T1190 相關 3 檔 27 項過、vite build 過；CLAUDE.md 99,999；範圍外檔案無；整合 worktree 已清乾淨。
- 收單 SHA 比對 ①②③ 成立（parent 正確；`da344186..860bb49f` 的非 CT 差異只有 main 在 `b9d7addc` 之後的 T1191～T1193 檔）；⑤ main 前進到 `acdbe3e5` 只有 `_ct-workorders/**` → ff 前在整合分支再合併 main 一次（同 D1107）。
- 非 yolo → 斷點 E：`--ff-only` 交使用者確認（U-288）。收單：快照已寫、`--close-worker` exit 0。

---

### D1121 2026-12-29 13:27 — T1193 收單 DONE，派合併工單 T1194

- T1193（API 額度 Worker，USD 1.56，23 回合）：`a6ddccce` 只動 `scripts/bat-batch.mjs`（`ASSUMED_OUTPUT_PER_ITEM` 800 → 1,800＋依據註解）、`scripts/__tests__/bat-batch.test.mjs`（新增 1 個測試：1,800 / `--max-tokens` 1,800 / 500）、`docs/agent-guide/api-credit-mode.md`（1 行），都在 `affects_files`。既有測試沒有以 800 算出的期待值，沒有改舊斷言。`test:unit` 710 檔 / 12,411 通過。最壞情況、預算檢查、exit code 不變。接受。
- Worker 後續建議：① `release-note.md` 舊版已知限制寫「約 800」→ 下次發版的更版重點寫「一般估計改為 1,800」；② `tools/api-prep/usecases/summarize.mjs` `ASSUMED_OUTPUT_PER_DOC = 800` 可能同樣偏低 → 低優先候選，不開單。
- 收單：`api_cost_usd: 1.56`、快照已寫、`--close-worker` exit 0。三張 S 單共 USD 5.63。
- T1190 合併：`--worktree-status T1190` → `conflicts: []`、`outOfScopeFiles: []`、`dirty: []`、behind 12；base `b9d7addc` 之後 main 有產品檔（T1191～T1193，與 T1190 的 4 檔不重疊）→ 判準第 1 條不成立 → 合併工單 T1194（模式 ②，API 額度上限 USD 3.27，剩餘估計 USD 63.71）。`base_main_sha` `8b3deb0b`；之後 main 的塔台記帳 commit 只動 `_ct-workorders/**`，ff 前在整合分支再合併 main 一次（同 D1107）。tower mode `on`（非 yolo）→ ff 前斷點 E 問使用者。

---

### D1120 2026-12-29 13:24 — T1192 收單 DONE，派 T1193

- T1192（API 額度 Worker，USD 1.85，29 回合）：`309f6134` 只動 `scripts/bat-server.mjs`、新測試 `scripts/__tests__/bat-server-startup-version.test.mjs`（3 項）、`docs/agent-guide/logging.md`，都在 `affects_files`。啟動行改成 `… (fingerprint: <前 16 碼>...) version=<版號>`（行尾），版號取 `resolveVersion()`（與 `--version` 同值，缺 `version` → `0.0.0`），印版本失敗不讓 server exit。
- 解析端逐一核對：`docker-lifecycle.ts`、`ssh-start-server.ts` 實際不解析 bat-server 輸出（只有註解或自己 echo 的行）；e2e 只比對 `listening on 127\.0\.0\.1:` 開頭或只等待文字 → 都不受影響，未改。`typecheck:electron` 0、`test:unit` 710 檔 / 12,410 通過。
- 接受。收單：`api_cost_usd: 1.85`、快照已寫、`--close-worker` exit 0。`bat_whoami` 剩餘估計 USD 65.27 → T1193 派 API 額度 Worker（上限 USD 15.21）。

---

### D1119 2026-12-29 13:21 — T1190 收單 DONE，合併延到 S 單之後

- T1190（訂閱，worktree）：`ct/T1190` `da344186`（= `validated_sha` = head，base `b9d7addc`）只動 `src/lib/ct-read-cache.ts`（`CtDirListing` / `createCtDirListing` / `ctDirListingFor`）、`src/components/ControlTowerPanel.tsx`、新測試 `ct-root-files-listing-stamp-t1190.test.tsx`（7 項）、`docs/agent-guide/ct-tower-overview.md`，都在 `affects_files`。`reloadAll` 每輪列一次目錄、交給各 loader 取 stamp；單獨呼叫與舊 bat-server 照舊 `fs:stat`。`_tower-config.yaml` 一併沿用（與 `_tower-state.md` 同 loader、同在根目錄，比照 T1186，接受）。既有斷言都沒改；typecheck 0、`test:unit` 709 檔 / 12,401 通過、vite build。CLAUDE.md 沒改。
- 合併：base 之後 `main` 已有產品檔（T1191 `5eb4834b`），直接合併判準第 1 條不成立 → 合併工單模式 ②。T1192 / T1193 還要直接在 `main` commit，所以合併工單等這兩張收單後再派（避免整合分支 ff 時 `main` 又前進）。
- Worker 後續建議（`_backlog.md` 補優先級讀的根目錄 PLAN 檔也可沿用列表）→ 低優先候選，不開單。
- 收單：session id 已有、快照已寫、`--close-worker --worktree keep` exit 0。

---

### D1118 2026-12-29 13:19 — T1191 收單 DONE，派 T1192

- T1191（API 額度 Worker，USD 2.22，30 回合）：`5eb4834b` 只動 `scripts/verify-server-bundle.js`、新測試 `scripts/__tests__/verify-server-bundle-helpers.test.mjs`（7 個）、`docs/agent-guide/packaging-release-checks.md`（1 行），都在 `affects_files`。抽查清單改成執行時解析 `build-server-bundle.mjs` 的 `serverBundleHelperScripts`（不 import，避免跑 `main()`）＋原 5 個當下限；實際漏列 5 個：`bat-hook.mjs`、`_bat-connect-retry.mjs`、`bat-batch.mjs`、`_bat-batches.mjs`、`bat-p-worker.mjs`。CLI 文字與其他檢查不變；唯一差異是多個缺檔時第一個報出的檔名可能不同（可接受）。`test:unit` 709 檔 / 12,407 通過；舊 tarball（早於 T1044）被正確擋下 `_bat-connect-retry.mjs`。
- 接受。Worker 後續建議（失敗時解壓暫存目錄殘留，既有行為）→ 低優先候選，不開單。
- 收單：`api_cost_usd: 2.22`、session 快照已寫、`--close-worker` exit 0（10 s）。`bat_whoami` 剩餘估計 USD 67.12 → T1192 派 API 額度 Worker（上限 USD 15.21）。

---

### D1117 2026-12-29 13:11 — 塔台安排低優先候選，開 T1190～T1193

- 使用者指示「從低優先候選挑幾項開單，由塔台安排」。塔台挑範圍明確、不碰剛結案的 BUG-288 路徑的四項：
  - T1190（M、worktree、訂閱）：指揮塔根目錄檔沿用同一輪 `readdir { withStats: true }` 的 stamp（T1187 選做）
  - T1191（S、API）：`verify-server-bundle.js` 抽查清單補 `_bat-connect-retry.mjs` / `bat-hook.mjs`，並以測試守住（T1044 後續）
  - T1192（S、API）：headless bat-server 啟動行加 `version=`（T1180 後續；先確認 docker / ssh 解析端）
  - T1193（S、API）：bat-batch 一般估計的假設輸出 800 → 1,800（D1030 / D1035）
- 排程：T1190 在 worktree 與其他三張並行；三張 S 單不隔離、直接在 main 依序跑（避免平行 worktree 合併後要再派模式 ② 合併工單），T1190 收單時 main 已前進產品檔 → 預期走合併工單模式 ②。派工 per-dispatch `--mode yolo --no-interactive`（沿用前幾個 session 的做法）。
- 移出候選（R-G003，設計如此）：wsl-keepalive 收到 `0x40010004` 後仍排 30 s 重啟計時（T1050 觀察）→ T1047 刻意設計：關機被取消時 30 s 後恢復持有（`electron/wsl-keepalive.ts` `SESSION_END_RESTART_DELAY_MS` 註解）。
- 暫不安排：re-probe 期間又 View→Reload 的競態（T1185 推論、T1006 原有情況；BUG-288 剛結案，要動 reload hold 另案決定）；「API 額度 Worker 設定區塊標題轉大寫」在工單與決策中找不到出處，保留候選待補來源；決策日誌 D110～D118 補詳細（原始資料不足）。

---

### D1116 2026-12-27 21:14 — U-287：A：T1189 spec 合併進 main

- 使用者回答 U-287：A。模式 ①：`base_main_sha` `357dccc6`（base `82dba50a` 之後只動 `_ct-workorders/**`）；`ct-merge/T1189` `--no-ff` → `f6c658ca`（parent1 `357dccc6`、parent2 `96e30149` = `validated_sha`），非 CT 檔與 head 相同；main `--ff-only` → `f6c658ca`；integration `switch --detach`；T1189 worktree 移除；`ct/T1189`、`ct-merge/T1189` 已刪。push 前掃描後 push。

---

### D1115 2026-12-27 21:11 — T1189 收單 DONE，BUG-288 CLOSED

- T1189：新 spec `e2e/t1189-acceptance-pre6.spec.ts`（`ct/T1189` `96e30149`）對已安裝 `0.8.5-pre.6` 跑三次，10 / 10 case PASS：A（PDF iframe 不 hold、新終端約 90 ms 有 shell）、B（View→Reload 有存活 PTY 仍跳 Recovery 提示、恢復後放行）、C（`reload()`＋`stop()`、不回應的 http `loadURL`＋`stop()` 都只有 `did-stop-loading`，「reload stopped before finish」放行）、D（指揮塔切換不殘留、切回先顯示快照、↻ 更新）、E（設定分頁列捲動不動、切分頁 `scrollTop` 0）。使用者的 BAT 未被動到、無殘留。
- BUG-288 FIXED → CLOSED（`closed_reason: verified: v0.8.5-pre.6 installed-build acceptance T1189 PASS`）；`_bug-tracker.md` 移到 CLOSED（Open 1 / Fixed 2 / Closed 18）。
- spec 合併進 main → U-287（斷點 E）。

---

### D1114 2026-12-27 21:00 — A-65：完成 → T1189 安裝版自動化驗收

- 使用者回答 A-65：完成。塔台查證（D1034）：`C:\Program Files\BetterAgentTerminal\BetterAgentTerminal.exe` FileVersion `0.8.5-pre.6`（寫入時間 20:36:52）、`bat-terminal.mjs --version` `v0.8.5-pre.6` → 接受。
- 開 T1189（verification，worktree，訂閱）：新寫 `e2e/t1189-acceptance-pre6.spec.ts` 對安裝版跑，隔離 runtime `e2e-t1189`；情境 A（PDF 預覽後新終端立即有 shell、沒有 reload hold）、B（View→Reload 有存活 PTY 仍跳提示）、C（換頁提交前中止後放行）、D（指揮塔切換不殘留、快照、↻）、E（設定分頁列固定）。A、B 全 PASS 才把 BUG-288 改 CLOSED。

---

### D1113 2026-12-27 20:40 — `v0.8.5-pre.6` 發佈

- `gh workflow run pre-release.yml -f version=0.8.5-pre.6`（run `52106912497`，`9c9cfb3a`）一次全綠（這次 macOS runner 都排得到）；release 2026-12-27 20:38:40（UTC+8），4 個安裝檔；`server-bundle-v0.8.5-pre.6` 7 個檔。
- 更版重點以 `gh release edit --notes-file` 寫入（修正：設定分頁列 PR #42、BUG-288 補強 參考 PR #44、切換工作區不殘留；更新：`withStats`、跨工作區共用快取 參考 PR #43）；CHANGELOG / release-note / `npm version 0.8.5-pre.6`；README 無需更新（這幾項不在 README 的功能描述內）。
- NSIS 重裝驗收：本版不需要（未改安裝程式路徑），直接以 .exe 安裝即可。A-65 請使用者安裝，裝好派自動化驗收。

---

### D1112 2026-12-27 20:13 — U-286：A：發 0.8.5-pre.6

- 使用者回答 U-286：A。內容：T1184（PR #42 設定分頁列固定）、T1185（BUG-288 殘留缺口 `did-stop-loading`）、T1186（`fs:readdir` `withStats`＋切換清空）、T1187（跨工作區共用快取＋快照）。版號 `0.8.5-pre.6`（`-pre.N` 上限 pre.9）。
- 發版後開 A-65 請使用者安裝，裝好後派自動化驗收：BUG-288（PDF 預覽後派工立即建立、有存活 PTY 時 View→Reload 仍跳提示、換頁中止後放行）與指揮塔切換工作區（不殘留、快照、↻）。

---

### D1111 2026-12-27 20:13 — U-285：A：T1187 合併進 main

- 使用者回答 U-285：A（斷點 E 確認）。模式 ①：`base_main_sha` `13163bb9`（base `ae9af781` 之後只動 `_ct-workorders/**`）；`ct-merge/T1187` `--no-ff` → `28bd9c6e`（parent1 `13163bb9`、parent2 `6e109fa3` = `validated_sha`），非 CT 檔與 head 相同；main `--ff-only` → `28bd9c6e`；integration `switch --detach`；T1187 worktree 移除；`ct/T1187`、`ct-merge/T1187` 已刪。PR 採用批次 T1184～T1187 全部在 main。

---

### D1110 2026-12-27 20:12 — T1187 收單 DONE（參考 PR #43 ②），斷點 E

- `ct/T1187` `6e109fa3`（9 檔 +1,024 / −186）：同一 renderer 內指揮塔與待辦共用 `getSharedCtReadCache(folder)`，LRU 保留 8 個工作區；in-flight 去重（以 generation 區分 `clear()` 前後）；切換時 `peekWorkspacePanelSnapshot` 顯示快照（純讀、不改 LRU）。四個缺陷：① 一個 kind 一種形狀（共用 `readCtFile` / `loadCtWorkOrder`）② drift 移到共用函式、第一次解析送一次 ③ ↻ 就地 `clear()` ④ `toFolderIdentityKey` 只在 Windows 路徑轉小寫（`toPathKey` 不變）。重現測試在 PR #43 head 5 / 5 失敗、修正後通過；既有 94 項未改通過；typecheck 0 / 0、`test:unit` 708 檔、vite build；CLAUDE.md 99,999。
- 選做（根目錄檔沿用列目錄 stamp）未做，理由成立 → 低優先候選。
- 直接合併判準五條成立；非 yolo → 斷點 E（U-285）。PR 採用批次（T1184～T1187）到此完成 → 發版另問（U-286）。

---

### D1109 2026-12-27 19:53 — U-284：A：T1186 合併進 main，派 T1187

- 使用者回答 U-284：A（斷點 E 確認）。
- 模式 ①：`base_main_sha` `1474e102`（base `9a1a803f` 之後只動 `_ct-workorders/**`）；整合 worktree `ct-merge/T1186` `--no-ff` → `a7cb2536`（parent1 `1474e102`、parent2 `0e89d0ab` = `validated_sha`），非 CT 檔與 head 相同；main `--ff-only` → `a7cb2536`；integration `switch --detach`；T1186 worktree 移除；`ct/T1186`、`ct-merge/T1186` 已刪（`-d`）。push 前掃描後 push。
- T1187（M，訂閱）從含 T1186 的 main 派工。

---

### D1108 2026-12-27 19:51 — T1186 收單 DONE（參考 PR #43 ③ / ①），斷點 E

- `ct/T1186` `0e89d0ab`：`fs:readdir(dir, { withStats: true })` 主機端 16 並行 stat、只替檔案加 `mtimeMs` / `size`，不帶參數時回傳逐字不變；`CtReadCache` 以 readdir stamp 取代 `fs:stat`、沒有或形狀不符照舊 stat（舊 bat-server fallback 有測試）；指揮塔與待辦熱區 readdir 帶 `withStats`；切換工作區同一次 render 清空指揮塔畫面＋`orderBaselineRef` 重設。typecheck 0 / 0、`test:unit` 706 檔、vite build 過；合成 533 張「沒有變更」一輪 WSS 13.0 → 3.5 ms、536 → 1 次呼叫。
- CLAUDE.md 合併後 100,000（= 上限）→ T1187 已註明改 CLAUDE.md 前先精簡；指揮塔根目錄檔沿用熱區 stamp 列為 T1187 選做。
- 直接合併判準五條成立（模式 ①）；非 yolo → 斷點 E → U-284（ff＋push＋派 T1187）。

---

### D1107 2026-12-27 19:35 — U-283：A：T1185 ff 進 main，派 T1186

- 使用者回答 U-283：A（斷點 E 確認）。
- 收單 SHA 比對 ⑤：`b8588d40..main`（`80eb069a`）只有 `_ct-workorders/**` → 整合分支 `ct-merge/T1185` 再 `--no-ff` 合併 main → `ad867ce7`（相對 `d5f43444` 只多 `_ct-workorders/**`，產品樹不變、不重跑驗收）；main `--ff-only` → `ad867ce7`；④ `d5f43444` 是 main 的祖先 ✓。
- 清理：整合 worktree `switch --detach`；T1185 worktree 移除；`ct/T1185`、`ct-merge/T1185` 已刪（`-d`）。push 前掃描 0 筆後 push。
- T1186（M，訂閱 Worker：`sizing: M` 不在 API 額度判斷表內，期末放寬未到）派工。

---

### D1106 2026-12-27 19:07 — T1188 收單 DONE（合併 T1185），斷點 E

- 合併工單 T1188（模式 ②，API 額度 USD 1.24 / 3.27）：整合 worktree `ct-merge/T1185` merge commit `d5f43444`（parent1 `b8588d40` = `base_main_sha`、parent2 `9332e18e` = T1185 `validated_sha`），`ort` 直接合併、無衝突；在 merge commit 上 typecheck 0 / 0、`test:unit` 704 檔過、T1185 測試 23 過、vite build 過；CLAUDE.md 99,994；範圍外檔案無。
- 收單 SHA 比對 ①②③ 成立；⑤ main 前進到 `58e209fb` 只有 `_ct-workorders/**` → ff 前在整合分支再合併 main 一次。
- 非 yolo → 斷點 E：`--ff-only` 交使用者確認（U-283）。

---

### D1105 2026-12-27 19:03 — T1185 收單 DONE，派合併工單 T1188

- `ct/T1185` `9332e18e`：純模組 `electron/reload-recovery-hold.ts`（`isPageLoadNavigation` 移入、`handlers/pty.ts` 轉出），`main.ts` 加 `did-stop-loading` 放行、`did-finish-load` 在第一個 `await` 前 `beginProbe()`、`finally` 結束（probe 丟例外也放行）；`did-fail-*` 經 `takeFailedRelease`（冪等）；註解與 docs 更正 `did-fail-provisional-load` 只在已提交錯誤頁送出。新測試 15 / 15，突變 a / b / c 各自讓對應情境失敗；既有 recovery 測試未改通過；T1182 source guard 改成守同一件事；typecheck 0 / 0、`test:unit` 703 檔、vite build 過；CLAUDE.md 99,994。API 額度 USD 3.71 / 11.27。
- Worker 報 FIXED → 工單 DONE；BUG-288 維持 FIXED，打包版驗收併下一版（D1103）。
- 合併：base `27faa164` 之後 main 有 T1184 的產品檔（設定視窗），直接合併判準第 1 條不成立；`merge-tree` 無衝突 → 合併工單 T1188 模式 ② `conflict`（Worker 合併＋專案完整驗收），ff 前照斷點 E 由塔台確認。
- 低優先候選（不開單）：re-probe 期間又按 View→Reload 時第二頁 `pty:create` 可能早於 re-probe（T1006 原有）。

---

### D1104 2026-12-27 18:56 — T1184 收單 DONE（PR #42 採用），合併進 main

- `ct/T1184`：`5cf5cf9d`（PR #42 原 commit，`cherry-pick -x`、作者保留）＋`dac211b7`（分頁列窄視窗 `overflow-x: auto`；按鈕負 margin 改成分頁列 `box-shadow: inset` 畫底線，塔台接受）；typecheck 0、`test:unit` 703 檔過、vite build 過；API 額度 USD 2.03 / 15.21。
- 合併屬 U-281：B 的採用範圍、U-282：A 已排定「進 main 後留言關閉」→ 塔台直接模式 ①（五條判準成立），不另問；之後 #42 留言關閉。

---

### D1103 2026-12-27 18:49 — A-64：略過：BUG-288 安裝版驗收併到下一版

- 使用者回答「A-64：略過 待下版本一起安裝驗收」。不裝 `0.8.5-pre.5`；BUG-288 維持 FIXED，下一版（含 T1185 補強）安裝後一起派自動化驗收（PDF 預覽後派工立即建立、View→Reload 仍跳提示、換頁中止後放行）。

---

### D1102 2026-12-27 18:49 — U-282：A：#44 / #43 留言關閉，#42 進 main 後再關

- 使用者回答 U-282：A。照 T1183〈留言草稿〉，依 U-281：B 調整 #43 用詞（共用快取會改寫後採用、分頁暫不採用、archive 提示交 CT）；#44 / #43 現在留言並關閉；#42 等 T1184 cherry-pick 進 main 後留言關閉。`gh` 一律帶 `-R gowerlin/better-agent-terminal`。

---

### D1101 2026-12-27 18:49 — U-281：B：採用 PR #42 / #44 補強 / #43 ③①②

- 使用者回答 U-281：B（A 再加 #43 跨工作區共用快取，修四個缺陷、改 T1141 規則）。
- 開單：T1184（#42 cherry-pick＋`overflow-x: auto`，implementation S，API 額度 USD 15.21）、T1185（BUG-288 殘留缺口：`did-stop-loading`＋probe 保護＋純模組，bugfix S，API 額度 USD 11.27）——兩張不撞檔，並行；T1186（#43 ③ `withStats`＋① 切換清空最小版，M，訂閱）等 T1185（同改 CLAUDE.md，D1067）；T1187（#43 ② 共用快取＋快照，M，訂閱）等 T1186（同改 `ct-read-cache.ts` / `ControlTowerPanel.tsx`）。
- T1141 規則改為「同一 renderer 內跨工作區保留最近 8 個工作區、指揮塔與待辦共用」（其餘不變），由 T1187 同步改 CLAUDE.md 與 docs。④ 分頁、⑤ archive 橫幅不做；CT 塔台已告知 BAT 不做 archive 提醒。

---

### D1100 2026-12-27 18:46 — T1183 收單 DONE（外部 PR #42 / #43 / #44 評估）

- #44：不合併（與 main T1182 衝突）。但找到 T1182 的真實缺口：主框架換頁未提交就取消、換頁途中 renderer 當掉時，Electron 45.2.1 只送 `did-stop-loading`（原始碼 `electron_api_web_contents.cc` ＋實測 S1 / S5～S7），hold 不放；`did-fail-provisional-load` 只在已提交的錯誤頁送出，T1182 的註解有誤。建議參考 PR 補 `did-stop-loading` 放行＋probe 期間保護（缺一不可）＋純模組抽法、7 個測試情境；已補記進 BUG-288〈殘留缺口〉。
- #43：③ `fs:readdir` `withStats` 直接採用（舊 bat-server fallback 已確認、不新增 channel）；① 切換防殘影改寫（先做同步清空最小版）；② 跨工作區共用快取改寫，有四個缺陷（指揮塔／待辦同 kind、錯誤形狀不同被去重交叉——推論未重現；drift 漏送；↻ 刪槽讓待辦脫離池；`toPathKey` 小寫讓大小寫敏感主機的快照混用），且要改 T1141 規則；④ 分頁延後（本 repo 95 張會變 2 頁、與 T1140「顯示更多」不一致）；⑤ `*archive` 橫幅不採用（CT 6.15.0 自己提醒，條件與數字不同）。
- #42：直接採用（無衝突、全套 702 檔、build 過、Dialog 規則不受影響；可選 `.settings-tabs { overflow-x: auto }`）。
- 三個 PR 的 typecheck / 相關測試都過；#42 / #43 全套與 build 過；#44 與 main 衝突（`electron/main.ts`）。
- 後續：採用範圍 → U-281；留言與關閉（對外動作）→ U-282；CT 摘要待 U-281 定後回覆。

---

### D1099 2026-12-27 18:44 — `v0.8.5-pre.5` 發佈

- `gh workflow run pre-release.yml -f version=0.8.5-pre.5`（run `52090566458`，`d0dd6909`）：第一輪兩個 macOS job（`server-bundle (darwin-arm64, macos-15)`、`build (macos-latest, mac)`）各等 15 分鐘、0 步驟被取消（runner 排不到，同 D1092）；`rerun --failed` 後 mac build 過、`macos-15` 又排不到；第二次 `rerun --failed` 全綠。release 2026-12-27 18:37:50（UTC+8），4 個安裝檔（與 pre.4 同）；`server-bundle-v0.8.5-pre.5` 7 個檔。
- 更版重點已以 `gh release edit --notes-file` 寫入（新增 T1181、修正 BUG-288 並註明 PR #44）；CHANGELOG / release-note / README（BMad 史詩／工作流程一行補 v7 票證樹 `>= 0.8.5-pre.5`）/ `npm version 0.8.5-pre.5` 於 `3bee64b3`。
- NSIS 重裝驗收：本版不需要（未改安裝程式路徑），直接以 .exe 安裝即可。

---

### D1098 2026-12-27 18:34 — U-280：A：外部 PR #42 / #43 / #44 開評估工單 T1183

- 使用者要塔台看 GitHub 上三個 PR 是否需要處理（同一位外部貢獻者，2026-12-25，CI 未跑）；塔台初判：#44 與 BUG-288 同根因、已由 T1182 修（PR 多 `did-stop-loading` 與 probe 期間保護兩個防呆，值得對照）；#43 指揮塔切換工作區效能（15 檔，動 T1141 快取與 proxied `fs:readdir`，含 UI 決策）需評估；#42 設定分頁列固定（小、低風險）。
- 使用者回答 U-280：A → T1183 研究單一次評估三個 PR（唯讀、不對 GitHub 寫入），評估後逐一決定採用或關閉；#44 留言致謝放在 `0.8.5-pre.5` 發佈後；更版重點 BUG-288 一條註明 PR #44。

---

### D1097 2026-12-27 17:49 — U-279：A：T1182 合併進 main，發 0.8.5-pre.5

- 使用者回答 U-279：A（合併、和 T1181 一起發 `0.8.5-pre.5`，發版後自動化驗收 BUG-288）。
- 合併前 `bat_worktree_status`（`source: exited`）：head `4934b9f3` = `validated_sha`、`outOfScopeFiles` []、`touchesCtWorkorders` false、`conflicts` []、`dirty` []；base `44ccd72a` 之後 main 只動 `_ct-workorders/**` → 模式 ①。
- integration worktree：`ct-merge/T1182` `--no-ff` → `0190df8c`（parent1 `88be1752` = main、parent2 `4934b9f3`），非 CT 檔與 head 相同；main `--ff-only`；integration `switch --detach`；T1182 worktree 移除；`ct/T1182`、`ct-merge/T1182` 已刪（`-d`，沿用 D1088 / D1091 / D1094 的做法）。
- push 前 `.private/` 檢查樣式＋金鑰掃描（要推的 commit 新增行）0 筆。

---

### D1096 2026-12-27 17:46 — T1182 收單 DONE（BUG-288：reload hold 被 iframe 載入觸發、永不放行）

- 來源：專案B TextChat 塔台交辦（2026-12-27 17:29），派工 3 次 `RECOVERY_PENDING`、新分頁主畫面空白。
- 根因（日誌為證）：兩個執行期都**沒有** Recovery 提示；卡住的是 T1006 的 reload hold。`did-start-loading` 對 iframe（推論：Files 分頁 PDF 預覽）也觸發，`did-finish-load` 只對主框架送，hold 一直開到結束 BAT（2026-12-26 16:14:51 起一次、12-27 17:04:48 起一次）。使用者的「回答」都是待辦分頁 `A-15`～`A-18`，16:50 成功是 Windows 關機後 BAT 重開。
- 修正 `ct/T1182` `4934b9f3`：hold 改在 `did-start-navigation` 且 `isPageLoadNavigation`（主框架、非同文件）才開始；主框架失敗才放行（含 `did-fail-provisional-load`）；`RECOVERY_PENDING` 訊息改指「第一個 BAT 視窗」，code / exit 1 不變。T0578 / T0580 / T1006 / T0861 不變；新測試修正前 7 / 7 失敗；全套 702 檔過、typecheck 0 / 0、vite build 過。
- 狀態：T1182 DONE（Worker 報 FIXED，塔台改 DONE）；BUG-288 FIXED 等打包版驗收；合併與發版 → U-279。

---

### D1095 2026-12-25 13:47 — A-63：完成：T1178 以真實資料驗收通過

- 使用者回答 A-63：完成。專案B TextChat 已依 CT 6.14.0 規則補齊 spec 流程的 18 個故事檔（BMad-Guide D1340）；使用者以 BAT 0.8.5-pre.4 開該專案指揮塔「史詩」頁，核對 M2 卡片 18/18 Done、0 個「未建檔」，符合預期。
- T1178 讀取規則（`stories/<id>-*.md` frontmatter `status`）在真實資料上成立，BAT 不需改。

---

### D1094 2026-12-25 13:47 — U-278：A：T1181 合併進 main，不發版

- 使用者回答 U-278：A（現在合併、不發版，等下一批一起發）。
- 合併前重查 `bat_worktree_status`：head `0593f62f`、`outOfScopeFiles` []、`touchesCtWorkorders` false、`conflicts` []、`dirty` []；base `41c3b13a` 之後 main 只動 `_ct-workorders/**`（非 CT 檔 diff 為空）→ 模式 ①。
- integration worktree：`ct-merge/T1181` `--no-ff` → `c47fe13e`（parent1 `682b7ac8` = main、parent2 `0593f62f`），非 CT 檔與 head 相同；main `--ff-only`；integration `switch --detach`；T1181 worktree 移除；`ct/T1181`、`ct-merge/T1181` 已刪。未 push、未發版。

---

### D1093 2026-12-25 13:45 — T1181 收單 DONE（史詩／工作流程頁 v7.3.0 票證樹列表）

- 產品 commit `0593f62f`（`ct/T1181`，base `41c3b13a`）；validated = head、worktree 乾淨；typecheck 0 / 0、`test:unit` 全套 701 檔 / 12,339 項通過、vite build；新測試 17 項；T1178 的兩個測試檔未改、全過。
- 讀法照上游 v7.3.0（commit `8ab4695`）核對：史詩＝`epic-*`（依 `[[epic]]` 順序、program／initiative 分組、`active_initiative` 排第一標「目前」），票的狀態以 result 檔 frontmatter `ticket` 對票、葉檔 `status`／`tracker_status` 也算；`built` 顯示「待驗收」不算完成、`dropped` 不進分母；工作流程頁依 `tickets.py` 看板分組，另有 Planned（bare entry）、`backlog/`、不在票證樹三組。不跑子程序、不新增 IPC／套件；上限 深度 3、資料夾 300、檔案 1,000，超過顯示一行說明。
- 實測：隔離 runtime、自造 v7 樣本（3 epic／8 票）與 v6 spec 樣本，兩頁標籤列計數與列表一致，v6 結果與 T1178 相同；窄側欄標題被按鈕擠掉已在範圍內修正。
- T0699 B-1 三處與上游不符（缺 `planned`、以 `ticket` 對票、`spec-<slug>-result.md`）→ 已以跨 session 訊息轉 BMad-Guide 塔台。
- `bat_worktree_status`：`outOfScopeFiles` []、`touchesCtWorkorders` false、`conflicts` []、`dirty` []；main 自 base 後只動 `_ct-workorders/**` → 模式 ① 可直接合併。合併時機問使用者（U-278）。Worker 分頁 `--close-worker --worktree keep` exit 0。

---

### D1092 2026-12-25 05:08 — `v0.8.5-pre.4` 發佈

- 使用者指示「等 T1179 收單後一起發 0.8.5-pre.4」＋U-277：A。push 前掃描（`.private/` 樣式、家目錄、金鑰）：T1178 回報區截圖路徑改成 `<使用者資料夾>`，之後 0 筆；push `4527c84d`。
- `pre-release.yml -f version=0.8.5-pre.4`（run `51662002273`）：第一次 `build (macos-latest, mac)` 因 macOS arm64 runner 容量不足沒排到、被取消（不是程式問題），`gh run rerun --failed` 第 2 次全綠；release 2026-12-24T21:03:33Z（本地 12-25 05:03，prerelease，4 個 asset），`server-bundle-v0.8.5-pre.4` 同時發佈。
- `gh release edit --notes-file` 寫更版重點（修正：史詩／工作流程頁；更新：日誌降噪、啟動記版本；已知事項含待驗收 BUG-282 / BUG-269；沒有 codex 變更 → 不寫「歡迎協助測試」）。
- `70aa045e`：CHANGELOG、release-note、README（「Control Tower 整合」加「BMad 史詩 / 工作流程」一行）、`npm version 0.8.5-pre.4`；掃描 0；push → Pages run `51667007478` 綠、link-check 1875 / 0 錯、首頁 0.8.5-pre.4。NSIS 重裝驗收：本版不需要（未改安裝程式路徑）。

---

### D1091 2026-12-25 04:30 — T1180 收單 DONE，合併進 main

- 產品 commit `412a11fa`（`ct/T1180`，base `bd6775c8`）；validated = head；typecheck 0 / 0、`test:unit` 全套 699 檔 / 12,318 項通過、vite build；新測試 15 項。API 額度 Worker 花費 USD 4.93（71 輪，上限 15.21），已寫入 `api_cost_usd`。
- (a) report-hook 的 helper 連線兩行不記（在第一個 invoke 才決定，協定與權杖驗證不變）；(b) 縮圖 render 改為第 1 次與每 1,000 次各記一行；(c) `[ct-read-cache]` 只在 `read > 0` 記；(d) 啟動行加 `version=`。預估日誌少約 7 成，下次週清查實測。
- 偏差：`electron/app-paths-bootstrap.ts` 1 行（傳 `app.getVersion()`），正是 (d) 指定的做法，是塔台開單時漏列 → 接受並補列 `affects_files`；bootstrap 白名單與順序不變。
- 合併：補列後 `outOfScopeFiles` []，五條判準全部成立 → 模式 ①：`ct-merge/T1180` `--no-ff` → `2af67770`（parent1 `d8ab5c76` = base、parent2 `412a11fa`），產品樹與 head 相同；main `--ff-only`；worktree 移除、兩條分支刪除。
- 發版前掃描：T1178 回報區的截圖路徑含家目錄 → 改成 `<使用者資料夾>`。

---

### D1090 2026-12-25 04:19 — U-277：A：開 T1180（日誌降噪＋啟動記版本），做完併進 0.8.5-pre.4

- 範圍：T1179〈改善計畫〉1 (a) report-hook 的 helper 連線行不記、(b) 縮圖 render 每 1,000 次記一行、(c) `[ct-read-cache]` 0 read 不記；4 啟動行加 `version=`。只動記錄層，功能行為不變。
- 派工：implementation、`sizing: S`、worktree。`bat_whoami` `apiCreditWorker` 可用（剩餘估計 119.4471），判斷表成立 → API 額度 Worker，上限 USD 15.21（implementation × Opus 係數 1），`worker_question_timeout: 0`。
- 收單、合併後與 T1178 一起發 `0.8.5-pre.4`。

---

### D1089 2026-12-25 04:18 — T1179 收單 DONE：PLAN-067 第 5 次週清查

- 工單 commit `e6feb2f8`，只有工單、無產品變更；`session_ids` 已有（`4425f739`）；`--close-worker T1179 --delay-ms 10000` exit 0；收單快照略過。
- 結論：新問題 0。11 次安裝全部接回 holder；3 次關機＋1 次開機時間判斷都列出 agent 分頁；CI 24 run 0 失敗；`sk-ant-` / `batcap.` 0；T1142 兩項生效。
- **CT BUG-011：PASS**（分界前後 `ask-invalid-input` / `no-message` 都 0，`question-ask` 46 次全部成功）→ 轉 CT 塔台，請他們結案。
- **BUG-282：無資料**（本期沒有一鍵恢復），維持 FIXED，下次再看。**BUG-273**：第一次有本機停頓資料（Windows renderer 1.2 s / 2.8 s，主行程沒卡），補進 BUG 單，維持 OPEN。
- PLAN-067：`last_review_at` 2026-12-25T04:17:29、`last_review_workorder` T1179、加清查紀錄一列；〈下次清查加查〉`front=` 無資料、續留。提醒 `weekly-log-review` 下次 2027-01-01。
- 改善計畫：1 日誌降噪（helper 連線、縮圖、`[ct-read-cache]` 不變的行）與 4 啟動時記版本 → U-277；3 轉 CT；2 再觀察（主行程 handle 1,840、renderer 長時間執行）。

---

### D1088 2026-12-25 04:15 — U-276：A：T1178 模式 ① 合併進 main

- 五條判準：main 從 base 起只多 `_ct-workorders/**`、`validated_sha` = head `ee34e048`、`outOfScopeFiles` [] 且 `touchesCtWorkorders` false、`conflicts` []、`dirty` [] 且主 checkout 乾淨 → 模式 ①。
- 整合 worktree `ct-merge/T1178` 從 `00936ce9` 以 `--no-ff` 合併 → `6ed5bbd7`（parent1 `00936ce9` = base、parent2 `ee34e048`）；產品樹與 head 相同、不重跑驗收；main `--ff-only` → `6ed5bbd7`。
- 清理：整合 worktree detach、`worktree remove` T1178、`git branch -d ct/T1178 ct-merge/T1178`。未 push、未發版。

---

### D1086 2026-12-25 04:07 — CT 回覆 D1085 交接：4 個缺口全部接受並定案

- BMad-Guide 塔台回覆（BMad-Guide D1309～D1311，`_reply-2026-12-25-ct-bmad-spec-story-mapping.md` ACKNOWLEDGED）：一張執行工單可包多個 story，但每個 story 各跑一次 `bmad-build <spec-folder> <story-id>`、各自產出 `stories/<id>-*.md`，工單記錄涵蓋的 story id；自由描述路線只給不在 `stories.yaml` 的工作；CT 不往 SPEC.md／stories.yaml／story spec 加自己的欄位，既有的 `status`／`workorder` 屬舊資料、只當附註。
- 隨 CT 6.14.0 發佈（先 6.14.0-pre.1 驗收）；發佈後 BMad-Guide 通知專案B TextChat 塔台決定是否補記。
- BAT：T1178 現行讀取規則已符合，不需改；預期沒有 BAT 版號需求。交接檔改 ACKNOWLEDGED 並附回覆摘要。

---

### D1085 2026-12-25 04:03 — U-275：A：TextChat spec 進度對不上是 CT 規則缺口 → 交接 BMad-Guide 塔台

- **背景**：T0699 B-3 指出專案B TextChat 18 個故事只有 1 個有 `stories/` 檔、SPEC.md 多了 `status`／`workorder`。使用者問「這是 CT 塔台做的，是不是 CT 沒做好規範」。塔台只讀該專案的工單與 git 紀錄：TC-T0013 把 story 1、2 合成一張；`bmad-build` 走自由描述叫法，`spec-tc-t####-*.md` 照 TC-T0002 前例命名，沒有記 story 編號；SPEC.md 的兩個欄位是 CT Worker 加的。
- **判斷**：CT 規則有 4 個缺口：一 story 一工單只在 `work-order-template.md:465` 範例裡；`bmad.yaml:268-274` 兩種叫法並列，沒說何時用哪種；`:263` 進度檔二選一，沒要求記 story 編號；沒說能不能往方法論產出檔加欄位。
- **使用者選擇**：U-275：A。
- **處置**：寫交接檔 `_handover-2026-12-25-ct-bmad-spec-story-mapping.md`（SENT），並以跨 session 訊息通知 BMad-Guide 塔台。BAT T1178 照上游規則，不猜檔名對應；CT 定案後另開 BAT 單跟上；已完成工單要不要補記，由該專案塔台決定。

---

### D1084 2026-12-25 03:44 — BMad-Guide 交接：指揮塔「史詩」「工作流程」頁對 v6.12.4 spec 流程專案空白 → T1178

- **來源**：BMad-Guide 塔台跨 session 通知（BMad-Guide D1305），正式紀錄是 BMad-Guide repo 的 `_ct-workorders/_handover-2026-12-25-bat-panel-bmad-epic-workflow.md`。現象：專案B TextChat（manifest 6.12.4，spec 流程，沒有 `epics.md`／`sprint-status.yaml`）兩頁的標籤列計數有值，列表卻顯示空狀態。
- **決定**（塔台裁示，範圍內、可回頭）：開 **T1178**（bugfix、P1、L、worktree、訂閱 Worker；L 級不符合 API 額度 Worker 的判斷表）。範圍：查原因（檔案:行）；支援 v6.12.4 經典流程與 spec 流程；產出路徑改讀 `_bmad` 設定；空狀態依版本與流程顯示；計數與列表共用同一份結果。**v7.3.0 本單只做偵測與提示**，完整的 ticket 樹列表等 BMad-Guide T0699 對照表轉來後另開單，以免猜測 v7 的檔案結構。
- 派工 exit 0、`started: 2026-12-24T19:44:18.882Z`，分支 `ct/T1178`、base `0d35011b`。回覆寫在 `_reply-2026-12-25-bat-panel-bmad-epic-workflow.md`（ACKNOWLEDGED），收單後補上原因與實測結果。

---

### D1083 2026-12-22 15:28 — *archive：641 張已結單據移到冷區

- `archive_days: 2`；熱區 770 張中最終態且完成滿 2 天的 745 張，豁免 104 張：被未結單據引用（BUG-269 / 273 / 282 FIXED／OPEN、PLAN-015 / 051 / 060 IDEA、PLAN-067 IN_PROGRESS、狀態空白的 EXP-WFMINE-001）、起手式（Quick Recovery）、frontmatter `todo` 提到的（保留分支的 T0885 / T0886 / T1136 / T1137 等）；延後 BUG 0；PARTIAL 0；產品程式以檔名讀取 0。
- `git mv`：工單 485（含 CP-T0362）→ `_archive/workorders/`、BUG 131 → `_archive/bugs/`、PLAN 25 → `_archive/plans/`。熱區剩 T 89 / BUG 20 / PLAN 19 / EXP 1。
- 索引：`_bug-tracker.md`、`_backlog.md` 移除已歸檔單據的列、以剩下的檔重算統計（BUG Open 1 / Fixed 2 / Closed 17；PLAN IDEA 3 / IN_PROGRESS 1 / DONE 14 / DROPPED 1；`_backlog.md` 原本統計列 Done 38 / In Progress 1 與 frontmatter 不一致，一併改正）。PLAN-014 連到 T0152 / T0153 的舊連結本來就在冷區，未改。

---

### D1082 2026-12-22 15:11 — T1177 收單 DONE（安裝版 `0.8.5-pre.3` 全 PASS）→ BUG-287 CLOSED

- 工單 commit `3f245b1a`，只有工單、無產品變更；`session_ids` 已有；`--close-worker T1177 --delay-ms 10000` exit 0；收單快照略過。
- 兩次執行都 3 passed（無真模型 8.0 s；真模型 18.3 s，11 case 全 PASS）。BUG-287 主要證據：C1 / C2 新對話預設 = 帳號目錄第一個 `gpt-6-luna`、唯一選中、無提示；D 真模型 `gpt-6-luna` 回覆 OK、沒有 ChatGPT 帳號不支援錯誤；C4 不在目錄時提示一行。B2 Claude Opus 5.6 US$0.336。無殘留程序與暫存 userData。
- BUG-287 → CLOSED（`closed_reason` verified）；`_bug-tracker.md` 統計 Open 1 / Fixed 2 / Closed 147。

---

### D1081 2026-12-22 15:08 — A-62：完成；開 T1177 對安裝版自動化驗收

- 使用者回「A-62：完成」。塔台核對：`C:/Program Files/BetterAgentTerminal/resources/package.json` 與 helper 目錄上層 `package.json` 都是 `0.8.5-pre.3` → A-62 移除。
- 依 D1080 開 T1177（verification、不隔離、只 commit 工單）：main checkout 對安裝版跑 `e2e/t1175-acceptance-pre2-models.spec.ts`（T1176 已改斷言）兩次（無真模型／`BAT_E2E_REAL_MODEL=1`），`BAT_E2E_EXPECT_VERSION=0.8.5-pre.3`。訂閱 Worker（真模型與安裝版實測，不符合 API 額度 Worker 條件）。
- PASS（C1／C2／D 為主要證據）→ BUG-287 CLOSED；FAIL → 另開 BUG。

---

### D1080 2026-12-22 13:30 — `v0.8.5-pre.3` 發佈完成（BUG-287）；開 A-62

- pre-release run `50977699214`（`73a16d8c`）11 個 job 全綠；發佈 13:26；四個安裝檔與 pre.2 相同；`server-bundle-v0.8.5-pre.3` 已發。
- `gh release edit` 更版重點（修正 / 已知事項 / 歡迎協助測試，已確認不是自動產生的內容）→ `CHANGELOG.md`（`[0.8.5-pre.3]`，`[Unreleased]` 的測試修正一起移入）、`release-note.md`、`npm version 0.8.5-pre.3` `93d3a593`（掃描 0；README 不需更新）→ push → Pages run `50981290303` 綠、link-check 1870 / 0 錯、首頁 0.8.5-pre.3。NSIS 重裝驗收不需要。
- 開 A-62：請使用者安裝 `0.8.5-pre.2` → `pre.3`；回「A-62：完成」後，塔台派自動化驗收（T1175 spec 對安裝版、真模型），PASS 即 BUG-287 CLOSED（使用者偏好自動化，D1076）。

---

### D1079 2026-12-22 13:04 — T1176 收單 DONE → BUG-287 FIXED；直接合併進 main，發 `0.8.5-pre.3`

- 產品 `b9955010`（`ct/T1176`；含合併 `ct/T1175` spec 的 `4b6304fd`），13 檔、全在 `affects_files`；worktree-status ahead 3 / behind 2（main 只多塔台檔）、dirty 0、衝突 0；金鑰 grep 0；`session_ids` 已有；`--close-worker T1176 --delay-ms 10000 --worktree keep` exit 0；收單快照略過。
- 結果：面板新對話的模型改成「分頁 `model` → Settings → 帳號目錄（`models_cache.json` 第一個可見模型，主行程 `defaultModelForNewSession` 用 Codex manager 自己的 `getSupportedModels`）→ 內建 `gpt-6.3-astra`」；不在帳號清單時面板顯示提示、清單標出「✓ 已選」。CLI 分頁 / 派工 / 續接不變（source guard）。typecheck 0 / 0、test:unit 12,278 passed、vite build OK；T1175 spec 以本 worktree 打包版跑兩次都 3 passed，真模型 D：`gpt-6-luna` 回覆 OK（約 15k input），Claude Opus 5.6 US$0.187。接受的偏離：第一版「面板先讀清單」因 `claude:get-supported-models` 在 session 開始前路由到 Claude manager 而改成主行程決定（e2e 抓到）；候選：讓該 channel 接受 `agentPreset` 提示（未開單）。
- 依 U-274：A（D1078）直接合併：模式 ①，整合 worktree `ct-merge/T1176` 以 `--no-ff` 合併成 `5c4cac39`（parent1 是當時的 main `86bc888f`，parent2 是 `b9955010`；扣掉 `_ct-workorders/` 後產品樹相同）→ main 快轉；T1175 / T1176 的 worktree 與 `ct/T1175`、`ct/T1176`、`ct-merge/T1176` 已刪。
- BUG-287 → FIXED（等安裝版驗收）；發 `0.8.5-pre.3`。

---

### D1078 2026-12-22 12:47 — U-274：A → BUG-287 FIXING，T1176 修正（依帳號目錄選預設＋提示），之後發 `0.8.5-pre.3`

- 使用者回答「U-274：A」。T1176（bugfix，worktree，訂閱：`sizing: M`、需要實機真模型驗收，不適合 API 額度 Worker）：先 `git merge --no-ff ct/T1175` 帶進 spec；面板新對話的模型查找改成「分頁 `model` → Settings → 帳號目錄（`models_cache.json` 第一個可見模型，沿用現有 cache 解析）→ 內建 `gpt-6.3-astra`」；目前模型不在帳號清單時顯示提示（不自動換、不擋送出）；CLI 分頁 / 派工命令與 `resumeSession` 不變。T1175 spec 改斷言，真模型重跑 A～D 全 PASS。
- U-274：A 含「修好重跑後發 `0.8.5-pre.3`」→ T1176 收單 PASS 後由塔台合併（模式 ①）並發版，不再另問。

---

### D1077 2026-12-22 12:45 — T1175 收單：Claude 5.6 PASS、Codex 預設模型 FAIL → 開 BUG-287（high），A-61 以 T1175 結案；問 U-274 修法

- T1175 DONE（產品驗收結論 FAIL）：spec `72a13844`（`ct/T1175`，只有 `e2e/t1175-acceptance-pre2-models.spec.ts`）；worktree-status ahead 1 / behind 2（main 只多塔台檔）、範圍外 0、衝突 0、dirty 0；`--close-worker T1175 --delay-ms 10000 --worktree keep` exit 0；清理已確認（runtime / Terminal Server / 暫存目錄、只刪本次產生的 session 檔）；收單快照略過。
- 結果：A 安裝版 `0.8.5-pre.2` PASS；B1 Claude 模型清單 PASS、B2 Opus 5.6 真模型 PASS（US$0.3363、`modelUsage` 有 `claude-opus-5-6`）；C1 預設按鈕 `gpt-6.3-astra` PASS；C3 / C1b～C3b PASS；**C2 FAIL**（使用者 codex home 的帳號目錄 `models_cache.json` 只列 `gpt-6-luna`、`gpt-5.6-luna`，清單沒有目前模型）；**D FAIL**（`gpt-6.3-astra` → `not supported when using Codex with a ChatGPT account`，0 token）。
- 判斷：產品問題，T1174 依 codex 內建目錄選預設，實際可用模型依帳號而定。改之前的 `gpt-5.5` 也不在這個帳號的目錄 → pre.1 以前很可能也有同樣問題（未實測）。→ 開 BUG-287（high，`v0.8.5-pre.2` 已發佈）。
- A-61 結案：Claude 部分 PASS、Codex 部分 FAIL 由 BUG-287 追蹤，從 `user_actions` 移除（R-G003：不留過時未結）。
- spec 分支 `ct/T1175` 保留，修正單從它接手並依修法調整 C2 / D 斷言（塔台決定）。→ U-274 問修法與發版。

---

### D1076 2026-12-22 12:34 — 使用者「如果是說更新完成，請你安排自動化測試」→ T1175 自動化驗收取代 A-61 的手動實測

- 使用者澄清 12:33 的「A-61：完成」= 已更新安裝 `0.8.5-pre.2`（D1075 查到的證據相符），面板實測改由塔台安排自動化。
- 開 T1175（verification，worktree，訂閱：verification 不適合 API 額度 Worker）：新 spec `e2e/t1175-acceptance-pre2-models.spec.ts` 針對已安裝版本，A 版本、B Claude 面板 Opus 5.6 真模型一則、C Codex 面板預設 `gpt-6.3-astra` 與 `persistent`、D Codex 真對話（能沿用本機登入且不複製憑證才跑）。隔離 runtime，不碰使用者正在用的 BAT。
- A-61 保留到 T1175 收單：A～C PASS 即以 T1175 證據結案 A-61。

---

### D1075 2026-12-22 12:33 — 「A-61：完成」證據不足，A-61 保留

- 使用者回答「A-61：完成」。依 D1034 先查證據：✅ `C:\Program Files\BetterAgentTerminal\resources\package.json` 與 helper 都是 `0.8.5-pre.2`（debug log `debug-20261222-123228.log`，installer-quit 紀錄來源版本 0.8.5-pre.1、ended-ptys=0）；❌ 安裝後沒有 Claude 面板 session 檔用到 `claude-opus-5-6`（12:20 之後的 Claude session 檔只有本塔台與 CT 塔台的）、今天沒有任何 `~/.codex/sessions` 檔；回答時間距安裝約 1 分鐘。→ 只確認了安裝，面板實測沒有證據，A-61 保留，請使用者確認是否已實測（或照 A-61 做完再回）。
- 附帶：CT 塔台的 session 檔 `f385a368` 有 `"model":"claude-opus-5-6"`（不帶日期的 id），已轉 CT 當它待驗項目的證據。

---

### D1074 2026-12-22 12:27 — `v0.8.5-pre.2` 發佈完成；開 A-61；收工

- pre-release run `50968151922`（`cf69d5b9`）全綠：typecheck、unit tests、三平台 build、三個 server-bundle、release；發佈 12:22；四個安裝檔與 pre.1 相同；`server-bundle-v0.8.5-pre.2` 已發。
- `gh release edit` 更版重點（新增 / 更新 / 已知事項 / 歡迎協助測試，已確認不是自動產生的內容）→ `CHANGELOG.md`（`[0.8.5-pre.2]`＋`[Unreleased]` 記 `72ee286e`）、`release-note.md`、`npm version 0.8.5-pre.2` `9e463ee6`；README 沒有寫到這些版號與模型，不需更新；push 前掃描 0 命中 → push；Pages run `50971905965` 綠、link-check 1865 / 0 錯、首頁 0.8.5-pre.2。NSIS 重裝驗收不需要（沒改安裝程式路徑）。
- 開 A-61：裝 `0.8.5-pre.2` 後，Claude 面板選 Opus 5.6 送一則訊息；Codex 面板（Settings 留空）開新對話，確認 `gpt-6.3-astra`、回覆正常、推理等級有 `persistent`。
- 使用者「發佈完成後收工 push」→ 收尾清單；Session 172 快照封存到 `2026-Q4-d.md`（INDEX 190）。

---

### D1073 2026-12-22 12:02 — 塔台直接修 `api-credit-worker-dispatch.test.ts` 的 `CT_RUN_MODE` 繼承

- 使用者「順便修掉那個 CT_RUN_MODE 測試問題」（D1072 的候選）。只改測試一行（spawn env 那組 `describe` 的 `SAVED` 加 `'CT_RUN_MODE'`，沿用既有的存起 / 清掉 / 還原），屬於小而不涉邏輯的變動，塔台直接處理、不開工單。
- 驗證：`CT_RUN_MODE=print` 與一般兩種環境單跑都 30 / 30 PASS；`typecheck:electron` 0。產品 commit `72ee286e`（只改這個測試檔）。
- 不另外發版：只改測試，`0.8.5-pre.2` 的 CI 已經用 `cf69d5b9` 在跑；這個 commit 隨發版後的文件 commit 一起 push。

---

### D1072 2026-12-22 12:00 — T1174 收單 DONE（API 額度 Worker，USD 3.31）；開始發 `0.8.5-pre.2`

- 產品 `f6fc691b`（main，15 檔，全在 `affects_files`）；金鑰 grep 0；CLAUDE.md 99,956 字元；`session_ids` 已有；`apiCost` final、USD 3.3120148、44 輪、reason ok（上限 14.97）→ `api_cost_usd` 已寫；`--close-worker T1174 --delay-ms 10000` exit 0；收單快照略過。
- 結果：`BAT_DEFAULT_CODEX_MODEL` = `gpt-6.3-astra`（只影響 Codex 面板新對話，Settings 留空時分頁 / 派工命令逐字不變）；三語提示、兩份文件（codex 0.179 啟動畫面的 `id=startup/…` 子紀錄）、註解已更新。typecheck 0 / 0、vite build OK。
- 全套 test:unit 693 檔 PASS、1 檔 FAIL：`api-credit-worker-dispatch.test.ts` 在 `CT_RUN_MODE=print` 的 API Worker 分頁裡跑時繼承了這個 env（測試隔離問題，與本單無關；`env -u CT_RUN_MODE` 單跑 30 / 30 PASS；CI 沒有這個 env 不受影響）→ 低優先候選：該測試在 `beforeEach` 清掉 `CT_RUN_MODE`。
- 依 U-273：A 發 `0.8.5-pre.2`（T1172 / T1173 / T1174）；NSIS 重裝驗收不需要（沒改安裝程式路徑）；更版重點要有「歡迎協助測試」（有 codex 變更，D153）。

---

### D1071 2026-12-22 11:53 — U-271：A、U-272：A、U-273：A → T1173 合併；T1174（預設 Codex 模型＋文件）派 API 額度 Worker；之後發 `0.8.5-pre.2`

- U-271：A：模式 ①，整合 worktree `ct-merge/T1173` 以 `--no-ff` 合併成 `d080eb09`（parent1 是當時的 main `6f91cf54`，parent2 是 validated_sha `38d0cd64`；扣掉 `_ct-workorders/` 後產品樹完全相同），main 快轉；worktree 已移除，`ct/T1173`、`ct-merge/T1173` 已刪。
- U-272：A：`BAT_DEFAULT_CODEX_MODEL` 改成 `gpt-6.3-astra`。U-273：A：同一張 T1174 一併更新 `blocked-state.md`、`worker-launch-confirmation.md`（codex 0.179 信任畫面會送 `id=startup/…` 子紀錄，BAT 刻意忽略）與 `codex-bundled-path.ts` 註解。
- T1174 判斷為 API 額度 Worker：類型 implementation、`sizing: S`、不需要實機、沒有 Workflow；`bat_whoami` enabled、keyStored、剩餘 148.1218 ≥ 本單上限 14.97（implementation 14.97 × Opus 係數 1）。不隔離，直接在 main checkout 做（先 `npm ci`）。
- 發版後開 A-n，請使用者在 Codex 面板以 gpt-6.3-astra 實際對話一次（Worker 沒實測 API key / 方案限制）。

---

### D1070 2026-12-22 11:48 — T1173 收單 DONE：內嵌 codex 0.179.0、Codex 面板清單鏡像新目錄；問 U-271～U-273

- 產品 `38d0cd64`（`ct/T1173`，10 檔）；worktree-status ahead 1 / behind 2（main 只多塔台檔）、dirty 0、範圍外 0、衝突 0；金鑰 grep 0；`session_ids` 已有；`--close-worker T1173 --delay-ms 10000 --worktree keep` exit 0；收單快照略過。
- 結果：`@openai/codex-sdk` 升到 `^0.179.0`（`codex-cli 0.179.0`）。和 0.172 相比，唯一新增的模型是 `gpt-6.3-astra`（effort 多一個 `persistent`，已加進 `CODEX_EFFORT_LEVELS`）；面板內建清單改成鏡像 0.179 的 12 個可見項目，舊項目保留。升版守門全部 PASS：e2e t0592（2 passed）、t0621（1 passed）、daemon `config_exclusion`、`--no-daemon`、OSC 7501、`check_for_update_on_startup`、`projects=`、SDK API 只有相加。新發現：0.175 起 `-c` 只接受凍結的 legacy 鍵清單，BAT 用到的鍵都還在清單內（實跑確認）。typecheck 0 / 0、test:unit 12,255 passed、test:legacy 472 passed、vite build OK。
- 更正 Worker 回報：CLAUDE.md 是 99,945 字元（塔台以 UTF-8 字元數實量，基底與 T1173 都是），沒有超過 100k，不用精簡。
- 後續（Worker 建議）：①（U-272）`BAT_DEFAULT_CODEX_MODEL` 要不要從 gpt-5.5 換掉；② `blocked-state.md`、`worker-launch-confirmation.md` 說「信任畫面不送 OSC」在 0.179 已不成立，另外 `electron/codex-bundled-path.ts:6` 的註解可補 0.179（U-273）；③ 觀察（未開單）：上游已標 `-c` 為 deprecated，之後每次 codex 升版都核對 `legacy_fields.rs`；④ 候選（要決策，未開單）：用 codex 的 `startup/trust` OSC 子紀錄偵測信任畫面。

---

### D1069 2026-12-22 11:36 — U-270：A → T1172 直接合併進 main、刪分支與 worktree、派 T1173

- 使用者回答「U-270：A」。模式 ①：整合 worktree `ct-merge/T1172` 以 `--no-ff` 合併成 `9813b588`（parent1 是當時的 main `25fb70f8`，parent2 是 validated_sha `40f2b6aa`；扣掉 `_ct-workorders/` 後的產品樹和 `40f2b6aa` 完全相同，main 從 base 之後只多了塔台檔），main 快轉到 `9813b588`。
- 整合 worktree 改回 detached；`.bat-worktrees/…/T1172` 已移除；`ct/T1172`、`ct-merge/T1172` 已刪。尚未 push。
- 依 D1067 第 3 點，T1173 從新的 main 派工。

---

### D1068 2026-12-22 11:27 — T1172 收單 DONE：Claude 5.6、內嵌 CLI 2.1.354 / SDK 0.3.354；價格轉 CT；U-270 合併

- 產品 `40f2b6aa`（`ct/T1172`，17 檔）；worktree-status ahead 1 / behind 3（main 只多塔台檔）、dirty 0、範圍外 0、衝突 0；金鑰 grep 0；`session_ids` 已有；`--close-worker T1172 --delay-ms 10000 --worktree keep` exit 0；收單快照略過。
- 結果：`claude-opus-5-6` / `claude-sonnet-5-6` 加進 `BAT_BUILTIN_MODELS`、`MODEL_LIMITS`（1M / 128K）、計價（與 5.5 同價，cache read 0.05x，官方 Pricing 頁 2026-12-22）；新 CLI 的 `default` / `opus` → opus-5-6、`sonnet` → sonnet-5-6；api-prep `DEFAULT_STRONG_MODEL` 改 sonnet-5-6；typecheck 0 / 0、test:unit 12,245 passed、test:legacy 472 passed、vite build OK、`claude-send-during-turn` 通過。
- 接受的偏離：`HEALTHY_MIN`（2.1.280）與 system claude 警告文字不改（沒有 5.6 最低 CLI 版本的官方來源）；11 個只拿 5.5 當範例 id 的測試沒改。
- 已把價格轉給 CT 塔台（CT T0693 會自己查，兩邊再比對）。→ U-270 問合併方式。
- 比對結果（CT T0693 DONE，CT D1287）：opus-5-6、sonnet-5-6 五個價格欄位和 BAT 逐欄一致；CT 另外給的 fable-5-2（8 / 40，cache read 0.025x）、haiku-5-5 超過 100K 的分段價（0.50 / 2.50），BAT `model-pricing.ts` / `_bat-batches.mjs` 原本就有，也一致。CT 結論：係數「sonnet → 0.5」對 5.6 仍成立、預算表不必重算，CT 會出 6.12.1 PATCH（只更新 `pricing.json`），發布時間由使用者決定。BAT 不用再做什麼。

---

### D1067 2026-12-22 11:20 — Claude 5.6 與 Codex 新模型：T1172 / T1173，CT 補計價

- **背景**：使用者「claude 已推出 opus 5.6 與 sonnet 5.6，請根據需要更新 BAT 支援（含內嵌版本），若 CT 也須配合改則通知對方塔台配合」，之後補「codex 也有新模型」。
- **塔台查證**：`package.json` claude-code `^2.1.331` / agent-sdk `^0.3.331`，npm 最新 `2.1.354` / `0.3.354`（主 checkout node_modules 停在 `.316`）；`@openai/codex-sdk` `^0.172.0`，npm 最新 `0.179.0`。BAT 23 個檔寫死 5.5 系列 id；codex 靜態模型清單在 `electron/codex-agent-manager.ts`。CT：`ct-insights/scripts/pricing.json` 只有 5.5 系列計價（`*insights sessions` 會缺 5.6 價格）；CT 沒有寫死 codex 模型。
- **決定**：
  1. T1172（Claude，worktree，訂閱）：升內嵌 CLI / SDK、`BAT_BUILTIN_MODELS`、`MODEL_LIMITS`、計價、bat-batch / api-prep；5.5 項目保留；數值只採官方來源，計價查不到先問塔台。
  2. T1173（Codex，worktree，訂閱）：升內嵌 codex、面板模型清單 / effort、錯誤提示；`BAT_DEFAULT_CODEX_MODEL` 不改，Worker 寫建議，收單後問使用者。
  3. 兩單同改 `package.json` / lock / CLAUDE.md → 依序：T1172 合進 main 後才派 T1173（避免 lock 衝突與合併模式 ③）。
  4. 不派 API 額度 Worker：`sizing: M`，且離帳單日超過 3 天（判斷表第 3、5 條不成立）。
  5. 通知 CT 塔台補 `pricing.json` 的 5.6；確定價格由 T1172〈給 CT 塔台〉轉交。

---

### D1066 2026-12-21 15:29 — U-269：A → 刪除 `ct/T1171`、`ct-merge/T1171`

- 使用者回答「U-269：A」。`git branch -d ct/T1171 ct-merge/T1171` 成功（`8fea7ce9` / `167b51e5`，皆已在 main）。整合 worktree 保留（detached）。

---

### D1065 2026-12-21 15:22 — A-60 完成：BUG-286 CLOSED

- 使用者回答「A-60：完成」。塔台查證：`C:\Program Files\BetterAgentTerminal\resources\package.json` 版本 `0.8.5-pre.1`；`debug-20261221-152034.log` 有兩次 `[open-in-editor] spawned C:\Program Files\Microsoft VS Code Insiders\Code - Insiders.exe`（07:20:47Z / 07:20:55Z），沒有 `Failed to open`。
- 塔台裁定：BUG-286 → CLOSED（`closed_reason: verified`）；`_bug-tracker.md` 同步；問 U-269 刪除已合併分支 `ct/T1171`、`ct-merge/T1171`。

---

### D1064 2026-12-21 15:16 — `v0.8.5-pre.1` 已發佈

- **CI**：pre-release run `50746645856`（`main` `e761a7dc`，含 T1171 合併 `167b51e5`）全綠；GitHub Release `v0.8.5-pre.1` prerelease，2026-12-21T07:13:37Z（15:13 台灣），4 個安裝檔；`server-bundle-v0.8.5-pre.1` 同時發佈。
- **更版重點**：`_ct-workorders/_release-notes-v0.8.5-pre.1.md` → `gh release edit --notes-file`，已確認非自動內容；CHANGELOG `[0.8.5-pre.1] — 2026-12-21`、release-note、`npm version 0.8.5-pre.1`（`8fae1aa5`）；README 無需更新（BUG-286 修正不涉及功能描述、安裝或 CT 整合）；本版無 codex 相關變更（不寫〈歡迎協助測試〉）。
- **push**：去識別＋金鑰掃描 0 命中（前一次 push 的 2 命中是 T1171 回報區列出的樣式名稱，已知誤判）→ push `e761a7dc..8fae1aa5`。
- **網站**：Pages run `50749649523` build / link-check（1859 / 0 錯）/ deploy 全綠，首頁 0.8.5-pre.1。NSIS 重裝驗收不需要（未改安裝程式路徑）。
- 開 A-60：使用者裝 `0.8.5-pre.1` 後實機驗收 BUG-286，通過 → CLOSED。

---

### D1063 2026-12-21 14:55 — U-268：A → 發 `0.8.5-pre.1`（新預覽版號線）

- 使用者回答「U-268：A」：合併後發 `0.8.5-pre.1`，讓使用者在 BAT 實機驗收 BUG-286。`v0.8.4` 正式版之後的預覽版線改為 `0.8.5-pre.N`（`-pre.N` 最多到 9）。
- 流程：push 前掃描 → push `main` → `gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.5-pre.1` → CI 綠後 `gh release edit` 更版重點 → CHANGELOG / release-note（README 視需要）→ push → Pages。本版只有 BUG-286，沒有 codex 相關變更；未改安裝程式路徑 → NSIS 不需要。

---

### D1062 2026-12-21 14:55 — U-267：A → T1171 直接合併進 main

- 使用者回答「U-267：A」。塔台直接合併判準五條成立（main 只在 `_ct-workorders/` 前進、validated = head `8fea7ce9`、範圍外 0 且未碰工單、衝突 0、dirty 0 且主 checkout 無重疊髒檔）。
- 整合 worktree `ct-merge/T1171`（自 base_main_sha `531609a5`）`--no-ff` 合併 → `167b51e5`；parent1 `531609a5`、parent2 `8fea7ce9`；產品樹 = `ct/T1171`；`main` `--ff-only` → `167b51e5`；整合 worktree detach、T1171 worktree remove（無 `--force`）。分支 `ct/T1171`、`ct-merge/T1171` 保留到使用者同意刪除。

---

### D1061 2026-12-21 14:51 — T1171 收單 FIXED（BUG-286 修正）

- T1171 FIXED：產品 `8fea7ce9`（`ct/T1171`，base `13100b5b`，validated = head）：新 `electron/open-in-editor.ts`（`spawn` `detached`＋`stdio: ignore`＋`unref()`、等 spawn／error 最多 5 秒、不殺程序；Windows 留空在 PATH 找、`.cmd`／`.bat` 換成同目錄 GUI 主程式、不經 shell）、`main.ts` 只接線、Sidebar 失敗都提示、設定說明依平台、三語系；測試 20 項。typecheck 0 / 0、test:unit 694 檔 12,241 passed、vite build OK。實機（VS Code Insiders，不經 BAT UI）：留空／`.cmd`／`.exe` × ASCII／`@`中文 6 組，30 秒視窗都在；穩定版 VS Code 與 macOS / Linux 未實測（單元測試涵蓋）。
- 塔台核對：worktree-status ahead 1 / behind 3（main 只多塔台檔）、changedFiles 8 全在 `affects_files`、範圍外 0、衝突 0、dirty 0；新增 529 行去識別＋金鑰掃描 0 命中。`--close-worker T1171 --delay-ms 10000 --worktree keep` exit 0。
- 偏離接受：工單寫的 `windowsHide: true` 實作沒帶——實測 `detached`＋`windowsHide` 讓 VS Code 視窗隱藏（E0：程序 10 個、可見視窗 0）；GUI 主程式沒有主控台要藏，拿掉合理，測試與 source guard 已改成擋 `windowsHide: true`。
- 塔台裁定：BUG-286 → FIXED；合併問 U-267（推薦模式 ① 直接合併）、發版問 U-268（推薦 `0.8.5-pre.1`，讓使用者在 BAT 實機驗收）。

---

### D1060 2026-12-21 14:38 — U-266：A（日誌維持記完整資料夾路徑）

- 使用者回答「U-266：A」：「以 VS Code 開啟」失敗時 BAT 日誌照舊記完整資料夾與執行檔路徑（本機日誌、方便查問題），T1171 另補 `code`／`signal`。

---

### D1059 2026-12-21 14:38 — U-265：A → 修正工單 T1171（全部修）

- 使用者回答「U-265：A」：改 `spawn` `detached`＋`unref`、不再用會殺程序的逾時；Windows 預設 `code`／`.cmd` 解析成 GUI 主程式（不經 shell）；`EXEC_ERROR` 也提示；設定說明與三語系更正；補測試與對照實驗。
- 塔台裁定：T1171 bugfix `isolation: worktree`；CLAUDE.md「timeout 必設」改以「等 spawn／error 事件最多 5 秒、不殺程序」落實；任務含實機啟動 VS Code → 不符 API 判斷表（不需要實機），訂閱派工；BUG-286 → FIXING。

---

### D1058 2026-12-21 14:36 — T1170 收單 DONE：BUG-286 原因是 10 秒 execFile 逾時

- T1170 DONE（`5401ef9c`，只改工單檔，掃描 0）：`shell:open-in-editor`（`electron/main.ts:4066-4085`）以 `execFile(exe, ['--new-window', folder], { timeout: 10000, windowsHide: true })` 啟動 VS Code 並等程序結束；使用者設定 `Code - Insiders.exe`（GUI），當下沒有 Insiders 在跑 → 它成為主程序，10 s 被 SIGTERM。日誌兩次 10.0 s；實驗 A／B 重現、D（已開著）成功、E 排除 `ELECTRON_RUN_AS_NODE`；與 `@`／中文路徑無關。
- 連帶：Windows 預設 `code`／`code-insiders` → ENOENT；填 `bin\code.cmd`（Settings placeholder）→ Node 24 同步 EINVAL、無提示無日誌（推論）。
- 塔台裁定：BUG-286 維持 OPEN（原因確定）；修正範圍問 U-265（推薦 A 全部）、日誌是否記完整路徑問 U-266（推薦 A 維持）。給使用者的暫時繞過：先開著 VS Code Insiders 再從 BAT 開。

---

### D1057 2026-12-21 14:30 — U-264：A → BUG-286＋調查工單 T1170

- 使用者回答「U-264：A」：現在開 BUG＋調查工單。
- 塔台裁定：BUG-286（OPEN，medium）；T1170 research（只讀日誌與程式、可自行以 VS Code 做對照實驗，不改程式、不碰使用者的 BAT），訂閱派工（research 不適合 API 額度 Worker）。回報區用代稱「專案C」（D176）。

---

### D1056 2026-12-21 14:30 — U-263：C（其他資料夾沒試過）

- 使用者回答「U-263：C」：從 BAT 用 VS Code 開其他資料夾是否也會閃退，沒試過。→ T1170 Q4 需要時由 Worker 問塔台、轉給使用者試。

---

### D1055 2026-12-21 13:52 — CT 6.12.0 正式版發布 → README 對照表、PLAN-079 DONE

- CT 塔台通知（CT D1284，PLAN-034 DONE）：CT 6.12.0 正式版 2026-12-21 13:46（`ct-v6.12.0`，Latest）；BAT 需求寫「0.8.4-pre.6 以上（含正式版 0.8.4）」；條文已補 P4（軟上限、覆寫不低於 USD 1、BAT 派工不檢查剩餘、auth-token 只看會進分頁的 BAT 自身環境）。
- 塔台直接處理（文件小改）：README「版本對照」API 額度 Worker 列 CT 欄拿掉「預覽中，尚未發布」，維持 `>= v6.12.0`；BAT 欄 `>= 0.8.4-pre.6` 依慣例不改。
- PLAN-079 DONE：W1～W3（T1165～T1167）、W4（CT 6.12.0）、W5（CT P4 全 PASS＋T1168）全部完成；BAT `v0.8.4` 正式版（D1054）。

---

### D1054 2026-12-21 13:48 — `v0.8.4` 正式版已發佈

- **整合測試**：`tests.yml` run `50733747206`（`main` `2d233193`）success（13:22）→ annotated tag `v0.8.4` = `2d233193`。
- **CI**：release run `50734730636` 全綠（prepare、typecheck、tests、server-bundle ×3＋manifest、三平台 build、release；choco skipped）。
- **Release**：`v0.8.4` 非 prerelease、GitHub Latest（2026-12-21T05:46:02Z = 13:46 台灣），4 個安裝檔（`.exe` / win `.zip` / `.dmg` / `.AppImage`）；`server-bundle-v0.8.4` 同時發佈。
- **更版重點**：T1169 草稿 `_ct-workorders/_release-notes-v0.8.4.md` → `gh release edit --notes-file`，已確認不是自動內容；CHANGELOG `[0.8.4] — 2026-12-21` 與 `publishedAt` 日期一致；release-note、`npm version 0.8.4`（`5ac673ee`）；README 無需更新。
- **push**：去識別＋金鑰掃描 278 行，2 個命中都是 T1169 回報區列出的樣式名稱（已知誤判）→ push `2d233193..49526bd9`。
- **網站**：Pages run `50737821758` build / link-check（1855 / 0 錯）/ deploy 全綠，首頁下載區 0.8.4。
- **NSIS**：重裝驗收不需要（未改安裝程式路徑，D1053），直接以 `.exe` 安裝即可。
- **通知**：已以跨 session 訊息告知 CT 塔台（`BMad-Guide · Tower`）；PLAN-079 等 CT 6.12.0 正式版後改 README 對照表再結案。

---

### D1053 2026-12-21 13:15 — 整合測試通過就發 `v0.8.4` 正式版

- 使用者原文：「若整合測試無誤 BAT 發 v0.8.4 正式版」。
- 現況：`main` `2d233193` 的產品程式與 `v0.8.4-pre.6` 相同（之後只有 CHANGELOG / README / release-note 與塔台檔），`pre.6` release run `50717938872` typecheck / tests / 三平台 build 全綠。安裝路徑（`build/installer.nsh`、`installer-quit-request.ts`、`upgrade-interruption.ts`、`pty-holder.*`、`session-end-record.ts`、`win-stdio-inherit.ts`）自 `v0.8.3` 沒改（`package.json` 只多 helper 檔名）→ 不重跑 W6、不需 NSIS 完整重裝驗收（D331 / D930 判準）。
- 塔台裁定流程：push 前去識別＋金鑰掃描（222 行 0 命中）→ push `main` `2d233193` → 整合測試 = `tests.yml`（unit＋legacy）於 `main` run `50733747206`，通過才在 `2d233193` 打 `v0.8.4` tag 觸發 `release.yml`（其內 typecheck / tests 關卡再跑一次）→ 同時派文件工單 T1169（更版重點草稿、CHANGELOG `[0.8.4]`、release-note、README、`npm version 0.8.4`、`api-credit-mode.md` 已知限制補 P4 實測）→ CI 綠後 `gh release edit --notes-file`、確認非自動內容 → 文件 commit / push → Pages → 通知 CT。tests 失敗 → 不打 tag、回報使用者。
- T1169 依 CT 判斷表派 API 額度 Worker（docs、非互動、無 Workflow；剩 USD 156.8072）；塔台個別覆寫 `api_max_budget_usd` 8（P90 3.92 的兩倍，本單要讀 6 個預覽版的 CHANGELOG，避免軟上限中斷拖慢發版）。

---

### D1052 2026-12-21 13:06 — T1168（W5 BAT 端驗收）收單 DONE，B-1～B-10 全 PASS

- CT P4 全部 PASS（CT D1277，開關保持開，CT U-94：A）；T1168 13:01 派工（訂閱，verification 不適合 API）、13:05 DONE，commit `4b6e00b7` 只改工單檔，`session_ids` 已有；`--close-worker T1168 --delay-ms 10000` exit 0；收單快照略過。
- 結論：B-1～B-10 全 PASS、無 FAIL、不開 BUG。帳本 4 筆（T0681 0.6537／T0684 0.2794／T0685 0.8144／T0688 0.7653）= 各 `apiCost.usd`，剩餘 160 − 3.1928 = 156.8072 與 CT 讀到的 whoami 一致；`disabled` 拒絕不建分頁與 worktree；`budget-reached` 代送完整 ID；worktree 讀 `$CT_HOME`；金鑰樣式命中 0。
- B-10（P4-6 BAT 端）：auth-token 相關單元測試 100／100＋helper 35／35 PASS；`creditSpawnRefusal`（`electron/pty-manager.ts:2170-2175`）檢查 host env 與該分頁實際的 `customEnv`。工作區／全域環境變數只由 renderer 併進「+」開的分頁與 ⏻ 重建（會被檢查並拒絕）；helper 派的 `--credit api` Worker 拿不到它們，所以只在那裡設 `ANTHROPIC_AUTH_TOKEN` 不會觸發 exit 14，也不會進 Worker 分頁 → 不是漏判。
- 未驗（已知）：B-2「等 final 才關」延後路徑本輪未觸發（單元測試佐證）；P4-5 `credit-exhausted` 與 P4-6 真 BAT 端對端未跑。
- 塔台裁定：PLAN-079 W5 完成；PLAN-079 維持 IN_PROGRESS，等 CT 6.12.0 正式版（W4，CT P3 定稿）後更新 README 對照表再 DONE。B-10 結論轉 CT。

---

### D1051 2026-12-21 11:39 — CT P4 開始，開 W5 T1168

- CT 塔台（CT D1256）：載入 6.12.0-pre.2、使用者已開開關，11:37 `apiCreditWorker` = enabled true、remainingUsdEstimate 159.32；依序 P4-1（docs 小單 API 派工 `--max-budget-usd 3.92`）、P4-2（`apiCost.final` 與 close 時機）、P4-3（關開關 → exit 14 `disabled`）、P4-4（預算 0.05 → `budget-reached` 代送）、P4-7（worktree＋credit），P4-5／6／8 選做；超出條文或超支 → 先請使用者關開關。
- 塔台裁定（範圍內）：W5 不另花額度、不重跑情境，改成 BAT 端唯讀查證單 T1168（B-1～B-8：派工、apiCost 生命週期與 close 延後、帳本與 whoami 扣減、`disabled`、`budget-reached` 代送、worktree 讀 `$CT_HOME`、金鑰檢查、選做情境）。等 CT 通知 P4 跑完再派，避免 Worker 空等。

---

### D1050 2026-12-21 11:32 — A-59 完成

- CT 塔台轉述使用者已填預算 200 與帳單日（CT D1252～D1255）。塔台以 `bat_whoami` 查證：`apiCreditWorker` = `{ supported: true, version: 1, enabled: false, keyStored: true, remainingUsdEstimate: 160, budgetUsd: 200, periodEndsAt: "2027-01-05T00:00:00+08:00", estimate: true }`；160 = 200 ×（1 − 20%）− 0，與 W3 公式相符。A-59 三項都成立 → 移除。
- D1049 的 `null` 是當時設定尚未存入（現在讀得到），不是存檔問題，不開 BUG。
- 下一步：CT P4 在下一個 CT 塔台 session 跑（新 session 才載入 6.12.0-pre.2），第一步請使用者打開開關、以 `enabled: true` 確認後通知 BAT 開 W5；CT P4-1～4、P4-7 必做，P4-5／6／8 選做。

---

### D1049 2026-12-21 11:29 — A-59「完成」但預算未存，保留

- 查證：`bat-terminal.mjs --version` = `v0.8.4-pre.6`；`bat_whoami.apiCreditWorker` = `{ supported: true, version: 1, enabled: false, keyStored: true, remainingUsdEstimate: null, budgetUsd: null, periodEndsAt: null, estimate: true }`。主行程讀 `<userData>/settings.json`（`readPersistedSettingsSync` → `normalizeApiCreditWorkerSettings`，鍵 `apiCreditWorkerBudgetUsd` / `apiCreditWorkerBillingDay`），檔中沒有任何 `apiCreditWorker*` 鍵，最後修改 2026-12-20 13:18（今天沒寫入）。
- 判斷：預算與帳單日沒有存進去（使用者沒填完／沒離開欄位，或 Settings 存檔有問題）。A-59 保留，不另開 U-n；請使用者重開 Settings 看「API 額度 Worker」區塊的值：畫面有值但 whoami 仍 null → 開 BUG。

---

### D1048 2026-12-21 11:23 — `v0.8.4-pre.6` 發佈完成

- CI run `50717938872` 全綠（typecheck、tests、server-bundle ×3、三平台 build、release）；release `v0.8.4-pre.6` 建立於 11:20（prerelease，4 個 asset）。`gh release edit --notes-file`（已確認不是自動內容）。
- `release-note.md` 最上方插入同內容、`CHANGELOG.md` `[0.8.4-pre.6] — 2026-12-21`、`README.md`（協作章節整合點表「BAT 下一個預覽版」→ `0.8.4-pre.6` 起、版本對照加 API 額度 Worker 一列，CT `>= v6.12.0` 預覽中）→ `4061a6ad`；掃描 0 → push；Pages run `50720611264` build / link-check / deploy 綠（1848 成功、0 錯誤）；首頁下載區 `0.8.4-pre.6`。NSIS 重裝驗收不需要（未改安裝程式路徑）。
- 通知 CT 塔台 BAT 版號 `0.8.4-pre.6`。W5 真 key 驗收與 CT P4 一起做，等 CT 6.12.0 裝到使用者層；先開 A-59（安裝、Console 查額度與帳單日、Settings 填預算，開關維持停用）。

---

### D1047 2026-12-21 10:58 — U-262：A，T1167 合併，發 `0.8.4-pre.6`

- 使用者選 U-262：A（推薦，含 push 與發版授權）。
- 模式 ① 直接合併（五條判準成立）：`ct-merge/T1167` 自 `0c9ea863` 開出，`--no-ff` → `b896da41`；parent1 `0c9ea863`、parent2 `606c6ef9`（= validated_sha）；產品樹 = head；`main` ff → `b896da41`；整合 worktree detach；T1167 worktree remove；`git branch -d ct/T1167 ct-merge/T1167`。
- push 前掃描（`.private/` 對照表樣式 9 組＋金鑰樣式，對 `origin/main..main` 的新增行與 commit 訊息，39 個 commit）：全 0。
- 版號 `0.8.4-pre.6`（`0.8.4` 線，上一版 pre.5，遠端 tag 確認；`-pre.N` 上限 9）。內容：PLAN-079 W1～W3（T1165 / T1166 / T1167）。NSIS 重裝驗收不需要（未改安裝程式路徑）。

---

### D1045 2026-12-21 10:32 — U-261：A，T1166 合併、派 W3 T1167

- 使用者選 U-261：A（推薦）。
- 模式 ① 直接合併（五條判準成立：main 只在 `_ct-workorders/**` 前進、`validated_sha` = head `d2719151`、範圍外 0（塔台補 `electron/remote/__tests__/**` 後，D1044）、衝突 0、dirty 0）：`ct-merge/T1166` 自 `3b26c266` 開出，`--no-ff` → `c6d3208f`；parent1 `3b26c266`、parent2 `d2719151`；產品樹 = head（不重跑驗收）；`main` ff → `c6d3208f`；整合 worktree detach；T1166 worktree remove；`git branch -d ct/T1166 ct-merge/T1166`。
- 開 W3 T1167（implementation，worktree，相依 T1166）：契約 C-1 `bat_whoami.apiCreditWorker`（只給已宣告塔台；headless `supported: false`；`remainingUsdEstimate` = 預算 ×（1 − 安全邊際）− 本期已用）、C-3 `disabled`（檢查順序 not-ct-exec → not-claude → remote → disabled → no-key / auth-token）、C-5 ② 修正（追記 #3）、帳本（worker / panel / batch 來源，只存數字）、Settings 區塊（開關預設停用、預算、帳單日、安全邊際、Console 校正）、README 協作章節加一列。對照 CT 6.12.0-pre.2 條文。

---

### D1044 2026-12-21 10:16 — T1166（PLAN-079 W2）收單 DONE

- 核對：DONE；產品 `d2719151`（`ct/T1166`，31 檔：新 `scripts/bat-p-worker.mjs`、`credit-mode.ts`、`terminal-command-handlers.ts`、`pty-manager.ts`、`terminal-query-handlers.ts`、`close-worker.ts`、`helper-capability.ts`、`main.ts`、`headless-entry.ts`、helper 清單兩處、docs 3、CLAUDE.md 99,974 字元、測試）。驗證（`validated_sha` = head）：typecheck 0 / 0、vite build、`test:unit` 12,154 通過、`test:legacy` 472、`verify:helpers` OK（10 個 helper）、金鑰 grep 0。`--worktree-status`：ahead 1、behind 4（main 只多 `_ct-workorders/`）、dirty 0、衝突 0。
- 範圍外 4 個檔（`electron/remote/__tests__/` 的 channel 清單測試：headless-parity、helper-capability、helper-capability-restricted、proxied-channels-binding）只加新 channel 名稱，屬新增 helper channel 的必然改動 → 塔台補進 T1166 `affects_files`（`electron/remote/__tests__/**`），重查範圍外 0。
- Q-3 實測（8 次 `-p`，約 USD 0.09 本機估算）：① `CT_RUN_MODE` 到 Bash ✅ ② AskUserQuestion 在 `-p` 本來就不提供（有無 `--permission-prompts none` 都是「No such tool」），依裁示仍加，ct-exec 正常流程未被擋 ③ `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=15000` 沒收掉 40 s 背景工作，背景完成後多一個 `result`（包裝程式取最後花費、turns 加總）④ 工單終態不代送（單元測試）⑤ pre.1 ct-exec（暫存 repo 改名 `ct-exec-pre1` 才蓋過使用者層同名 skill）：yolo → BLOCKED＋`--submit`；ask 研究單 → BLOCKED、不帶 `--submit`。
- Worker 自報：一次測試 usage 時在使用者 BAT 的 `bat-scripts.log` 追加 1 行（`bat-p-worker exit code 2 usage`），無害、不處理；實驗 session JSONL 留在使用者層 `projects/`（只有假工單）。
- 契約層發現：工單找不到／同號多張時，包裝程式（C-5 ②）與 CT print ⑤ 都會送「需要協助」→ 重複兩則（無害）。轉 CT 塔台協調，目前不改。
- `--close-worker T1166 --worktree keep` exit 0。下一步 → U-261。

---

### D1043 2026-12-21 09:44 — U-260：A，派 W2 T1166

- 使用者選 U-260：A（推薦）。`git branch -d ct/T1165 ct-merge/T1165` 成功。
- 開 W2 T1166（implementation，worktree，相依 T1165）：包裝程式 `scripts/bat-p-worker.mjs`（init `apiKeySource` 檢查、易讀進度、結束後依 C-5 讀 `$CT_HOME` 工單、只在 PENDING／IN_PROGRESS／讀不到時代送「需要協助」＋原因代號）、新 helper channel 回報 `apiCost`（C-6 ①，`final`）、`--close-worker` 在 `final: true` 前延後（C-6 ②，上限 30 分鐘或 PTY 結束）、CT Q-3 實測（AskUserQuestion／`--permission-prompts none`、`CT_RUN_MODE` 到 Bash、讀 `$CT_HOME`）。仍不宣告支援（W3）。
- CT 回訊：追記 #2 收到、契約定稿；CT 6.12.0-pre.2 開成 CT T0679（CT D1244，`44784b8`），等 pre.1 T0678 完成後派；pre.1 / pre.2 打包後會附 CT 條文位置通知 BAT。BAT 於 W2 / W3 出版時通知 CT。

---

### D1042 2026-12-21 09:42 — U-259：B，T1165 合併進 main

- 使用者選 U-259：B（只合併，W2 暫不派）。
- 模式 ① 直接合併（五條判準全成立：main 只在 `_ct-workorders/**` 前進、`validated_sha` = head `defe2bba`、範圍外 0 且不碰工單、衝突 0、dirty 0 且主 checkout 無重疊髒檔）。整合 worktree `ct-merge/T1165` 自 `base_main_sha` `8301391b` 開出，`--no-ff` 合併 → `398dd626`；SHA 比對：parent1 `8301391b`、parent2 `defe2bba`；`git diff --name-only defe2bba 398dd626` 除 `_ct-workorders/` 外為空（產品樹 = head，不重跑驗收）；`main` `--ff-only` → `398dd626`。整合 worktree `switch --detach`；`.bat-worktrees/…/T1165` `worktree remove`（無 `--force`）成功。分支 `ct/T1165`、`ct-merge/T1165` 保留待使用者同意刪除。
- CT 正式答覆在 U-259 提出後才到（D1041），B 的「等 CT 正式答覆」條件已成立，但使用者選 B 而非 A，所以不自動派 W2，另開 U-260 問時機與分支。

---

### D1041 2026-12-21 09:41 — 接受 CT 對 PLAN-079 契約的修改

- CT 正式答覆：BMad-Guide `_ct-workorders/_reply-2026-12-21-api-credit-worker.md`（ACKNOWLEDGED，`fee7e45`，CT D1238～D1243）。原則接受；CT 排 6.12.0（CT PLAN-034：pre.1 T0678 ct-exec `CT_RUN_MODE=print`＋`*insights` 納入 worktree，已派；pre.2 塔台端，等 BAT 確認 C-5／C-6）。
- 要 BAT 改的 5 處，塔台全部接受（範圍內、都是讓 CT 收單不誤判的修正）：C-5 ① 隔離派工讀 `$CT_HOME/_ct-workorders/`（worktree 那份是唯讀複本）② 只在 `status` 為 PENDING／IN_PROGRESS 或找不到／讀不到工單時代送（避免「完成」後最後一 turn 超預算 exit 1 又送「需要協助」）③ `--source` 用完整工單 ID、原因放 `apiCost.reason`；C-6 ① `apiCost.final` ② 包裝程式結束前 API Worker 分頁的 `--close-worker` 視為忙碌（避免記帳前被回收）。另：C-1 `budgetUsd` 未設回 `null`、`version == 1`。
- CT 端使用者裁示（記錄）：CT 設定鍵 `api_credit_worker: auto|ask|off` 預設 auto（BAT 開關是唯一要打開的地方）；API Worker 中途用完額度／預算／輪數時由 CT 塔台自動改派訂閱一次（BAT 仍不退回）；模型跟工作區設定，CT 不預設 Sonnet。CT 工單鍵名 `credit` / `api_max_budget_usd` / `api_model` / `api_cost_usd`。
- W2 要另外實測（CT Q-3）：`-p` 下 AskUserQuestion 的行為、是否加 `--permission-prompts none`；`CT_RUN_MODE` 是否傳到 Bash 子程序；隔離派工讀 `$CT_HOME`。
- 不影響 W1 T1165（已 DONE）。HANDOVER 追記 #2、status ACKNOWLEDGED；PLAN-079 W2 / W4 列更新；已回訊 CT 塔台可開 pre.2。

---

### D1040 2026-12-21 09:37 — T1165（PLAN-079 W1）收單 DONE

- 核對：DONE；產品 commit `defe2bba`（`ct/T1165`，12 檔：`src/lib/credit-mode.ts`、`electron/terminal-command-handlers.ts`、`pty-manager.ts`、`helper-capability.ts`、`scripts/bat-terminal.mjs`、`workspace-store.ts`、3 個測試檔、docs 2、CLAUDE.md）；工單 `218e2582` / `774e10ce`（主 checkout）。驗證（Worker 回報，`validated_sha` = head）：typecheck 0 / 0、vite build、`test:unit` 687 檔 12,111 通過（基線 12,103）、`test:legacy` 472 通過、金鑰 grep 0；CLAUDE.md 99,975 字元。`--worktree-status`：ahead 1、behind 5（main 只多 `_ct-workorders/`）、dirty 0、衝突 0、範圍外 0。`--close-worker T1165 --worktree keep` exit 0。
- 偏離 8 點，塔台全部接受（範圍內細節）：① tower 權杖即可、不要求已 `--set-role`（與既有派工一致；CT 一律先宣告，W2 不必收緊）② `remote` 以 `PtyManager.holdsApiCreditKey()` 判斷 ③ `claude-cli-worktree` 視為 `not-claude` ④ `--credit` 值去空白不分大小寫 ⑤ 不合法值 `INVALID_ARGS` / 非 tower `FORBIDDEN` → exit 1 ⑥ create-with-command 帶 credit 欄位 → `not-ct-exec` ⑦ credit 派工 invoke 逾時 10 s ⑧ CLAUDE.md 等量精簡、原文留 docs。
- 已知限制照 docs：W2 前 `-p` 結束碼不代表完成、輸出是 stream-json 原文。下一步 → U-259。

---

### D1039 2026-12-21 09:19 — PLAN-079：Settings 開關「自動判斷使用 API 額度」

- 使用者：「最後 BAT 設定可設定啟用或停用『自動判斷使用 API 額度』」。
- 塔台裁定（範圍內細節）：全域 Settings 一個開關，**預設停用**（PLAN-078 原則 1）；放在 W3（與預算設定同一區）。停用時 `bat_whoami.apiCreditWorker.enabled: false`、帶 `--credit api` 的派工 exit 14 `CREDIT_UNAVAILABLE disabled`；記帳照常。CT 條件改為 `supported` 且 `enabled` 且 `keyStored`。
- W1 T1165 不變（不讀設定、不宣告支援），所以不發執行中補充。HANDOVER `_handover-2026-12-21-api-credit-worker.md` 加〈追記 #1〉並傳訊 CT 塔台。

---

### D1038 2026-12-21 09:15 — U-258：A，開 PLAN-079，HANDOVER 送 CT，派 W1

- 使用者選 U-258：A（推薦）。開 PLAN-079（IN_PROGRESS medium）：CT 塔台判斷可用且尚有附送額度時，派 `claude -p` 的 API 額度 Worker。
- HANDOVER `_handover-2026-12-21-api-credit-worker.md`（DRAFT）送 CT 塔台（`BMad-Guide · Tower`）：契約草案 C-1 `bat_whoami.apiCreditWorker`、C-2 `--credit api [--max-budget-usd n] [--model id]`、C-3 exit 14 `CREDIT_UNAVAILABLE <reason>`、C-4 `CT_RUN_MODE=print`（ct-exec 不原地等）、C-5 未收尾通知原因代號、C-6 `apiCost`、C-7 工單 `credit` / `max_budget_usd` / `model`、C-8 判斷表、C-9 不升 `bat_contract`；Q-1～Q-4。
- W1 T1165（implementation，worktree）：helper 派工 `--credit api`、拒絕 exit 14、API 額度分頁跑 `claude -p`、`CT_RUN_MODE=print`；沒帶旗標逐字不變；不宣告支援（W3 才加 whoami 鍵）。CT 若改契約 → 執行中補充。
- 依序：W2 包裝程式 → W3 記帳＋Settings＋whoami → CT W4 → W5 使用者真 key 驗收。

---

### D1037 2026-12-21 09:13 — T1164 收單：API 額度 Worker 可行，推薦 (a′)

- 收單核對：DONE；commit `94c91732`（開工）、`01cd2c60`（回報）只改工單檔；`session_ids` 31a94259…；實測 6 次 `claude -p`（訂閱登入、Haiku、暫存 repo），暫存目錄與 r1 的 session 紀錄已刪；回報區無 key 片段與真名（`sk-ant-admin01-` 只是前綴說明）。`--close-worker T1164 --delay-ms 10000` exit 0。收單快照略過。
- 結論：`claude -p "/ct-exec T####"` 能跑完工單（skill、SessionStart／Stop hook、`--name`、session id、JSONL 照常）；但權限被拒、要問人時 exit 0 卻沒收尾、沒通知，上限用完 exit 1 也沒收尾 ⇒ 必須有 BAT 包裝程式在結束後檢查工單狀態並代為通知。剩餘附送額度沒有官方 API（Admin API 只回歷史成本、分不出附送、個人帳號建不了 Admin key）⇒ BAT 自記帳＋使用者設的本期預算，防線依序：不儲值／不開 auto-reload、workspace 月上限、每張 `--max-budget-usd`、BAT 剩餘估計。
- 成本（近 28 天 280 張）：每張中位數等價 Opus USD 5.50（P90 13.76）、Sonnet 2.75；Max 一期約 Opus 18 張；最適合合併單（Opus 中位數 2.30）與文件單。
- 推薦 (a′)：BAT W1 派工 `--credit api`、W2 包裝程式、W3 記帳＋`bat_whoami.apiCreditWorker`；CT W4（工單 `credit`／`max_budget_usd`、派工判斷表、`CT_RUN_MODE=print` 時提問不原地等、收單記花費）；W5 驗收（A-1～A-3）。Agent SDK 方案要整套重做，不建議。
- 觀察：`*insights sessions` 只算主 checkout 會漏掉 worktree 派工的 session（91 / 280），交 CT 另議。
- 下一步 → U-258。

---

### D1036 2026-12-21 09:00 — U-257：A，研究「API 額度 Worker」（T1164）

- 使用者問：Worker 接到 `ct-exec T####` 後不需對話，能不能扣 API 額度。塔台說明：BAT 派工開的是互動式 claude 分頁，官方附送額度不涵蓋互動式 Claude Code（T1146 / D972），PLAN-078 原則 1 也刻意讓所有派工扣訂閱；改用 `claude -p` 或 Agent SDK 理論上可行，但啟動確認、blocked 偵測、問塔台、通知、回收、hooks 等機制都建立在互動式分頁上，成本也未估。
- 使用者選 U-257：A（推薦）：開研究單 T1164（research，yolo、不互動），回答計費範圍、`claude -p` 能否跑完 ct-exec、BAT／CT 機制逐項影響、方案比較、每張工單成本估算、建議與 W 拆分。不改產品；本機沒有 A-48 key 檔，實測只用訂閱登入＋Haiku＋暫存 repo（≤ 10 次 `-p`），要扣 API 額度才能確認的事寫成 A-n 草稿。
- 其他選項：B 使用者手動試一張（通知與回收不會接上）、C 不做。

---

### D1035 2026-12-20 21:22 — A-58 完成，BUG-285 CLOSED

- 使用者回覆「A-58：完成」。`bat-scripts.log`：13:18:49Z `mode: run` → `created` `msgbatch_01U4MsXfMkXRABvP2q59Yt47` 12 筆 → 13:20:52Z `ended` succeeded 12 / failed 0。輸出 `.bat-batches/20261220-211849/`（gitignore）。
- `meta.json`：`input_tokens` 77,249、`estimated_input_tokens` 96,919（偏高 25%，落在擬合的 19～29%）；`output_tokens` 20,088；`total_cost_usd` 0.00888445（估算值）≤ dry-run 最壞 USD 0.01099。用的是 T1163 擬合時沒用過的一組檔，新比例在別的內容上也不低估。
- BUG-285 → CLOSED（`closed_reason: verified`），`_bug-tracker.md` FIXED 3→2、CLOSED 144→145；A-58 移除，`user_actions` 清空。
- 仍是候選（未開單）：dry-run「估計花費」假設每筆輸出 800 token，本次實測平均 1,674，所以一般估計 USD 0.0072 低於實際；預算檢查用最壞情況，不受影響。

---

### D1034 2026-12-20 21:16 — A-58 只有 dry-run，保留

- 使用者回覆「A-58：完成」並附截圖：pre.5 已安裝（升級 toast pre.4→pre.5），Git Bash API 分頁 dry-run `T029?-*.md`：12 筆（另 1 個二進位檔略過）、估計輸入 ≈ 96,919 token、估計花費 ≈ USD 0.0072、最壞 ≈ USD 0.011。
- 查證：`bat-scripts.log` 的 bat-batch 只有 13:15:28Z `mode: dry-run`，沒有 submit；`.bat-batches/` 只有 A-57 的 `20261220-184149/`。沒有實際值可比，BUG-285 無法結案。
- 處置：A-58 保留（不是失敗、不另開 U-n），請使用者同一指令拿掉 `--dry-run` 真送一次；之後比對 `meta.json` 實際 input ≤ 96,919、實際花費 ≤ USD 0.011 → BUG-285 CLOSED。

---

### D1033 2026-12-20 20:14 — `v0.8.4-pre.5` 發佈完成

- CI run `50621086671` 全綠；release `v0.8.4-pre.5` 建立於 20:12（prerelease，4 個 asset）。`gh release edit --notes-file .api-prep/release-notes-0.8.4-pre.5.md`（已確認不是自動內容）；`release-note.md` 最上方插入同內容、`CHANGELOG.md` `[0.8.4-pre.5] — 2026-12-20` → commit `ac6498f7`；README 無需更新。
- 掃描全 0 → push `af621939..ac6498f7`；Pages run `50623607033` build / deploy / link-check 綠（1844 成功、0 錯誤）；首頁下載區 `0.8.4-pre.5`。NSIS 重裝驗收不需要。
- 開 A-58：裝 pre.5 後在 Git Bash API 額度分頁對**另一組**檔（`T029?-*.md`，不是擬合用的 T028?）先 dry-run 再真送，`meta.json` 實際 input ≤ dry-run 估計、實際花費 ≤ 最壞情況 → BUG-285 CLOSED。

---

### D1032 2026-12-20 19:47 — 發 0.8.4-pre.5

- 使用者在收工後指示「發佈下一個預覽版」（含 push）。主線最新 tag `v0.8.4-pre.4` → `0.8.4-pre.5`（≤ pre.9，tag 未使用）。產品內容只有 T1163（BUG-285 估計偏高、指南 shell 排錯提示）。
- 未 push 的 commit 掃描（`.private/` 樣式 9 條＋金鑰樣式）全 0 → push `3ebfee79..af621939`；`gh workflow run pre-release.yml -f version=0.8.4-pre.5` → run `50621086671`（headSha `af621939`）。
- 未改安裝程式 / holder / quit 路徑 → NSIS 重裝驗收不需要；沒有 codex 相關變更 → 更版重點不加「歡迎協助測試」。
- 草稿：`.api-prep/release-notes-0.8.4-pre.5.md`（gitignore）；CHANGELOG 已加 `[0.8.4-pre.5]`；README 無需更新。CI 綠後：`gh release edit`、`release-note.md`、commit＋push、Pages 確認；之後開 A-n 真送一小批確認 BUG-285。

---

### D1031 2026-12-20 18:59 — U-256：A，T1163 進 main

- 使用者回答 U-256：A（推薦，含刪分支與 worktree）。直接合併五條判準全成立（`main` 只在 `_ct-workorders/**` 前進、validated = head、範圍外 0 且未碰 `_ct-workorders`、衝突 0、dirty 0 且主 checkout 無重疊髒檔）。
- 整合 worktree：`ct-merge/T1163` 自 `base_main_sha` `bde2c4b2` 開出 → `merge --no-ff ct/T1163` = `880f5053`；SHA 比對：parent1 `bde2c4b2`、parent2 `bd8add0f`（= validated）、`_ct-workorders` 以外與 head 無差異、合併期間 `main` 未前進 → `main` `--ff-only` = `880f5053`；整合 worktree `switch --detach`。
- 清理：`git worktree remove`（T1163，無 `--force`）、`git branch -d ct/T1163 ct-merge/T1163`。不重跑驗收（產品樹 = head）。未 push。

---

### D1030 2026-12-20 18:58 — T1163 收單 DONE，BUG-285 FIXED

- 回報核對：`ct/T1163` = `bd8add0f`（base `e199e6e7`，1 commit、6 檔：`scripts/_bat-batches.mjs`、`scripts/bat-batch.mjs`、新測試 `scripts/__tests__/bat-batch-estimate.test.mjs`、`tools/api-prep/__tests__/common.test.mjs`、`docs/api-prep-guide.md`、`docs/agent-guide/api-credit-mode.md`）；`--worktree-status`：dirty 0、範圍外 0、衝突 0、behind 2（塔台記帳 `1a35d737` / `1ae128f2`）。validated = head；typecheck 0 / 0、vite build、`test:unit` 12,073 通過、`verify:helpers` 通過。
- 原因：字元比例（每筆實際 ÷ 估計 1.52～1.64），不是漏算包裝文字；新規則 ASCII 每 1.8 字元 1 token、非 ASCII 每字 2 token；同組 dry-run 76,499（≥ 61,981）、最壞 USD 0.0089（≥ 0.0076448）。指南補 shell 排錯提示。
- BUG-285 → FIXED（發版後下次真跑確認）。`session_ids` 已由 Worker 寫入；`--close-worker T1163 --delay-ms 10000 --worktree keep` exit 0。
- 候選（未開單）：dry-run 一般估計假設每筆輸出 800 token（實測平均 1,818，4 / 10 筆寫滿 2048），一般估計仍偏低；預算檢查用最壞情況不受影響。
- 開 U-256：合併方式（A 直接合併＋清理，推薦）。

---

### D1029 2026-12-20 18:48 — BUG-285＋T1163（bat-batch 估計、指南排錯提示）

- 使用者：「開一張工單修這兩個小問題」（D1028 候選 ①②）。
- 更正 ②：重讀 `docs/api-prep-guide.md`，第 163 行就是 bash 寫法、第 169 行標明「PowerShell 7 時改用」，文件沒有錯；使用者的 `MODULE_NOT_FOUND` 來自塔台 A-56 只給 PowerShell 寫法（D1026）。改為在指南補排錯提示（怎麼分辨 shell、看到 `…\:BAT_HELPER_DIR\…` 怎麼辦）。
- ① 開 BUG-285（low，FIXING）：估計對實測 10 份低估約 37%，「最壞情況」低於實際花費，預算檢查規則不成立。
- T1163：implementation、P3、S、`isolation: worktree`、yolo（`--mode yolo --no-interactive`）、`worker_question_timeout: 30`；驗收要求估計 ≥ 實際 61,981、最壞 ≥ USD 0.0076448。

---

### D1028 2026-12-20 18:44 — A-57：完成，PLAN-078 DONE

- 使用者回答 A-57：完成 → 從 `user_actions` 移除。塔台核對：`.bat-batches/20261220-184149/`（`meta.json`、`results.jsonl`、`summary.md`；目錄被 `.gitignore` 擋）；`meta.json`：`batch_id` `msgbatch_01WWMv5Wr3Db2vzRRDV3mhFp`、`claude-haiku-5-5`、`apiKeySource` = `ANTHROPIC_API_KEY`、10 / 10 成功、input 61,981 / output 18,183 tokens、`total_cost_usd` 0.0076448（估算）、121.5 s、`redactions` 1。`bat-scripts.log`：`invoke`（run）→ `created`（id、筆數、估計）→ `ended`（成功 / 失敗數、花費），沒有內容與 key。Console 對帳依使用者「完成」記錄。
- PLAN-078 → DONE（`completed_at` 18:44），`_backlog.md` 移到 Completed（IN_PROGRESS 1 / DONE 37）。
- 低優先候選（未開單）：① dry-run 估計輸入 39,074 tokens、實際 61,981（中文內容低估約 37%），實際花費 0.0076 超過 dry-run 的「最壞」0.00707，預設上限 USD 1 仍安全；② `docs/api-prep-guide.md:169` 片段範例未標 PowerShell，Git Bash 分頁會 `MODULE_NOT_FOUND`（D1026）；③ 既有：`tools/api-prep` `.meta.json` 的 `input_tokens`、`summarize` 檔名、批次畫面入口。

---

### D1027 2026-12-20 18:40 — U-255：A，先真送再結案

- 使用者中斷原生選單，以文字回答 U-255：A（推薦）。U-255 從 `awaiting_user` 移除、`menu_open` 清掉。
- 開 A-57：Git Bash API 額度分頁執行 `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" --files "_ct-workorders/_archive/workorders/T028?-*.md"`（不帶 `--dry-run`，估 USD 0.004），看 `.bat-batches/<時間>/meta.json`（`apiKeySource`、`batch_id`、`items_succeeded`、`total_cost_usd`）與 Console 對帳；通過即 PLAN-078 DONE。

---

### D1026 2026-12-20 18:39 — A-56：完成（只有 dry-run 證據）

- 18:37 使用者第一次在 Git Bash（UCRT64）API 額度分頁照 A-56 的 PowerShell 寫法執行 → `$env:` 不展開、`MODULE_NOT_FOUND`；塔台把 A-56 指令改成 `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" …`（`f0d736d8`）。截圖另見升級接回提示「v0.8.4-pre.3 → v0.8.4-pre.4，2 個終端持續執行、已重新接回」。
- 使用者回答 A-56：完成 → 從 `user_actions` 移除。`bat-scripts.log` 的 `bat-batch` 事件：18:39 `invoke` + `dry-run`（items 10、估 USD 0.00395、最壞 0.00707）；之後沒有建立 batch 的事件，repo 根目錄也沒有 `.bat-batches/`。步驟 1～2 有證據，步驟 3～5（真送、`meta.json`、Console 對帳）沒有。
- 開 U-255：先真跑一小批再結案（推薦），或以 dry-run 結案 PLAN-078。
- 候選：`docs/api-prep-guide.md:169` 片段範例 `cd "<資料夾>"; node "$env:BAT_HELPER_DIR/…"` 未標 PowerShell，Git Bash 分頁會同樣失敗。

---

### D1025 2026-12-20 18:34 — `v0.8.4-pre.4` 發佈完成

- CI run `50611626209` 全綠；release `v0.8.4-pre.4` 建立於 2026-12-20 18:32（prerelease，4 個 asset，與 pre.3 相同）。
- `gh release edit --notes-file .api-prep/release-notes-0.8.4-pre.4.md`（已確認不是自動內容）；`release-note.md` 最上方插入同內容；`CHANGELOG.md` 日期 2026-12-20 與 `publishedAt` 一致；`README.md`「API 額度模式」補 `bat-batch` → commit `acc85324`。
- push 前 `.private/` 樣式與金鑰樣式掃描未 push 的 commit：全部 0；push `cf03cf6b..acc85324`（授權沿用 U-254：A）。
- Pages run `50613928661`：build / deploy / link-check 綠（1839 成功、0 錯誤）；首頁下載區 `0.8.4-pre.4`。NSIS 重裝驗收不需要（未改安裝程式路徑）。
- 開 A-56：安裝 pre.4 後照 T1162 回報〈給使用者的真跑步驟〉1～5 真跑一小批；通過即 PLAN-078 DONE。

---

### D1024 2026-12-20 18:10 — U-254：A，發 0.8.4-pre.4

- 使用者回答 U-254：A（推薦），含 push 授權。`.private/` 8 條樣式：7 條 0；第 7 條命中 `_decision-log.md` 兩行（D895、D999 的誤判說明，皆已在 `origin/main`）→ 不處理。新 commit 訊息與新增內容的金鑰樣式 0。
- `git push origin main`：`c817bb98..cf03cf6b`；`v0.8.4-pre.4` 未使用 → `pre-release.yml -f version=0.8.4-pre.4` run `50611626209`（headSha `cf03cf6b`）。內容：W6 `bat-batch`（T1162）。未改安裝程式 / holder / quit 路徑 → NSIS 驗收不需要。
- CI 綠後：更版重點、CHANGELOG / release-note / README（「API 額度模式」條目補 `bat-batch`）、Pages 確認；開 A-n 真跑 bat-batch（工單 T1162 回報的步驟 1～5），通過即結案 PLAN-078。

---

### D1023 2026-12-20 18:10 — U-253：A，W6 進 main

- 使用者回答 U-253：A（推薦）。`main` 自 `03519ab8` 只多 `_ct-workorders/**` → 整合 worktree `--no-ff` 併 `main` 進 `ct-merge/T1162` → `--ff-only`：`main` = `cf03cf6b`；`git diff fede7511 main` 產品檔 0 差異。整合 worktree detach；T1162 worktree 乾淨 → 移除；`git branch -d` 刪 `ct/T1162`（`f4376e92`）、`ct-merge/T1162`（`cf03cf6b`）。

---

### D1022 2026-12-20 18:09 — T1162 收單 DONE（W6），直接合併

- 收單：DONE；`ct/T1162` base `25293973`、validated = head `f4376e92`（17 檔）；typecheck 0 / 0、vite build、`test:unit` 12,068 通過（新 20 項）、`verify:helpers` OK（9 個 helper，兩處清單一致、閉包完整）；`tools/api-prep` 測試未改全過；金鑰樣式 0；CLAUDE.md 未改。dry-run：歸檔 T0280～T0289 共 10 份 ≈ 39k token、估計 USD 0.004（Haiku Batches 半價），最壞 0.0071。
- 設計決定（接受）：遮罩 / glob / 估算 / 時間戳一起搬進 `_bat-batches.mjs`（helper 不能 import `tools/`，規則仍只一份）；單價不明的模型 helper 停止（exit 3）；送出時檔名標籤照規則遮罩、本機輸出保留檔名；預設輸出夾第一次建立時寫 `.bat-batches/.gitignore`（`*`），不改專案 `.gitignore`。
- 預整理摘要的幫助（D1003 流程第一筆實際資料）：檔案 / 清單 / 衝突點 / 閱讀順序正確可用；缺漏 ① helper 不能 import `tools/` 的推論、② 另外 3 個寫死 helper 清單的測試、③ CLAUDE.md 字數只給 KiB；粗估省下 15～20% 盤點時間，花費 USD 0.012。
- 候選（不開單）：`tools/api-prep` `summarize` 的本機輸出也保留檔名（比照 helper）；BAT 畫面入口（面板「批次」按鈕、片段範本）。
- session 快照已寫；Worker 分頁 `--worktree keep` 回收。直接合併（`bat_worktree_status` 五條成立）：`ct-merge/T1162` 從 `03519ab8` `--no-ff` 合 `ct/T1162` = `fede7511`（parent1 `03519ab8`、parent2 `f4376e92`），產品檔同分支 → 斷點 E U-253；PLAN-078 W0～W6 到齊 → U-254 問發 `0.8.4-pre.4`。

---

### D1021 2026-12-20 17:51 — A-55：完成，W6 派工

- 使用者回答 A-55：完成。`.api-prep/20261220-175123-workorder-T1162.meta.json`：`claude-haiku-5-5`、`apiKeySource: ANTHROPIC_API_KEY`、USD 0.0122（輸出 7,119 token＋快取寫入 38,063，比 dry-run 估計 0.0037 高，主因輸出量）、30 s；摘要 11.8 KB、六節。
- T1162 加〈塔台補充（派工前：API 預整理摘要）〉：摘要以 `$CT_HOME/.api-prep/…` 讀（worktree 沒有 gitignore 的檔）；回報加〈預整理摘要的幫助〉評估正確性、缺漏與省下的讀檔。
- 派 T1162（worktree，yolo）。

---

### D1020 2026-12-20 17:50 — 開 W6 T1162，先預整理

- 依 U-245（W5、W6 依序）開 W6 T1162（M，worktree，yolo）：把 T1159 `tools/api-prep/lib/batches.mjs` 的 Batches 流程搬成唯一實作 `scripts/_bat-batches.mjs`，新增安裝檔內附 helper `bat-batch.mjs`（`--files` / `--jsonl`、`--prompt-file`、預設 Haiku、預算上限、`--dry-run`、`--resume`、輸出 `.bat-batches/<時間>/results.jsonl` / `summary.md` / `meta.json`）；兩處 helper 清單＋`verify:helpers`；不改 `src/` / `electron/`；CLAUDE.md 非必要不改（≤ 100k）。
- 第一次實際走 D1003 的「API 預整理」流程：派工前請使用者在 API 額度分頁跑 `node tools/api-prep/run.mjs workorder T1162`（A-55），塔台再以〈塔台補充（執行中 #1）〉把 `.api-prep/` 輸出路徑交給 Worker（工單 memory_overrides 第 1 點已要求先讀）。

---

### D1019 2026-12-20 17:50 — A-52 / A-53 / A-54：完成

- 使用者回答 A-52、A-53、A-54：完成。塔台讀 `.api-prep/20261220-174617-logs.meta.json`（不含 key）：`claude-haiku-5-5`、`apiKeySource: ANTHROPIC_API_KEY`、`total_cost_usd` 0.0027、18.5 s，與指南估計（0.001～0.003）一致。
- BUG-283、BUG-284：使用者 `0.8.4-pre.3` 實機確認 → CLOSED，`_bug-tracker.md` 移到 CLOSED 區。
- 候選（不開單）：`.meta.json` 的 `input_tokens` 為 4，只記到非快取輸入；總花費正確，可在下次動到 `tools/api-prep` 時一併把 cache 讀寫 token 計入。

---

### D1018 2026-12-20 17:35 — `v0.8.4-pre.3` 發佈完成

- CI：`pre-release.yml` run `50605872151` success；Release `v0.8.4-pre.3`（prerelease，publishedAt 2026-12-20T09:32:39Z）四個資產與前版相同；`server-bundle-v0.8.4-pre.3` 已建立。
- 更版重點：`gh release edit --notes-file` 寫入（新增：Claude Agent 面板 API 額度模式；修正：BUG-283、BUG-284；開發者工具：API 預整理與指南；已知事項：模型清單以訂閱讀取、用 key 依用量計費與模型 / 工作區建議、儲值會接著扣、待驗收清單）；確認已非自動內容。
- 三文件：`CHANGELOG.md` `[0.8.4-pre.3]`、`release-note.md`、README「API 額度模式」條目補 Claude Agent 面板與 `docs/api-prep-guide.md` 連結（CT 協作章節不需改）→ `c817bb98` push（同批含塔台記帳 `994d8927`，無真名、無金鑰）。Pages run `50608144633` success（lychee Errors 0），首頁 `0.8.4-pre.3`。NSIS 重裝驗收不需要。
- 開 A-52（W5 真 key）、A-53（預整理片段真跑）、A-54（BUG-283 / 284 畫面）。

---

### D1017 2026-12-20 17:11 — U-252：A，發 0.8.4-pre.3

- 使用者回答 U-252：A（推薦），含 push 授權。`.private/` 8 條樣式：7 條 0；第 7 條命中 `_decision-log.md` 兩行，都是說明「repo 網址 `gowerlin` 被對照詞命中屬誤判」的文字（D895、D999，皆已在 `origin/main`）→ 不處理。新增內容的金鑰樣式命中 1 處：`tools/api-prep/__tests__/redact.test.mjs:23` 的假私鑰樣本（內文只有 `MIIE`，遮罩測試用）→ 非金鑰。新 commit 訊息的金鑰 / 真名樣式 0。
- `git push origin main`：`246ffaaf..bd741920`；`v0.8.4-pre.3` 未使用 → `pre-release.yml -f version=0.8.4-pre.3` run `50605872151`（headSha `bd741920`）。內容：W5（T1157）、API 預整理工具與指南（T1159）、BUG-283（T1158）、BUG-284（T1160）。未改安裝程式路徑 → NSIS 驗收不需要。
- CI 綠後：更版重點（草稿已備）、CHANGELOG / release-note / README（README「AI Agent 整合」API 額度模式條目補 Claude Agent 面板與預整理指南連結）、Pages 確認；之後開 A-n：W5 真 key、預整理片段真跑、BUG-283 / 284 畫面確認。

---

### D1016 2026-12-20 17:11 — U-251：A，W5＋API 預整理進 main

- 使用者回答 U-251：A（推薦）。`main` 自 `6bd0651c` 只多 `_ct-workorders/**` → 整合 worktree `--no-ff` 併 `main` 進 `ct-merge/T1157` → `--ff-only`：`main` = `bd741920`；`git diff 98bc4643 main` 產品檔 0 差異。整合 worktree detach；T1157 / T1159 worktree 乾淨 → 移除；`git branch -d` 刪 `ct/T1157`（`ab835b0a`）、`ct/T1159`（`d4585719`）、`ct-merge/T1157`（`bd741920`）。

---

### D1015 2026-12-20 17:08 — T1161 收單 DONE → 斷點 E；問發版

- SHA 比對：`1517774e` = `6bd0651c`（base）+ `ab835b0a`（`ct/T1157`）；`98bc4643` = `1517774e` + `d4585719`（`ct/T1159`），與回報一致；`main` 自 base 只多 `_ct-workorders/**`。合併結果 43 檔全在 `affects_files`。
- 衝突只有 `docs/agent-guide/api-credit-mode.md`：取 T1157 版本、把 T1159 的 36 行節原樣插在 W5 節之後、「CLAUDE.md 原文」之前（腳本組合、相對兩邊的差異行數核對）；其他自動合併。只有文件手動解衝突 → 不重跑實機（接受）。
- 驗收在 `98bc4643`：typecheck 0 / 0、vite build、`test:unit` 682 檔 / 12,048 通過（無逾時）；點名 16 檔 212 項全過（`tools/api-prep` 被收進、W1 / W2 / W5、BUG-283 / 284 守門）；CLAUDE.md 99,984 且與 `ct/T1157` 相同；三語 `apiCreditPanel.*` 一致；金鑰樣式 0；`.api-prep/` gitignore。
- session 快照已寫；Worker 分頁回收。斷點 E → U-251；ff 後 `main` 含 W5、API 預整理、BUG-283 / 284 → U-252 問發 `0.8.4-pre.3`（發版後開 W5 真 key 與預整理片段真跑兩項 A-n）。

---

### D1014 2026-12-20 17:04 — 開合併工單 T1161（模式 ②）

- T1157（base `2b198d23`）、T1159（base `2eb7f3a5`）之後 main 多了 T1158 / T1160 的 CSS 與測試（判準 1 不成立）；兩分支互相只在 `docs/agent-guide/api-credit-mode.md` 衝突（`git merge-tree` 確認）→ 一張模式 ② 合併工單 T1161，`ct-merge/T1157` 從 `6bd0651c` 開，依序合 T1157 → T1159；衝突節兩邊保留（T1157 在前）、文字不改；最後一個 merge commit 上完整驗收（含 `tools/api-prep` 測試被收進全套、BUG-283 / 284 守門）。ff 前斷點 E。

---

### D1013 2026-12-20 17:04 — T1159 收單 DONE（API 預整理）

- 收單：DONE；`ct/T1159` base `2eb7f3a5`、validated = head `d4585719`；`test:unit` 11,987 通過（新 5 檔 65 項）、typecheck 0 / 0、vite build；`.api-prep/` 被 gitignore、`tools/` 不在 `build.files` / `extraResources`；金鑰樣式 0。只改 `tools/api-prep/**`、`docs/api-prep-guide.md`、`api-credit-mode.md`、docs README、`vite.config.ts`（`test.include` 一行）、`.gitignore`；未動 `src/` / `electron/` / `scripts/` / CLAUDE.md / `package.json`。
- 工具：`node tools/api-prep/run.mjs workorder|logs|release-notes|summarize|review`；沒有 key → exit 4；`stream-json --verbose` 讀 `apiKeySource`，非 key → exit 5 不寫結果；`--bare`、`--tools ""`、`--system-prompt-file`、`--no-session-persistence`、`--max-budget-usd`（預設 1）等旗標以 `claude --help` 2.1.345 確認，無 key 實跑旗標全被接受、花費 0；summarize ≥ 4 份走 Message Batches（可續取）；送出材料經 `redactTerminalSecrets` 的 JS 複本（測試比對一致）並替換家目錄。
- dry-run（本 repo）：A `workorder` ≈ 24.9k token / USD 0.0037（Haiku）；B `logs` 14 檔 3.9 萬行 → 只送統計＋樣本 ≈ 1.9k / USD 0.0012；C `release-notes` 61 commit ≈ 9.2k / USD 0.048（Sonnet）；D `summarize D110-D118` ≈ 19.3k / USD 0.0055（Batches 約半）；E `review` ≈ 4.0k / USD 0.038（Sonnet）。
- 指南 `docs/api-prep-guide.md` 列在工單 `deliverables`（待合併後檔案才在 main）。接受決定：遮罩用 JS 複本（工單允許同等規則）、片段指令 `cd "<repo>"; node …`（cmd.exe 不適用，指南已註明）、`logs` 樣式依實際日誌調整並先遮罩再分組。
- session 快照已寫；Worker 分頁 `--worktree keep` 回收。真跑步驟（建片段 → API 分頁跑 `logs` 或 `workorder` → 看 `.meta.json` → Console 對帳）於合併、發版後轉 A-n。

---

### D1012 2026-12-20 16:59 — T1157 收單 DONE（W5）

- 階段一（假 key、暫存 config、SDK 0.3.331 / CLI 2.1.331）：① `system/init` 與 `accountInfo()` 的 `apiKeySource` = `ANTHROPIC_API_KEY`；② 沒有互動式詢問（2.5 s 以 401 結束）；③ 暫存 config 6 檔無 key 片段、`.claude.json` 無 `customApiKeyResponses`；④ 失敗形狀 `authentication_failed` / `Invalid API key · Fix external API key`、`total_cost_usd: 0`。→ 與互動式 CLI 不同，SDK 帶 key 不留 key 片段，進入階段二。
- 階段二：「+」選單「Claude Agent（API 額度）」；`sdkSpawnEnv(runtime, { electronRunAsNode, apiKey })` 唯一實作（無 `apiKey` 逐字不變）、每次 query 前由主行程 `creditEnv` 取 key、`getSupportedModels` 不帶 key、全域 `process.env` 不寫；拒絕 `API_MODE_LOCAL_ONLY` / `AUTH_TOKEN_INHERITED` / `API_KEY_UNAVAILABLE`，proxied 路由轉送前拒絕；resume / reset / fork 保留（`apiCreditSessions`）；徽章、` · API` 後綴、模型列「key 來源」與成本提示；日誌只記 `creditMode=api`、錯誤文字先遮 key。驗證：typecheck 0 / 0、`test:unit` 11,970 通過（新 43 項）、vite build、金鑰 grep 0；實機（隔離、假 key）入口停用 / 可用、`Invalid API key`、key 來源顯示、一般面板無 `creditMode=api`、清除 key 後拒絕且「訊息未送出（不會改扣訂閱）」、userData＋Claude 設定目錄無 key 片段。CLAUDE.md 99,984 字元（W1 行結尾事實描述因多一個呼叫者改寫，原文留 docs）。
- 接受偏離：API 面板不顯示「Claude 尚未登入」引導卡（依 claude.ai 登入判斷，會誤導；一般面板不變，有 source guard）。後續：`docs/agent-guide/README.md` 的 `api-credit-mode.md` 索引說明補到 W5（合併工單可一併補）；模型清單以訂閱 CLI 讀取，可能與 key 可用模型不同（docs 已知限制）。
- 合併：`bat_worktree_status` conflicts [] / outOfScope [] / dirty []，但 base `2b198d23` 之後 main 多了 T1158 / T1160 的 CSS 與測試（判準 1 不成立）；T1159 也改 `api-credit-mode.md` → 等 T1159 DONE 後派一張模式 ② 合併工單依序合（T1157 → T1159）。
- session 快照已寫；Worker 分頁 `--worktree keep` 回收。真 key 實機確認步驟（Worker 回報 1～8）於合併、發版後轉 A-n。

---

### D1011 2026-12-20 16:57 — U-250：A，T1160 進 main

- 使用者回答 U-250：A（推薦）。`main` 自 `0fb7819c` 只多 `_ct-workorders/**` → 整合 worktree `--no-ff` 併 `main` 進 `ct-merge/T1160` → `--ff-only`：`main` = `b048e7dd`；`git diff 2564bb7f main` 產品檔 0 差異。整合 worktree detach；T1160 worktree 乾淨 → 移除；`git branch -d` 刪 `ct/T1160`（`41ff5be0`）、`ct-merge/T1160`（`b048e7dd`）。

---

### D1010 2026-12-20 16:57 — T1160 收單 DONE，BUG-284 FIXED

- 收單：DONE；`ct/T1160` base `71d5341d`、validated = head `41ff5be0`（`7d12a70b` 修正＋`41ff5be0` 拿掉測試未用 import）；只改 `env-snippets.css`（新增一段，全以 `.workspace-settings-dialog` 限定）＋新測試 7 項；typecheck 0、vite build、`test:unit` 11,940 通過（第一次全套有 1 項無關的 `headless-helper-capability` 負載逾時，單跑 30 / 30、重跑全套全過，判定偶發）。隔離實例量測：下拉 / 輸入框修前白底 `rgb(255,255,255)` → 修後與 Settings 欄位相同；detached 唯讀深色＋半透明；API 列間距 0 → 4px；中英相同。
- BUG-284 → FIXED（下一個預覽版確認後 CLOSED）。session 快照已寫；Worker 分頁 `--worktree keep` 回收。
- 直接合併（`bat_worktree_status` 五條成立）：`ct-merge/T1160` 從 `0fb7819c` `--no-ff` 合 `ct/T1160` = `2564bb7f`（parent1 `0fb7819c`、parent2 `41ff5be0`），產品檔同分支 → 斷點 E U-250。

---

### D1009 2026-12-20 16:46 — U-249：A，開 BUG-284 / T1160

- 使用者回答 U-249：A（推薦）。BUG-284（low，FIXING）：工作區設定的「預設 Agent」下拉與 8 個啟動參數輸入框為瀏覽器原生白底；T1155 的 API 額度勾選列間距約 3px（其他列 4px）。T1160（S，worktree，yolo）：只改外觀、沿用既有深色欄位變數、限定該對話框不改全域規則、BUG-283 守門測試照舊、隔離實例截圖（含 detached 唯讀）。

---

### D1008 2026-12-20 16:46 — U-248：A，T1158 進 main

- 使用者回答 U-248：A（推薦）。`main` 自 `054788c0` 只多 `_ct-workorders/**` → 整合 worktree `--no-ff` 併 `main` 進 `ct-merge/T1158` → `--ff-only`：`main` = `09bfb8f3`；`git diff 71ac2f53 main` 產品檔 0 差異。整合 worktree detach；T1158 worktree 乾淨 → 移除；`git branch -d` 刪 `ct/T1158`（`ff633b76`）、`ct-merge/T1158`（`09bfb8f3`）。

---

### D1007 2026-12-20 16:45 — T1158 收單 DONE，BUG-283 FIXED

- 收單：DONE；`ct/T1158` base `c2b22d89`、validated = head `ff633b76`（2 檔：`env-snippets.css` 新增一段、新測試 6 項）；typecheck 0、vite build、`test:unit` 11,933 通過。原因：`.snippet-edit-body .form-group input`（0,2,1，文字欄位 `width: 100%`）在 `.form-group-inline input[type="checkbox"]`（0,2,1）之後 → 勾選框 478px；label 被 `display: block` 覆蓋。修法：只針對這一列的 0,4,1 規則，通用規則與元件未改。隔離實例修前 / 修後（中英）截圖：勾選框 13px、文字一行、左對齊、點文字可切換。
- 同類檢查：工作區設定 9 個、Settings 44 個勾選框正常（沒有同樣原因）。順帶觀察（原因不同、範圍外）：① 工作區設定「預設 Agent」下拉與 8 個啟動參數輸入框是瀏覽器原生外觀（白底），與其他深色欄位不一致；② API 額度勾選列間距約 3px，比覆寫列（gap 4px）擠 → U-249。
- BUG-283 → FIXED（下一個預覽版使用者確認後 CLOSED）。session 快照已寫；Worker 分頁 `--worktree keep` 回收。
- 直接合併（`bat_worktree_status` 五條成立：main 自 base 只多 `_ct-workorders/**`、validated = head、outOfScope []、conflicts []、dirty []）：`ct-merge/T1158` 從 `054788c0` `--no-ff` 合 `ct/T1158` = `71ac2f53`（parent1 `054788c0`、parent2 `ff633b76`），產品檔同分支 → 斷點 E U-248。

---

### D1006 2026-12-20 16:42 — 開 T1159 API 預整理工具組＋學習指南

- 位置：`tools/api-prep/`（開發者工具，`build.files` 不含 `tools/`，不進安裝檔；不改 `src/` / `electron/` / `scripts/` / CLAUDE.md）。產出 `.api-prep/<時間>-<用例>.md`＋`.meta.json`（模型、token、花費、`apiKeySource`）。
- 守則：只在 API 額度分頁執行（沒有 `ANTHROPIC_API_KEY` 就停，`--allow-subscription` 例外）；`stream-json --verbose` 讀 `apiKeySource`，不是 key 就不寫結果；材料經 stdin、暫存空目錄、預設 Haiku（C / E 用 Sonnet）、不給工具、輸入 token 上限 150k、每個用例 `--dry-run`；日誌送出前遮罩並把家目錄換成 `<使用者資料夾>`；Worker 沒有真 key，只做 dry-run 與 mock，真跑轉 A-n。
- 用例：A 工單開工前程式盤點（W6 第一個用）、B PLAN-067 日誌預篩、C 更版重點初稿、D 決策 / 歸檔批次摘要（多筆用 Message Batches 半價，可續取）、E 收單前 diff 預審（第一輪，塔台複核）。
- 指南 `docs/api-prep-guide.md`：原理、前置、每個用例「建立片段」逐步教學（雙擊＝在新的 API 額度分頁執行、建議勾限定此工作區、可複製的一行指令）、何時用、產出位置、怎麼交給塔台 / Worker、估計花費、如何確認扣 API 額度；列為 `deliverables`。
- worktree、yolo；與 T1157（W5）、T1158（BUG-283）檔案不重疊。

---

### D1005 2026-12-20 16:42 — U-246：A、U-247：A～E

- 使用者回答 U-246：A（推薦，`.api-prep/` 不 commit）；U-247：A、B、C、D、E（推薦 A、B、C，另加 D、E）。

---

### D1004 2026-12-20 16:34 — BUG-283：片段「限定此工作區」版面

- 使用者截圖（`0.8.4-pre.2`，「新增片段」視窗）：「限定此工作區」一列靠右縮排，勾選框在左、文字擠到最右並折行，標註「Layout 分離太遠」。
- 塔台定位（只查來源，不除錯）：標記 `SnippetPanel.tsx` `form-group form-group-inline`、樣式 `env-snippets.css` `.form-group-inline` 自 2026-03 `cafee8f8`；T1154（`94040b52`）只在 CSS 檔尾加 api-tab 樣式、沒改這一列 → 既有問題，非 W3 回歸。
- 開 BUG-283（low，FIXING）與 T1158（S，worktree，yolo）：只修版面、優先限定這一列不動全域規則、同類對話框（含 T1155 的工作區預設勾選框）截圖檢查；W5 正在改 `src/components/**`，新增樣式放獨立段落。

---

### D1003 2026-12-20 16:32 — API 預整理：設計方向與對齊題

- 使用者：「將本 repo 的 PLAN-078 工作設計成適合使用 API 模式預整理的模式，並加入程式碼片段，讓我學習如何設置，如果有其他適合的使用案例也建幾個」。
- 塔台理解：耗 token、不需主力模型的前置工作（讀資料、篩日誌、整理背景）由 API 分頁以便宜模型做成摘要檔（扣附送 API 額度），塔台 / Worker 只讀摘要（省訂閱）。做法：腳本收集材料 → stdin 交 `claude -p --model claude-haiku-5-5`（空目錄，避免 A-51 的 USD 0.56 一次）→ 檔案＋印出花費。交付：可重用腳本與提示詞、學習指南（片段由使用者自己在 BAT 建，Worker 不得碰使用者 BAT 的 userData）。W5（T1157）已在跑不改；W6 開工時改為先預整理，當第一個實例。
- 對齊：U-246 產出位置（推薦 `.api-prep/` gitignore）、U-247 用例（推薦 A 工單開工前程式盤點、B PLAN-067 日誌預篩、C 更版重點初稿；另有 D 決策 / 歸檔批次摘要、E 收單前 diff 預審）。

---

### D1002 2026-12-20 16:30 — U-245：W5、W6 依序；開 W5 T1157

- 使用者回答 U-245：「W5 W6 都依序安排」（自由回答，不採推薦的 A 結案）→ PLAN-078 維持 IN_PROGRESS；先 W5，合併後再開 W6。
- 研究用 key 檔（A-48）使用者已刪 → W5 不用真 key：階段一以假 key 在暫存 `CLAUDE_CONFIG_DIR` 實測 Agent SDK 帶 key（`apiKeySource`、是否詢問、`.claude.json` 是否寫入 key 片段、失敗訊息形狀），這些都發生在 API 請求之前；② 卡住或 ③ 寫入 → 停下問塔台。是否扣附送額度在發佈後以真 key 實機確認（比照 A-51）。
- T1157（M，worktree，yolo）：入口比照 W2、`creditMode: 'api'` 只存旗標、key 經 `sdkSpawnEnv` 新選項只進 `options.env`（不寫全域 `process.env`，T0814）、拒絕三種、遠端拒絕、面板「API」徽章與 `apiKeySource` 顯示、成本提示一行；CLAUDE.md 99,888 字元，W5 一行且總數 ≤ 100k。

---

### D1001 2026-12-20 16:27 — A-51：完成；使用提示；U-245

- 使用者升級到 `0.8.4-pre.2`（helper `v0.8.4-pre.2`、exe 0.8.4.0）；本塔台分頁升級後接回，`bat_whoami` 仍 `role: tower`、`towerContract: 2`、hooks ok（PTY holder 接回與塔台宣告還原實機正常）。
- 使用者回答 A-51：完成，附截圖：分頁 `New Terminal · API` 縮圖與標題有「API」；`claude -p --output-format json "OK"` 印出「claude.ai connectors are disabled because ANTHROPIC_API_KEY or another auth source is set and takes precedence over your claude.ai login」（= 正在用 key），結果 `is_error: false`、model `claude-opus-5-5`、`total_cost_usd` 0.5627、cache creation 111,771 tokens。一般終端對照與 Console 用量截圖未附，依使用者「完成」記錄。
- 塔台更正：A-51 寫「`--output-format json` 的 `apiKeySource`」有誤，`json` 只有最終結果；`apiKeySource` 在 `stream-json --verbose` 的 `system/init`（T1146 實測的是這個）。
- 發現：未指定模型（預設 Opus 5.5）且在 repo 根目錄執行，一次「OK」就寫入約 11 萬 token 快取、約 USD 0.56；建議 `--model claude-haiku-5-5` / `claude-sonnet-5-5`、在沒有大型 CLAUDE.md 的目錄執行（T1146 Haiku 空目錄約 0.003～0.004）。塔台直接把「使用提示」寫進 `docs/agent-guide/api-credit-mode.md`（文件小改，`297f09b5`）。
- U-245：PLAN-078 第一批完成後 W5 / W6 的處置（依 R-G003 未結清單只放確實要做的事）。

---

### D1000 2026-12-20 16:06 — `v0.8.4-pre.2` 發佈完成

- CI：`pre-release.yml` run `50597765275` success；Release `v0.8.4-pre.2`（prerelease，publishedAt 2026-12-20T08:03:37Z = 16:03 UTC+8）四個資產（Setup exe、win zip、arm64 dmg、AppImage，與 pre.1 相同）；`server-bundle-v0.8.4-pre.2` 已建立。
- 更版重點：`gh release edit --notes-file` 寫入（新增：API 額度 key、API 額度終端分頁、片段 api-tab、工作區預設、繼承 key 提示；更新：遮罩；已知事項：互動式 claude 帶 key 建議選 No、附送額度用完會接著扣儲值、只支援本機、W5 / W6 之後）；`gh release view --json body` 確認已非自動內容。
- 三文件：`CHANGELOG.md` `[0.8.4-pre.2] — 2026-12-20`、`release-note.md` 最上方、README「AI Agent 整合」加「API 額度模式」一條（BMad Control Tower 協作章節不需改：本版無 BAT ↔ CT 契約變更）→ commit `246ffaaf`、push（同批推了塔台記帳 `160f1a68`，內容僅決策 / 狀態文字、無真名與金鑰）。
- Pages run `50599792023` success（build / link-check / deploy），lychee Errors 0；首頁 `0.8.4-pre.2`。
- NSIS 重裝驗收：本版不需要（未改安裝程式 / holder / quit 路徑），直接以 .exe 安裝即可。
- A-51 改為「裝 0.8.4-pre.2 後」可執行。

---

### D999 2026-12-20 15:43 — U-244：A，發 0.8.4-pre.2

- 使用者回答 U-244：A（推薦），含 push 授權。push 前依 D176 跑 `.private/` 對照表的 8 條檢查樣式（只印數量）：7 條 0；1 條命中 `_decision-log.md` 一行，是說明「repo 網址 `gowerlin` 被 `gower` 樣式命中屬誤判」的舊文字（`016e960b` 已在 `origin/main`，同 D895）→ 不處理。新 commit 訊息與新增內容的金鑰樣式（`sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`PRIVATE KEY`、`batcap.`）0、真名樣式 0。
- `git push origin main`：`f3650bb3..b0654552`。`v0.8.4-pre.2` 未被使用 → `gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.4-pre.2` → run `50597765275`（headSha `b0654552`）。
- 本版內容：PLAN-078 W0～W4（API 額度 key、API 額度終端分頁、片段 api-tab、工作區預設、繼承 key 提示、遮罩補強）＋ T1151 CLAUDE.md 瘦身（docs）。未改安裝程式 / holder / quit 路徑 → NSIS 重裝驗收不需要。
- CI 綠後：更版重點（草稿已備）→ `CHANGELOG.md` / `release-note.md` / README 檢查 → push → Pages 確認，才回報發佈完成。

---

### D998 2026-12-20 15:43 — U-243：A，W3 / W4 進 main

- 使用者回答 U-243：A（推薦）。`main` 自 `74038415` 只多 `_ct-workorders/**` → 整合 worktree `--no-ff` 併 `main` 進 `ct-merge/T1154` → `--ff-only`：`main` = `b0654552`；`git diff 746b105d main` 產品檔 0 差異。整合 worktree detach；T1154 / T1155 worktree 乾淨 → 移除；`git branch -d` 刪 `ct/T1154`（`94040b52`）、`ct/T1155`（`78c698f0`）、`ct-merge/T1154`（`b0654552`）。

---

### D997 2026-12-20 15:40 — T1156 收單 DONE → 斷點 E；問發版

- SHA 比對：`005dacca` = `74038415`（base）+ `94040b52`（`ct/T1154`）；`746b105d` = `005dacca` + `78c698f0`（`ct/T1155`），與回報一致；合併結果相對 base 21 檔全在 `affects_files`；`main` 自 base 只多 `_ct-workorders/**`。
- 衝突：`credit-mode.ts` 檔尾兩段保留（補回 git 放錯位置的 `}`）、`WorkspaceView.tsx` 只有 import 行、`api-credit-mode.md` 兩節重組（文字未改）；三語系與 CLAUDE.md 自動合併（CLAUDE.md = `ct/T1155`，99,888 字元）。T1155 guard 依塔台規則只改定位到 `apiCreditTab.ts`（`openApiCreditTab` 內 2 處、WorkspaceView 0 處且只經 `handleAddApiCreditTerminal` 呼叫一次），意圖未放寬（接受）。
- 驗收在 `746b105d`：typecheck 0 / 0、vite build、`test:unit` 11,927 通過；指定測試 113 項全過；金鑰樣式 0。實機補跑（因 `WorkspaceView` 手動解衝突）：預設 API 工作區「+」→「終端」與 `api-tab` 片段雙擊都開出 API 分頁 `KEYCHECK:set`，清除 key 後兩者都不建分頁、toast 原因，userData 無 key 片段。
- session 快照已寫；Worker 分頁回收。斷點 E → U-243。
- PLAN-078 第一批（W0～W4，D973）合進 main 後就完整；A-51 真 key 實機確認需要含這些功能的版本 → U-244 問是否發 `0.8.4-pre.2`（版號線 `0.8.4-pre.N`、上一版 `v0.8.4-pre.1`；發版需 push）。W5（面板 API 模式，待互動式 / SDK 帶 key 的對照實測）與 W6（Batches runner，第二階段）未開。

---

### D996 2026-12-20 15:32 — 開合併工單 T1156（模式 ②）

- T1154 / T1155 base 都是 `216a8d0d`，main 之後只多 `_ct-workorders/**`；重疊 `credit-mode.ts`、三語系、`api-credit-mode.md`、`WorkspaceView.tsx` → 比照 T1149 派一張模式 ② 合併工單，整合 worktree 乾淨、`ct-merge/T1154` 從 `74038415` 開。
- 解衝突規則：檔尾獨立段落兩邊保留（T1154 在前）；CLAUDE.md 以 T1155 為準；`WorkspaceView` 的 API 分頁開法改接 T1154 的 `openApiCreditTab`、`isDefault` 保留；T1155 source guard 只准改定位、不得放寬意圖；需改產品邏輯 → PARTIAL。有手動解 `WorkspaceView` / `ThumbnailBar` 衝突時補跑隔離實例實機。
- ff 前斷點 E 問使用者。

---

### D994 2026-12-20 15:29 — T1154 收單 DONE（W3）

- 收單：DONE；`ct/T1154` base `216a8d0d`、validated = head `94040b52`；typecheck 0 / 0、vite build、`test:unit` 11,909 通過（新測試 25 項）；金鑰樣式 grep 0；CLAUDE.md 未改。實機（隔離實例、假 key、Terminal Server 模式）：真滑鼠雙擊 `api-tab` 片段 → 新分頁 `New Terminal · API` 印 `KEYCHECK:set`、目前分頁 0 字元寫入；清除 key 後雙擊不建分頁、toast 原因；userData 42 檔無 key 片段。
- 接受的偏離：W2 的開分頁步驟移到 `src/components/apiCreditTab.ts` `openApiCreditTab`（為了可測試；「+」選單參數與 T1153 相同、測試釘住）；遠端視窗片段淡化＋原因、雙擊由 W2 檢查 toast（不建不送）；互動式 claude 提示只看第一個字與 `-p` / `--print`；舊版 BAT 編輯視窗下拉選單沒有 `api-tab`（不改動作存檔仍保留）。
- 建議的 CLAUDE.md 一行（81 字元）以 T1155〈塔台補充（執行中 #1）〉交給 W4 照原文放入。
- session 快照已寫；Worker 分頁 `--worktree keep` 回收。合併：T1154 與 T1155 都改 `credit-mode.ts`、型別、語系、`WorkspaceView.tsx` → 等 T1155 DONE 後派一張模式 ② 合併工單依序合（比照 T1149），只問一次 ff。
- 真 key 實機確認併入 A-51（片段步驟在 T1154 回報區〈要使用者用真 key 實機確認的步驟〉）。

---

### D992 2026-12-20 15:16 — U-242：A，T1153 進 main

- 使用者回答 U-242：A（推薦）。`main` 自 `0d1a8fd4` 只多 `_ct-workorders/**` → 整合 worktree `--no-ff` 併 `main` 進 `ct-merge/T1153` → `--ff-only`：`main` = `d7d91d3a`；`git diff 76d3efee main` 產品檔 0 差異。整合 worktree detach；T1153 worktree 乾淨 → 移除；`git branch -d` 刪 `ct/T1153`（`89863042`）、`ct-merge/T1153`（`d7d91d3a`）。未 push。

---

### D991 2026-12-20 15:14 — T1153 收單 DONE（W2），直接合併

- 收單：DONE；`ct/T1153` base `f3b46aea`、validated = head `89863042`（26 檔）；typecheck 0 / 0、vite build、`test:unit` 11,884 通過（新測試 70 項）；整個 repo 金鑰樣式 grep 0；CLAUDE.md 99,826 字元（≤ 100k）。實機（隔離實例、Terminal Server 模式、假 key）：入口無 key 時停用、API 分頁 `KEYCHECK:set:54` / 一般終端 `unset`、徽章與 ` · API` 後綴、⏻ 保留、清除 key 後新建與 ⏻ 被拒且原 shell 保留、userData 46 檔無 key 片段。Q-1 照塔台裁示：繼承 `ANTHROPIC_AUTH_TOKEN` → `AUTH_TOKEN_INHERITED` 拒絕。
- 接受的延伸 / 偏離：工作區 / 全域環境變數裡的非空 `ANTHROPIC_AUTH_TOKEN` 也拒絕（同一原因：會進 shell env 並優先於 key）；任務 4 選「renderer 接回時再帶旗標」（冪等 `pty:create` 補 `PtyInstance.creditMode`，不新增存檔）；CLAUDE.md W1 那條結尾因 source guard 改變而改寫（原文留在 docs）；既有測試 `recovery-dispatch-hold.test.ts` 曾因呼叫形狀改變失敗，已改成無旗標時呼叫形狀逐字照舊、既有測試未改。已知限制：接回後清除 key，舊 shell 仍帶舊 key 到結束。
- session 快照已寫；Worker 分頁 `--worktree keep` 回收。
- 直接合併：`bat_worktree_status` 五條成立（main 自 base 只多 `_ct-workorders/**`、validated = head、outOfScope []、conflicts []、dirty []）→ 整合 worktree `ct-merge/T1153` 從 `0d1a8fd4` `--no-ff` 合 `ct/T1153` = `76d3efee`（parent1 `0d1a8fd4`、parent2 `89863042`），產品檔與分支相同 → 斷點 E U-242。
- A-51：真 key 實機確認（API 分頁 `claude -p --output-format json` 的 `apiKeySource` = `ANTHROPIC_API_KEY`、一般終端不是、Console 有用量；選做：互動式提示、⏻ 後重測）。需含 W2 的版本（下一個預覽版或 dev 執行），目前安裝版 `0.8.4-pre.1` 沒有。

---

### D990 2026-12-20 14:49 — 開 W2 T1153

- 依 U-237：A 的順序，T1151 進 main 後開 W2 T1153（M，`isolation: worktree`，yolo）：「+」→「終端 ▸」→「終端（API 額度）」；`TerminalInstance.creditMode: 'api'`（只存旗標），主行程在 `buildPtyEnv` 注入 W1 `apiCreditEnv()` 的 key、拿掉繼承的 `ANTHROPIC_AUTH_TOKEN`；⏻ / recovery / BAT 重開保留；縮圖與標題「API」標示；key 缺失拒建不退回；遠端 `API_MODE_LOCAL_ONLY`；互動式 claude key 詢問畫面只讀偵測、提示一次。第一版不做帶 key 的互動式 Claude CLI（原則 2 修正）。
- CLAUDE.md 只剩約 800 字元餘裕：本單改後總字元數仍須 ≤ 100,000。
- 真 key 的實機確認（API 分頁 `claude -p` 的 `apiKeySource`）收單後轉 A-n。

---

### D989 2026-12-20 14:49 — U-241：A，T1151 進 main

- 使用者回答 U-241：A（推薦）。`main` 自 `2258a7d5` 只多 `_ct-workorders/**` → 整合 worktree `--no-ff` 併 `main` 進 `ct-merge/T1151` → `--ff-only`：`main` = `eb43fb14`；`git diff 9171cf92 main` 產品檔 0 差異。整合 worktree detach；T1151 worktree 乾淨 → 移除；`git branch -d` 刪 `ct/T1151`（`9f676b70`）、`ct-merge/T1151`（`eb43fb14`）。未 push。

---

### D988 2026-12-20 14:47 — T1152 收單 DONE → 斷點 E

- 收單 SHA 比對：`9171cf92` parent1 `2258a7d5`（= `base_main_sha`）、parent2 `9f676b70`（= `ct/T1151` = T1151 validated）；合併結果相對 base 全在 `CLAUDE.md` / `docs/agent-guide/**`；`main` 自 base 只多 `_ct-workorders/**`。驗收在 `9171cf92`：`test:unit` 665 檔 / 11,834 通過；CLAUDE.md 99,199 字元且與 `ct/T1151` 逐字相同；`api-credit-mode.md` 同時有 T1150 更新與 T1151 檔尾；整個 repo 金鑰樣式 grep 0。
- 塔台工單寫錯：T1152 背景說 `thumbnail-preview.md`「兩邊都有改」，實際 T1151 沒改該檔（Worker 指出，接受）。Worker 開工 commit 漏 `Co-Authored-By`（不影響內容）。
- session 快照已寫；Worker 分頁回收。斷點 E（非 yolo）→ U-241，一併問 ff 後刪 `ct/T1151`、`ct-merge/T1151` 與移除 T1151 worktree。

---

### D986 2026-12-20 14:34 — U-240：A，刪已合併分支

- 使用者回答 U-240：A（推薦）。`git branch -d`（不用 `-D`）刪除 `ct/T1147`（`d15464e6`）、`ct/T1148`（`b058ef3d`）、`ct-merge/T1147`（`38fdb075`）、`ct/T1150`（`239ed0d9`）、`ct-merge/T1150`（`1ea8f35a`），全部成功（皆已在 `main` 內）。

---

### D985 2026-12-20 14:34 — U-239：A，T1150 進 main

- 使用者回答 U-239：A（推薦）。`main` 自 `95b8d2b9` 只多 `_ct-workorders/**`（塔台記帳）→ 整合 worktree `--no-ff` 把 `main` 併進 `ct-merge/T1150` → 主 checkout `--ff-only`：`main` = `1ea8f35a`；`git diff 2e936760 main` 產品檔 0 差異。整合 worktree `switch --detach`；`.bat-worktrees/…/T1150` 乾淨 → `git worktree remove`。未 push。

---

### D983 2026-12-20 14:22 — U-238：A，W0 / W1 進 main

- 使用者回答 U-238：A（推薦）。收單 SHA 比對第 5 步：`main` 自 `base_main_sha` `75f0152a` 起只多 `_ct-workorders/**` → 在整合 worktree `--no-ff` 把 `main` 併進 `ct-merge/T1147`（`38fdb075`，parent `ec36bb22` + `893ffd92`），主 checkout `--ff-only` → `main` = `38fdb075`（第 4 步確認）；`git diff ec36bb22 main` 產品檔 0 差異（不重跑驗收）。整合 worktree 已 `switch --detach`。
- 塔台失誤（無影響）：ff 前一行檢查誤用 `ec36bb22^1` 當基準（印出 17），正確基準 `75f0152a` 先前已查為 0，ff 後再以 `git diff ec36bb22 main` 確認 0。
- 清理：`.bat-worktrees/…/T1147`、`T1148` 乾淨，`git worktree remove`（不加 `--force`）。分支 `ct/T1147`、`ct/T1148`、`ct-merge/T1147` 保留，等使用者同意再 `git branch -d`。未 push。
- 派 T1150、T1151（`--isolation worktree`，base `38fdb075`，14:22 皆 `started:`）。

---

### D981 2026-12-20 14:21 — T1149 收單 DONE → 斷點 E

- 收單 SHA 比對：`ct-merge/T1147` = `ec36bb22`；parent 鏈 `ec36bb22`（`aaa1531c` + `ct/T1148` `b058ef3d`）← `aaa1531c`（`75f0152a` + `ct/T1147` `d15464e6`），與回報一致；整合 worktree 乾淨；合併結果相對 base 22 檔全在 `affects_files`；`main` 自 `75f0152a` 起只多 `_ct-workorders/**`。
- 衝突只有 `docs/agent-guide/api-credit-mode.md`（兩邊各自新建）→ 合成一份；CLAUDE.md 兩個 PLAN-078 小節合成「API 額度模式（PLAN-078）」11 行；程式檔 git 自動合併。驗收在 `ec36bb22`：typecheck 0 / 0、vite build、`test:unit` 11,826 通過。手動解衝突只在文件 → 不重跑實機（接受）。
- session id 已在 `session_ids`；session 快照已寫；Worker 分頁回收（exit 0）。
- 斷點 E（非 yolo，D926）：U-238 問使用者是否 ff。ff 做法：`main` 已前進（塔台記帳），先在整合 worktree `--no-ff` 把 `main` 併進 `ct-merge/T1147`，再在主 checkout `--ff-only`。

---

### D980 2026-12-20 14:15 — A-50：完成

- 使用者回答 A-50：完成（建議項：組織月支出上限從 US$200,000 調到約 US$200～220，或另開 workspace 設上限並改用該 workspace 的 key）。具體設定值未回報，塔台不追問；PLAN-078 原則 4「用完就停」的使用者端設定視為已做。儲值 US$19.97 仍會在附送額度用完後被扣（D975），屬使用者已知狀態。
- T1149 已派出（14:15 `started:`）。

---

### D979 2026-12-20 14:14 — 開合併工單 T1149（模式 ②）

- 依 `merge-workorder.md`：T1147 單獨看符合直接合併五條（main 只在 `_ct-workorders/**` 前進），但 T1148 合併時一定與 T1147 衝突（兩邊都改 `CLAUDE.md`、各自新建 `docs/agent-guide/api-credit-mode.md`、`electron/main.ts`、`electron/preload.ts`、`src/types/electron.d.ts`、三語系），而且合併後的樹沒人驗過 → 兩張一起派模式 ② 合併工單（比照 T1145）。
- T1149：整合 worktree `.ct-integration/better-agent-terminal`（乾淨、detached），`ct-merge/T1147` 從 `base_main_sha` `75f0152a` 開，依序 `--no-ff` 合 `ct/T1147`、`ct/T1148`；`api-credit-mode.md` 合成一份、CLAUDE.md 合成一節「API 額度模式（PLAN-078）」≤ 12 行；最後一個 merge commit 上跑完整驗收。
- ff 前斷點 E 問使用者（auto-session on，非 yolo，D926）；ff 時若 `main` 已因塔台記帳前進，先在整合 worktree 把 `main` 併進合併分支再 `--ff-only`。

---

### D978 2026-12-20 14:14 — T1147 收單 DONE（W0）

- 收單確認：DONE；`ct/T1147` base `d13235f8`、validated = head `d15464e6`（commit `c6125b9a`、`d15464e6`）；typecheck 0 / 0、vite build 成功、完整 `test:unit` 11,794 通過（662 檔），新測試 23 項，既有遮罩 / 縮圖測試期望值未改；本單檔無完整金鑰樣式。Q-1 答 A（D976），範圍加 preload / 型別 / docs 兩行。
- 結果：`redactTerminalSecrets` 新規則（`sk-` 前綴、`...` / `…`、末碼 ≥ 4 碼）；縮圖預覽 `redactPreview` 只遮已截短結果、未結束的最後一行不遮（避免切半漏出）；`electron/inherited-api-key-hint.ts` 繼承 key 時記名稱、本機主視窗 toast 一次（IPC `api-key-hint:claim` 本機）。未做執行期實機（工單只要求單元層級）。
- 後續候選：`electron/__tests__/tower-cards.test.ts:111,114` 的假 key 改執行期組字串（併進 W2）；agy 畫面預覽（`terminal-screen-preview.ts`）是否遮罩；CLAUDE.md 約 125k 字元超過 100k 目標，另排瘦身（T0595）。
- session id 已在 `session_ids`；session 快照已寫；Worker 分頁 `--close-worker --delay-ms 10000 --worktree keep`（exit 0）。

---

### D977 2026-12-20 14:13 — T1148 收單 DONE（W1 key 加密保存）

- 收單確認：DONE；`ct/T1148` base `d13235f8`、validated = head `b058ef3d`（13 檔 +1246 / −1）；typecheck 0 / 0、vite build 成功、完整 `test:unit` 11803 通過（661 檔）；新測試 32 項；實機隔離實例 PASS（假 key 儲存 / 測試 HTTP 401 / 清除，userData 40 檔與日誌無 key 片段）；本單檔無完整金鑰樣式（既有 `tower-cards.test.ts` 兩行是 T0905 假字串，未動）。
- 偏差接受：`apiCreditEnv()` 是 async（safeStorage 只有 async 解密）；Linux `basic_text` backend 也視為明文拒存；清除用頁內確認列、無新 Dialog；source guard 放在本單測試檔。
- session id 已在 `session_ids`；session 快照已寫（`--project` worktree）；Worker 分頁 `--close-worker --delay-ms 10000 --worktree keep`（exit 0）。
- 後續：等 T1147 完成後，依序 T1147 → T1148 合併（兩張都改 `main.ts`、preload、型別、語系、CLAUDE.md、`api-credit-mode.md`）；`docs/agent-guide/README.md` 索引合併時補；W2 接線時更新「W1 injects nothing」source guard。

---

### D976 2026-12-20 14:08 — T1147 Q-1：答 A（擴大範圍）

- Worker 問：繼承 key 提示要在 `App.tsx` 接線，必須改 `electron/preload.ts` 與 `src/types/electron.d.ts`（不在 affects_files），另 docs 索引與縮圖預覽文件各一行。塔台判定在工單目標範圍內（renderer 只能經 preload 呼叫 IPC），以 `--answer --choice 1` 答 A，並把四個檔補進工單 `affects_files`。提醒：T1148 也改 preload / 型別，新增內容放成獨立一段，合併順序 T1147 → T1148。

---

### D975 2026-12-20 14:08 — A-49 結案：附送額度支付了實測

- 使用者貼 Console「支出與使用量」總覽與「支出限額」：本月支出 US$0.01；點數餘額 US$19.97（自動儲值已關閉）、可用促銷抵用金 US$199.99；近期帳單 2026-12-20「API credit (Ultra)」免費 US$200.00、2026-10-31 額度授予 US$21.00（已付款）；Claude Code 卡片 US$0.01；組織月支出上限 US$200,000（Scale 層級預設）。
- 判讀：促銷抵用金（附送額度）200.00 → 199.99，等於本月全部支出 US$0.01；本月支出只有 US$0.01，所以儲值 US$19.97 不是本月扣的（使用者記得原本約 20，差額來自 12 月以前）。⇒ T1146 的實測（含 `claude -p`、API、Batches，以及互動式 M6）整體由附送額度支付，與官方「先扣附送、再扣儲值」一致。Claude Code 卡片也是 US$0.01：CLI 帶 key 的請求被歸為 Claude Code 用量，仍由附送額度支付。
- 限制：Console 只顯示到「分」，M6（約 US$0.004）是否單獨由附送額度支付無法從合計拆出；W5（面板 API 模式）前另做一次只跑互動式、金額較大的對照實測。
- 注意：儲值 US$19.97 仍在，附送額度用完後會接著扣儲值（不是立即停）；組織月上限 US$200,000 太高，且「用附送額度的支出也算進月上限」，所以上限要設在附送額度以上（約 US$200～220）才不會擋掉附送額度。A-50 改寫成這件事。

---

### D974 2026-12-20 14:03 — A-49 部分回覆：key 用量 US$0.01

- 使用者貼 Console 截圖：成員表一列「BAT_TEST（API 金鑰）」，支出 US$0.01、已接受的行數 0。與 T1146 估計合計約 USD 0.012 相符，證明實測請求記在這把 key 名下。有「已接受的行數」欄，看起來是 Console 的 Claude Code 用量頁（推論），代表 CLI 帶 key 的請求被歸為 Claude Code 用量；這不能判斷是否由附送額度支付。
- 未解：扣的是附送額度還是儲值餘額；M6（互動式，約 US$0.004）單獨扣哪裡。用量以分為單位，M6 無法從合計拆出。
- 處理：A-49 保留，改問 Billing 頁：附送額度餘額是否少約 US$0.01、儲值餘額是否為 0、auto-reload 是否關閉。若儲值為 0 而請求成功，就表示附送額度確實支付了這些請求（含 M6）。要單獨確認互動式是否由附送額度支付，留到 W5 開工前另做一次較大、只跑互動式的對照實測。

---

### D972 2026-12-20 13:56 — T1146 收單 DONE，下一步交 U-237

- 收單確認：狀態 DONE、commit `406b5bca`（只改工單檔）、實測約 9 次請求、估計約 USD 0.012、暫存目錄已刪、未碰使用者 Claude 設定；工單內 `sk-ant-` 只命中塔台寫的規則文字，無 key 片段。session id 已在 `session_ids`；session 快照已寫；Worker 分頁以 `--close-worker --delay-ms 10000` 回收（exit 0）。
- 重要發現：官方說互動式 Claude Code 不在附送額度涵蓋範圍，但實測互動式帶 key 選 Yes 後照常回答、沒被擋；扣哪裡要 Console 對帳（A-49）。互動模式核准 / 拒用都把 key 末 20 碼寫進 `.claude.json`、詢問畫面也顯示，現行遮罩抓不到。`-p` 的 init `apiKeySource` 可判斷驗證來源（官方未記載）。
- 設計建議（寫入 PLAN-078〈研究結論〉）：API 模式分頁是 shell 分頁、不做帶 key 的互動式 Claude CLI；key 以 safeStorage 加密保存（Linux 明文退回時拒存）；遠端第一版不支援；工作區預設只影響手動一般終端；原則 2 / 4 補充修正；拆 W0～W6。
- 交使用者：U-237（第一批範圍）、A-49（Console 對帳）、A-50（建議設 workspace 月上限）。
- 塔台失誤：收單時一個 bash 指令的雙引號字串含反引號，被當成指令代換，意外執行 3 次沒帶提示詞的 `claude -p`（皆在送出請求前結束，未花額度），Python 也在寫檔前失敗、未改任何檔；改用腳本檔重做（R-G005 第 1 點）。

---

### D970 2026-12-20 13:40 — PLAN-078 → IN_PROGRESS，開研究單 T1146

- 依 D967～D969 開研究單 T1146（type research，P2，不隔離：只寫工單檔，實測腳本放 `%TEMP%/bat-t1146/` 不 commit）；派工 `--mode yolo --interactive`（研究單可問使用者）。
- 塔台補的安全規則（寫在 T1146 memory_overrides）：key 只從使用者準備的檔讀、只出現在單一實測指令的子程序 env，不進 Worker 分頁 env、命令列、檔案、日誌；實測一律用暫存 `CLAUDE_CONFIG_DIR`，不碰使用者的 `.claude` / `.claude.json`；Haiku 5.5、≤ 15 次請求、估計 ≤ USD 1；回報區不寫 key 任何片段。
- A-48：使用者到 claude.ai 連結 Console 組織、在該組織建 API key，存成 `%LOCALAPPDATA%/bat-plan078/anthropic-api-key.txt`（只有一行）。Worker 先做文件與程式研究，key 檔不在時再問。

---

### D969 2026-12-20 13:40 — U-236：A（key 存放研究比較後再決定）

- 使用者回答 U-236：A。研究單比較 safeStorage 加密保存、`apiKeyHelper` 指令、外部環境變數名稱三種，給推薦後再交使用者定案。

---

### D968 2026-12-20 13:40 — U-235：A、B、C、D（四項功能都設計）

- 使用者回答 U-235：A、B、C、D（推薦是 A、B、C，另加 D）。研究單設計：A API 額度模式的新分頁、B 片段標記 API 模式並開新分頁、C 重複 / 批次工作快捷、D 工作區預設 API 模式（研究單須說明 D 對塔台 / Worker 派工的影響，預設應不受影響）。

---

### D967 2026-12-20 13:40 — U-234：B（Worker 也實測）

- 使用者回答 U-234：B（推薦是 A）。Worker 會花少量 API 額度做實測。塔台補充：key 不放進 Worker 分頁的環境（否則 Worker 自己的 claude 也可能改扣 API），只在單一實測指令的子程序 env 出現；規則見 D970。

---

### D965 2026-12-18 14:52 — CT 6.11.0 發布，README 對照更新

- CT 塔台通知（CT D1225）：CT 6.11.0（MINOR）2026-12-18 14:47 發布，Release `ct-v6.11.0` 設為 Latest，marketplace ct / ct-guide 都是 6.11.0。熱檔預算依 `ctReadLimitBytes` 分兩級，要用 3 MiB 預算需 BAT `>= 0.8.4-pre.1`（遠端 bat-server 同版）；沒有欄位時同 6.10.1；契約不變。CT 相容性頁加了「CT v6.11.0 × BAT >= 0.8.4-pre.1」。
- README 版本對照 PLAN-077 那一列補「2026-12-18 發布」、3 MiB 與 CT 相容性頁連結。
- 同版修了 CT BUG-011：12-25 週清查比對 `ask-invalid-input` / `no-message` 次數，分界點是本機三端裝好 6.11.0 的 2026-12-18 14:32。

---

### D964 2026-12-18 14:20 — CT 聯合驗收全部 PASS → PLAN-077 DONE

- CT 塔台通知（CT D1221 / D1223）：CT 6.11.0-pre.1 × BAT 0.8.4-pre.1 聯合驗收 T0669 沒有 FAIL。J1～J3 兩級門檻與提示行、J2 `*sync` 沿用開工值（`bat_whoami` 0 次再呼叫）、J5 / J6 沒有 MCP、J7a 不合理值當成沒有欄位、J7b / J7c Codex 與 agy 塔台用 3 MiB 級、J9 收斂、J10 `--ask` 題目 JSON 真實送出，以模擬 `bat_whoami` 驗；真塔台分頁實機帶 4194304。BAT 的 J4 實機 PASS（D963）、J8 程式證據（D962）CT 已收，J8 列已知未驗、不再實機。
- PLAN-077 改 DONE，`_backlog.md` 移到 Completed。CT 已開 6.11.0 定稿與三端安裝（CT T0670），文件寫「BAT 0.8.4-pre.1 以上」，正式發布後通知 BAT。
- 保留：PoC 分支 `ct/T1137` 與 worktree（舊歷史含真名，不得 push）；範例檔 `%LOCALAPPDATA%\bat-j4-accept\`（不在 repo，可刪）。

---

### D963 2026-12-18 14:18 — A-47：完成 → CT 聯合驗收 J4 實機 PASS

- 使用者原文：「A-47：完成」。使用者以 BAT `0.8.4-pre.1` 開範例工作區看完三件事：① 600,000 B 的 `_decision-log.md` 決策頁讀得到、分批顯示；② 同一檔在檔案頁籤顯示 too large；③ 4,300,000 B 的決策頁顯示「無法讀取」並附上限 4096 KB。
- 已回 CT 塔台。範例檔 `%LOCALAPPDATA%\bat-j4-accept\` 可刪（不在 repo）。

---

### D962 2026-12-18 14:18 — U-233：B → J8 以程式與測試證據回覆

- 使用者原文：「U-233：B」。
- 證據：
  - ① `v0.8.3` 的 `electron/terminal-query-handlers.ts` 沒有 `ctReadLimitBytes`（0 處）；這個欄位從 T1139 才加（`terminal-query-handlers.ts:675`，只給已宣告塔台）。
  - ② `v0.8.3` 的 `fs:readFile` handler 只收 `filePath`（`electron/handlers/fs.ts:313`），超過 `512 * 1024` 就回 `{ error: 'File too large', size }`，沒有 `limit`。新版前端遇到沒有 `limit` 的回答，就顯示「無法讀取」並附 512 KB。
- 測試：`ct-read-limit-t1139.test.tsx`（舊 bat-server 三案：決策頁、總覽、待辦）、`fs-read-limit-t1139.test.ts`、`terminal-query-handlers.test.ts`（whoami 只給塔台），3 檔 54 個測試全過（2026-12-18 14:18 本機）。
- 未實機（使用者選 B）。已回 CT 塔台。

---

### D961 2026-12-18 13:39 — CT 聯合驗收 J4 / J8：BAT 端準備範例檔

- CT 塔台（BMad-Guide T0669，CT D1220）請 BAT 協助 J4、J8 兩個要看 BAT 畫面的情境。CT 已實機確認：0.8.4-pre.1 的塔台分頁 `bat_whoami` 帶 `ctReadLimitBytes: 4194304`；BAT 重開後同一 PTY 接回，role tower 與 towerContract 2 都還在。
- 範例工作區（合成資料，驗收完可整個刪）：`%LOCALAPPDATA%\bat-j4-accept\j4-600k`（`_ct-workorders/_decision-log.md` 600,000 B、6,128 筆範例決策）、`%LOCALAPPDATA%\bat-j4-accept\j4-4300k`（4,300,000 B、43,541 筆）。內容全是 `D00001`… `範例決策 #n（SAMPLE）`。
- J4 步驟（A-47）：
  1. BAT 新增工作區 `j4-600k` → 塔台 › 指揮塔 › 決策：讀得到，只畫前 300 列＋「顯示更多」。
  2. 同一工作區的檔案頁籤開 `_ct-workorders/_decision-log.md`：顯示 too large（一般讀檔上限 512 KiB 不變）。
  3. 新增工作區 `j4-4300k` → 決策頁：顯示「無法讀取」並附上限 4096 KB。
- J8 怎麼驗交 U-233（遠端連舊 bat-server 需要還沒升級的遠端 profile）。

---

### D960 2026-12-18 11:17 — `v0.8.4-pre.1` 發佈

- push：掃描閘門 0 筆後 `f6c438c4..47d0f6d5`（改寫後的 61 個 commit），文件 `47d0f6d5..b27dec7c`。filter-branch 備份 ref 已刪。
- `pre-release.yml` run `50212516439` success，release `v0.8.4-pre.1`（prerelease，4 個安裝檔，2026-12-18T03:14:09Z）＋ `server-bundle-v0.8.4-pre.1`（7 個檔）。更版重點以 `gh release edit` 寫入；CHANGELOG / release-note / README（版本對照加一列）commit `b27dec7c`。Pages run `50215869958`。
- 內容：PLAN-077 W1～W5（T1139 / T1140 / T1141）、BUG-282（T1143）、T1142 兩個小修。待驗收：BUG-282（發版後週清查看日誌）、BUG-269（macOS 回報者）。NSIS 重裝驗收：本版不需要（未改安裝程式路徑）。
- 通知 CT 塔台實際版號，可開始聯合驗收 J1～J10。

---

### D957 2026-12-18 10:46 — U-231：A → 發 `0.8.4-pre.1`

- 使用者原文：「U-231：A」（選單被中斷後以文字回答；塔台推薦 A）。發版含 push `main`（發版必要），push 前照 D176 跑 `.private/` 檢查樣式。發版後寫更版重點、同步 README / release-note / CHANGELOG，通知 CT 塔台實際版號（CT 聯合驗收 J1～J10）。

---

### D956 2026-12-18 10:46 — U-230：A → T1141 合進 main

- 使用者原文：「U-230：A」。處置：整合 worktree 開 `ct-merge/T1141`（從 `main`）`--no-ff` 合 `ct/T1141` → `main` `--ff-only`；刪 T1141 worktree、`ct/T1141`、`ct-merge/T1141`。結果：`ct-merge/T1141` merge commit `e279c412`（^1 `f8a59b00` ^2 `ff540dea`），`main` ff 到 `e279c412`；T1141 worktree、`ct/T1141`、`ct-merge/T1141` 已刪。

---

### D955 2026-12-18 10:44 — T1141 收單：重讀跳過沒變的檔

- 使用者原文：「T1141 完成」。T1141 DONE（session `6deb1b26`），`ct/T1141` `ff540dea`（base `f95831a6`，含 T1145 合併結果）。
- 內容：唯一實作 `src/lib/ct-read-cache.ts`（`fs:stat` 的 mtime 與 size 都相同才沿用；stat 失敗 / 形狀不符 / 上次錯誤一律重讀；工單 8 個並行），指揮塔與待辦分頁共用；↻ 全讀、面板隱藏或換工作區清掉。533 張工單一輪：沒變 151.6 → 12.8 ms、讀 9.57 MB → 0 B；localhost WSS 144.8 → 14.8 ms。D952 收尾：封存詳情讀取帶 CT 讀取上限、`ct-tower-overview.md` 過時句改正、CLAUDE.md 補 T1143。
- 偏差（接受）：範圍外新檔 `src/lib/ct-read-cache.ts`（共用工具，理由同 T1139）；兩個既有測試的 `fs:stat` mock 改成內容一改 mtime 就變（斷言未改）；drift 遙測只在工單重新解析時送。
- 驗證：兩個 typecheck 0、vite build、相關 28 檔 306 測試與 `test:unit` 全套通過；隔離實例實機 PASS。
- 直接合併判準：worktree-status dirty 0、conflicts []、validated = head；`f95831a6..main` 只有 `_ct-workorders/**`。ff 前照斷點 E 問使用者（U-230），發版時機問 U-231。`--close-worker T1141 --worktree keep` exit 0。

---

### D954 2026-12-18 10:28 — U-229：A → ff 進 main 並清理

- 使用者原文：「U-229：A」（選單被中斷後以文字回答；塔台推薦 A）。
- 處置：依收單 SHA 比對第 5 步，在整合 worktree 對 `ct-merge/T1139` `--no-ff` 合併 `main`（兩者差異只有 `_ct-workorders/**`，不重跑驗收），再 `git merge --ff-only ct-merge/T1139`；之後整合 worktree 離開合併分支、`git worktree remove`（不加 `--force`）T1139 / T1140 / T1142 / T1143，刪 `ct/T1139`、`ct/T1140`、`ct/T1142`、`ct/T1143`、`ct-merge/T1139`。結果：整合 worktree 合併 `main` 的 merge commit `dda1c453`（^1 `17d9d33c` ^2 `338f4a97`，差異只有 `_ct-workorders/**`）；`main` ff `338f4a97..dda1c453`（36 個產品檔）。四個 worktree 已 `worktree remove`、五個分支 `branch -d` 已刪，整合 worktree detached 於 `dda1c453`。保留中：`ct/T0885`、`ct/T1136`、`ct/T1137`（各自 worktree）。接著派 T1141。

---

### D953 2026-12-18 10:27 — T1145 收單：合併驗收全綠，等 ff 確認

- 使用者原文：「T1145 完成」。T1145 DONE（session `878edb52`）。
- merge commit：`8ed87a7d`（^1 `a94c4b49` ^2 `0ec8667b` T1139）→ `64263184`（^2 `8da520cd` T1140，`CLAUDE.md` / `ct-tower-overview.md` 兩邊保留）→ `519367ef`（^2 `c3aaa5dd` T1142）→ `17d9d33c`（^2 `c063849d` T1143，`main.ts` 自動合併）。驗收在 `17d9d33c`：兩個 typecheck 0、vite build、`test:unit` 658 檔 / 11,760 測試全過；範圍外檔案無。
- 收單 SHA 比對：① base = `a94c4b49` ✓ ② 四個分支 head = 各自 validated ✓ ③ parents ✓ ⑤ `main` 之後前進到 `097e10ad`，`a94c4b49..main` 只有 `_ct-workorders/**` → ff 前在整合 worktree 再 `--no-ff` 合 `main` 一次（產品樹相同，不重跑驗收）。
- 後續：T1145 指出 `ct-tower-overview.md` 合併後兩句過時 → 併入 T1141。`--close-worker T1145` 已排程。

---

### D951 2026-12-18 10:18 — T1139 收單：PLAN-077 W1＋W2 完成

- 使用者原文：「T1139 完成」。T1139 DONE（session `15bbb0ae`），`ct/T1139` `0ec8667b`（base `504de3bc`）。
- 內容：`fs:readFile(path, { maxBytes })` 夾在 512 KiB～8 MiB，不帶（含 `null`）逐字不變；常數與夾值唯一在 `src/lib/file-read-limit.ts`（`CT_FILE_READ_LIMIT_BYTES` = 4,194,304）；CT 讀取（`readCtFile`、總覽 `readOverviewFile`、待辦 `readOptional`）帶 4 MiB；錯誤多回 `limit`，語系改 `{{limitKb}}`，總覽錯誤補大小；`terminal:whoami` 只對 `role === 'tower'` 回 `ctReadLimitBytes`，`bat_whoami` 帶出並加摘要。
- 偏差（接受）：新增範圍外檔 `src/lib/file-read-limit.ts`（renderer 與主機要共用常數，`fs.ts` 不能被 renderer import）；`_tower-config.yaml` 錯誤也補大小；PLAN 補優先級讀取維持不帶參數。
- 驗證：兩個 typecheck = 0、vite build、`test:unit` 全套通過；headless wire level 測試；隔離實例實機 PASS（635,020 B 決策日誌在決策頁讀得到、檔案頁籤顯示 too large、塔台 whoami 有 `ctReadLimitBytes=4194304`、一般分頁沒有）。
- 合併：`git merge-tree` 與 `ct/T1142`、`ct/T1143` 無衝突；與 `ct/T1140` 在 `CLAUDE.md`、`docs/agent-guide/ct-tower-overview.md` 有文字衝突。塔台決定等 T1140 完成，四張開一張合併工單同批處理（解 docs 衝突、補 CLAUDE.md 一句 T1143、全套驗證），合進 main 後再派 T1141。`--close-worker T1139 --worktree keep` exit 0。

---

### D950 2026-12-18 10:17 — T1143 收單：BUG-282 FIXED

- 使用者原文：「T1143 完成」。T1143 DONE（session `733077ce`），`ct/T1143` `c063849d`（base `504de3bc`）。
- 內容：`ClaudeSessionPersistence` 記恢復用的暫定 session id（只在 main 記憶體、不寫 `claude-sessions.json`），SessionStart 一到就丟；Worker 路徑經 `resumeInterruptedDispatchAgent` 的 `onResumedSession`，使用者分頁路徑以 `onPtyExit` 候選＋恢復後的 dismiss 呼叫確認（30 s 內）；結束紀錄順序：現值 → 被中斷清單（BUG-271）→ 暫定值；恢復後 60 s 沒 SessionStart 記 `launch-suspect … resumed without session-start`（前 8 碼）。
- 驗證：兩個 typecheck = 0、vite build 成功、相關 13 檔 240 測試與 `test:unit` 全套通過；實機需 Windows 關機，交下次週清查看日誌。已知限制：暫定值不跨 BAT 重開。後續建議：CLAUDE.md「Terminal Server 存活判定與 recovery」節補一句 T1143（合併時處理）。
- worktree-status：ahead 1、behind 10（只有塔台檔）、dirty 0、conflicts 0；與 `ct/T1142` 的 `git merge-tree` 無衝突（兩單都改 `electron/main.ts`）。`--close-worker T1143 --worktree keep` exit 0。

---

### D949 2026-12-18 10:14 — T1142 收單：兩個小修完成，待同批合併

- 使用者原文：「T1142 完成」。T1142 DONE（session `cd2d820c`），`ct/T1142` `c3aaa5dd`（base `504de3bc`）。
- 內容：`highlightCodeBlock` 先查 `hljs.getLanguage`，沒註冊就顯示逸出後純文字；補註冊 `powershell`、`dos`（含 `batch`）、`nginx`（hljs chunk +7.2 kB）。`secondInstanceInfoFlag`：argv 恰為 `--version` / `-v` / `--help` / `-h` 時不開視窗、只記旗標名；installer-quit 路徑不變。
- 驗證：兩個 typecheck = 0、vite build 成功、`test:unit` 全套 653 檔通過；隔離實例實機 PASS（日誌 0 行 `Could not find the language`；`--version` 視窗數 1 → 1）。
- worktree-status：ahead 1、behind 8（只有塔台檔）、dirty 0、conflicts 0、範圍外 0。合併：等 T1139 / T1140 / T1143 完成後同批處理（T1143 也改 `electron/main.ts`）。`--close-worker T1142 --worktree keep` exit 0。

---

### D948 2026-12-18 10:12 — T1144 收單：`--ask` 非 JSON 的原因在 CT 摘要措辭

- 使用者原文：「T1144 完成」。T1144 DONE（session `448acdae`，唯讀，只 commit 工單檔）。
- 結論：15 次（T1138 的 14 次＋12-18 1 次）都是 claude＋Git Bash 分頁的 Worker 照規定先 Write 檔再 `<` 送入，但檔案是純文字 `.txt` 而不是 JSON；不是 shell 轉送或 BAT 解析問題。`ct-exec/SKILL.md:370` 摘要只寫「question text on stdin」，JSON 格式只在 `yolo-mode.md` § Worker 端 3-A；Worker 失敗後讀了才改對（15 / 15）。另有 4 次 `no-message`（漏位置參數）。
- 處置：結論與建議措辭轉 CT 塔台；BAT 端「`not-json` 時多印一行期望形狀」列低優先候選，不開單（CT 改措辭即可根治）。
- 範圍備註：Worker 為判斷送入方式另以唯讀方式讀了這 15 個 Worker 的 Claude Code 對話紀錄（只取工具名、副檔名、能否解析，未輸出內容）；工單沒有明列此來源，已在回報區揭露。
- 收單：`--close-worker T1144` 已排程。

---

### D947 2026-12-18 10:07 — 開唯讀研究 T1144：`bat-notify --ask` stdin 非 JSON 的分布

- 來源：CT 塔台（BMad-Guide）回覆 T1138 的提醒：CT 6.0.2 起已規定題目先寫檔再 `<` 送入，請 BAT 提供 14 次失敗的專案、agent、shell 與錯誤前幾字，以判斷修 CT 措辭或開 BUG。
- 依使用者指示（需要 CT 配合時通知 CT 塔台）由塔台開唯讀小單 T1144（yolo），結果轉 CT。

---

### D946 2026-12-18 10:07 — U-228：A → 刪除記憶體取樣目錄

- 使用者原文：「U-228：A 刪除（推薦）」（選單回答）。
- 刪前檢查：`sample.ps1`（7,337 B）、`samples.csv`（33,031 B，T1138 已判讀）、隱藏空目錄 `.sonar`；排程 `BAT-mem-sampling` 已不存在。已刪除，`Test-Path` = False。

---

### D945 2026-12-18 10:07 — U-227：A、B、C、D → 開四項後續

- 使用者原文：「U-227：A W4 封存決策詳情, B W5 重讀省流量, C 兩個小修（推薦）, D BUG-271 剩餘缺口」（選單複選，塔台推薦 C）。
- 處置：W4 與 W3 都改決策頁，併成 T1140；W5 改的檔與 T1139 重疊，開 T1141 `depends_on: [T1139]`、T1139 合進 main 後才派；C → T1142；D → 開 BUG-282（low，FIXING）→ T1143。

---

### D944 2026-12-18 10:07 — U-226：A → `ctReadLimitBytes` 只給已宣告塔台

- 使用者原文：「U-226：A 只給塔台（推薦）」。欄位名定為 `ctReadLimitBytes`（值為位元組數 4194304，由回答該分頁的主機給），寫進 T1139。

---

### D943 2026-12-18 10:07 — U-225：A → PLAN-077 走選項 B，4 MiB／3 MiB

- 使用者原文：「U-225：A 4 MiB／3 MiB（推薦）」。
- 處置：開 T1139（W1 `fs:readFile` 呼叫者上限參數＋ W2 `ctReadLimitBytes`）、T1140（W3 決策頁分批顯示，併 W4）；CT 預算規則（有欄位時 = 上限 × 0.75，否則 400 KB）由 CT 定案（CT D1213）。已通知 CT 塔台最終數字、欄位名與預計版號 `0.8.4-pre.N`。

---

### D942 2026-12-18 09:50 — T1138 收單：週清查第 4 次，BUG-271 CLOSED

- 使用者原文：「T1137 完成T1138 完成」。
- T1138 DONE（唯讀，session `d80062c0`）：7 次升級全部接回 holder；4 次關機都寫出結束紀錄；停頓診斷（T1100）0 筆，BUG-273 仍缺資料；CI 18 run 0 失敗；記憶體主行程斜率 0.38 MB/小時（未達 T1092 門檻），renderer 隨分頁數成長列再觀察；T1091 / T1097 / T1107 / T1112 本期沒被觸發。
- BUG-271 → CLOSED：2 次「關機前 Terminal Server 先死」後，被 recovery 中斷的 10 個分頁全部帶 session（`v0.8.3`）。剩餘缺口（一鍵恢復後沒回報 SessionStart 的分頁）是另一種情況，交 U-227。
- 新的小問題：markdown 預覽未註冊語言記成 ERROR（53 行，畫面正常）；`BetterAgentTerminal.exe --version` 會在執行中的 BAT 開新視窗（2 次）；日誌 89% 是 helper auth / disconnect 與 `Thumbnail render`。給 CT 的提醒（`bat-notify --ask` stdin 不是 JSON 14 次）併入 PLAN-077 通知 CT 時一起轉達。
- 取樣排程 `BAT-mem-sampling` 已由 Worker 移除；目錄因多一個空的隱藏 `.sonar` 照工單規定未刪，交 U-228。
- 收單：`--close-worker T1138` exit 0；`reminders.weekly-log-review` 改 last_at 2026-12-18、due 2026-12-25。session 快照本次略過（收單快照腳本未跑）。

---

### D941 2026-12-18 09:50 — T1137 收單：讀檔上限研究建議選項 B

- T1137 DONE（session `c6484236`，PoC `0acf6d17` 在分支 `ct/T1137`，base `e55268c9`；主 checkout 只改工單檔）。
- 結論：讀與解析都不是瓶頸（4 MiB 狀態檔 IPC 15 ms、解析 ≤ 7 ms、localhost WSS 31 ms）；瓶頸是決策頁每列都畫（1 萬列切頁 263 ms、清空搜尋 429 ms，約 2,000～3,000 列以上就會卡）。512 KiB 是上游作者檔案預覽的保護值，沒有工單說明理由；全面放寬會讓檔案頁籤 / PathLinker 預覽大檔卡頓。
- 建議：選項 B＝W1 `fs:readFile` 加呼叫者上限參數（不帶 = 512 KiB，只有 CT 讀取帶 4 MiB）＋ W2 `bat_whoami` 回報 `ctReadLimitBytes`（舊 BAT / 舊 bat-server 沒有欄位 → CT 維持 400 KB）＋ W3 決策頁分批顯示；CT 預算 3 MiB 只在有欄位時採用。不做 C（舊 BAT 會靜默少掉封存決策）。候選 W4 封存詳情、W5 重讀省流量。
- 待使用者決定：U-225（方向與數字）、U-226（`ctReadLimitBytes` 給誰）、U-227（後續單）；決定後通知 CT 塔台與 專案A 塔台（使用者指示需要 CT 配合時通知 CT 塔台）。
- 收單：`--close-worker T1137 --worktree keep` exit 0（worktree 與分支保留）。

---

### D940 2026-12-18 09:38 — 派 PLAN-067 第 4 次週清查 T1138

- 使用者原文：「一起派」（回應塔台提問：週清查原排 12-17、已逾期一天，要不要與 T1137 一起派）。
- T1138：唯讀清查 2026-12-10 19:51 之後的日誌、T1092 一週記憶體 CSV、CI 失敗；附帶 BUG-271 日誌驗收、停頓診斷日誌（BUG-273）、BUG-278 殘留候選、`test:unit` 負載逾時觀察、`debug-20261214-110742.log` 日誌量。yolo、不互動，比照 T1087。
- 依 T1092 原安排，讀完 CSV、報告 commit 後由 Worker 移除排程 `BAT-mem-sampling` 與取樣目錄（目錄只有 `sample.ps1`、`samples.csv` 才刪）。

---

### D939 2026-12-18 09:36 — 開 PLAN-077 與研究單 T1137：評估放寬 BAT 讀檔上限

- 使用者原文：「讀檔上限 開 PLAN 和研究工單」；開工後追加「需要 CT 配合請通知 CT 塔台」。
- 來源：專案A 塔台 HANDOVER（2026-12-15，該專案 commit `dada787dd`）與 CT 塔台訊息（CT D1210）：CT 決策日誌「索引保留全部決策」與 BAT 讀檔上限 512 KiB／CT 預算 400 KB 衝突，請 BAT 評估上限能否放寬、大檔效能、選項 C（讀封存檔索引）、其他熱檔是否一起放寬。
- 處置：PLAN-077 IN_PROGRESS、優先級 medium（兩個發起方都說不急，塔台自訂）；研究單 T1137 `isolation: worktree`（分支 `ct/T1137`，PoC 在 `experiments/read-limit-eval/`），唯讀盤點＋合成大檔量測，不改產品程式與 CT 檔。
- 評估完成後回覆 CT 塔台與 專案A 塔台；需要 CT 配合的部分通知 CT 塔台（使用者指示）。已先通知 CT 塔台本單開立。

---

### D938 2026-12-14 17:05 — T1136 收單：維持 Node，PLAN-076 結案，PoC 分支只保留

- 使用者原文：「T1136 收單：PLAN-076 結案，分支保留」；另在 Worker 分頁回答 T1136 的 Q-A（接受「維持現狀」、結案）與 Q-C（`ct/T1136` 只保留分支、不合併），兩者已記在 T1136〈互動紀錄〉。Q-B（附帶 Bun 時的 LGPL 重新連結義務）因不附帶 Bun 而不需回答。
- T1136 DONE：PoC commit `c036b549`（分支 `ct/T1136`，base `1522c141`，只含 `experiments/bun-eval/`）；主 checkout 只改工單檔；報告頁為私人 Artifact（URL 在 T1136 回報區）。
- 結論：七個模組都維持 Node，不開實作工單。依據：真實環境 hook 92,502 次回報 p99 13 ms，約用掉 1.8 s 時限 3%；Bun 只省 helper 啟動 12–13 ms；node-pty 在 Bun 下 Linux 0/5；`process.binding` 不存在使 Linux fd 防護失效；`hrtime` 從程序啟動起算、`console.error` 在 `FORCE_COLOR` 下加色碼，會讓 BUG-197／198 的晚到保護與 CT 的 stderr 判讀靜默失效；單一執行檔約 110 MiB，附帶 Bun 會超過安裝檔上限（D196）。
- 再評估的觸發條件（hook 時限吃緊、Bun 修好 Unix tty 讀取、需要 helper 不依賴使用者的 node）寫在 T1136〈建議下一步〉。
- 收單：Worker 分頁 `--close-worker T1136 --worktree keep` exit 0（worktree 與分支保留）；session 快照已寫（`_insights/session-stats/2026-12.json`）。

---

### D937 2026-12-14 15:56 — U-224：C → PLAN-076 優先級 🔴 High

- 使用者原文：「U-224：C」（選單被關閉後以文字回答；塔台推薦 A Low，使用者選 C）。
- PLAN-076 `priority: high`，backlog 同步。

---

### D936 2026-12-14 15:56 — U-223：A → PLAN-076 IN_PROGRESS，開研究單 T1136

- 使用者原文：「U-223：A」。
- 開 **T1136**（research，P1，L）：Node 專屬依賴盤點、helper 在 Node / Bun 下的啟動時間與行為對照、`bun build --compile`、node-pty 在 Bun 下能否運作、headless bat-server 與工具鏈影響、發佈／授權／防毒、各模組推薦總表；產出回報區＋長文報告頁。
- 比照 T0885（D305，使用者當時指示實驗用 worktree）以 `--isolation worktree` 派工，分支 `ct/T1136`，PoC 在 `experiments/bun-eval/`；Bun 用免安裝執行檔放在 PoC 目錄，不全域安裝、不改 PATH。互動：`research_interaction: true` → `--interactive`（`auto-session: on`）。

---

### D935 2026-12-14 15:53 — 開 PLAN-076：評估 BAT 哪些模組適合改用 Bun

- 使用者原文：「*plan 評估 BAT 那些功能模組適合用 Bun 改寫, 有甚麼優缺點, 風險」。
- 開 PLAN-076（IDEA，暫定 🟢 Low）。塔台初評（未實測，寫在單內〈塔台初評〉）：Electron 主行程 / renderer、Terminal Server／PTY holder、Linux fd 防護、前端打包不適合；helper 腳本（尤其 `bat-hook.mjs` 啟動時間與單一執行檔）可評估；headless bat-server 列長期實驗；工具鏈收益小。參考 PLAN-066（D306～D308）：記憶體大頭不在 JS 執行環境，PTY 持有已由 T0887 在 Node 端解決。
- 等 U-223（下一步：研究工單 T1136 唯讀盤點＋repo 外 PoC／只盤點／先記錄）、U-224（優先級）。

---

### D934 2026-12-13 16:44 — BUG-280 / BUG-281 使用者實機驗收通過 → CLOSED

- 使用者原文：「通過」（回應 D933 列的兩項驗收：Markdown 預覽面板資料夾按鈕與檔案樹右鍵「在檔案管理員中開啟」會開檔案總管並選取該檔；從不能預覽的檔切到 md 不再閃前一檔）。
- BUG-280、BUG-281 → CLOSED（`closed_reason` 寫明 `v0.8.3` 安裝版實機驗收）。熱區 FIXED 剩 BUG-269 / BUG-271（等外部回報）。

---

### D933 2026-12-13 16:36 — `v0.8.3` 正式版已發佈

- **CI**：release run `49085357350` 全綠（prepare、typecheck、tests、server-bundle ×3＋manifest、三平台 build、release；choco skipped）。
- **Release**：`v0.8.3` 非 prerelease、GitHub Latest（2026-12-13T08:33:18Z = 16:33 台灣），4 個安裝檔（`.exe` / win `.zip` / `.dmg` / `.AppImage`）；`server-bundle-v0.8.3` 7 個檔。
- **更版重點**：T1135 草稿 `_ct-workorders/_release-notes-v0.8.3.md` → `gh release edit --notes-file`，已確認不是自動內容；CHANGELOG `[0.8.3] — 2026-12-13` 與 `publishedAt` 日期一致；release-note、README、`npm version 0.8.3`（`da380d48`）。
- **push**：去識別＋金鑰掃描只命中已推過的已知誤判（決策日誌引用 `gowerlin` 那行）→ push `092b6745..d52f1ab8`。
- **網站**：Pages run `49087794569`（`d52f1ab8`）build / link-check / deploy 全綠。
- **通知**：以跨 session 訊息告知 CT 塔台（`BMad-Guide · Tower`）本版與送出勾選（僅供參考）。
- **BUG**：BUG-280 / 281 FIXED，隨本版發佈，等使用者裝正式版驗收（本版新增項目未經預覽版）；NSIS 重裝驗收不需要（D930）。

---

### D932 2026-12-13 16:14 — T1135 收單；刪 T1133 / T1134 分支與 worktree

- T1135 DONE（`da380d48`，未 push）：草稿 `_ct-workorders/_release-notes-v0.8.3.md`、CHANGELOG `[0.8.3] — 2026-12-13`、release-note、README（待辦分頁清單加送出勾選、版本對照表加一列 BAT `>= 0.8.3` / CT `>= 6.2.0`）、`npm version 0.8.3`；去識別 0 命中。精簡掉 `v0.8.2` 三條與本版無關的已知事項（塔台接受）。發佈日期待 release 建立後核對 `publishedAt`。
- 使用者指示刪 `ct/T1133`、`ct/T1134`、`ct-merge/T1133`：三條都已是 `main` 的祖先、兩個 worktree 乾淨 → `git worktree remove`（不加 `--force`）後 `git branch -d`。只剩 `ct/T0885`、`ct/T0886`。

---

### D931 2026-12-13 16:06 — T1133 / T1134 收單，U-222：A → ff 進 main、接著發 0.8.3；BUG-281 FIXED

- T1133 DONE：`e2e/t1129-inbox-send-checked.spec.ts`（B 段假 TUI 預設跑、A 段真 claude 以 `BAT_E2E_REAL_MODEL=1` 才跑，haiku＋`--strict-mcp-config`）；兩種跑法 PASS；只動 `e2e/` 與 docs 一行。
- T1134 DONE：`FilePreview` render 期依路徑重設（`renderedPath`），不用 `key`（會重設 Preview / Source 選擇）；新測試 4 項、file-tree 測試全過；實機對照：修正前「新檔名＋舊大小」重現、修正後不再出現；T1095 同檔刷新保留捲動。
- 收單核對：兩張 validated = head（`6997d695` / `adec3f9b`）、outOfScope 0、conflicts []、dirty []、去識別掃描 0 命中；兩張 base 相同（`198d7f80`）、改動不相交。整合 worktree 依序 `--no-ff` 合併 T1133（`dc227075`）、T1134（`b0bf7ce1`）；T1134 合在 T1133 之後與它驗過的樹只差 T1133 的 `e2e/` spec 與 docs 一行（不在 typecheck / vitest 範圍），塔台另在 `b0bf7ce1` 跑 `npm run typecheck` = 0、file-tree 測試 27 項通過；完整 typecheck / tests 由 `release.yml` 關卡再跑。
- U-222：A（斷點 E）。把 main 的工單記帳合進 `ct-merge/T1133`（`1da6dbc9`）後 `--ff-only`；產品樹與 `b0bf7ce1` 相同。Worker 分頁排程回收（`--worktree keep`）。BUG-281 → FIXED。

---

### D930 2026-12-13 15:17 — 改發 `0.8.3` 正式版（取代 D929 的 pre.7）

- 使用者原文：「改發版號 0.8.3 正式版」。
- 流程比照 `v0.8.2`（D792 / D793）：T1133 / T1134 收單合併 → push `main`（push 前去識別＋金鑰掃描）→ 於 `main` 頂端打 `v0.8.3` tag 並 push 觸發 `release.yml`（版號由 tag 反解）→ CI 期間派版本文件工單（更版重點草稿：本版新增＋0.8.3-pre.1～pre.6 線重點＋已知事項；CHANGELOG `[0.8.3]`、release-note、README 版本對照、`npm version 0.8.3`）→ CI 綠後 `gh release edit --notes-file`、確認不是自動內容 → 文件 commit / push → 確認 Pages。
- 關卡：W6 `windows-upgrade-acceptance.yml` 最近一次 `48556704377`（2026-12-10，`759f27a0`）success；之後 `build/installer.nsh`、`installer-quit-request.ts`、`upgrade-interruption.ts`、`pty-holder.*`、`session-end-record.ts`、`win-stdio-inherit.ts` 都沒改（`electron/main.ts` 只有 IPC 接線、對話框語言、視窗前景）→ 不重跑 W6、不需 NSIS 完整重裝驗收。typecheck / tests 由 `release.yml` 的關卡跑。
- 注意：本版新增的 T1129 / T1130 / T1131 / T1134 沒有經過預覽版，BUG-280 / 281 隨正式版發佈後由使用者驗收（使用者決定）。

---

### D929 2026-12-13 15:14 — 候選開單：BUG-281＋T1134、T1133；處理後發 0.8.3-pre.7

- 使用者原文：「刪分支 … , 候選開單, 處理後再發版 pre.7」。
- 開 BUG-281（low，FIXING）＋ T1134（P3、S、worktree）：`FilePreview` 切檔瞬間沿用前一檔 state（T1130 觀察），修正須保留 T1095 同檔背景重新整理的捲動與內容。
- 開 T1133（P3、S、worktree）：把 T1129 臨時實機 spec 收進 `e2e/t1129-inbox-send-checked.spec.ts`；真 claude 段預設跳過、環境變數才跑，假 TUI 段預設跑。原檔由塔台複製到 `.private/handoff/`（gitignore，避免工單寫出其他 session 暫存的家目錄路徑）。
- 兩張改動不相交（`FileTree.tsx` vs `e2e/`），同時派工。之後：收單合併 → push（push 前去識別＋金鑰掃描）→ `pre-release.yml -f version=0.8.3-pre.7` → 更版重點與 README / release-note.md / CHANGELOG.md；安裝程式 / holder / quit 路徑沒改，不需 NSIS 完整重裝驗收。

---

### D928 2026-12-13 15:14 — 刪 T1129～T1131 分支與 worktree

- 使用者指示刪 `ct/T1129`、`ct/T1130`、`ct/T1131`、`ct-merge/T1129`、`ct-merge/T1130`。五條都已是 `main` 的祖先；三個 worktree 皆乾淨 → `git worktree remove`（不加 `--force`）後 `git branch -d`。只剩 `ct/T0885`、`ct/T0886`（PLAN-066 保留）。

---

### D927 2026-12-13 15:11 — T1132 收單，U-221：A → T1129＋T1131 ff 進 main；BUG-280 FIXED

- T1132 回報 DONE：`ct-merge/T1129` 上依序 `--no-ff` 合併 `ct/T1129`（`adf414c4`，parent1 `5181af1b`、parent2 `b36c5b9f`）與 `ct/T1131`（`0646d569`，parent1 `adf414c4`、parent2 `ef8062ec`），兩次無衝突（三語檔 git 自動合併）；在 `0646d569` 上 typecheck ×2 = 0、vite build、`test:unit` 11,657 通過（`shared-conout` / `headless-*` 也過）；三語檔 JSON 合法、T1129 / T1130 的鍵都在；範圍外檔案無。
- 塔台核對：跑驗收的 SHA = 整合分支 head；main 自 base_main_sha 起只前進 `_ct-workorders/**`；去識別掃描 0 命中。
- U-221：A（斷點 E）。main 期間多了塔台的工單記帳 commit，先把 main 合進 `ct-merge/T1129`（`a58653ec`，只帶 `_ct-workorders/**`）再 `--ff-only`；產品樹與驗收過的 `0646d569` 相同。整合 worktree 已 detach。
- BUG-280 → FIXED（等安裝版驗收）。三張（T1129 / T1130 / T1131）都還沒發版。T1132 Worker 分頁排程回收。分支未刪（要使用者授權）。

---

### D926 2026-12-13 15:07 — T1131 收單；改由合併工單 T1132 一起合併（執行中 #1）

- Worker 回報（狀態寫 FIXED，塔台改為工單 `DONE`）：新本機 IPC `shell:show-item-in-folder` → `handleShowItemInFolder`（只收絕對路徑，絕對路徑判斷抽成 `isAbsoluteLocalPath`、`handleOpenPath` 共用、行為不變）；Markdown 預覽 ↗ 與檔案樹右鍵檔案改用它、資料夾照舊 `openPath`；右鍵文字 i18n；兩個入口只在確定本機視窗顯示（原本遠端視窗也會顯示，已收掉）。
- 驗證：typecheck 兩個 0、vite build、`test:unit` 11,611 通過、相關 8 檔 228 項；隔離實例實機：右鍵檔案 / `.ps1` / 預覽 ↗ → `showItemInFolder` 1 次、`openPath` 0 次、無確認框；右鍵資料夾 → `openPath`。
- 收單核對：validated = head = `ef8062ec`、outOfScope 0、conflicts []、dirty []、main 只前進 `_ct-workorders/**`、去識別掃描 0 命中 → 直接合併判準成立；但整合 worktree 正被 T1132 使用（不能兩條合併分支同時進行），改在 T1132 加〈塔台補充（執行中 #1）〉：T1129 之後再 `--no-ff` 合併 `ct/T1131`、驗收在最後一個 merge commit 跑一次，並以跨 session 訊息提醒 T1132 Worker 重讀。
- 更正 D925 回覆：塔台 `auto-session` 是 `on`（非 yolo），模式 ② 驗收全綠後**仍要斷點 E 問使用者**才 ff，不會自動 ff。
- Worker 分頁排程回收（`--worktree keep`）。BUG-280 維持 FIXING，進 main 後改 FIXED。

---

### D925 2026-12-13 15:05 — T1129 收單；直接合併判準第 1 條不成立 → 開並派合併工單 T1132（模式 ②）

- Worker 回報 DONE：⏸ / 🙋 各加「送出勾選（N）」，勾選列合成一則多行訊息；主行程 `BracketedPasteTracker` 唯讀掃描 `ESC[?2004h/l`，已開才寫一次 bracketed paste＋一個 Enter，否則回 `invalid`、視窗逐行送；多行保留 / Esc 規則從嚴（`menuEscDecisionForLines` 每行都 `esc` 才送）。
- 偏離（塔台接受）：`checkInboxAnswer` 不放寬（既有測試斷言多行回 `multiline`，不得改斷言），另加 `checkInboxAnswerMessage`；主機內部 `multiline-unsupported` 對外回 `invalid`（與舊 bat-server 同一條退回路）；實機 spec 未 commit（`e2e/` 不在範圍）。
- 驗證：typecheck 兩個 0、vite build、`test:unit` 11,620 通過；停止條件查證：內嵌 claude 2.1.331 bracketed paste 兩行＋一個 `\r` = 一個回合；隔離實例實機 A（真 claude 一則兩行只回一次）/ B（不開 bracketed paste 的假 TUI 退回逐行）PASS。去識別掃描 0 命中（回報區已用 `<使用者資料夾>`）。
- 收單核對：`validated_sha` = `head` = `b36c5b9f`、outOfScope 0、conflicts []、dirty []；但 `main` 自 base `d852396d` 起多了 T1130 的產品檔（三語檔、`file-browser.css`、`FileTree.tsx`…）→ 判準第 1 條不成立 → 模式 ② 合併工單 T1132（base_main_sha `5181af1b`），Worker 合併並重跑完整驗收；yolo：驗收全綠且無範圍外檔案 → 塔台自動 ff。
- Worker 分頁排程回收（`--worktree keep`）。

---

### D924 2026-12-13 14:57 — 使用者更正「在檔案總管開啟」原意 → 開 BUG-280（low）、開並派 T1131

- 使用者原文：「「在檔案總管開啟」 其實是用檔案總管瀏覽 focus 在該檔」（回應 D923 的 Worker 觀察）。
- 塔台查證：BAT 沒有 `shell.showItemInFolder` 的 IPC；`MarkdownPreviewPanel` ↗ 用 `shell.openPath(filePath)`（等於開檔），`FileTree` 右鍵「Open in Explorer」對檔案開上層資料夾（不選取）、文字寫死英文；工作區右鍵開資料夾本身（正確）。
- 開 BUG-280（low，FIXING）與 T1131（P3、S、`isolation: worktree`）：主行程新增本機 IPC（只收絕對路徑、重用既有判斷、不 proxied、不給 helper），兩個入口改用；資料夾項目與工作區右鍵照舊；遠端視窗不顯示。範圍由塔台定（斷點 C），T1130 / T1109 的開檔按鈕不動。

---

### D923 2026-12-13 14:55 — T1130 收單，U-220：A ff 進 main

- Worker 回報 DONE：預覽標題列 ↻ 右邊加「↗ 以應用程式開啟」，所有選取檔案都顯示，只在確定本機視窗（`useIsKnownLocalWindow`，比工單寫的 `useIsRemoteWindow` 為假更嚴，偵測完成前不閃出，塔台接受）；經既有 `shell.openPath`，未新增 IPC、未改主行程守門。
- 收單核對：`validated_sha` = `head_sha` = `8d886cf8`；`bat_worktree_status` outOfScope 0、conflicts []、dirty []、touchesCtWorkorders false；main 只前進 `_ct-workorders/**`；去識別與金鑰樣式掃描 0 命中。typecheck / vite build / 新測試 5 項＋ file-tree 23 項 / 實機（隔離實例：md 呼叫 `openPath` 1 次、`.ps1` 跳主行程確認、取消後 0 次）PASS。
- 整合 worktree `--no-ff` 合併成 `d2918a9e`（parent2 `8d886cf8`）；main 期間多了塔台的 `b715be20`（只改工單檔），再把 main 合進 `ct-merge/T1130`（`33458ab6`，只帶工單檔）後 `--ff-only` 進 main。產品樹與 `8d886cf8` 相同。
- U-220：A（breakpoint E）。Worker 分頁已排程回收（`--worktree keep`）。分支 `ct/T1130`、`ct-merge/T1130` 未刪（刪分支要使用者授權）。
- Worker 觀察兩點列為候選、不開單：`FilePreview` 切檔瞬間沿用前一檔狀態；`MarkdownPreviewPanel` ↗ title 與行為不符。

---

### D922 2026-12-13 14:46 — 檔案頁籤預覽標題列加「以應用程式開啟」，開並派 T1130

- 使用者要求（附截圖）：md 檔 preview 在檔名與 ↻ 旁加「以應用程式開啟／編輯」，用副檔名註冊的程式開啟檢視或編輯。
- 塔台查證：T1109 只在「不能預覽的檔案卡片」提供以系統程式開啟（`SYSTEM_OPEN_EXTENSIONS` 白名單只管那張卡片）；主行程 `shell:open-path`（`handleOpenPath`）對執行檔與含巨集 Office 檔本來就先確認。
- 塔台定範圍（YOLO 斷點 C 自行決定，事後回報）：預覽中的**所有檔案**都顯示，不限 md；只本機視窗；只經既有 `shell.openPath`，不新增 IPC、不改主行程守門。
- 開 T1130（P3、S、`isolation: worktree`）。與 T1129 都改 `src/locales/*.json`（不同鍵），合併時依序處理。

---

### D921 2026-12-13 14:34 — U-219 自由回答：只送標題有勾選的題；開並派 T1129

- 使用者原文：「U-219：只送標題有勾選的」。
- 讀成：按鈕送的是列標題勾選框（`DismissCheck`，放棄批次用的那個）勾起來的題，按鈕名稱因此叫「送出勾選（N）」，⏸ / 🙋 各一個（D920）；沒勾選的列不送。勾選了但沒有可送的選擇（⏸ 沒選、「其他」空白；🙋 失敗說明空白）→ 整批不送並提示；🙋 勾選列預設送 `A-n：完成`，失敗輸入框有說明則送 `A-n：失敗 <說明>`；已送出過的列勾選照送（標重送）；送前頁內確認。
- 開 T1129（P2、M、`isolation: worktree`）：一區一則多行訊息（D919），終端塔台用 bracketed paste，判斷不了就退回逐行；多行的保留與選單 Esc 規則從嚴；單行行為逐字不變。

---

### D920 2026-12-13 14:33 — U-218 自由回答：⏸ 與 🙋 都支援，各區各有自己的「全部送出」

- 使用者原文：「U-218：兩種都支援, 但分開個別的 「全部送出」」。
- 讀成：⏸ 待你決定與 🙋 待你執行各有一個「全部送出」（比照「全部放棄」／「全部略過」每區一個），各自只送該區的題，一區一則多行訊息（D919）；不做跨兩區的單一按鈕。
- 未決：U-219（包含哪些題）。

---

### D919 2026-12-13 14:32 — U-217：A，待辦分頁「全部送出」以一則多行訊息送進塔台

- 背景：使用者提出待辦分頁 ⏸ 多題目前逐題送出，塔台處理第一題後後續卡住、塔台分多次回合浪費 token；有「全部放棄」但沒有「全部送出」，希望事先填好每一題再一起送。
- 塔台查證：CT `memory-protocol.md`〈回答格式與解析〉已寫「一則訊息有好幾行回答時逐行處理」；BAT `checkInboxAnswer` 目前擋多行（`multiline`）。
- 決定（U-217：A）：一則多行訊息，每題一行，只改 BAT、CT 不必動。終端塔台以 bracketed paste 送多行，Worker 需先實機確認 claude 分頁不會在換行處送出。
- 未決：U-218（範圍：⏸＋🙋 或只有 ⏸）、U-219（包含哪些題）。兩題定了才開工單。

---

### D918 2026-12-13 12:50 — 刪 T1128 分支、push 前去識別改寫未 push 歷史、收工 push

- 使用者指示「刪分支 ct/T1128 和 ct-merge/T1128，收工，push」→ `git branch -d` 兩條（`440de1c2` / `109277cd`）。
- push 前跑 `.private/` 檢查樣式：T1128 回報區（Worker 寫的 `chore: T1128 report, DONE (ct)` commit `178f6df5`）有 3 處真實家目錄路徑（截圖子目錄的絕對路徑），違反 D176；與 D896 同一類問題。
- 處置：比照 D896「修改未 push 的 commit」，以 `git filter-branch --tree-filter` 只對 `origin/main..main` 改寫，把該檔的家目錄路徑換成 `<使用者資料夾>`；產品 commit `440de1c2` 不變，回報 commit 改為 `26836fa4`、merge commit 改為 `982e9a5f`、收單 commit 改為 `4db483ef`。備份 ref `refs/original/` 已刪，整合 worktree detach 到新 `main`。改寫後全部檢查樣式與金鑰樣式 0 命中。
- 收工清單照 `session-wrapup.md` 跑完；封存第一百六十三 session 收工快照與第一百六十五～一百六十七 session 開工紀錄（INDEX 183 / 184）；push。
- 觀察（未開單）：Worker 回報區寫絕對路徑時會帶出家目錄，已第二次發生（D896、本次）。可考慮在驗收工單範本的 `memory_overrides` 固定加「回報區路徑寫 `<使用者資料夾>`」。

---

### D917 2026-12-13 12:25 — T1128 收單，U-216：A ff 進 `main`

- T1128 DONE（`ct/T1128` `440de1c2`，`validated_sha` = `head_sha`）：新增 `e2e/fixtures/acceptance-shots.ts`（`acceptanceShotsDir(id)`，版號取自 `expectedInstalledVersion`、取不到用 `unknown`；時間在 module 層算一次並經 `BAT_E2E_SHOTS_STAMP` 帶給 worker，失敗換 worker 也同一個目錄），6 支 spec 改用。驗證：`playwright test --list` 6 支、安裝版 `0.8.3-pre.6` `t1124` × 2（兩個子目錄、第一次檔案仍在）、`t1121` × 1 全 PASS。
- Worker 自行判斷：`t1104` 原本沒有寫死目錄（截圖在 `e2e-results/`，每次執行被清），也改寫到 `shotsDir()`、JSON 多寫一份；塔台接受（符合 U-215：A 的目的）。
- 直接合併判準五條成立（main 只在 `_ct-workorders/**` 前進、validated = head、範圍外 0、衝突 0、dirty 0）；收單 `--close-worker --worktree keep` exit 0；整合 worktree `ct-merge/T1128` `--no-ff` → `109277cd`（parent1 `178f6df5`、parent2 `440de1c2`，產品樹 = head）。
- 斷點 E：使用者回答「U-216：A」→ `--ff-only`，`main` = `109277cd`；整合 worktree detach、T1128 worktree 移除。分支 `ct/T1128` / `ct-merge/T1128` 保留到使用者同意刪除。
- （D918 補註：push 前改寫未 push 歷史後，本條的 merge commit 是 `982e9a5f`，parent1 `26836fa4`、parent2 `440de1c2` 不變；`109277cd` / `178f6df5` 已不在 `main`。）

---

### D915 2026-12-12 04:27 — A-46：完成，BUG-279 CLOSED

- 使用者回答「A-46：完成」：已安裝 `v0.8.3-pre.6`，在契約 2 塔台實機驗收 BUG-279 的 ① 題目一出現就在待辦分頁回答、② 回合結束後才回答且下一回合又開同一題，通過。
- BUG-279 FIXED → CLOSED（驗證依據：交付版 `v0.8.3-pre.6` ＋ A-46 實機驗收）；從 `user_actions` 移除 A-46。

---

### D914 2026-12-12 04:24 — `v0.8.3-pre.6` 發佈完成，開 A-46

- 使用者指示「CI 綠燈後直接做發版收尾」。Pre-Release run `48862924224`（`30ddcddb`）全部 job 綠燈；release 2026-12-12 04:16 (UTC+8) 建立（prerelease）。
- 更版重點以 `gh release edit --notes-file` 改寫（修正 BUG-279、待驗收 BUG-279 / 269 / 271、建議 CT >= 6.10.1、arm64 行、Full Changelog `v0.8.3-pre.5...v0.8.3-pre.6`）。
- `CHANGELOG.md` / `release-note.md` / `README.md`（協作對照表加 BUG-279 列，建議 CT `>= v6.10.1`）→ `4e669bdc`；push 前 `.private/` 樣式與金鑰樣式掃描 0 命中；push `30ddcddb..4e669bdc`。
- Pages run `48867390150` build / deploy / link-check 全綠（lychee 1809 個連結、0 錯誤）；首頁下載區版號 `0.8.3-pre.6`。
- NSIS 重裝驗收：本版不需要（未改安裝程式路徑）。
- 開 A-46：安裝 pre.6 後實機驗收 BUG-279（〈處置〉驗收 ①②）。

---

### D913 2026-12-12 03:55 — U-214：A，刪除已合併的 T1126 分支

- 使用者選 A。`git branch -d ct/T1126`（`00639c18`）、`ct-merge/T1126`（`30ddcddb`）已刪；兩者都已合併進 `main`，沒有推到遠端。
- 使用者在 `*clear` 排程的換新倒數期間回答，依 BAT 規則打字會取消換新；要換新時重新說 `*clear`。

---

### D912 2026-12-12 03:53 — T1127 收單，T1126 進 main，觸發 pre.6

- T1127（模式 ②，yolo，無提問）DONE：
  - merge `bf4696f3`，parent1 / parent2 = `feb8b7dd` / `00639c18`，無衝突、無範圍外檔案。
  - 在 merge commit 上：typecheck 0 / 0、`test:unit` 11574 passed（645 檔）、vite build 成功、e2e t0787 2 passed。
- 收單 SHA 比對五步：
  - ①～③ 符合。
  - ⑤ `main` 合併期間只在 `_ct-workorders/**` 前進 → 整合分支再併 `main` 得 `30ddcddb`。
  - ④ `--ff-only` 後 `main` = `30ddcddb`。
- yolo：驗收全綠＋無範圍外檔案，照模式 ② 規則自動 ff。
- 清理：T1126 worktree 已移除；整合 worktree detach；`ct/T1126`、`ct-merge/T1126` 分支保留到使用者同意刪除。
- push：
  - 掃描命中 1 筆，是 T1127 `integration_worktree` 的 `@Gower_Labs` 路徑。`origin` 上已有 335 個工單檔、58 張合併工單用同樣寫法，這是專案工作目錄而非家目錄或客戶名，屬誤判。
  - 已 push。
- 已觸發 `v0.8.3-pre.6`（run `48862924224`，`30ddcddb`）。CI 綠燈後照 L150 完成：更版重點 → `CHANGELOG.md` / `release-note.md` / README 對照表 BUG-279 列（建議 CT >= 6.10.1）→ push → Pages 綠、首頁版號、link-check → 請使用者實機驗收 BUG-279（A-n）。

---

### D911 2026-12-12 03:49 — CT 6.10.1 發布，交接 RESOLVED

- CT 塔台通知：`ct-v6.10.1`（2026-12-12 03:44 +0800，BMad-Guide D1198，PLAN-032 DONE）。
  - 寫入順序：先 commit，再一個 Edit 寫 `awaiting_user`＋`menu_open`，接著自檢、開選單。仍是建議。
  - AskUserQuestion header = 題號：成為規則。
  - 契約不變，BAT 不必升級。
- 處置：
  - `_handover-2026-12-12-menu-open-same-write.md` → RESOLVED，附發布紀錄。
  - T1126 (a) 保留：舊寫法、舊 CT、`opened_at` 早於選單實際開啟。
  - `v0.8.3-pre.6` 的 README 對照表在 BUG-279 那列註明「建議 CT >= 6.10.1」（(b) 依賴 header 題號；舊 CT 的 header 不一定是題號，(b) 不動作，(a) 照常）。
- 本塔台本 session 載入的是 CT 6.10.0（`ct_version` 不改），下次開工會載入 6.10.1。

---

### D910 2026-12-12 03:41 — U-213：A，T1126 合併並發 `v0.8.3-pre.6`

- 使用者選 A。
- 合併前重查判準：第 2～5 條成立（`validated_sha` = head、`outOfScopeFiles` 空、無衝突、乾淨）。但第 1 條不成立：T1126 base `36510d39` 之後，`main` 除 `_ct-workorders/**` 外多了 pre.5 發佈文件 `CHANGELOG.md` / `README.md` / `release-note.md`（`2b95be4f`）。這 3 個檔與分支不重疊。
- 依 merge-workorder 規則不走直接合併，改派合併工單 T1127（模式 ② `conflict`，base `feb8b7dd`）：在整合 worktree 合併，跑完整驗收（typecheck、test:unit、build、e2e t0787）。驗收全綠且沒有範圍外檔案，塔台在 yolo 下 `--ff-only`。
- ff 後 push，發 `v0.8.3-pre.6`；之後寫更版重點、更新 repo 文件。（03:41 塔台曾先寫成「五條全部成立」，重查後更正。）

---

### D909 2026-12-12 03:40 — T1126 收單：BUG-279 FIXED

- T1126 回報（yolo、worktree；提問 1 次 Q-1 範圍擴大，`--answer` A 附三條件，Worker 照做）：`ct/T1126` `23fdcc70` / `00639c18`（ahead 2、乾淨、無超出範圍檔、無衝突）。
- 驗證：
  - typecheck 0 / 0。
  - `test:unit` 11574 passed（645 檔）；新測試 5 檔 44 項。
  - e2e t0787 2 passed（跑在 `23fdcc70`；`00639c18` 只改日誌寫法與文件，未重跑 e2e）。
- 實作：
  - (a) 視窗首見 < 60 s 的新題、回合中 → `menu-pending` 扣住。
  - (b) hook 回報 AskUserQuestion header 題號；每題都已回答並送出 → 送 Esc 關選單。
  - `BAT_HOOK_SET` 不升，理由合理，接受。
- 實測與推斷：hook payload 形狀依 claude 2.1.331 二進位推斷，未以真模型實測。實機驗收補上。
- 處置：
  - 工單 `FIXED` → `DONE`（L177）。
  - BUG-279 → FIXED（Fixing 1 → 0、Fixed 2 → 3）。
  - `--close-worker … --worktree keep` exit 0。
  - 合併與是否發 `v0.8.3-pre.6` 交使用者（U-213）。

---

### D908 2026-12-12 03:24 — A-45：完成，BUG-278 CLOSED

- 使用者安裝 `v0.8.3-pre.5` 後回報完成 A-45（BUG-278〈處置〉的實機驗收 4 項）。
- 處置：BUG-278 FIXED → CLOSED；`_bug-tracker.md` Fixed 3 → 2、Closed 137 → 138。
- 週清查（PLAN-067）繼續搜 `CHECKPOINT false-draft` 與 `single-key not answer`，追其他誤判來源（Ctrl+W、vim 模式等殘留）。

---

### D907 2026-12-12 03:17 — `v0.8.3-pre.5` 發佈完成

- Pre-Release run `48852320955`（`f54564f0`）全綠：typecheck、tests、三平台 build、server-bundle、release。安裝檔 4 個，與 pre.4 相同。發佈時間 2026-12-12 03:14 (UTC+8)。
- 更版重點已以 `gh release edit --notes-file` 寫入。
- `CHANGELOG.md` / `release-note.md` 已更新；README 的 CT 協作版本對照表補 BUG-278 一列。以上合在 `2b95be4f` 一起 push。
- push 前掃描命中 1 筆，是 repo 網址 `gowerlin` 被 WSL 家目錄對照詞 `gower` 命中，屬誤判（同 D895），照常 push。
- Pages run `48856496333` 三個 job 綠燈、link-check 0 錯誤，首頁版號 `0.8.3-pre.5`。
- NSIS 重裝驗收：本版不需要（未改安裝程式路徑）。
- 待驗收：BUG-278（A-45 實機 4 項）、BUG-269、BUG-271。

---

### D906 2026-12-12 03:13 — CT 回覆 `menu_open` 交接：採納，CT 6.10.1

- CT 塔台以跨 session 訊息回覆（BMad-Guide D1195 / D1196，PLAN-032，定稿單 T0665）。
  - 寫入順序：先 commit，再用一個 Edit 同時寫 `awaiting_user` 與 `menu_open`，接著自檢並立刻開選單。
  - `AskUserQuestion` 每題 header 只放題號（`U-n` / `XX-U-n`），每題恰好一個題號。agy `ask_question` 不規定。
- T1126 (b) 依賴的 header 約定成為 CT 契約，T1126 不需調整。6.10.1 發布前 CT 仍是兩步寫法，(a) 仍需要。
- 交接檔改 ACKNOWLEDGED；CT 發布 6.10.1 後會寫正式回覆檔並通知。
- 後續候選：BAT README 的 CT 對照表在 6.10.1 發布後視需要更新。

---

### D905 2026-12-12 03:10 — A-44：完成，交接檔已轉交 CT

- 使用者回報已把 `_handover-2026-12-12-menu-open-same-write.md` 轉交 CT 塔台（BMad-Guide · Tower）。
- 交接檔維持 OPEN，等 CT 回覆：是否採納同一筆寫入，以及選單 header 是題號能不能當成穩定契約。T1126 的 (b) 依賴後者，CT 回覆不同時再調整。

---

### D904 2026-12-12 03:05 — U-212：A，BUG-279 → T1126＋交接 CT

- 使用者回報：CT 寫入問題、BAT 已顯示，但終端還沒出現選單時 BAT 就送出回答，之後選單出現並卡住，不會收到 Esc 再接 BAT 回答。
- 判讀（BAT 日誌）：4 次都是回答直接送出（`reason=none`）後 2.7～9.3 s 選單才打開，最後都由使用者用滑鼠關掉。
  - 3 次讀到 `menu_open=none`：CT 寫 `awaiting_user` 到加 `menu_open` 之間的空檔。
  - 1 次 `menu_open` 已寫，但回合已結束，T1021 只在回合中才扣住。
  - 同期走 `menu-pending` 的回答都正常。
- U-212：A（使用者在文字回覆）→ BUG-279（medium）FIXING → T1126：
  - (a) BAT 第一次看到不到 60 s 的新題、回合進行中 → 即使沒有 `menu_open` 也先扣住。
  - (b) PreToolUse hook 多回報選單 header 題號（只收 `U-n` / `XX-U-n`）；每題都已從待辦分頁送出 → BAT 送 Esc 關選單。
- 另寫 `_handover-2026-12-12-menu-open-same-write.md` 給 CT 塔台：建議同一筆寫入 `awaiting_user` 與 `menu_open`，並確認選單 header 是題號的穩定性。CT 塔台不在 session 清單，請使用者轉交。

---

### D903 2026-12-12 02:52 — U-211：A，T1125 合併並發 `v0.8.3-pre.5`

- 使用者選 A。
- 直接合併判準第 3 條原本不成立：有 7 個超出範圍的檔。收單時塔台已核對這些檔都是任務 4 必需，所以補進 T1125 `affects_files` 後重查判準，再走模式 ①。
- 合併後 push、發 `v0.8.3-pre.5`，接著寫更版重點與 repo 文件。
- 版號：`0.8.3-pre.N` 線的下一號是 pre.5（不超過 pre.9）。

---

### D902 2026-12-12 02:49 — T1125 收單：BUG-278 FIXED

- T1125 回報（yolo、worktree，無提問；三則執行中補充都已讀到並完成）：`ct/T1125` `382ea098`（ahead 1、乾淨、無衝突）。
- 驗證：typecheck 0 / 0、`test:unit` 11525 passed（640 檔）、vite build 成功、e2e t0787 2 passed。
- 判讀：情境 2 推斷是點分頁的滑鼠回報或全形數字，兩者都修並加 `single-key not answer` 診斷日誌。清空判斷採按鍵推算 (a)，Ctrl+W 未納入。
- 超出 `affects_files` 的 7 檔都是任務 4 必需，接受。
- 處置：
  - 工單 `FIXED` → `DONE`（L177）。
  - BUG-278 → FIXED（Fixing 1 → 0、Fixed 2 → 3）。
  - `--close-worker … --worktree keep` exit 0。
  - 合併與是否發 `v0.8.3-pre.5` 交使用者（U-211）。

---

### D901 2026-12-12 02:28 — T1125 執行中補充 #3：清空後等 5 秒再放行

- 使用者追加：「偵測到清空輸入後 5 秒送出，而不是一空即送，避免馬上又輸入」。
- 處置：任務 8 判定輸入框被清空時，要等連續 5 秒沒有使用者輸入（新常數 `NOTIFY_HOLD_DRAFT_EMPTIED_QUIET_MS` = 5000）才放行；期間按鍵就重新計時，打字就回到有草稿。Enter、Ctrl+C、hook 清草稿、「立即送出」、「我沒在輸入」的放行時機不變。橫條顯示倒數。

---

### D900 2026-12-12 02:22 — T1125 執行中補充 #2：清空輸入框回到沒有草稿

- 使用者追加：「曾經輸入又清空輸入區後應該也算沒有輸入」。
- 處置：T1125 加〈塔台補充（執行中 #2）〉任務 8：Backspace 刪到空、Ctrl+U、Esc Esc 等實測成立的清空方式回到沒有草稿。判斷方式由 Worker 在 (a) 按鍵推算（推算不準就放棄）與 (b) 唯讀讀畫面之間評估。保守方向與 D228 不變。這也完成 BUG-270 收單時延後的項目（D847），`_tower-state.md` todo 那條改指向本單。

---

### D899 2026-12-12 02:17 — T1125 執行中補充 #1：焦點與切換不算輸入

- 使用者追加：「切換頁籤或工作區或 focus 到輸入區但未輸入，不應被當有輸入」。
- 處置：T1125 加〈塔台補充（執行中 #1）〉任務 7：切換分頁 / 工作區 / 視窗、點擊或聚焦輸入區產生的寫入（焦點回報、滑鼠回報、自動回應等）在草稿判斷與調查紀錄上一律中性；`lastUserInputAt` 等「使用者輸入」的既有語意不在範圍內，維持原樣。驗收與 `memory_overrides` 同步補一條。

---

### D898 2026-12-12 02:12 — U-210：A，開 BUG-278 → 修正 T1125

- 使用者回報專案E 塔台「Worker 幾乎每次都卡住、要到塔台按一下 Enter，塔台沒在輸入」，指示看 BAT 日誌判斷（不看即時狀況）。
- 判讀（`debug-20261211-152051.log`）：Worker 的 Enter 40 次中 33 次 3 秒內開始新回合、7 次併入進行中的回合處理；提問通道 22 題答覆都即時送到。卡住的是契約 2 塔台的 `draft` 保留誤判：① AskUserQuestion 選單內打自由回答（`during prompt`）送出後草稿留著（扣 96 s、103 s）；② 評分調查列的數字鍵被算成草稿（扣 39 s，按 Enter 時沒有 `user-prompt-submit`，輸入框確實是空的）。
- U-210：A → BUG-278（medium）FIXING、修正單 T1125（worktree、yolo）。使用者追加：卡住時畫面明顯標示原因、「我沒在輸入（回報誤判）」按鈕寫 `[notify-hold] CHECKPOINT false-draft …` 日誌檢查點並放行（使用者動作，不違反 D228），供週清查統計。

---

### D897 2026-12-11 03:25 — U-209：A，`ct/T1124` 合併進 main

- 使用者在選單與待辦分頁都回答 A（同一個答案，處理一次）。
- `git merge --no-ff ct/T1124` → `main` `5738ef7d`（只新增 `e2e/t1124-acceptance-pre4.spec.ts`）；worktree 已移除（乾淨）、分支已刪。未 push。

---

### D896 2026-12-11 03:25 — T1124 收單：`v0.8.3-pre.4` 安裝版驗收 PASS，BUG-277 CLOSED

- 使用者已安裝 `v0.8.3-pre.4` → T1124（yolo、worktree，無提問）。
- BUG-277 PASS：`t1121` E4（zh-TW）/ E2-remote（en）各 1 次，對話框標題、訊息、說明、按鈕與 T1123 原文逐字相符，說明不再出現「可以連到…遭拒」；新 spec `e2e/t1124-acceptance-pre4.spec.ts` 直接斷言 `legacy` 說明全文並排除舊 trust 說明，安裝版 2 次 PASS（`ct/T1124` `aef32ec3`，未合併）。`t1121` 其他案例全 PASS。
- T1122 回歸 PASS：`t1116` 版號斷言讀到 `0.8.3-pre.4`（`installed-package-json`），1 passed。
- 處置：BUG-277 → CLOSED；`_bug-tracker.md` Fixed 3 → 2、Closed 136 → 137。
- 去識別化：Worker 回報區寫了 6 處真實家目錄路徑，塔台改成 `<使用者資料夾>` 並 amend 未 push 的收尾 commit（`396d979f` → `7bd8f7e4`），未推歷史已無家目錄路徑。
- 觀察：`t1121` / `t1116` 的截圖目錄寫死，重跑會覆寫上次驗收的截圖（記候選，未開單）。合併交使用者：U-209。

---

### D895 2026-12-11 03:19 — `v0.8.3-pre.4` 發佈完成

- **CI**：pre-release run `48619873640`。第 1 次 macOS 兩個 job 因 GitHub macOS arm64 runner 容量不足、排不到機器被取消（0 個 step），release skipped；`gh run rerun --failed` 第 2 次全綠，release 與 `server-bundle-v0.8.3-pre.4` 建立（2026-12-11 03:15 (UTC+8)，prerelease，4 個安裝檔）。
- **更版重點**：`gh release edit --notes-file`（修正 BUG-277、待驗收、已知事項），已確認不是自動內容。
- **repo 文件**：`CHANGELOG.md` 新增 `[0.8.3-pre.4] — 2026-12-11`、`release-note.md` 新增本版，`eeecf356` 已 push；README 無需更新。
- **網站**：Pages run `48626386964` build / link-check / deploy 全綠，link-check 0 錯誤；首頁下載區版號 `0.8.3-pre.4`。
- **NSIS 重裝驗收**：本版不需要（未改安裝程式路徑），直接以 .exe 安裝即可。
- **流程更正**：push 前的金鑰樣式檢查與 push 寫在同一行（`;` 串接），檢查命中也不會擋下 push。這次命中 1 筆是誤判（封存決策原文列出檢查樣式名稱 `PRIVATE KEY` 等），但之後要先看檢查結果、確認 0 筆才 push。

---

### D893 2026-12-11 02:45 — 使用者指示「發 0.8.3-pre.4」：push `main` 並觸發預覽版

- push 前檢查：`.private/` 去識別化樣式 9 組、本次推送 diff 的金鑰樣式與家目錄路徑，全部 0 筆。
- `main` push 到 `origin`（`5aa03f0a`）；`gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=0.8.3-pre.4` → run `48619873640`。
- 本版內容：BUG-277（T1123）；另含驗收 spec（T1121 / T1122，只動 e2e）。NSIS 重裝驗收：本版不需要（未改安裝程式路徑）。

---
### D891 2026-12-11 02:37 — U-208：A，T1122 合併；T1123 收單通過也直接合併

- 使用者在選單選 A。`git merge --no-ff ct/T1122` → `main` `cb81f964`（只動 e2e）；worktree 已移除（乾淨）、分支已刪。未 push。
- T1123 收單驗證通過就直接合併，衝突或驗收沒過才問。

---
### D890 2026-12-11 02:36 — T1122 收單 DONE：驗收 spec 版號改讀安裝版

- `ct/T1122` `7c7c98a1`（只動 e2e）：新增 `e2e/fixtures/installed-version.ts`（`BAT_E2E_EXPECT_VERSION` → 安裝版 `resources/package.json` → 都沒有就跳過並記原因）；`t1116`、`v071-pre2` 改用它。
- 驗證：安裝版 `0.8.3-pre.3` 跑 t1116 1 passed（版號斷言 PASS，其他結果與 T1121 相同）；`BAT_E2E_EXPECT_VERSION=0.0.0` 時只有版號斷言失敗（不是空斷言）；型別檢查 0 錯誤。
- 合併交使用者：U-208。

---
### D889 2026-12-11 02:31 — U-207：A、B，開 T1122（驗收 spec 版號改讀安裝版）、BUG-277 → T1123（舊式遠端 profile 失敗說明）

- 使用者在待辦分頁回答 U-207：A、B（選單沒開）。
- A → T1122：`e2e/t1116-acceptance-pre2-b.spec.ts` 與 `e2e/v071-pre2-acceptance.spec.ts` 的寫死版號斷言，改成優先讀 `BAT_E2E_EXPECT_VERSION`、否則讀安裝版 `resources/package.json`（只改 e2e）。
- B → 開 BUG-277（low，直接 FIXING）→ T1123：沒有釘選指紋的舊式 profile 改用自己的三語說明（沒有連線、請重新配對），其他原因的文字不變。
- 兩張改的檔不重疊，並行派工（yolo、worktree）。

---
### D888 2026-12-11 02:31 — U-206：A，`ct/T1121` 合併進 main

- 使用者在待辦分頁回答 U-206：A（選單還沒開）。
- `git merge --no-ff ct/T1121` → `main` `971d57de`（只新增 `e2e/t1121-acceptance-pre3.spec.ts`）；worktree 已移除（乾淨，未加 `--force`）、分支 `ct/T1121` 已刪。未 push。

---
### D887 2026-12-11 02:28 — T1121 收單：`v0.8.3-pre.3` 安裝版驗收 PASS，BUG-274 / 275 / 276 CLOSED

- **來源**：使用者在開工面板選建議 1（比照 T1115 / T1116 以安裝版驗收 pre.3）→ T1121（yolo、worktree，無提問）。
- **結果**：安裝版 `0.8.3-pre.3` 隔離實例。BUG-274 PASS（`t1116` 兩次，280 / 500px 標題一行）；BUG-276 PASS（D2 路徑全部 `\`）；BUG-275 PASS（含巨集 Office、執行檔、離開確認、遠端 profile 失敗對話框：沒存語言 → 繁中、存 `en` → 英文）；回歸 `t1105` 2 passed、`t1115` T1107 / T1112 passed。唯一紅字是 `t1116` spec 寫死版號 `0.8.3-pre.2`（spec 問題，不是產品問題）。
- **處置**：BUG-274 / 275 / 276 → CLOSED（依據：pre.3 安裝版驗收 T1121）；`_bug-tracker.md` Fixed 5 → 2、Closed 133 → 136。新增 spec `e2e/t1121-acceptance-pre3.spec.ts` 在 `ct/T1121` `4d248c1f`，未合併。
- **交使用者**：U-206 合併 `ct/T1121`；U-207 後續（`t1116` 版號斷言改讀安裝版版號、沒有釘選指紋的舊式遠端 profile 失敗說明寫成「可以連到…但憑證或權杖遭拒」與實際不符）。

---
### D886 2026-12-11 02:13 — `v0.8.3-pre.3` 發佈完成

- **CI**：pre-release run `48607376246`。第 1 次 macOS build 因 GitHub macOS arm64 runner 容量不足、排不到機器被取消（`The job was not acquired by Runner … capacity constraints`），release skipped；`gh run rerun --failed` 第 2 次全綠，release 與 `server-bundle-v0.8.3-pre.3` 建立（2026-12-11 02:10 (UTC+8)，prerelease，4 個安裝檔，與 pre.2 同組）。
- **更版重點**：`gh release edit --notes-file`（修正 BUG-274 / 275 / 276、更新 CT 6.10.0 範例、待驗收、已知事項），已確認不是自動內容。
- **repo 文件**：`CHANGELOG.md` 新增 `[0.8.3-pre.3] — 2026-12-11`、`release-note.md` 新增本版，`69eebbe3` 已 push；README 無需更新（沒有功能、介面或 CT 契約變更）。
- **網站**：Pages run `48613298191` build / deploy / link-check 全綠，link-check 1794 個連結 0 錯誤；首頁下載區版號 `0.8.3-pre.3`。
- **NSIS 重裝驗收**：本版不需要（未改安裝程式路徑），直接以 .exe 安裝即可。

---
### D885 2026-12-11 01:42 — U-205：A，刪除 6 條已合併分支

- **使用者回答**：「U-205：A」。`git branch -d` 刪除 `ct/T1115`～`ct/T1120`（皆已合併、worktree 已移除）；本機只剩 `ct/T0885` / `ct/T0886`（PLAN-066 保留）。

---
### D884 2026-12-11 01:41 — U-204：A，push `main` 並發 `0.8.3-pre.3`

- **使用者回答**：「U-204：A」（選單以 Esc 關閉後在終端回答；U-205 仍待決）。
- **push 前檢查**：`.private/` 對照表的檢查樣式（追蹤檔）全部 0 筆、commit 訊息 0 筆；`origin/main..main` 的 diff 掃 `sk-ant-` / `ghp_` / `github_pat_` / `AKIA` / `AIza` / `PRIVATE KEY` / `batcap.` 權杖 0 筆。
- **版號**：`v0.8.3-pre.1` / `pre.2` 之後 → `0.8.3-pre.3`（主線 `v0.x`，顯式指定）。本版沒改安裝程式路徑 → 不需 NSIS 重裝驗收。
- **內容**：BUG-274（T1118）、BUG-275（T1119）、BUG-276（T1120）修正；產出文件範例同步 CT 6.10.0（T1117）；`v0.8.3-pre.2` 安裝版驗收 spec（T1115 / T1116）。

---
### D883 2026-12-11 01:39 — T1119 收單：BUG-275 FIXED，併入 `main`；本批 T1117～T1120 全部合併

- **結果**：`ct/T1119` `8da6ed3f`。查明 renderer 沒存語言時不看系統語系，而是 settings 預設 `zh-TW`（`language` 空值 / 非字串 → `en`）；主行程改用同規則的唯一實作 `resolveUiLanguage`（`src/lib/ui-language.ts`，主行程經 `readUiLanguageSync()`），3 個呼叫點（遠端 profile 失敗、離開確認、執行檔 / 含巨集 Office 確認）全改；按鈕、`defaultId` / `cancelId`、是否詢問都不變。renderer 兩檔不在範圍，以 source guard 測試釘住一致；CLAUDE.md 新增 2 行小節。單元測試全套 11388 通過、兩個 typecheck 0、vite build；source build t1115 T1109 `1 passed`（對話框 options 為繁中，取消 / 開啟次數不變）。
- **BUG-275 前提更正**：BUG 單寫「介面依系統語系」不精確，實際是 settings 預設 `zh-TW`；英文系統沒存語言時介面與對話框也都是繁中（現在一致）。要不要改成依系統語系是另一個題目，未開單。
- **合併**：依 U-203：A `--no-ff` 併入 `main` `be1dda7c`，無衝突；合併結果在 T1119 worktree 驗證：相關 4 檔 134 / 134、`typecheck` 0、`typecheck:electron` 0；合併後 `main`（`be1dda7c`）完整單元測試 638 檔通過 / 2 skipped、11392 passed / 44 skipped。T1119 worktree 已移除。
- **處置**：BUG-275 FIXED（下一個預覽版驗收）；`--close-worker T1119 --delay-ms 10000 --worktree keep` exit 0；session 快照已寫。本批 T1117～T1120 全部 DONE、併入 `main`；分支 `ct/T1115`～`ct/T1120` 保留待授權刪除。

---
### D882 2026-12-11 01:37 — T1120 收單：BUG-276 FIXED，併入 `main`

- **結果**：`ct/T1120` `848693b1`。唯一修正點 `joinRoot`（`src/lib/inbox-file-refs.ts`）：根目錄是 `X:\` 形式時以 `\` 接相對段並把 `/` 換成 `\`；POSIX、`D:/…`、UNC 不變。已閱 key 是相對路徑算的 `pathKey`，不受影響。單元測試全套 11373 通過、typecheck 0、vite build；source build t1116 `1 passed`（D2 記錄器路徑分隔符一致）、t1115 `2 passed`。
- **合併**：依 U-203：A `--no-ff` 併入 `main` `eebb8665`；`docs/agent-guide/deliverables.md`、`ct-deliverables.test.ts`、`t1116` spec 與 T1117 / T1118 同檔，自動合併無衝突；合併結果在 T1120 worktree 驗證：相關 3 檔 81 / 81、typecheck 0、合併後 source build 的 t1116 spec `1 passed (36.0s)`（含 T1118 與 T1120 兩邊相加的斷言）。T1118 / T1120 worktree 已移除，分支保留。
- **觀察（低優先候選，未開單）**：指揮塔其他頁（Backlog / BugTracker / Decisions / BmadWorkflow / ControlTowerPanel）以 `${ctDirPath}/${…}` 內聯組路徑，Windows 上同樣混用，但只開 `.md`，不走 `shell:open-path`。
- **處置**：工單 FIXED → DONE；BUG-276 FIXED（下一個預覽版驗收）；`--close-worker T1120 --delay-ms 10000 --worktree keep` exit 0；session 快照已寫。

---
### D881 2026-12-11 01:35 — T1118 收單：BUG-274 FIXED，併入 `main`

- **結果**：`ct/T1118` `74dd1e53`（`src/styles/inbox.css` 區塊標題列 `flex-wrap`、標題依內容寬度一行、按鈕放不下時換行靠右；兩個區塊元件加 `title`；t1116 spec 相加「標題一行 / 500px 按鈕同一行」斷言）。typecheck 0、vite build、相關元件測試 318 全過；source build t1116 `1 passed`、t1105 `2 passed`；500px 與工作區分頁截圖位元相同。D846 的 `»` 凸出屬另一元件，未動。
- **處置**：工單 FIXED → DONE（L177）；依 U-203：A `--no-ff` 併入 `main` `9f885f0b`；BUG-274 FIXED（下一個預覽版驗收）；`--close-worker T1118 --delay-ms 10000 --worktree keep` exit 0；session 快照已寫；worktree 在分頁關閉後與 T1119 / T1120 一起移除。

---
### D880 2026-12-11 01:29 — U-203：A，本批 T1117～T1120 收單通過即由塔台直接合併

- **使用者回答**：「A 通過就直接合併」。範圍：T1117～T1120；衝突或驗收沒過時停下來問。不含 push、發版、刪分支。
- **處置**：T1117 以 `--no-ff` 併入 `main` `6aa42785`（5 檔，fixture / 測試 / docs），worktree 已移除，分支 `ct/T1117` 保留。

---
### D879 2026-12-11 01:28 — T1117 收單：CT 6.10.0 產出文件範例同步 DONE

- **結果**：`ct/T1117` `63ac852d`。shorthand（試算表那筆加 `series: "wbs-inventory"`）、dotname（新增）從 CT 正式版逐位元複製，四檔 `cmp` 相同、README 記 SHA-256；`ct-deliverables.test.ts` 調整 shorthand 斷言、新增同 `series` 收成一組與 dotname 兩案；`docs/agent-guide/deliverables.md` 權威改 CT 6.10.0、〈與 CT 條文的差異〉改為「已採 BAT 讀法，沒有未定差異」。`src/lib/ct-deliverables.ts` 與 CLAUDE.md 不需改（BAT 讀法與 6.10.0 條文一致）。`deliverables` 測試 38 / 38、typecheck 0。
- **處置**：`--close-worker T1117 --delay-ms 10000 --worktree keep` exit 0；session 快照已寫；合併時機交 U-203（與 T1118～T1120 同批）。

---
### D878 2026-12-11 01:25 — U-202：A，BUG-274 / 275 / 276 一起修 → T1118 / T1119 / T1120

- **使用者回答**：「A 三張一起修」。
- **拆單**：T1118（BUG-274，待辦分頁窄側欄區塊標題，CSS）、T1119（BUG-275，主行程對話框預設語言與介面一致，唯一實作）、T1120（BUG-276，`shell:open-path` 路徑分隔符正規化，注意已閱 key 不失效）。三張 `--mode yolo --no-interactive --isolation worktree` 並行；BUG → FIXING。
- **重疊**：T1118 / T1120 都可能在 `e2e/t1116-acceptance-pre2-b.spec.ts` 相加斷言；T1120 與 T1117 可能同改 `docs/agent-guide/deliverables.md` / `src/lib/ct-deliverables.ts`——都只做最小改動，合併時依序處理。修完隨下一個預覽版發佈。

---
### D877 2026-12-11 01:23 — CT 6.10.0 正式版通知（CT D1192）：同步產出文件範例 fixture → T1117

- **來源**：CT 塔台（`BMad-Guide · Tower`）跨 session 通知：`ct-v6.10.0` 正式版 2026-12-11 01:12 發布；條文改成 BAT 實際讀法；請 BAT 同步範例 fixture（`workorder-deliverables-shorthand.md` 試算表那筆加 `series: "wbs-inventory"`、新增 `workorder-deliverables-dotname.md`）。README 對照表已於 D870 改成正式版號，不需再動。
- **核對**：BAT 副本 `src/types/__tests__/fixtures/ct-deliverables-v6100/` 只有 shorthand 不同、沒有 dotname。
- **處置（塔台裁示，範圍內維護）**：開 T1117（逐位元同步 fixture、調整測試、`docs/agent-guide/deliverables.md` 改 CT 6.10.0 與已定稿差異），yolo＋worktree 派工；回覆 CT 已收到。

---
### D876 2026-12-11 01:23 — A-43：略過，改由週清查觀察 `front=` 日誌

- **使用者回答**：「A-43：略過 安排後續觀察 Log」。
- **處置**：A-43 移除；PLAN-067 加〈下次清查加查〉：12-17 清查列出實際點提醒的 `[notify-hold] reminder clicked … front=` 值與次數，沒資料就留到下一次。

---
### D875 2026-12-11 01:22 — U-201：A、B、C，開 BUG-274 / 275 / 276

- **使用者回答**：「A 280px 標題直排、B 巨集確認框是英文、C 開檔路徑斜線混用」（選單複選）。
- **處置**：開 BUG-274（待辦分頁 280px 區塊標題直排，low）、BUG-275（沒存語言設定時開檔確認對話框是英文，low；同一套做法還有執行檔確認、遠端 profile 失敗對話框）、BUG-276（`shell:open-path` 路徑混用 `\` 與 `/`，low）；`_bug-tracker.md` Open 1 → 4。是否開修正單交 U-202。

---
### D874 2026-12-11 01:22 — U-200：A，T1115 / T1116 驗收 spec 合併進 `main`

- **使用者回答**：「A 合併兩個 spec」。
- **處置**：塔台在 `ct/T1116` 把 A3 兩個 soft 斷言改成依 T1110 設計（收合預覽保留 `` `inline-code` `` 與開頭 `- `）`c08bd721`；安裝版重跑 `1 passed (37.0s)`。`main` 以 `--no-ff` 合併 `ct/T1115`（`c0fb7393`）、`ct/T1116`（`4365cbe8`），只多兩個 spec 檔。兩個 worktree 已移除（乾淨），分支 `ct/T1115` / `ct/T1116` 保留待使用者授權刪除。

---
### D873 2026-12-11 01:19 — T1116 收單：pre.2 驗收 B，T1113 / T1108 PASS、T1110 依設計 PASS（A3 工單寫法過嚴）

- **結果**：安裝版 `0.8.3-pre.2` 隔離實例，`ct/T1116` `445a7b3c`（只新增 `e2e/t1116-acceptance-pre2-b.spec.ts`），各跑 2 次。T1113 D1～D7 PASS（含覆寫復亮、系列 🕒2 與舊版橫幅、歸檔、格式錯誤一行、已閱跨重開）；T1108 L1 / L2 PASS（中文路徑段、路徑後接中文停在副檔名、兩種 Markdown 連結、壞連結保留原文）；T1110 A1 / A2 / A4 PASS。
- **A3 裁示（塔台）**：收合預覽保留行內反引號與開頭 `- ` 是 T1110 的設計（`stripPreviewInline` 只去連結與粗體，清單 / 引用記號依 BUG-225 保留），是 T1116 驗收寫法過嚴，不是產品問題 → 判 PASS。spec 的兩個 soft 斷言（反引號、清單記號）合併前改成依設計斷言。
- **觀察**：280px 時「💬 塔台訊息」「📦 產出文件」區塊標題被右側按鈕擠成一字一行；指揮塔開檔路徑工作區根目錄反斜線＋相對路徑正斜線；壞 Markdown 連結在收合預覽只剩說明文字（設計如此）。前兩項與 D872 的確認對話框語言一起交使用者決定要不要開 BUG（U-201）。
- **處置**：`--close-worker T1116 --delay-ms 10000 --worktree keep` exit 0；session 快照已寫；回報區截圖路徑的家目錄改成 `<使用者資料夾>`（D176）；兩個 spec 是否合併進 `main` 交 U-200。

---
### D872 2026-12-11 01:19 — T1115 收單：pre.2 驗收 A 全 PASS（真 toast、遠端卡片 SKIP）

- **結果**：安裝版 `0.8.3-pre.2` 隔離實例，`ct/T1115` `3a47b875`（只新增 `e2e/t1115-acceptance-pre2-a.spec.ts`）。T1107 PASS（前景 / 背景 / 最小化點擊都切到塔台、帶出待送、最小化已還原，`front=focused|restored`）；T1112 PASS（預設開、UI 關閉 → `front=disabled` 維持最小化、重開 → `restored`）；T1109 PASS（卡片按鈕白名單、含巨集 Office 經 `shell:open-path` 與終端 `file:///` 連結都先確認、取消不開）。SKIP：真的 Windows toast 點擊、F3 遠端視窗卡片。
- **觀察（候選，未開單）**：含巨集 Office 確認對話框在沒存過語言設定時是英文（主行程讀 `readPersistedSettingsSync()?.language`，renderer 依系統語系），T0460 執行檔確認同一套，既有行為。
- **處置**：`--close-worker T1115 --delay-ms 10000 --worktree keep` exit 0；session 快照已寫；真 toast 人工確認列 A-43（可略過）；spec 合併與 T1116 一起問。

---
### D871 2026-12-11 01:08 — U-198：A，`v0.8.3-pre.2` 新畫面安裝版自動驗收 → T1115 / T1116

- **使用者回答**：「U-198：A」。
- **拆單**（比照 T1104 / T1105，安裝版隔離實例、只加 spec、不改產品）：T1115 A — 點草稿提醒拉到前面（T1107）與設定開關（T1112）、檔案預覽以系統程式開啟與含巨集 Office 確認（T1109）；T1116 B — 塔台訊息 📎 與「僅含檔案」（T1110）、產出文件兩個畫面（T1113）、檔案參考中文路徑與 Markdown 連結（T1108）。
- **派工**：兩張並行，`--mode yolo --no-interactive --isolation worktree`；`affects_files` 只在 `e2e/fixtures/` 重疊（只允許相加），與 T1104 / T1105 相同。真的 Windows toast 點擊仍無法自動驗證，預期 SKIP。

---
### D870 2026-12-11 01:05 — U-199：A，CT 6.10.0 正式版：PLAN-075 DONE、README 對照表改正式版號

- **使用者回答**：「U-199：A」（選單以 Esc 關閉後在終端回答；U-198 仍待決）。
- **依據**：本機安裝的 control-tower skill 版本標記 `6.10.0`（無 pre 後綴）、control-tower-guide 描述為「v6.10.0 stable (replaces 6.9.0)」；CT P3 聯合驗收 T0662 已 PASS（D867）。
- **處置**：PLAN-075 → DONE；README「與 BMad Control Tower 協作」版本對照表的產出文件列去掉「目前 `6.10.0-pre.1`」；`_tower-state.md` `ct_version` 改 `6.10.0`（開工時已改）。`CHANGELOG.md` / `release-note.md` 的 `0.8.3-pre.2` 段是發佈當時的紀錄，不改。

---
### D869 2026-12-11 01:01 — U-197：A，刪除 10 條已合併舊分支

- **使用者回答**：「U-197：A」。`git branch -d` 刪除 `ct/T1088`、`T1089`、`T1091`、`T1095`～`T1099`、`ct-merge/T1089`、`T1091`（皆已合併）；本機只剩 `ct/T0885` / `ct/T0886`（PLAN-066 保留）。

---
### D868 2026-12-11 01:00 — `*clear` 收尾：歸檔、交接回查、兩件待決進 awaiting_user

- **歸檔**：第一百五十三～一百五十八 session 開工紀錄與第一百五十五 session 收工註記、第一百五十三 session 收工快照 → `_archive/state-snapshots/2026-Q4-d.md`（INDEX 175 / 176）；第一百五十五 session 快照降為「前 Session」，新增第一百五十九 session 收工快照。
- **交接回查**：起手式、基本資訊、frontmatter `todo` 對照正本改寫（BUG-269 FIXING → FIXED、PR #34～#40 留言已完成、`0.8.3-pre.2` 已發、發版後待驗收清單已被 T1104 / T1105 結掉、已結條目移除）。
- **待決**：U-197（10 條已合併舊分支）、U-198（pre.2 是否安排安裝版自動驗收）寫進 `awaiting_user`，下次開工回答。

---
### D867 2026-12-11 00:53 — U-196：A，PR #41 留言並關閉；CT P3 聯合驗收 PASS

- **使用者回答**：U-196：A（照稿留言並關閉）。發布前塔台把稿中「聯合驗收進行中」更新為「已通過，正式版即將發佈」（CT D1190 新事實）。留言 https://github.com/gowerlin/better-agent-terminal/pull/41#issuecomment-7593594091 ，PR #41 CLOSED。事後以樣式檢查留言稿（家目錄、客戶代稱、金鑰）0 筆（發布前的檢查指令因引號錯誤沒跑到，下次先檢查再送）。
- **CT**（D1190）：P3 T0662 PASS（新 BAT 讀 CT Worker 實寫工單 9 / 9、舊 BAT 讀新工單 8 / 8 無異狀）；6.10.0 正式版定稿 T0663 執行中，CHANGELOG / Guide 寫「產出文件需 BAT 0.8.3-pre.2 以上」；正式版發佈後通知 BAT 改 README 對照表版號；安裝版畫面觀察由 CT 塔台日常進行。

---
### D866 2026-12-11 00:51 — `v0.8.3-pre.2` 發佈完成；通知 CT；PR #41 留言稿交使用者（U-196）

- **發佈**：push `285620ee..f85d047b`（去識別化掃描 0 筆，修正見 D865）→ `pre-release.yml` run `48591179696` 全綠（typecheck、tests、三平台 build、三個 server-bundle、release）→ GitHub Release `v0.8.3-pre.2`（prerelease，2026-12-10T16:47:24Z，4 個安裝檔）＋ `server-bundle-v0.8.3-pre.2`；`gh release edit --notes-file` 更版重點（新增 4、修正 2、更新 1、待驗收 BUG-269 / 271、已知事項）→ `CHANGELOG.md` / `release-note.md` / `README.md`（CT 整合點表「產出文件」列、版本對照表 2 列）`9862a259` push → Pages run `48597572773` build / deploy / link-check 綠（lychee 1788 / 1788、0 錯誤），首頁版號 `0.8.3-pre.2`。NSIS 重裝驗收：本版未改安裝程式路徑，不需要。
- **CT**：跨 session 通知已發佈（安裝版可做 6.10.0 實機觀察；CT 6.10.0 正式版後 BAT 改 README 對照表版號）。CT P3 T0662 進行中（CT D1187），條文「丟掉不是截斷」CT P4 定稿時改。
- **PR #41**：依最終實作改寫留言稿（四塊：檔案參考、檔案預覽、📎、產出文件＋CT 決定；差異與修正點），交使用者確認（U-196）。

---
### D865 2026-12-11 00:18 — U-194：A 發 `0.8.3-pre.2`；U-195：A 刪 18 條已合併分支；push 前去識別化修正

- **使用者回答**（選單）：U-194：A（push main 並發 `0.8.3-pre.2`，發佈後回覆 PR #41）；U-195：A（刪除已合併本機分支）。
- **分支**：`git branch -d` 刪除 18 條（`ct/T1100`、`T1102`、`T1104`、`T1105`、`T1107`～`T1110`、`T1112`、`T1113`、`ct-merge/T1101`、`T1102`、`T1104`、`T1105`、`T1107`、`T1108`、`T1110`、`T1112`）。仍保留且已合併的 10 條（前 session：`ct/T1088`、`T1089`、`T1091`、`T1095`～`T1099`、`ct-merge/T1089`、`T1091`）不在本次範圍，另問。
- **去識別化**（push 前掃 `origin/main..main` 淨 diff 與 commit 訊息，`.private/` 樣式＋金鑰樣式）：11 行命中家目錄路徑，皆在 T1105 回報區截圖路徑（D845 工單要求列完整絕對路徑所致）→ 改成 `<使用者資料夾>`（fix-forward；未 push 的中間 commit 仍含原字串，比照 D176 不改寫歷史）。之後驗收工單的截圖路徑請 Worker 以 `%TEMP%` 寫法列出。

---
### D864 2026-12-11 00:15 — T1114 收單：T1112 ＋ T1113 ff 進 main `2cb70be2`；通知 CT 開 P3；`0.8.3-pre.2` 批次齊全

- **T1114**（模式 ②，無衝突、無範圍外檔案）：`ct-merge/T1112` merge `6073bcc2`（parent1 `9e6d65ea` = base_main、parent2 `80a88e71` = T1112 validated）→ `f69f01e1`（parent1 `6073bcc2`、parent2 `323dd546` = T1113 validated）；三語檔合法 JSON、無重複鍵；在 `f69f01e1` 上 typecheck 0 / 0、`test:unit` 11371 passed（無逾時）、i18n 完整性 57 / 57、vite build OK、e2e t1104 BUG-270 PASS。
- **SHA 比對五步**：①～③ 相符；⑤ `main` 期間只在 `_ct-workorders/**` 前進 → 整合分支再併 `main` → ④ ff `main` = `2cb70be2`，產品樹與 `f69f01e1` 相同（U-192：A）。整合 worktree 已 detach；T1112 / T1113 worktree 已 remove；`ct/T1112`、`ct/T1113`、`ct-merge/T1112` 保留。`--close-worker T1114` exit 0。
- **CT**：跨 session 通知 `BMad-Guide · Tower`：讀取端已進 main、P3 驗收步驟位置、請修條文「丟掉不是截斷」、BAT 版本隨 `0.8.3-pre.2`。
- **批次**：`main` 上待發的產品變更：T1107、T1108、T1109、T1110、T1112、T1113（PLAN-075）；NSIS 安裝路徑未改。發版與 push 交使用者（U-194）。

---
### D863 2026-12-11 00:08 — T1113 收單：產出文件讀取端 DONE；合併工單 T1114（T1112 ＋ T1113）；通知 CT 條文不一致

- **結論**（`ct/T1113` `323dd546` = validated，`Refs #41`）：只讀工單（熱區＋歸檔）`deliverables[]`；指揮塔「📦 產出」頁籤＋待辦分頁精簡區；CT 三個範例複製成 fixture；新 docs `deliverables.md`；typecheck 0、`test:unit` 11356 passed、vite build OK；沒有實機 smoke（元件測試驗證）。
- **Worker 偏離（塔台接受）**：① `path` 超長整筆略過不截斷（截斷會指到別的檔，與 CT 條文一致），`summary` / `version` / `categories` 截斷；② `path` 擋反斜線（CT 條文）；③ `series` 格式不符只丟該欄；④ 指揮塔頁籤不加未閱徽章、只在顯示時讀檔；⑤ 待辦精簡卡片不放外部開啟。
- **轉 CT**：CT 6.10.0-pre.1 `work-order-template.md` § `deliverables` 寫「BAT 讀到超長欄位丟掉該欄、不是截斷」，與 CT 回覆 § 3 第 7 點及 BAT 實作相反，請 CT 在 P3 / P4 改為「截斷（`path` 超長整筆略過）」。P3 聯合驗收 BAT 端步驟在 `docs/agent-guide/deliverables.md`。合併進 main 後再通知 CT 開 P3。
- **合併**：派合併工單 T1114（② 合 T1112 ＋ T1113，重疊 CLAUDE.md 與三語檔，在結果上重跑驗證）。`--close-worker T1113 --delay-ms 10000 --worktree keep` exit 0。

---
### D862 2026-12-10 23:52 — T1112 收單：點提醒拉到前面可設定（DONE）；與 T1113 一起走合併工單

- **結論**（`ct/T1112` `80a88e71` = validated）：設定 `notifyHoldReminderBringToFront`（未設定 = 開），Settings → 通知勾選框、三語；關閉 → 只 `window.focus()`、日誌 `front=disabled`；typecheck 0、`test:unit` 11314 passed、vite build OK、e2e t1104 BUG-270 PASS（T1104 D1～D3、T1107 D2 斷言成立）。後續：安裝版人工確認可與 T1107 真 toast 一起（關掉後點一次看 `front=disabled`）。
- **合併**：base `23acf161` 早於 T1110 合併，`main` 之後有產品變更（三語檔、CLAUDE.md、`tower-inbox.md` 等）→ 判準第 1 條不成立；T1113 進行中、合併時同樣需要合併工單 → 塔台決定等 T1113 完成後開一張合併工單合 T1112 ＋ T1113，只重跑一次驗證。`--close-worker T1112 --delay-ms 10000 --worktree keep`。

---
### D861 2026-12-10 23:49 — U-193：C → T1113 產出文件讀取端（待辦分頁＋指揮塔頁籤一起做）

- **使用者回答**：「U-193：C」（選單由待辦分頁回答時 BAT 以 Esc 關閉，文字送入）。
- **開單**：T1113（worktree 隔離、L）：只讀工單（熱區＋歸檔）`deliverables[]`，照 CT 6.10.0-pre.1 條文；不讀狀態檔版 / 分類設定 / 清單連結欄位；修 T1106 第 14 / 17 / 21 點與 T0660 三點；CT 範例複製成 repo fixture；新 docs `deliverables.md`＋CLAUDE.md 一節。PLAN-075 → IN_PROGRESS。與 T1112 同改三語檔，合併時處理。

---
