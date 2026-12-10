---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.10.0"
inbox_features: ["recommended", "dismiss", "multi", "menu", "prefix"]
updated_at: "2026-12-11T03:25:13+08:00"
session: "2026-12-11 02:15 第一百六十一 session（CT 6.10.0）：開工；上一 session（第一百六十）發佈 `v0.8.3-pre.3`（D886），BUG-274～276 待驗收；選 1 → T1121 安裝版驗收 PASS，BUG-274～276 CLOSED（D887）；U-206：A `ct/T1121` 併入 `main` `971d57de`（D888）；U-207：A、B → T1122 spec 版號、BUG-277 → T1123（D889）；T1122 DONE（D890），T1123 DONE、BUG-277 FIXED、併入 `main` `d57ac553`（D892）；`v0.8.3-pre.4` 已發佈（D893 / D895）；使用者已安裝 pre.4 → T1124 安裝版驗收 PASS、BUG-277 CLOSED（D896）；待你決定 U-209；決策日誌收斂 D621～D860 → 約 207 KB、索引補齊（D894）；U-208：A T1122 併入 `main` `cb81f964`，T1123 通過即直接合併（D891）"
next_ids:
  workorder: "T1125"
  decision: "D897"
  bug: "BUG-278"
  plan: "PLAN-076"
  user: "U-210"
  action: "A-44"
