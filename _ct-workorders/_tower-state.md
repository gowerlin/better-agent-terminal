---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.10.1"
inbox_features: ["recommended", "dismiss", "multi", "menu", "prefix"]
updated_at: "2026-12-12T04:26:19+08:00"
session: "2026-12-12 04:26 第一百六十五 session 開工（CT 6.10.1，BAT helper 0.8.3-pre.6）；第一百六十四 session 2026-12-12 03:58～04:24：`v0.8.3-pre.6` 發佈完成、開 A-46（D914）；2026-12-12 03:58 第一百六十四 session 開工（CT 6.10.1）；上一 session 2026-12-12 02:04～03:54 第一百六十三 session（CT 6.10.0）`*clear` 收尾：BUG-278 → T1125、`v0.8.3-pre.5` 發佈、實機驗收 → CLOSED（D898～D908）；BUG-279 → T1126 → 合併工單 T1127 → `main` `30ddcddb`、`v0.8.3-pre.6` CI 中（D909～D912）；CT 6.10.1 交接 RESOLVED（D911）；第一百六十二 session（2026-12-11 14:16 開工）無收工快照；上一 session 2026-12-11 02:15～03:29 第一百六十一 session 收工：pre.3 安裝版驗收 PASS、BUG-274～276 CLOSED（D887）；BUG-277 → T1123 修正（D889 / D892）；T1122 spec 版號改讀安裝版（D890）；`v0.8.3-pre.4` 發佈（D893 / D895）；pre.4 安裝版驗收 PASS、BUG-277 CLOSED（D896）；決策日誌收斂（D894）；T1121～T1124 全部合併、已 push"
next_ids:
  workorder: "T1128"
  decision: "D915"
  bug: "BUG-280"
  plan: "PLAN-076"
  user: "U-215"
  action: "A-47"
todo:
  - "BUG-279（medium，FIXED：T1126 DONE `ct/T1126` `00639c18`，D909；經合併工單 T1127 進 `main` `30ddcddb`（D912）；`v0.8.3-pre.6` 已發佈、文件 `4e669bdc`、Pages 綠（D914）→ 實機驗收 A-46）：待辦分頁回答早於塔台選單出現（`menu_open` 未寫 3 次、回合已結束 1 次）→ 直接送出、選單卡住 → T1126（(a) 新題回答回合中先扣住＋(b) 選單 header 題號都已回答就自動 Esc，U-212：A，D904）；CT 交接 `_handover-2026-12-12-menu-open-same-write.md`（A-44 已轉交，D905；CT 採納兩項，6.10.1 已於 12-12 03:44 發布、交接 RESOLVED（D906 / D911）；pre.6 README 對照表 BUG-279 列註明建議 CT >= 6.10.1）"
  - "BUG-278（medium，CLOSED：`v0.8.3-pre.5` 實機驗收 A-45 PASS，D908）：專案E 塔台輸入框其實是空的，BAT 判定有草稿而扣住 Worker 通知 → T1125 DONE（`ct/T1125` `382ea098`，D902；含卡住橫條、「我沒在輸入」`CHECKPOINT false-draft`、焦點不算輸入、清空後 5 s 放行；含 BUG-270 延後的 Esc Esc / Ctrl+U 清空項）；U-211：A 合併（`main` `f54564f0`）、`v0.8.3-pre.5` 已發佈（D903 / D907），實機驗收 A-45；實機驗收 4 項見 BUG-278〈處置〉；週清查搜 `CHECKPOINT false-draft`、`single-key not answer`。殘留候選：Ctrl+W 清空不推算、vim 模式 Esc、點選項答調查後 30 min 內的單一數字鍵"
  - "GitHub PR #41：T1106 評估（D851）→ T1108（檔案參考，U-190：A）/ T1109（系統開檔＋巨集 Office 確認，U-191：A）DONE → T1111 合併、ff 進 `main` `117cb7a3`（D857）；T1110（📎）直接合併進 `main` `cdfa32a2`（D859）——①②③ 全部進 main；產出文件 → CT 定案只納入工單 `deliverables[]`（CT D1184，HANDOVER ACKNOWLEDGED）→ PLAN-075 PLANNED；CT 6.10.0-pre.1 已出（CT D1185，D860），U-193：C → T1113 讀取端 DONE（D863，`323dd546`）→ 與 T1112 一起經 T1114 合進 `main` `2cb70be2`（D864）；隨 `v0.8.3-pre.2` 發佈（D866）；CT P3 T0662 PASS（CT D1190）；CT 6.10.0 正式版已裝 → PLAN-075 DONE、README 對照表改正式版號（U-199：A，D870）；PR #41 已留言並關閉（U-196：A，D867）。候選：指令欄 `<code>` 不顯示 label、檔案樹右鍵 Open in Explorer 遠端也顯示"
  - "`v0.8.3-pre.1` 自動化實機驗收（D845～D847）：T1104 / T1105 DONE 全 PASS → BUG-270 / 272 CLOSED、A-42 完成；兩個 spec 已合併進 `main` `71bea9c2`（U-188：A，D848）；點通知時視窗前景 / 還原 → U-189：A → T1107 DONE PASS（D853，已合併進 `main` `c30e18f1`（U-192：A，D854）；進 0.8.3-pre.2；使用者要求可設定 → T1112 DONE、經 T1114 進 `main` `2cb70be2`（D864）；候選：主行程 `createElectronNotifier` 點擊沒 `restore()`）。低優先候選（D846）：右側欄 220px 分頁列 `»` 凸出 3px；長回答讓收合卡片很高"
  - "BUG-271 FIXED（T1089 `b42d0317`，D813）：T1091 已進 main `6271eefa`，T1089 經合併工單 T1094 在 `ct-merge/T1089` `1222c8d7` 合併、驗收全綠（D818），U-179：A ff 進 main `4e7bd99f`（D820）；A-41 使用者略過（D815），改由發版後的週清查看日誌驗收。範圍外候選：agy 分頁 id 在安裝程式結束紀錄被當成 claude id、關機 recovery 後 agy id 不補"
  - "T1087 週清查 DONE（D807，PLAN-067 下次 12-17）→ U-175：A、B、C、D（D808）：BUG-271 修正 T1089 DONE、BUG-272 研究 T1090 DONE（D816）→ U-178 自由回答：UI 醒目提示 → T1097 DONE、BUG-272 FIXED（D831；候選：契約 2 塔台停在信任提示時 notify-hold 是否也保留 trust）、重試日誌 T1091 DONE（D811，前提更正：T1044 起就有日誌；U-177：A ff 進 main，D814）；記憶體取樣 T1092 DONE（D810，排程 `BAT-mem-sampling` 每小時到 12-17，CSV 在 `%LOCALAPPDATA%/BAT-mem-sampling/`；12-17 清查單讀完後移除排程與目錄，指令見 T1092）；CLAUDE.md 可能三單撞檔，合併時依序"
  - "GitHub：PR #34～#38 / #40 已留言關閉（D844）、PR #41 已留言關閉（D867）；issue #39 開啟中——BUG-269 FIXED（T1098，`v0.8.3-pre.1` 起，等回報者外部測試者A macOS 驗收）、BUG-273 OPEN（診斷日誌已發佈，等卡頓資料）、PR #36 macOS 選單與 Command 快捷鍵等 macOS 使用者回報。候選：#36 面板自己的 15 處 `metaKey || ctrlKey`"
  - "已合併的舊分支 10 條已刪（U-197：A，D869）；只剩 `ct/T0885` / `ct/T0886` 保留（PLAN-066）。觀察：`test:unit` 全套負載逾時（`shared-conout`、`headless-terminal`、`headless-blocked-state-e2e`）本 session 4 次、單跑都過，交 12-17 週清查"
  - "CT 6.8.0 agy 長形題號協作測試（T1081）PASS、CT HANDOVER RESOLVED（CT D1158），CT 6.8.1 已發布（CT D1162，BAT 不需動作）；agy 沙箱擋 `--set-role` 已由 CT 代理測試結案（D801：安裝版預設不擋，`--sandbox` 塔台不支援）；`%LOCALAPPDATA%/ct681-accept/` 由 CT 等使用者同意後清理"
  - "觀察（T1076，只記錄）：linux-acceptance ubuntu-24.04 t0797 L1 PARTIAL（`--no-sandbox` 來自命令列，runner kernel `7.0.0-1018-aws`）；`e2e/v071-pre2-acceptance.spec.ts` 版本寫死 `0.7.1-pre.2`"
  - "低優先候選（未開單，第一百五十一 session 從已結的 todo 條目收斂）：驗收 spec 截圖目錄寫死、重跑覆寫上次證據（T1124）；決策日誌 D110～D118 有索引無詳細紀錄（D894）；wsl-keepalive 收到 `0x40010004` 後仍排 30 s 重啟計時（T1050）；`[notify-hold] held` text / enter 行 `workorder=` 來源不一致；`verify-server-bundle.js` tarball 抽查清單補 `_bat-connect-retry.mjs` / `bat-hook.mjs`（T1044）；塔台重新宣告後自動再綁重建的 Worker 分頁（T1010 延伸）；W6 spec 加「升級後畫面有塔台宣告」斷言（T1025 後續）；T1017 限制：BAT 重開還原 / detached 視窗內的 helper agy 分頁縮圖照舊；Windows 分頁 shell 結束後附著程序持續輸出時晚顯示已結束（D656）；`headless-blocked-state-e2e` / `docker-bundle-volume` 負載下逾時觀察；CLAUDE.md「關閉分頁時的程序樹」可補一句 T1020；`ct-accept-act.mjs` 對非作用中分頁先切換或報錯；面板「▶ 執行」新派工在接回後塔台分頁未重送 `pty:create` 時可能判 `no-tower`（T1078 觀察）；agy 上游候選：全螢幕無可點 Jump to bottom、一般模式 resize 整段重印、ask_question Esc = Skip"
  - "後續候選（未開單）：`headless-helper-capability.test.ts` 平行偶發（日誌清查觀察）；BUG-239 未列入的 `AI_AGENT` / `TRACEPARENT` / `CLAUDE_CODE_STARTER_MAY_HOLD_CONNECTOR_FILE` / `CLAUDE_PLUGIN_ROOT`；Codex 面板 SDK env；registry `suggested` 欄位已無讀者；未加引號的時間值被讀成 Date；CLAUDE.md 約 103k 超過 100k 目標（T0595 瘦身）；PowerShell 5.1 信任 JSON 引號；BAT 從 Git Bash 啟動時 Git Bash 分頁依繼承的 `ORIGINAL_PATH` 重建 PATH（T1002 觀察）；`bat_whoami` `restricted` 是否升為穩定契約欄位（CT D975）；Worker claude `/exit` 後同分頁手打 claude，get-state 仍是上一個 Worker 的 session 欄位（CT D975，低優先）；R8-BX codex 情境補跑（需 Codex 隔離環境）"
  - "PLAN-066 後續延後（D521）：`pty:create` 只送 env 差異（省約 3 MB 有上限高水位；之後有其他工單要改協定 / holder 時一起做）；由 BAT 關閉的分頁仍約 1 handle／分頁（node-pty 原生層，未查明）。分支：`ct/T0885`（Rust 評估，D307 保留不合併，worktree 保留）、`ct/T0886`（node-pty Worker 研究，worktree 已移除）"
  - "候選（未開單，D303 暫不安排）：T0830 後續 SSH / Docker 精靈長呼叫接 operation id；PLAN-052 fetch-fingerprint Docker 分支、docker-acceptance 純函式測試；PLAN-058 卡片等待時可送出（只涉 Claude Agent 面板）；PLAN-043 Phase 3（從零安裝＋重開機接續，W5～W8，需驗收 VM，要做時另開 PLAN，D779）"
  - "MSRC 回報 microsoft/node-pty（使用者自行處理，D255）"
  - "觀察：語音可用性檢查 macOS 未實機（`unknown(timeout)` 出現可把逾時提到 30 s，T0802）；t0757 偶發失敗再發生才開 BUG（D218）；PLAN-060（IDEA）macOS Developer ID 簽章"
  - "版號線：`v0.8.2` 正式版（2026-12-09，D793）；預覽版線 `0.8.3-pre.N`，已發 `pre.1`（D844）、`pre.2`（D866）、`pre.3`（D886；BUG-274～276 安裝版驗收 T1121 PASS → CLOSED，D887）、`pre.4`（D895；BUG-277 安裝版驗收 T1124 PASS → CLOSED，D896）、`pre.5`（D907；BUG-278 實機驗收 PASS → CLOSED，D908）、`pre.6`（D914；BUG-279，實機驗收 A-46），下一版 `pre.7`，`-pre.N` 最多到 pre.9。驗收 spec：`e2e/t1115`／`t1116`（pre.2）、`t1121`（pre.3）、`t1124`（pre.4）都在 `main`，版號斷言經 `e2e/fixtures/installed-version.ts` 讀安裝版（T1122）"