todo:
  - "GitHub PR #41：T1106 評估（D851）→ T1108（檔案參考，U-190：A）/ T1109（系統開檔＋巨集 Office 確認，U-191：A）DONE → T1111 合併、ff 進 `main` `117cb7a3`（D857）；T1110（📎）直接合併進 `main` `cdfa32a2`（D859）——①②③ 全部進 main；產出文件 → CT 定案只納入工單 `deliverables[]`（CT D1184，HANDOVER ACKNOWLEDGED）→ PLAN-075 PLANNED；CT 6.10.0-pre.1 已出（CT D1185，D860），U-193：C → T1113 讀取端 DONE（D863，`323dd546`）→ 與 T1112 一起經 T1114 合進 `main` `2cb70be2`（D864）；隨 `v0.8.3-pre.2` 發佈（D866）；CT P3 T0662 PASS（CT D1190）；CT 6.10.0 正式版已裝 → PLAN-075 DONE、README 對照表改正式版號（U-199：A，D870）；PR #41 已留言並關閉（U-196：A，D867）。候選：指令欄 `<code>` 不顯示 label、檔案樹右鍵 Open in Explorer 遠端也顯示"
  - "`v0.8.3-pre.1` 自動化實機驗收（D845～D847）：T1104 / T1105 DONE 全 PASS → BUG-270 / 272 CLOSED、A-42 完成；兩個 spec 已合併進 `main` `71bea9c2`（U-188：A，D848）；點通知時視窗前景 / 還原 → U-189：A → T1107 DONE PASS（D853，已合併進 `main` `c30e18f1`（U-192：A，D854）；進 0.8.3-pre.2；使用者要求可設定 → T1112 DONE、經 T1114 進 `main` `2cb70be2`（D864）；候選：主行程 `createElectronNotifier` 點擊沒 `restore()`）。低優先候選（D846）：右側欄 220px 分頁列 `»` 凸出 3px；長回答讓收合卡片很高"
  - "BUG-270 CLOSED（D847）延後項：Esc Esc / Ctrl+U 清空的過時草稿未做（看 `draft stale?` 日誌發生率再決定）"
  - "BUG-271 FIXED（T1089 `b42d0317`，D813）：T1091 已進 main `6271eefa`，T1089 經合併工單 T1094 在 `ct-merge/T1089` `1222c8d7` 合併、驗收全綠（D818），U-179：A ff 進 main `4e7bd99f`（D820）；A-41 使用者略過（D815），改由發版後的週清查看日誌驗收。範圍外候選：agy 分頁 id 在安裝程式結束紀錄被當成 claude id、關機 recovery 後 agy id 不補"
  - "T1087 週清查 DONE（D807，PLAN-067 下次 12-17）→ U-175：A、B、C、D（D808）：BUG-271 修正 T1089 DONE、BUG-272 研究 T1090 DONE（D816）→ U-178 自由回答：UI 醒目提示 → T1097 DONE、BUG-272 FIXED（D831；候選：契約 2 塔台停在信任提示時 notify-hold 是否也保留 trust）、重試日誌 T1091 DONE（D811，前提更正：T1044 起就有日誌；U-177：A ff 進 main，D814）；記憶體取樣 T1092 DONE（D810，排程 `BAT-mem-sampling` 每小時到 12-17，CSV 在 `%LOCALAPPDATA%/BAT-mem-sampling/`；12-17 清查單讀完後移除排程與目錄，指令見 T1092）；CLAUDE.md 可能三單撞檔，合併時依序"
  - "GitHub：PR #34～#38 / #40 已留言關閉（D844）、PR #41 已留言關閉（D867）；issue #39 開啟中——BUG-269 FIXED（T1098，`v0.8.3-pre.1` 起，等回報者外部測試者A macOS 驗收）、BUG-273 OPEN（診斷日誌已發佈，等卡頓資料）、PR #36 macOS 選單與 Command 快捷鍵等 macOS 使用者回報。候選：#36 面板自己的 15 處 `metaKey || ctrlKey`"
  - "已合併的舊分支 10 條已刪（U-197：A，D869）；只剩 `ct/T0885` / `ct/T0886` 保留（PLAN-066）。觀察：`test:unit` 全套負載逾時（`shared-conout`、`headless-terminal`、`headless-blocked-state-e2e`）本 session 4 次、單跑都過，交 12-17 週清查"
  - "CT 6.8.0 agy 長形題號協作測試（T1081）PASS、CT HANDOVER RESOLVED（CT D1158），CT 6.8.1 已發布（CT D1162，BAT 不需動作）；agy 沙箱擋 `--set-role` 已由 CT 代理測試結案（D801：安裝版預設不擋，`--sandbox` 塔台不支援）；`%LOCALAPPDATA%/ct681-accept/` 由 CT 等使用者同意後清理"
  - "觀察（T1076，只記錄）：linux-acceptance ubuntu-24.04 t0797 L1 PARTIAL（`--no-sandbox` 來自命令列，runner kernel `7.0.0-1018-aws`）；`e2e/v071-pre2-acceptance.spec.ts` 版本寫死 `0.7.1-pre.2`"
  - "低優先候選（未開單，第一百五十一 session 從已結的 todo 條目收斂）：wsl-keepalive 收到 `0x40010004` 後仍排 30 s 重啟計時（T1050）；`[notify-hold] held` text / enter 行 `workorder=` 來源不一致；`verify-server-bundle.js` tarball 抽查清單補 `_bat-connect-retry.mjs` / `bat-hook.mjs`（T1044）；塔台重新宣告後自動再綁重建的 Worker 分頁（T1010 延伸）；W6 spec 加「升級後畫面有塔台宣告」斷言（T1025 後續）；T1017 限制：BAT 重開還原 / detached 視窗內的 helper agy 分頁縮圖照舊；Windows 分頁 shell 結束後附著程序持續輸出時晚顯示已結束（D656）；`headless-blocked-state-e2e` / `docker-bundle-volume` 負載下逾時觀察；CLAUDE.md「關閉分頁時的程序樹」可補一句 T1020；`ct-accept-act.mjs` 對非作用中分頁先切換或報錯；面板「▶ 執行」新派工在接回後塔台分頁未重送 `pty:create` 時可能判 `no-tower`（T1078 觀察）；agy 上游候選：全螢幕無可點 Jump to bottom、一般模式 resize 整段重印、ask_question Esc = Skip"
  - "後續候選（未開單）：`headless-helper-capability.test.ts` 平行偶發（日誌清查觀察）；BUG-239 未列入的 `AI_AGENT` / `TRACEPARENT` / `CLAUDE_CODE_STARTER_MAY_HOLD_CONNECTOR_FILE` / `CLAUDE_PLUGIN_ROOT`；Codex 面板 SDK env；registry `suggested` 欄位已無讀者；未加引號的時間值被讀成 Date；CLAUDE.md 約 103k 超過 100k 目標（T0595 瘦身）；PowerShell 5.1 信任 JSON 引號；BAT 從 Git Bash 啟動時 Git Bash 分頁依繼承的 `ORIGINAL_PATH` 重建 PATH（T1002 觀察）；`bat_whoami` `restricted` 是否升為穩定契約欄位（CT D975）；Worker claude `/exit` 後同分頁手打 claude，get-state 仍是上一個 Worker 的 session 欄位（CT D975，低優先）；R8-BX codex 情境補跑（需 Codex 隔離環境）"
  - "PLAN-066 後續延後（D521）：`pty:create` 只送 env 差異（省約 3 MB 有上限高水位；之後有其他工單要改協定 / holder 時一起做）；由 BAT 關閉的分頁仍約 1 handle／分頁（node-pty 原生層，未查明）。分支：`ct/T0885`（Rust 評估，D307 保留不合併，worktree 保留）、`ct/T0886`（node-pty Worker 研究，worktree 已移除）"
  - "候選（未開單，D303 暫不安排）：T0830 後續 SSH / Docker 精靈長呼叫接 operation id；PLAN-052 fetch-fingerprint Docker 分支、docker-acceptance 純函式測試；PLAN-058 卡片等待時可送出（只涉 Claude Agent 面板）；PLAN-043 Phase 3（從零安裝＋重開機接續，W5～W8，需驗收 VM，要做時另開 PLAN，D779）"
  - "MSRC 回報 microsoft/node-pty（使用者自行處理，D255）"
  - "觀察：語音可用性檢查 macOS 未實機（`unknown(timeout)` 出現可把逾時提到 30 s，T0802）；t0757 偶發失敗再發生才開 BUG（D218）；PLAN-060（IDEA）macOS Developer ID 簽章"
  - "版號線：`v0.8.2` 正式版（2026-12-09，D793）；預覽版線 `0.8.3-pre.N`，已發 `pre.1`（2026-12-10，D844）、`pre.2`（2026-12-11，D866）、`pre.3`（2026-12-11，D886；BUG-274～276 安裝版驗收 T1121 PASS → CLOSED，D887）、`pre.4`（2026-12-11，D895；BUG-277 安裝版驗收 T1124 PASS → CLOSED，D896），`-pre.N` 最多到 pre.9。`pre.2` 新畫面自動驗收：U-198：A → T1115 / T1116 DONE 全 PASS（D872 / D873），spec 已併入 `main` `4365cbe8`（U-200：A，D874；分支 `ct/T1115` / `ct/T1116` 保留待授權刪除）；觀察開 BUG-274 / 275 / 276（U-201，D875）→ U-202：A 修正：T1118 DONE、BUG-274 FIXED、併入 `main` `9f885f0b`（D881）；T1120 DONE、BUG-276 FIXED、併入 `main` `eebb8665`（D882；候選：指揮塔其他頁內聯組路徑）；T1119 DONE、BUG-275 FIXED、併入 `main` `be1dda7c`（D883；renderer 沒存語言 = settings 預設 zh-TW，不看系統語系）；本批全部合併，分支 `ct/T1115`～`ct/T1120` 已刪（U-205：A，D885）；CT 6.10.0 fixture 同步 T1117 DONE、併入 `main` `6aa42785`（D879 / D880）；U-203：A 本批 T1118～T1120 收單通過即直接合併，衝突或驗收沒過才問；A-43 略過，改由 12-17 週清查看 `front=` 日誌（D876）"