user_actions:
  - id: "A-46"
    title: "安裝 v0.8.3-pre.6 後在契約 2 塔台實機驗收 BUG-279：① 題目一出現就在待辦分頁回答 ② 回合結束後才回答、下一回合又開同一題"
    ref: "BUG-279"
    kind: "verify"
    created_at: "2026-12-12T04:24:32+08:00"
reminders:
  - id: "weekly-log-review"
    title: "每週日誌清查（PLAN-067；到期時塔台開工會提示，只提示不派工）"
    ref: "PLAN-067"
    last_at: "2026-12-10"
    due_at: "2026-12-17"
---
# Tower State — better-agent-terminal

> 🚀 **第一百六十五 session 開工**（2026-12-12 04:26 (UTC+8)，CT v6.10.1；塔台 session `d355ceec-9f0f-4e52-89e3-c92138a4e842`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.3-pre.6`（已裝 pre.6）；熱區無進行中工單；待你執行 A-46（BUG-279 實機驗收）；`main` 領先 `origin/main` 1（`bbc1be58` 塔台記帳未 push）；PLAN-067 下次 12-17。
>
> 🚀 **第一百六十四 session 開工**（2026-12-12 03:58 (UTC+8)，CT v6.10.1；塔台 session `2444af31-3abd-4834-b0f1-4c7c41fb6964`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.3-pre.5`；熱區無進行中工單、無待你決定 / 待你執行；`v0.8.3-pre.6` run `48862924224` 進行中（unit-tests 跑、darwin server-bundle 排隊）；`main` 領先 `origin/main` 3（`f760a3f6` / `a2217e91` / `fef575d6` 塔台記帳未 push）；PLAN-067 下次 12-17。

> 🚀 **第一百六十三 session 開工**（2026-12-12 02:04 (UTC+8)，CT v6.10.0；塔台 session `232558af-b5b5-434c-b3a4-a93f7da17b02`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.3-pre.4`；熱區無進行中工單、無待你決定 / 待你執行；PLAN-067 上次清查 12-10（未到期，下次 12-17）；`main` 領先 `origin/main` 2（`f1fd9ade` / `57f6786b` 未 push）；`_tower-state.md` 約 34.5 KB（> 30 KB 軟警告）。

>
> 🛏 **第一百六十三 session `*clear` 收尾**（2026-12-12 03:51 (UTC+8)）。第一百六十一、一百六十二 session 開工紀錄、第一百六十一 session 收工註記與第一百五十九 session 收工快照已搬到 [`_archive/state-snapshots/2026-Q4-d.md`](_archive/state-snapshots/2026-Q4-d.md)（INDEX 179 / 180）。

> 最後更新:2026-12-12 03:51 (UTC+8) — **第一百六十三 session 收尾**：BUG-278（空的塔台輸入框被判定有草稿）T1125 修正、隨 `v0.8.3-pre.5` 發佈、實機驗收 PASS → CLOSED；BUG-279（回答早於選單出現 → 選單卡住）T1126 DONE，經合併工單 T1127 進 `main` `30ddcddb`、已 push、`v0.8.3-pre.6` CI 執行中；CT 6.10.1 採納 `menu_open` 同一筆寫入與 header 題號（D898～D912）。
>
> **下次起手**：🔴 **`v0.8.3-pre.6` 發版收尾**——Pre-Release run `48862924224`（`30ddcddb`）在 03:53 觸發，先 `gh run view 48862924224 -R gowerlin/better-agent-terminal` 看結果。
> - 綠燈 → `gh release edit v0.8.3-pre.6 --notes-file`：版號行、修正 BUG-279（白話：待辦分頁回答早於塔台選單出現時，選單不再卡住）、待驗收 BUG-279 / 269 / 271、已知事項「建議 CT 6.10.1 以上」、arm64 行、Full Changelog `v0.8.3-pre.5...v0.8.3-pre.6`。
> - 接著更新 `CHANGELOG.md` / `release-note.md`，README 協作對照表補 BUG-279 列（`>= 0.8.3-pre.6`，建議 CT >= 6.10.1）→ push 前掃描 → push → Pages 綠、首頁版號、link-check。
> - 回報發佈完成（NSIS 不需要），並開 A-n 請使用者實機驗收 BUG-279（BUG-279〈處置〉驗收 ①②）。
> - 紅燈 → 看失敗 job，不重跑同一指令，交使用者。
> - 另：`ct/T1126`、`ct-merge/T1126` 已刪（U-214：A，D913）；待驗收 BUG-269 / 271；PLAN-067 週清查 12-17。

---

## 🛏 本 Session 收工快照 (第一百六十三 session, 2026-12-12 02:04 - 2026-12-12 03:51)

### 主軸：專案E 塔台「Worker 卡住」判讀與修正（BUG-278）、`v0.8.3-pre.5`、回答早於選單出現（BUG-279）、CT 6.10.1 協調

#### 重點（時間取自系統 / git）

1. 02:04 以 CT 6.10.0 開工；`--set-role` exit 0、契約 v2、hooks ok；BAT helper `0.8.3-pre.4`
2. 02:05 使用者問專案E 塔台 Worker 常卡住、要按 Enter → 依指示看 BAT 日誌（不看即時狀態）：Enter 與提問通道都正常，卡的是契約 2 塔台 `draft` 誤判（選單內自由回答、評分調查單鍵）
3. 02:12 U-210：A → BUG-278、T1125（D898）；使用者追加卡住橫條＋「我沒在輸入」`CHECKPOINT false-draft`、焦點／切換不算輸入（#1，D899）、清空輸入框回到沒有草稿（#2，D900，併入 BUG-270 延後項）、清空後 5 s 再放行（#3，D901）
4. 02:49 T1125 DONE → U-211：A；7 個範圍外檔補進 `affects_files` 後直接合併 `main` `f54564f0`（D902 / D903）；03:14 `v0.8.3-pre.5` 發佈、文件、Pages 綠（D907）；03:24 A-45 實機驗收 PASS → BUG-278 CLOSED（D908）；`ct/T1125`、`ct-merge/T1125` 依使用者指示刪除
5. 03:04 使用者回報回答早於選單出現 → 日誌 4 次（3 次 `menu_open` 未寫、1 次回合已結束）→ U-212：A → BUG-279、T1126（(a)(b)）、交接 CT（D904）；A-44 轉交（D905）；03:13 CT 採納、03:44 CT 6.10.1 發布，交接 RESOLVED（D906 / D911）
6. 03:40 T1126 DONE（Q-1 範圍擴大答 A）→ U-213：A；判準第 1 條不成立（`main` 多 pre.5 發佈文件）→ 合併工單 T1127 模式 ② 派工（D909 / D910）
7. 03:51 `*clear` 收尾開始；收尾中 T1127 DONE → SHA 比對五步、再併 `main`、`--ff-only` → `main` `30ddcddb`，push，03:53 觸發 `v0.8.3-pre.6`（run `48862924224`，D912）

### 本輪戰績
- 工單 3（T1125 / T1126 實作、T1127 合併工單，全部 DONE；皆 yolo；T1125 / T1126 worktree；執行中補充 3 次；提問 1 次 T1126 Q-1 `--answer`）；BUG 新開 2（278 CLOSED、279 FIXED）；決策 D898～D911；發版 1（`v0.8.3-pre.5`）；push 2；跨 session 與 CT 往返 4 則
- 流程更正：D910 先寫「五條全部成立」，合併前重查發現第 1 條不成立，改派合併工單並在 D910 更正

### 編號起始（下 session）
- **T1128** / **BUG-280** / **PLAN-076** / **D914** / **U-215** / **A-46**

---

## 🛏 前 Session 收工快照 (第一百六十一 session, 2026-12-11 02:15 - 2026-12-11 03:29)

### 主軸：`v0.8.3-pre.3` 安裝版驗收、BUG-277 修正並發 `v0.8.3-pre.4`、決策日誌收斂

#### 重點（時間取自系統 / git）

1. 02:15 以 CT 6.10.0 開工；`--set-role` exit 0、契約 v2、hooks ok；BAT helper `0.8.3-pre.3`
2. 02:16 使用者選建議 1 → T1121 安裝版驗收 pre.3；02:28 全 PASS → BUG-274 / 275 / 276 CLOSED（D887）
3. 02:29～02:31 U-206：A 合併 T1121 spec（D888）；U-207：A、B → T1122（spec 版號改讀安裝版）、開 BUG-277 → T1123（D889），並行派工
4. 02:32 T1123 Q-1（locale 鏡像）答 A；02:36 T1122 DONE（D890），U-208：A 合併、T1123 通過即合併（D891）；02:40 T1123 DONE、BUG-277 FIXED、合併（D892）
5. 02:45 使用者「發 0.8.3-pre.4」→ 檢查、push、觸發 CI（D893）；02:47 決策日誌收斂 D621～D860、索引補 350 列（D894）
6. 03:15 CI 第 2 次全綠（第 1 次 macOS runner 容量不足）；03:19 更版重點、CHANGELOG / release-note、Pages 全綠（D895）
7. 03:19 使用者已安裝 pre.4 → T1124；03:25 PASS → BUG-277 CLOSED（D896）；U-209：A 合併（D897）；push
8. 03:29 收工

### 本輪戰績
- 工單 4（T1121 / T1124 驗收、T1122 測試、T1123 修正；皆 yolo、worktree，提問 1 次 T1123 Q-1 `--answer`）；BUG 新開 1（277）、CLOSED 4（274～277）；決策 D887～D897；發版 1（`v0.8.3-pre.4`）；push 4；直接合併 4 次
- 流程更正：push 前檢查與 push 用 `;` 串接，命中也不擋（D895，命中是誤判）；Worker 回報區寫真實家目錄路徑，塔台改代稱並 amend 未 push commit（D896）

### 編號起始（下 session）
- **T1125** / **BUG-278** / **PLAN-076** / **D898** / **U-210** / **A-44**

---

## 🌅 起手式（Quick Recovery）

> 最後更新：2026-12-12 03:51 UTC+8（第一百六十三 session `*clear` 收尾）

### 近期完成
- **`v0.8.3-pre.5`**（D907）：BUG-278 空的塔台輸入框被判定有草稿而扣住 Worker 通知（T1125：卡住橫條、「我沒在輸入」CHECKPOINT、焦點不算輸入、清空後 5 s 放行）；實機驗收 A-45 PASS → CLOSED（D908）
- **BUG-279 修正 T1126 DONE**（D909）：新題回答回合中先扣住、已回答的選單自動 Esc；經合併工單 T1127 進 `main` `30ddcddb`（D912），`v0.8.3-pre.6` CI 中
- **CT 6.10.1**（D911）：`menu_open` 與 `awaiting_user` 同一筆寫入、AskUserQuestion header = 題號；交接 RESOLVED
- **`v0.8.3-pre.4`**（D895）：BUG-277 舊式遠端 profile 失敗說明；安裝版驗收 T1124 PASS → CLOSED（D896）
- **`v0.8.3-pre.3` 安裝版驗收**（D887）：T1121 PASS → BUG-274 / 275 / 276 CLOSED

### 待辦（依優先序；完整內容見 frontmatter `todo`）
1. 🔴 A-46：BUG-279 實機驗收（`v0.8.3-pre.6` 已發佈，D914；BUG-279〈處置〉驗收 ①②）
2. PLAN-067 週清查 2026-12-17（開工提示；讀 `BAT-mem-sampling` CSV 後移除排程；BUG-271 看日誌驗收；`test:unit` 負載逾時觀察；搜 `CHECKPOINT false-draft` / `single-key not answer`）
3. issue #39：BUG-269 等回報者以新版驗收、BUG-273 等卡頓資料
4. 低優先候選：驗收 spec 截圖目錄寫死、重跑會覆寫（T1124）；決策日誌 D110～D118 有索引無詳細紀錄（D894）

### ⚠️ 鐵則
- **所有 `gh` 指令必須帶 `-R gowerlin/better-agent-terminal`**（L122）
- 版本驗證用 diff / 雜湊，不用 grep（L127）；每次發版：`gh release edit --notes-file` 更版重點 → 更新 `CHANGELOG.md` / `release-note.md` / `README.md` 並 push → Pages 綠燈、首頁版號、`link-check`，才回報已發佈（L150）
- 公開 repo（D176）：工單 / commit / BUG 不寫真名、客戶名、家目錄路徑；push 前跑 `.private/` 的檢查樣式
- 改 `_bug-tracker.md` / `_backlog.md` 不用全檔 `sed`，改完跑 parser 測試（L179）
- 網站驗證用最新 portal-layout `layout-check.mjs`（目前 v1.1.7）；網站改動 push 才會上線
- 產品改動回到 `main`（D344）：新工單從 `main` 開分支、合併回 `main`，從 `main` 發版
- 時間戳一律取系統時間（R-G001）；frontmatter 檢查與 commit 串接時以 `PASS` 判斷再 commit（L186）

### 快速連結
- Bug Tracker → [_bug-tracker.md](_bug-tracker.md)（熱區：Open 1 / Fixing 0 / Fixed 3 / Closed 138 / WONTFIX 1）｜ Backlog → [_backlog.md](_backlog.md)（IDEA 3 / PLANNED 0 / IN_PROGRESS 2 / DONE 33 / DROPPED 2）
- Decision Log → [_decision-log.md](_decision-log.md)（最大 D911；D001～D860 詳細紀錄分四檔封存在 `_archive/decisions/`，索引完整）｜ Learnings → [_learnings.md](_learnings.md)（最大 L187）
- PLAN-068 網頁版使用說明 → https://claude.ai/artifact/8mepgGP16ghS3m9hsu2Wst（私人）
- 網站 → https://gowerlin.github.io/better-agent-terminal/
- 歷史 sessions → [_archive/state-snapshots/INDEX.md](_archive/state-snapshots/INDEX.md)（180 entries；最新 `2026-Q4-d.md`）

### 編號起始
- **T1128** / **BUG-280** / **PLAN-076** / **D915** / **U-215** / **A-47** / **EXP-WFMINE-002**（其他 TOPIC 從 001） / **L188** / **CT-T023**

---


## 📦 基本資訊

| 欄位 | 內容 |
|------|------|
| **專案** | better-agent-terminal |
| **Fork 上游** | tony1223/better-agent-terminal（另有 `scandnavik` remote；⚠️ gh 預設解析到 upstream，見 L122） |
| **目前版號** | `main` `package.json` **0.8.2**（CI 以 `VERSION` 覆寫）；預覽版線 `0.8.3-pre.N`，下一版 `pre.6`（從 `main` 發，D344） |
| **最新 release** | `v0.8.3-pre.6`（2026-12-12 04:16 (UTC+8)，run `48862924224`，`30ddcddb`，D914，prerelease，BUG-279）；上一版 `v0.8.3-pre.5`（2026-12-12 03:14 (UTC+8)，run `48852320955`，D907，prerelease，BUG-278）；前一 tag `v0.8.3-pre.4`；最新正式版 `v0.8.2`（D793） |
| **目前主軸** | `v0.8.3-pre.6`（BUG-279）已發佈，實機驗收 A-46；BUG-278 CLOSED（D908）；BUG-269 / 271 待驗收；PLAN-067 週清查 12-17 |
| **工單最大編號** | **T1127** DONE；熱區全部終態 |
| **BUG 最大編號** | **BUG-279** FIXED；熱區 Open 1（273）/ Fixing 0 / Fixed 3（269 / 271 / 279）/ Closed 138 / WONTFIX 1 |
| **PLAN 最大編號** | **PLAN-075** DONE（D870）；IN_PROGRESS 1（PLAN-067 常設）；PLANNED 0；IDEA 3；DONE 34 |
| **決策最大編號** | **D914**（`v0.8.3-pre.6` 發佈完成，開 A-46） |
| **EXP 最大編號** | **EXP-WFMINE-001**（📊 CONCLUDED 2026-10-20）；EXP-GPUWHIS-001（CONCLUDED，已歸檔） |
| **塔台版本** | Control Tower **v6.10.0**（第一百六十 session 起；BAT ↔ CT 契約 v2 ＋ `inbox_features` 含 `prefix`） |
| **unit test 基線** | `main`：**11371 passed / 636 files**（T1114 合併結果 `f69f01e1`）；typecheck 0 / 0 |
| **舊值** | 瘦身前的長版本見 [`_archive/state-snapshots/2026-Q4-b.md`](_archive/state-snapshots/2026-Q4-b.md)〈基本資訊舊值〉 |

---

## 📊 進度快照

**Phase 1 語音功能**：✅ 實作完成
- 工單 T0001~T0062 執行完畢
- BUG-001~015 全部處理（1 個上游追蹤，1 個關閉，13 個已修復）
- 語音辨識：Whisper CPU + macOS Metal GPU 已啟用
- npm 安全：漏洞從 27 個降至 17 個（減少 48%）

**近期完成**：
- T0060：Metal GPU 加速（macOS）+ npm 安全修復
- T0061：文件結構設計
- T0062：_tower-state.md 瘦身 + 文件系統遷移

**塔台語氣校準**：
- 使用繁體中文
- 偏好決策速度快（選項式回答）
- 務實路線（先求有再求好，接受分階段交付）
- 重視細節，會主動回報 bug

---

## 📝 管理筆記

**2026-04-13 16:20 T0094 批次結案**：
- 所有 FIXED 狀態 BUG 人工驗收通過，批次更新為 CLOSED
- 共 20 筆：BUG-003~006, 008~011, 013~022, 023, 024
- BUG-023（右鍵選單智慧定位，T0092）驗收通過
- BUG-024（CT 面板不監聽索引文件，T0095）驗收通過
- T0091（BUG Detail 工作流 UI）驗收通過
- T0092（右鍵選單智慧定位實作）驗收通過
- Bug Tracker 統計：Open 0 / Fixed 0 / Closed 24

**2026-04-13 13:43 T0086 結案**：
- BUG-002 CLOSED（人工驗收通過）
- BUG-012 CLOSED（人工驗收通過，v0.0.9-pre.1 確認修復）
- Worktree 檢查：無 bug012 worktree 存在（已自行清理或未建立）
- Bug Tracker 統計：Open 0 / Verify 1 / Fixed 18 / Closed 3

**2026-04-13 13:14 Session 結束筆記**：
- 本輪 21 張工單（T0065~T0085），生產力高
- **BUG-012 重大突破**：EXP-BUG012-001 實驗確認根因為 `convertEol: true`，5 輪排除法，2 行修復
- 新功能：VS Code 開啟工作區（T0078~T0082）、BMad Workflow/Epics 頁籤（T0072~T0073）
- 新規範：`_local-rules.md` 加入 EXP-/跨專案工單前綴規範
- v0.0.9-pre.1 pre-release 已推出，BUG-012 待 runtime 驗收後 CLOSED
- worktree `../better-agent-terminal-bug012` 待清理

**2026-04-12 21:43 Session 結束筆記**：
- 本輪 20 張工單，生產力極高
- 新單據系統（BUG/PLAN/Decision 獨立檔 + 歸檔原則）是本專案實驗，成功後推回 BMad-Control-Tower
- `_local-rules.md` 教塔台認識新單據，下輪 session 驗證是否有效
- 4 commits 待使用者 push

---

## 🗂️ 歸檔索引

歷史 Checkpoint（2026-04-11 至 2026-04-12）：
→ [_archive/checkpoint-2026-04.md](_archive/checkpoint-2026-04.md)（2016 行，完整保留）

---

## 🔍 環境快照
> 最後掃描:2026-11-24 03:37 (UTC+8) 第一百二十九 session **Full Scan 精簡版**（git / BAT / 計數 / 大小；CI 與 node_modules 沿用前次）；前次 Full Scan 2026-11-16 19:14 第一百二十五 session

| 偵測項 | 狀態 | 備註 |
|--------|------|------|
| 終端環境 | BAT | `BAT_SESSION=1`, workspace `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`, terminal `3a9b5550…`；無 `BAT_TOWER_TERMINAL_ID` |
| BAT 派發 | ✅ | 五項 dispatch env 齊備（PowerShell 只列名稱確認）；另有 `BAT_USER_DATA` |
| BAT 安裝版 | ✅ `0.8.0-pre.1` | exe FileVersion 與 `bat-terminal.mjs --version` 皆 `0.8.0-pre.1`（2026-11-24 NSIS 重裝驗收時安裝）；`--set-role tower --mode on` exit 0 |
| BAT_HELPER_DIR | ✅ | `C:\Program Files\BetterAgentTerminal\resources\scripts` |
| BAT debug log | ✅ | `%APPDATA%\BetterAgentTerminal\Logs\debug-20261124-033706.log`（最新） |
| 平台 | Windows 11 | PowerShell 主，Bash tool 並存；node `v26.13.1` / npm `12.2.2` |
| node_modules | ⚠️ 不完整 | 主 checkout 只剩 26 個套件（2026-11-06 變動）；vite / vitest / react 不在 → 本機測試 / build 前需 `npm ci` |
| gh CLI | ✅ | **必須帶 `-R gowerlin/better-agent-terminal`**（L122） |
| git remote | 3 個 | `origin`=gowerlin / `upstream`=tony1223 / `scandnavik` |
| git 同步 | ✅ | `main` = `origin/main` @ `97d02625`、`v0.8.x` = `origin/v0.8.x` @ `bcb4bbe0`（fetch 後皆 0 / 0）；worktree：`.bat-worktrees/…/T0885`–`T0890`（保留）、`../.ct-integration/better-agent-terminal`（detached `83597e8e`）；無 stash |
| 最新 CI / release | ✅ | Pre-Release `45244996161` success → `v0.8.0-pre.1`（2026-11-24 03:24 (UTC+8)） |
| GitHub open issues | 0 | |
| Control Tower skills | ✅ v6.0.0 | 正式版（前次 session 為 v6.0.0-rc.1） |
| 熱區單據 | **T:286 / BUG:79 / PLAN:31 / EXP:1** | BUG：FIXED 0 / CLOSED 78 / WONTFIX 1（BUG-215 於 03:41 CLOSED）（與 `_bug-tracker.md` 一致）；PLAN：IN_PROGRESS 7（含 PLAN-066） |
| 非終態工單 | 無 | |
| 最大編號 | **T0890 / BUG-215 / PLAN-066 / D315** | 下張：T0891 / BUG-216 / PLAN-067 / D316 |
| unit test / typecheck | 未重跑 | 最近：8355 passed / 456 files、typecheck 0 / 0（T0869 @ `6269139c`） |
| 檔案大小 | ⚠️ | `_tower-state.md` 約 46 KB（> 30 KB 軟警告）；`_decision-log.md` 391,191（400 KB 預算的 95.5%）；`_learnings.md` 224,244；`_bug-tracker.md` 32,824；`_backlog.md` 11,321 |
| 設定來源 | project | `_tower-config.yaml`（auto-session **on**，`yolo_max_retries: 1`，`auto_commit: on`，`worker_auto_close: done`，`worker_close_delay: 10`） |

> **Drift / 注意事項**:
> 1. ✅ ~~D094 mac installer 280 MB cap 長期超標（L130）~~ → D146 取代（每平台 ≤ 320 MiB、zip ≤ 450；pre.4 全數符合）
> 2. ⚠️ `_ct-workorders/_archive/workorders/T0293-review-report.md` 含 2 個 NUL 位元組（既有；2026-10-16 隨 L132 處置搬入歸檔）
> 3. ✅ ~~**L132**：`T0292/T0293/T0298/T0302-*-report.md` 命名越界~~ → 2026-10-16 使用者決定搬入 `_archive/workorders/`
> 4. ⚠️ **L129**：含反斜線的內容一律走 Write 工具
> 5. ⚠️ **L136**：VS Code Insiders 可能鎖 `release\win-unpacked\resources\app.asar`
> 6. ⚠️ **發版綁定**：T0435 ↔ T0437、T0453 ↔ T0458（皆已同在 pre.2 之後的版本內）

---

## YOLO 歷程

> 本區段依 `references/yolo-mode.md` § 「`_tower-state.md` 新增 `## YOLO 歷程` 區段」規格產生。逐筆紀錄已歸檔至 `_archive/state-snapshots/2026-Q4.md`（INDEX 69 / 70 / 72）。