awaiting_user:
  - id: "U-209"
    workorder: "T1124"
    kind: "decision"
    source: "tower-question"
    summary: "T1124 新增的驗收 spec `e2e/t1124-acceptance-pre4.spec.ts`（`ct/T1124` `aef32ec3`，只新增一個檔，直接斷言 BUG-277 新說明全文）要不要合併進 main"
    options: ["A 合併進 main，刪 `ct/T1124` 與 worktree（推薦）", "B 不合併，刪分支與 worktree", "C 先保留分支，之後再說"]
    recommended: "A"
reminders:
  - id: "weekly-log-review"
    title: "每週日誌清查（PLAN-067；到期時塔台開工會提示，只提示不派工）"
    ref: "PLAN-067"
    last_at: "2026-12-10"
    due_at: "2026-12-17"
---
# Tower State — better-agent-terminal

> 🚀 **第一百六十一 session 開工**（2026-12-11 02:15 (UTC+8)，CT v6.10.0；塔台 session `12ee2f3c-e76b-417b-810c-1e8beb7665d2`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.3-pre.3`；熱區無進行中工單、無待你決定 / 待你執行；PLAN-067 上次清查 12-10（未到期）；`main` 領先 `origin/main` 1（`e30d2e9b` 發佈記帳 commit 未 push）；`_decision-log.md` 408,017 bytes（400 KB 預算的 99.6%）。上一 session（第一百六十）沒有收工快照，摘要見 frontmatter `todo` 與 D870～D886。
>
> 🚀 **第一百六十 session 開工**（2026-12-11 01:03 (UTC+8)，CT v6.10.0；塔台 session `7659ea0e-cd70-4615-a6c1-67d4bd4fa2e4`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.3-pre.2`；熱區無進行中工單；待你決定 U-198、U-199（新）；PLAN-067 上次清查 12-10（未到期）；`main` 領先 `origin/main` 1（第一百五十九 session 收工 commit 未 push）。
>
> 🚀 **第一百五十九 session 開工**（2026-12-10 22:33 (UTC+8)，CT v6.9.0；塔台 session `2cdba98d-c21b-4d31-8c01-dc8ea83b4027`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.3-pre.1`；熱區無進行中工單、無待你決定；待你執行 A-42；PLAN-067 上次清查 12-10（T1087，未到期）；`main` = `origin/main` `285620ee`、工作樹乾淨。
>
> 🛏 **第一百五十九 session 收工**（2026-12-11 01:00 (UTC+8)，`*clear`）。第一百五十三～一百五十八 session 開工紀錄與第一百五十三 session 收工快照已搬到 [`_archive/state-snapshots/2026-Q4-d.md`](_archive/state-snapshots/2026-Q4-d.md)（INDEX 175 / 176）。

> 最後更新:2026-12-11 01:00 (UTC+8) — **第一百五十九 session 收工**：`v0.8.3-pre.1` 自動驗收 PASS（BUG-270 / 272 CLOSED）；PR #41 評估、參考實作三塊、與 CT 協調產出文件契約（CT 6.10.0 工單 `deliverables[]`）→ PLAN-075 讀取端；`v0.8.3-pre.2` 發佈；PR #41 留言關閉；CT P3 聯合驗收 PASS（D845～D867）。
>
> **下次起手**:熱區無進行中工單；待你決定 U-198（pre.2 自動驗收）。等 CT 6.10.0 正式版通知 → PLAN-075 DONE＋README 對照表改正式版號。PLAN-067 週清查 2026-12-17。`main` = `origin/main`。

---

## 🛏 本 Session 收工快照 (第一百五十九 session, 2026-12-10 22:33 - 2026-12-11 01:00)

### 主軸：`v0.8.3-pre.1` 自動化實機驗收、外部 PR #41 評估與參考實作（與 CT 協調產出文件契約）、發 `v0.8.3-pre.2`

#### 重點（時間取自系統 / git）

1. 22:33 以 CT 6.9.0 開工；`--set-role` exit 0、契約 v2、hooks ok；BAT helper `0.8.3-pre.1`
2. 22:35 使用者：安排自動化實機驗收 → T1104 / T1105（安裝版隔離實例，D845）；22:50 T1105 PASS（D846）；22:56 T1104 PASS → BUG-270 / 272 CLOSED、A-42 完成（D847）；U-188：A 合併兩個 spec（D848）
3. 22:58 PR #41 → 評估單 T1106、使用者「協調 CT 塔台參與」→ HANDOVER（D849）；23:00 U-189：A → T1107 點提醒拉到前面（D850）
4. 23:06 T1106 DONE → U-190：A / U-191：A → T1108 / T1109（D851 / D852）；23:13～23:15 T1107 合併，U-192：A 授權本批直接合併（D853 / D854）
5. 23:29 T1108 / T1109 DONE → 合併工單 T1111；CT 定案只納入工單 `deliverables[]`（CT D1184）→ PLAN-075（D855 / D856）；23:36 `main` `117cb7a3`（D857）
6. 23:43 使用者「T1107 功能建議可設定」→ T1112（D858）；23:45 T1110 直接合併（D859）；23:47 CT 6.10.0-pre.1 → U-193：C → T1113（D860 / D861）
7. 23:52 T1112 DONE（D862）；00:08 T1113 DONE → 合併工單 T1114（D863）；00:15 `main` `2cb70be2`，通知 CT 開 P3（D864）
8. 00:18 U-194：A / U-195：A → 刪 18 條分支、去識別化修正 T1105 截圖路徑、push（D865）；00:47 `v0.8.3-pre.2` 發佈（D866）；00:53 U-196：A PR #41 留言關閉、CT P3 PASS（D867）
9. 01:00 `*clear` 收尾：歸檔第一百五十三～一百五十八 session 開工紀錄與第一百五十三 session 收工快照

### 本輪戰績
- 工單 11（T1104 / T1105 驗收、T1106 研究、T1107～T1110 / T1112 / T1113 實作、T1111 / T1114 合併工單；皆 yolo、無提問；直接合併 4 次、合併工單 2 張）；BUG CLOSED 2（270 / 272）；PLAN 新開 1（075 IN_PROGRESS）；決策 D845～D867；發版 1（`v0.8.3-pre.2`）；PR 關閉 1（#41）；push 3；跨 session 與 CT 往返 9 則
- R-G001：D862 標題先寫成 `23:5x`，已改成系統時間 23:52
- 選單：U-188 / U-193 / U-196 等多題由使用者在待辦分頁回答（BAT 以 Esc 關選單後送文字），照 6.4.0 規則處理

### 編號起始（下 session）
- **T1115** / **BUG-274** / **PLAN-076** / **D870** / **U-199** / **A-43**

---

## 🛏 前 Session 收工快照 (第一百五十五 session, 2026-12-09 07:13 - 2026-12-09 09:08)

### 主軸：清舊 worktree、待驗項目自動驗收（無法自動驗收的依 D776 結案）、修驗收找到的 3 張 BUG、CT 6.8.0 agy 長形題號協作測試

#### 重點（時間取自系統 / git）

1. 07:13 以 CT 6.8.0 開工；`--set-role` exit 0、契約 v2、hooks ok；狀態檔 `ct_version` 6.6.0 → 6.8.0、`inbox_features` 加 `prefix`
2. 07:20 使用者：清舊 worktree、安排自動驗收、無法自動驗收的結案、遇到問題再回報（D776）；移除 `ct/T1073` 與 `.ct-integration`（後者誤刪，T1074 合併時重建）；派 T1074～T1076
3. 07:37 T1074 DONE → BUG-259 / 260 / 261 / 262 / 263 CLOSED，`main` 併 T1074 spec，開 BUG-266（D777）；07:41 T1075 DONE → BUG-265 / 264 / 248 CLOSED、PLAN-073 DONE（D778）；07:52 T1076 DONE → PLAN-038 / 043 / 052 / 058 / 064 / 065 DONE（PLAN-043 Phase 3 延後），開 BUG-267 / 268（D779）
4. 07:53 合併工單 T1077；U-163：A → 修正單 T1078～T1080（D780）；07:59 T1078 Q-1 答 A、CT 測試檔就緒派 T1081（D781）
5. 08:02～08:31 T1080 DONE（BUG-268 spec 過時，D782）、T1077 併入 `main` `a1f91fb6`（D783）、T1078 DONE（BUG-266 根因：接回 PTY 沒有 workspaceId，D784）、T1079 DONE（BUG-267 spec 讀取競態，D785）、T1082 併入 `main` `8d2a6ecb`（D786）、T1081 DONE（agy J1～J13 PASS，已回 CT，D788）、T1083 併入 `main` `0fbab0c0`（D789）
6. 08:27 U-164：A → push `main`、跑 linux-acceptance `48196157351`（D787）；08:41 兩版 t0806 F1～F6 PASS → BUG-268 CLOSED（D790）；08:47 U-165：A → 再 push（D791）
7. CT：HANDOVER（agy ask_question 長形題號）RESOLVED（CT D1158）；CT 6.8.1 發布（CT D1162，BAT 不需動作）
8. 09:08 收工

### 本輪戰績
- 工單 10（T1074～T1076 驗收、T1077 / T1082 / T1083 合併、T1078～T1080 修正、T1081 CT 協作測試；皆 yolo，提問 1 次 T1078 Q-1）；BUG CLOSED 9（248 / 259～265 / 268）、新開 3（266～268），FIXED 待下一版 2（266 / 267）；PLAN DONE 7（038 / 043 / 052 / 058 / 064 / 065 / 073）；決策 D776～D791；GitHub workflow 觸發 4（docker / macos / linux ×2）；push 2；跨 session 與 CT 往返 7 則；發版 0
- R-G001：本 session 有 5 處時間先手打（D777～D779、D783 標題、T1077 / T1083 `created_at`、BUG-266～268 `created_at`），都已改成系統或 commit 時間

### 編號起始（下 session）
- **T1084** / **BUG-269** / **PLAN-075** / **D792** / **U-166** / **A-41**

---

## 🌅 起手式（Quick Recovery）

> 最後更新：2026-12-11 01:00 UTC+8（第一百五十九 session 收工）

### 近期完成
- **`v0.8.3-pre.2`**（D866）：點草稿提醒把視窗拉到前面＋設定開關（T1107 / T1112）、PR #41 參考實作（T1108 檔案參考中文路徑與 Markdown 連結、T1109 檔案預覽系統開啟＋巨集 Office 確認、T1110 塔台訊息 📎）、產出文件讀取端（T1113，PLAN-075）；PR #41 留言關閉（D867）
- **CT 產出文件契約**（D849 / D856 / D867）：CT 6.10.0 只納入工單 `deliverables[]`；P3 聯合驗收 T0662 PASS（CT D1190），6.10.0 正式版定稿中
- **`v0.8.3-pre.1` 自動驗收**（D845～D847）：T1104 / T1105 PASS → BUG-270 / 272 CLOSED
- **`v0.8.3-pre.1`**（D844）：BUG-269～272 修正、PR #34～#38 / #40 參考實作、BUG-273 診斷日誌
- **`v0.8.2` 正式版**（D793）

### 待辦（依優先序；完整內容見 frontmatter `todo`）
1. `v0.8.3-pre.3` 已發佈（D886）：BUG-274 / 275 / 276 待驗收（可比照 T1115 / T1116 以安裝版跑兩支 spec）
2. PLAN-067 週清查 2026-12-17（開工提示；讀 `BAT-mem-sampling` CSV 後移除排程；BUG-271 看日誌驗收；`test:unit` 負載逾時本 session 4 次）
3. issue #39：BUG-269 等回報者以新版驗收、BUG-273 等卡頓資料

### ⚠️ 鐵則
- **所有 `gh` 指令必須帶 `-R gowerlin/better-agent-terminal`**（L122）
- 版本驗證用 diff / 雜湊，不用 grep（L127）；每次發版：`gh release edit --notes-file` 更版重點 → 更新 `CHANGELOG.md` / `release-note.md` / `README.md` 並 push → Pages 綠燈、首頁版號、`link-check`，才回報已發佈（L150）
- 公開 repo（D176）：工單 / commit / BUG 不寫真名、客戶名、家目錄路徑；push 前跑 `.private/` 的檢查樣式
- 改 `_bug-tracker.md` / `_backlog.md` 不用全檔 `sed`，改完跑 parser 測試（L179）
- 網站驗證用最新 portal-layout `layout-check.mjs`（目前 v1.1.7）；網站改動 push 才會上線
- 產品改動回到 `main`（D344）：新工單從 `main` 開分支、合併回 `main`，從 `main` 發版
- 時間戳一律取系統時間（R-G001）；frontmatter 檢查與 commit 串接時以 `PASS` 判斷再 commit（L186）

### 快速連結
- Bug Tracker → [_bug-tracker.md](_bug-tracker.md)（熱區：Open 1 / Fixing 0 / Fixed 2 / Closed 133 / WONTFIX 1）｜ Backlog → [_backlog.md](_backlog.md)（IDEA 3 / PLANNED 0 / IN_PROGRESS 2 / DONE 33 / DROPPED 2）
- Decision Log → [_decision-log.md](_decision-log.md)（最大 D867；D001～D185、D186～D425 封存在 `_archive/decisions/`）｜ Learnings → [_learnings.md](_learnings.md)（最大 L187）
- PLAN-068 網頁版使用說明 → https://claude.ai/artifact/8mepgGP16ghS3m9hsu2Wst（私人）
- 網站 → https://gowerlin.github.io/better-agent-terminal/
- 歷史 sessions → [_archive/state-snapshots/INDEX.md](_archive/state-snapshots/INDEX.md)（176 entries；最新 `2026-Q4-d.md`）

### 編號起始
- **T1121** / **BUG-277** / **PLAN-076** / **D887** / **U-206** / **A-44** / **EXP-WFMINE-002**（其他 TOPIC 從 001） / **L188** / **CT-T023**

---


## 📦 基本資訊

| 欄位 | 內容 |
|------|------|
| **專案** | better-agent-terminal |
| **Fork 上游** | tony1223/better-agent-terminal（另有 `scandnavik` remote；⚠️ gh 預設解析到 upstream，見 L122） |
| **目前版號** | `main` `package.json` **0.8.2**（CI 以 `VERSION` 覆寫）；預覽版線 `0.8.3-pre.N`，下一版 `pre.5`（從 `main` 發，D344） |
| **最新 release** | `v0.8.3-pre.4`（2026-12-11 03:15 (UTC+8)，run `48619873640` 第 2 次（第 1 次 macOS runner 容量不足被取消），D895，prerelease）；前一 tag `v0.8.3-pre.3`；最新正式版 `v0.8.2`（D793） |
| **目前主軸** | 無派工中工單；BUG-274～276 隨 pre.3 待驗收；PLAN-067 週清查 12-17 |
| **工單最大編號** | **T1114** DONE；熱區全部終態 |
| **BUG 最大編號** | **BUG-276** FIXING；熱區 Open 1（273）/ Fixing 0 / Fixed 5（269 / 271 / 274～276）/ Closed 133 / WONTFIX 1 |
| **PLAN 最大編號** | **PLAN-075** DONE（D870）；IN_PROGRESS 1（PLAN-067 常設）；PLANNED 0；IDEA 3；DONE 34 |
| **決策最大編號** | **D883**（T1119 收單，BUG-275 FIXED，本批全部合併） |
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