### 計數器（第五十六 session，已收工）

- 連續 FAILED: 0 / 1
- 本 session yolo 派發：5（T0462-T0466 全 DONE，皆一次啟動成功）
- 斷點觸發：A×0, B×0, C×8（scope 內，塔台直接裁決）、使用者中斷×0

### 計數器（第五十五 session，已收工）

- 連續 FAILED: 0 / 1
- 本 session yolo 派發：45 張完成（另重派 2、ct-done 補救 1）
- 斷點觸發：A×0, B×0, **C×17**（scope 內，05:55 起依使用者授權由塔台直接裁決）、使用者中斷×0
- 使用者修正：1（Worker 啟動檢查 30 秒 → ≥ 3 分鐘）

### 歷史 Session（摘要）

- 2026-12-12 第一百六十三 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（T1125 / T1126 加 `--isolation worktree`，合併工單 T1127 不隔離）；3 張全部 `started:`、DONE；執行中補充 3 次（T1125）；結構化提問 1 次（T1126 Q-1 `--answer`）；`worker_auto_close` 回收 2 次；直接合併 1 次、合併工單 1 張；`v0.8.3-pre.5` 發佈、pre.6 觸發
- 2026-12-10 第一百五十九 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（實作 / 驗收單加 `--isolation worktree`，T1106 / T1111 / T1114 不隔離）；T1104～T1114 共 11 張全部 `started:`、DONE、無提問；`worker_auto_close` 回收 11 次；直接合併 4 次（U-192：A 授權本批）、合併工單 2 張；`v0.8.3-pre.2` 發佈
- 2026-12-09 第一百五十五 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（T1074～T1076、T1078～T1081 加 `--isolation worktree`）；10 張全部 `started:`、DONE；結構化提問 1 次（T1078 Q-1 `--answer`）；`worker_auto_close` 回收 10 次；觸發 docker / macos / linux 驗收 workflow；無發版
- 2026-12-08 第一百五十三 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（T1070～T1072 加 `--isolation worktree`）；T1069～T1072 全部 `started:`、DONE、無提問；`worker_auto_close` 回收 4 次；執行中補充 1 次（T1070 #1，CT 確認）；`v0.8.2-pre.7` 發佈
- 2026-12-07 第一百五十一 session：auto-session on，per-dispatch `--mode yolo --no-interactive --isolation worktree`；T1067 / T1068 `started:`、DONE、無提問；`worker_auto_close` 回收 2 次；`v0.8.2-pre.6` 發佈
- 2026-11-30 第一百四十五 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T1041 `started:`、DONE、無提問；`worker_auto_close` 回收 1 次；無發版
- 2026-11-03 第一百一十 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0800 `started:`、DONE、無提問；授權 push `ct/T0800` 在 GitHub 驗證；`worker_auto_close` 回收 1 次；`v0.7.4-pre.2` 發佈
- 2026-11-03 第一百零九 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0797–T0799 共 3 張全部 `started:`、DONE、無提問；T0798 / T0799 授權 push `ct/*` 分支在 GitHub 迭代；`worker_auto_close` 回收 3 次；無發版
- 2026-11-02 第一百零八 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0792–T0796 共 5 張全部 `started:`、DONE、無提問；T0792 / T0793 並行；`worker_auto_close` 回收 5 次；`v0.7.4-pre.1` 發佈
- 2026-11-02 第一百零六 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0787–T0790 共 4 張全部 `started:`、DONE；T0788 / T0789 並行；結構化提問 1 次（T0790 Q-1 `--answer`）；T0788 Renew #1（CT 回覆）；`worker_auto_close` 回收 4 次；`v0.7.3-pre.8` 發佈
- 2026-11-02 第一百零四 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0750–T0778 共 29 張全部 `started:`、DONE；T0770–T0773 四張並行；`worker_auto_close` 回收；`v0.7.3-pre.2`–`pre.5` 發佈
- 2026-11-01 第一百零一 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0720–T0726 全部 `started:`、無提問，T0720 / T0721 / T0722 並行；`worker_auto_close` 回收 7 次；`v0.7.2-pre.6` 發佈
- 2026-11-01 第一百 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0717–T0719 全部 `started:`、依序執行；結構化提問 2 次（T0717 Q-1 / Q-2，`--answer` exit 0 ×2，D192）；`worker_auto_close` 回收 3 次；`v0.7.2-pre.5` 發佈（首發 CI 打包失敗 → BUG-176 / T0719 → 重發）
- 2026-11-01 第九十九 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0715 / T0716 `started:`、無提問；`worker_auto_close` 回收 2 次；`v0.7.2-pre.4` 發佈
- 2026-10-30 第九十八 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0714 `started:`、無提問；`worker_auto_close` 回收 1 次；`v0.7.2-pre.3` 發佈
- 2026-10-30 第九十七 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0710–T0713 全部 `started:`、無提問，T0711 / T0712 並行；`worker_auto_close` 回收 4 次；`v0.7.2-pre.1` / `pre.2` 發佈
- 2026-10-26 第九十五 session：auto-session on；無派工；`*sync` / `*archive` 138 張；無發版
- 2026-10-25 第九十四 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0703–T0707 全部 `started:`、無提問，T0704 / T0705 並行；`worker_auto_close` 回收 5 次（T0704 / T0705 先改 FIXED → DONE，L177）；`v0.7.1-pre.8` 發佈
- 2026-10-23 第九十一 session：無派工；跨 session 回覆 BMad-Guide 塔台 2 件；無發版
- 2026-10-23 第九十 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0699 `started:`、無提問；`worker_auto_close` 回收 1 次；無發版
- 2026-10-22 第八十九 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0695–T0698 全部 `started:`（T0695 / T0696 各重派 1 次，CT-T022 驗收）；結構化提問：T0695 / T0696 走備援（`worker_question_timeout: 0`）、T0698 Q-1 `--answer`；`--close-worker` 重派前 2 次（exit 0 / 3）、收單 4 次；`v0.7.1-pre.6` 發佈
- 2026-10-20 第八十七 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0673 `started:`（Worker 內跑 Workflow，39 agents）；結構化提問 1 次（Q-1，塔台漏接、使用者在 Worker 分頁直接答）；`worker_auto_close` 回收 1 次；無發版
- 2026-10-19 第八十六 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0670–T0672 全部 `started:`，T0670 / T0671 並行；結構化提問 1 次（T0672 Q-1 `--answer`，D174）；`worker_auto_close` 回收 3 次；`v0.7.1-pre.4` 發佈
- 2026-10-19 第八十五 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0666–T0669 全部 `started:`，無並行、無提問；`worker_auto_close` 回收 4 次；`v0.7.1-pre.3` 發佈
- 2026-10-18 第八十四 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0663–T0665 全部 `started:`，T0663 / T0664 並行；無提問；`worker_auto_close` 回收 3 次；無發版
- 2026-10-18 第八十三 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0646–T0662 共 17 張全部 `started:`，最多 3 張並行；結構化提問 1 次（T0657 Q-1 `--answer`）；`worker_auto_close` 回收 17 次；`v0.7.1-pre.2` 發佈
- 2026-10-18 第八十一 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（T0637 `--agent codex`）；T0637–T0644 全部 `started:`（codex 首次 `started: <時間>`）；T0642 / T0644 並行、T0644 結構化提問 1 次；`worker_auto_close` 回收 8 次；`v0.7.1-pre.1` 發佈
- 2026-10-18 第八十 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（T0629 `--agent codex`）；T0624–T0636 全 DONE、claude 皆一次啟動（`started:`），codex T0629 `unknown`（pre.8 預期）；T0630 首派被使用者停掉後依 D162 重派；`worker_auto_close` 回收 12 次（T0627 / T0630 首派分頁使用者手動關）；`v0.7.0-pre.9` 發佈
- 2026-10-18 第七十九 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0614–T0623 皆一次啟動（T0617 / T0618 探針設計 Renew 各 1 次、T0618 以 ct-done 補結）；最多 2 張並行；`worker_auto_close` 回收 12 次；無發版
- 2026-10-18 第七十八 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0612（探針，使用者目視）/ T0613 皆一次完成；`worker_auto_close` 回收 2 次；`v0.7.0-pre.8` 發佈
- 2026-10-18 第七十七 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0601–T0611 皆一次啟動；`v0.7.0-pre.7` 發佈
- 2026-10-18 第七十六 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0596–T0600 皆一次完成（T0597 首派 `create-rate-limited` 重派 1 次），最多 2 張並行；`worker_auto_close` 回收 5 次；`v0.7.0-pre.5` / `pre.6` 發佈
- （更早的摘要已移入 `_archive/state-snapshots/`，見 INDEX）
