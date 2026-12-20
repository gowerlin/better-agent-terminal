---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.11.0"
inbox_features: ["recommended", "dismiss", "multi", "menu", "prefix"]
updated_at: "2026-12-20T18:09:00+08:00"































session: "2026-12-20 13:17 第一百七十一 session 開工（CT 6.11.0，BAT 0.8.4-pre.1）；13:36 開 PLAN-078 訂閱 / API 額度分流（D966）；13:40 U-234：B、U-235：A～D、U-236：A（D967～D969）→ 研究單 T1146（D970），A-48 準備 key 檔；13:47 A-48：完成（D971）；13:56 T1146 DONE（D972）；13:59 U-237：A → T1147（W0）/ T1148（W1）worktree 派工（D973），等 A-49 / A-50；14:03 A-49 部分回覆（D974）；14:08 A-49 結案：本月 US$0.01 由附送額度支付、儲值未動、自動儲值已關（D975）；T1147 Q-1 答 A（D976）；14:13 T1148 DONE（`ct/T1148` `b058ef3d`，D977），等 T1147 後一起合併；14:14 T1147 DONE（`ct/T1147` `d15464e6`，D978）→ 合併工單 T1149（模式 ②，D979）已派；14:15 A-50：完成（D980）；14:21 T1149 DONE（`ct-merge/T1147` `ec36bb22`，D981）→ 斷點 E U-238；後續候選開 T1150 / T1151（D982）；14:22 U-238：A → `main` ff 到 `38fdb075`、T1147 / T1148 worktree 已移除（分支 `ct/T1147`、`ct/T1148`、`ct-merge/T1147` 保留待同意刪除）、T1150 / T1151 已派（D983）；T1151 Q-1 答 B（D983 後補記於工單）；14:28 T1150 DONE、直接合併到 `ct-merge/T1150` `2e936760`（D984）→ U-239 ff、U-240 刪已合併分支；14:34 U-239：A → `main` = `1ea8f35a`（D985）、U-240：A → 刪 5 條已合併分支（D986）；14:44 T1151 DONE（CLAUDE.md 126,231 → 99,199，`ct/T1151` `9f676b70`）→ 判準 1 不成立 → 合併工單 T1152（D987）；14:47 T1152 DONE（`ct-merge/T1151` `9171cf92`，D988）→ 斷點 E U-241；14:49 U-241：A → `main` = `eb43fb14`、T1151 分支與 worktree 清掉（D989）；開 W2 T1153（D990）；15:14 T1153 DONE、直接合併 `ct-merge/T1153` `76d3efee`（D991）→ U-242 ff；A-51 真 key 實機確認（等含 W2 的版本）；15:16 U-242：A → `main` = `d7d91d3a`、T1153 分支與 worktree 清掉（D992）；開 W3 T1154、W4 T1155 並行（D993）；15:29 T1154 DONE（`ct/T1154` `94040b52`，D994），等 T1155 後一起派合併工單；15:32 T1155 DONE（`ct/T1155` `78c698f0`，D995）→ 合併工單 T1156（D996）；15:40 T1156 DONE（`ct-merge/T1154` `746b105d`，D997）→ U-243 ff、U-244 發 0.8.4-pre.2；15:43 U-243：A → `main` = `b0654552`、分支 / worktree 清掉（D998）；U-244：A → 去識別掃描通過、push、`pre-release.yml` run `50597765275`（D999）；16:06 `v0.8.4-pre.2` 發佈完成（更版重點、三文件 `246ffaaf`、Pages 綠，D1000）；16:27 使用者升級 BAT（塔台分頁接回、宣告保留）、A-51：完成（D1001，成本提示寫進 docs `297f09b5`）→ U-245 PLAN-078 收尾；16:30 U-245（自由回答）：W5、W6 依序 → 開 W5 T1157（D1002），W6 等 W5 合併後開；16:32 使用者要求「API 預整理」模式＋學習用片段＋其他用例 → 對齊 U-246 / U-247（D1003）；16:34 使用者回報片段「限定此工作區」版面 → BUG-283（既有，非 W3 回歸）、修正 T1158（D1004）；16:42 U-246：A、U-247：A～E → 開 T1159 API 預整理工具組＋學習指南（D1005 / D1006）；16:45 T1158 DONE、BUG-283 FIXED、直接合併 `ct-merge/T1158` `71ac2f53`（D1007）→ U-248 ff、U-249 工作區設定版面；16:46 U-248：A → `main` = `09bfb8f3`、T1158 分支 / worktree 清掉（D1008）；U-249：A → BUG-284、T1160（D1009）；16:57 T1160 DONE、BUG-284 FIXED、直接合併 `ct-merge/T1160` `2564bb7f`（D1010）→ U-250 ff；16:57 U-250：A → `main` = `b048e7dd`、T1160 分支 / worktree 清掉（D1011）；16:59 T1157 DONE（W5，`ct/T1157` `ab835b0a`，D1012），等 T1159 後一起派合併工單；17:04 T1159 DONE（`ct/T1159` `d4585719`，D1013）→ 合併工單 T1161（D1014）；17:08 T1161 DONE（`ct-merge/T1157` `98bc4643`，D1015）→ U-251 ff、U-252 發 0.8.4-pre.3；17:11 U-251：A → `main` = `bd741920`、分支 / worktree 清掉（D1016）；U-252：A → 掃描通過、push、`pre-release.yml` run `50605872151`（D1017）；17:35 `v0.8.4-pre.3` 發佈完成（更版重點、三文件 `c817bb98`、Pages 綠，D1018）→ A-52 W5 真 key、A-53 預整理片段真跑、A-54 BUG-283 / 284 畫面；17:50 A-52～A-54：完成（`logs` 真跑 Haiku USD 0.0027、`apiKeySource` = key）、BUG-283 / 284 CLOSED（D1019）；開 W6 T1162，先 A-55 預整理再派（D1020）；17:51 A-55：完成（`workorder T1162` 摘要 USD 0.012）→ 摘要路徑補進 T1162、派工（D1021）；18:09 T1162 DONE（W6 `bat-batch`，`ct/T1162` `f4376e92`）、直接合併 `ct-merge/T1162` `fede7511`（D1022）→ U-253 ff、U-254 發 0.8.4-pre.4；上一段：2026-12-18 15:08 第一百七十 session 只開工；上一段：2026-12-18 14:56 第一百六十九 session 續收工（CT 6.10.1→本機已裝 6.11.0，塔台 session addbf5a6-d5a6-45f0-a537-477dbfe0c65c）：PLAN-077 讀檔上限 DONE（T1137～T1145，D939～D965）、`v0.8.4-pre.1` 發佈、CT 聯合驗收 PASS；已 push；上一段：2026-12-14 PLAN-076 Bun 評估 DONE（D935～D938）"
next_ids:
  workorder: "T1163"
  decision: "D1023"
  bug: "BUG-285"
  plan: "PLAN-079"
  user: "U-255"
  action: "A-56"
todo:
  - "PLAN-067 第 4 次週清查 T1138 DONE（D942，下次 12-25）：BUG-271 CLOSED；後續單 U-227：A～D 已全部完成並隨 `v0.8.4-pre.1` 發佈（T1141 / T1142 / T1143，D954～D960）；日誌降噪（helper auth / Thumbnail render 佔 89%）與 recovery ERROR 降級列低優先候選；renderer 記憶體隨分頁數成長再觀察；`BAT-mem-sampling` 排程已移除、目錄依 U-228：A 已刪"
  - "PLAN-077 DONE（D964：CT 6.11.0 聯合驗收 CT T0669 全部 PASS，J8 已知未驗；CT 6.11.0 正式版 2026-12-18 14:47 發布（CT D1225），README 對照列已更新（D965））；歷程：（D939 / D941 / D943～D945）：U-225：A（CT 檔上限 4 MiB、CT 預算 3 MiB）、U-226：A（`ctReadLimitBytes` 只給已宣告塔台）；T1139（W1＋W2）DONE（D951，`ct/T1139` `0ec8667b`）、T1140（W3＋W4）DONE（D952，`ct/T1140` `8da520cd`）；合併工單 T1145 DONE（D953，`ct-merge/T1139` `17d9d33c`，驗收全綠、SHA 比對通過），U-229：A → 已 ff 進 main `dda1c453`、四個 worktree 與分支已清（D954），合併後清理四個 worktree 與分支（要問）；T1141 DONE（D955）→ U-230：A 合進 main、U-231：A 發 `0.8.4-pre.1`（D956 / D957）——T1141 已合進 main `e279c412`、worktree 與分支已清；push 前掃描命中外部專案真名（D958）→ U-232：A 改寫未 push 歷史（D959，新舊 SHA 對照在 D959；`ct/T1137` 仍是舊歷史、不得 push）→ 已 push、`v0.8.4-pre.1` 已發佈（D960），CT 聯合驗收（CT T0669）進行中：BAT 協助的 J4 實機 PASS（A-47，D963）、J8 以程式與測試證據回覆（U-233：B，D962），已回 CT；範例檔 `%LOCALAPPDATA%/bat-j4-accept/` 可刪；三張都 worktree，合併時注意 `ControlTowerPanel.tsx`／語系檔衝突。CT 已採 B（CT D1213），已通知最終數字、欄位名與預計版號 `0.8.4-pre.N`，CT 收到即開 PLAN 出新版。PoC 分支 `ct/T1137` 與 worktree 保留"
  - "T1138 後續（U-227：A～D，D945）：T1142 小修、BUG-282（T1143）經 T1145 進 main 並隨 `v0.8.4-pre.1` 發佈（D954 / D960；BUG-282 FIXED，等 12-25 週清查看日誌驗收）；T1144 DONE（D948）：`--ask` 非 JSON 15 次都是 Worker 寫成純文字，根因 CT `ct-exec/SKILL.md:370` 摘要措辭，已轉 CT；BAT 端 `not-json` 提示行為低優先候選。CT 已收（CT D1215 / BUG-011），修法併進 CT 6.11.0-pre.1；**下次週清查（12-25）請比對 `bat-notify` `ask-invalid-input`（`INVALID_INPUT`）／`no-message` 次數：分界點 = 本機三端裝好 CT 6.11.0 的 2026-12-18 14:32，之後應歸 0，結果回報 CT 塔台以結案 CT BUG-011**。日誌降噪、關機 recovery ERROR 降級為低優先候選（未開單）"
  - "`v0.8.3` 正式版已發佈（2026-12-13 16:33，D933）；BUG-280 / 281 使用者實機驗收通過 → CLOSED（D934）；CT 塔台已通知"
  - "T1129 送出勾選、T1131 BUG-280 經 T1132 進 `main` `0646d569`（D927）；T1130 已進 main（D923）；分支 `ct/T1129`～`ct/T1131`、`ct-merge/T1129`、`ct-merge/T1130` 與三個 worktree 已刪（D928）"
  - "BUG-278 / BUG-279 已 CLOSED（D908 / D915）；BUG-278 殘留候選：Ctrl+W 清空不推算、vim 模式 Esc、點選項答調查後 30 min 內的單一數字鍵；週清查搜 `CHECKPOINT false-draft`、`single-key not answer`"
  - "GitHub PR #41：T1106 評估（D851）→ T1108（檔案參考，U-190：A）/ T1109（系統開檔＋巨集 Office 確認，U-191：A）DONE → T1111 合併、ff 進 `main` `117cb7a3`（D857）；T1110（📎）直接合併進 `main` `cdfa32a2`（D859）——①②③ 全部進 main；產出文件 → CT 定案只納入工單 `deliverables[]`（CT D1184，HANDOVER ACKNOWLEDGED）→ PLAN-075 PLANNED；CT 6.10.0-pre.1 已出（CT D1185，D860），U-193：C → T1113 讀取端 DONE（D863，`323dd546`）→ 與 T1112 一起經 T1114 合進 `main` `2cb70be2`（D864）；隨 `v0.8.3-pre.2` 發佈（D866）；CT P3 T0662 PASS（CT D1190）；CT 6.10.0 正式版已裝 → PLAN-075 DONE、README 對照表改正式版號（U-199：A，D870）；PR #41 已留言並關閉（U-196：A，D867）。候選：指令欄 `<code>` 不顯示 label、檔案樹右鍵 Open in Explorer 遠端也顯示"
  - "`v0.8.3-pre.1` 自動化實機驗收（D845～D847）：T1104 / T1105 DONE 全 PASS → BUG-270 / 272 CLOSED、A-42 完成；兩個 spec 已合併進 `main` `71bea9c2`（U-188：A，D848）；點通知時視窗前景 / 還原 → U-189：A → T1107 DONE PASS（D853，已合併進 `main` `c30e18f1`（U-192：A，D854）；進 0.8.3-pre.2；使用者要求可設定 → T1112 DONE、經 T1114 進 `main` `2cb70be2`（D864）；候選：主行程 `createElectronNotifier` 點擊沒 `restore()`）。低優先候選（D846）：右側欄 220px 分頁列 `»` 凸出 3px；長回答讓收合卡片很高"
  - "BUG-271 FIXED（T1089 `b42d0317`，D813）：T1091 已進 main `6271eefa`，T1089 經合併工單 T1094 在 `ct-merge/T1089` `1222c8d7` 合併、驗收全綠（D818），U-179：A ff 進 main `4e7bd99f`（D820）；A-41 使用者略過（D815），改由發版後的週清查看日誌驗收。範圍外候選：agy 分頁 id 在安裝程式結束紀錄被當成 claude id、關機 recovery 後 agy id 不補"
  - "T1087 週清查 DONE（D807，PLAN-067 下次 12-17）→ U-175：A、B、C、D（D808）：BUG-271 修正 T1089 DONE、BUG-272 研究 T1090 DONE（D816）→ U-178 自由回答：UI 醒目提示 → T1097 DONE、BUG-272 FIXED（D831；候選：契約 2 塔台停在信任提示時 notify-hold 是否也保留 trust）、重試日誌 T1091 DONE（D811，前提更正：T1044 起就有日誌；U-177：A ff 進 main，D814）；記憶體取樣 T1092 DONE（D810，排程 `BAT-mem-sampling` 每小時到 12-17，CSV 在 `%LOCALAPPDATA%/BAT-mem-sampling/`；12-17 清查單讀完後移除排程與目錄，指令見 T1092）；CLAUDE.md 可能三單撞檔，合併時依序"
  - "GitHub：PR #34～#38 / #40 已留言關閉（D844）、PR #41 已留言關閉（D867）；issue #39 開啟中——BUG-269 FIXED（T1098，`v0.8.3-pre.1` 起，等回報者外部測試者A macOS 驗收）、BUG-273 OPEN（診斷日誌已發佈，等卡頓資料）、PR #36 macOS 選單與 Command 快捷鍵等 macOS 使用者回報。候選：#36 面板自己的 15 處 `metaKey || ctrlKey`"
  - "已合併的舊分支 10 條已刪（U-197：A，D869）；保留中：`ct/T0885` / `ct/T0886`（PLAN-066）、`ct/T1136`（PLAN-076 Bun 評估 PoC `c036b549`，worktree 保留，D938）、`ct/T1137`（PLAN-077 讀檔上限 PoC `0acf6d17`，worktree 保留）。觀察：`test:unit` 全套負載逾時（`shared-conout`、`headless-terminal`、`headless-blocked-state-e2e`）本 session 4 次、單跑都過，交 12-17 週清查"
  - "CT 6.8.0 agy 長形題號協作測試（T1081）PASS、CT HANDOVER RESOLVED（CT D1158），CT 6.8.1 已發布（CT D1162，BAT 不需動作）；agy 沙箱擋 `--set-role` 已由 CT 代理測試結案（D801：安裝版預設不擋，`--sandbox` 塔台不支援）；`%LOCALAPPDATA%/ct681-accept/` 由 CT 等使用者同意後清理"
  - "觀察（T1076，只記錄）：linux-acceptance ubuntu-24.04 t0797 L1 PARTIAL（`--no-sandbox` 來自命令列，runner kernel `7.0.0-1018-aws`）；`e2e/v071-pre2-acceptance.spec.ts` 版本寫死 `0.7.1-pre.2`"
  - "低優先候選（未開單，第一百五十一 session 從已結的 todo 條目收斂）：決策日誌 D110～D118 有索引無詳細紀錄（D894）；wsl-keepalive 收到 `0x40010004` 後仍排 30 s 重啟計時（T1050）；`[notify-hold] held` text / enter 行 `workorder=` 來源不一致；`verify-server-bundle.js` tarball 抽查清單補 `_bat-connect-retry.mjs` / `bat-hook.mjs`（T1044）；塔台重新宣告後自動再綁重建的 Worker 分頁（T1010 延伸）；W6 spec 加「升級後畫面有塔台宣告」斷言（T1025 後續）；T1017 限制：BAT 重開還原 / detached 視窗內的 helper agy 分頁縮圖照舊；Windows 分頁 shell 結束後附著程序持續輸出時晚顯示已結束（D656）；`headless-blocked-state-e2e` / `docker-bundle-volume` 負載下逾時觀察；CLAUDE.md「關閉分頁時的程序樹」可補一句 T1020；`ct-accept-act.mjs` 對非作用中分頁先切換或報錯；面板「▶ 執行」新派工在接回後塔台分頁未重送 `pty:create` 時可能判 `no-tower`（T1078 觀察）；agy 上游候選：全螢幕無可點 Jump to bottom、一般模式 resize 整段重印、ask_question Esc = Skip"
  - "後續候選（未開單）：`headless-helper-capability.test.ts` 平行偶發（日誌清查觀察）；BUG-239 未列入的 `AI_AGENT` / `TRACEPARENT` / `CLAUDE_CODE_STARTER_MAY_HOLD_CONNECTOR_FILE` / `CLAUDE_PLUGIN_ROOT`；Codex 面板 SDK env；registry `suggested` 欄位已無讀者；未加引號的時間值被讀成 Date；CLAUDE.md 約 103k 超過 100k 目標（T0595 瘦身）；PowerShell 5.1 信任 JSON 引號；BAT 從 Git Bash 啟動時 Git Bash 分頁依繼承的 `ORIGINAL_PATH` 重建 PATH（T1002 觀察）；`bat_whoami` `restricted` 是否升為穩定契約欄位（CT D975）；Worker claude `/exit` 後同分頁手打 claude，get-state 仍是上一個 Worker 的 session 欄位（CT D975，低優先）；R8-BX codex 情境補跑（需 Codex 隔離環境）"
  - "PLAN-066 後續延後（D521）：`pty:create` 只送 env 差異（省約 3 MB 有上限高水位；之後有其他工單要改協定 / holder 時一起做）；由 BAT 關閉的分頁仍約 1 handle／分頁（node-pty 原生層，未查明）。分支：`ct/T0885`（Rust 評估，D307 保留不合併，worktree 保留）、`ct/T0886`（node-pty Worker 研究，worktree 已移除）"
  - "候選（未開單，D303 暫不安排）：T0830 後續 SSH / Docker 精靈長呼叫接 operation id；PLAN-052 fetch-fingerprint Docker 分支、docker-acceptance 純函式測試；PLAN-058 卡片等待時可送出（只涉 Claude Agent 面板）；PLAN-043 Phase 3（從零安裝＋重開機接續，W5～W8，需驗收 VM，要做時另開 PLAN，D779）"
  - "MSRC 回報 microsoft/node-pty（使用者自行處理，D255）"
  - "觀察：語音可用性檢查 macOS 未實機（`unknown(timeout)` 出現可把逾時提到 30 s，T0802）；t0757 偶發失敗再發生才開 BUG（D218）；PLAN-060（IDEA）macOS Developer ID 簽章"
  - "版號線：`v0.8.4-pre.3`（2026-12-20，D1018；W5 面板 API 模式、API 預整理工具、BUG-283 / 284，A-52～A-54 完成）；`v0.8.4-pre.2`（2026-12-20，D1000；PLAN-078 W0～W4，A-51 完成）；`v0.8.4-pre.1`（2026-12-18，D960；PLAN-077 DONE、BUG-282 待驗收）；`v0.8.3` 正式版（2026-12-13，D933）；`v0.8.2` 正式版（2026-12-09，D793）。下一條預覽版線 `0.8.4-pre.N`（發前確認）。驗收 spec：`e2e/t1115`／`t1116`／`t1121`／`t1124`／`t1129-inbox-send-checked`（真 claude 段 `BAT_E2E_REAL_MODEL=1`）都在 `main`，版號斷言經 `e2e/fixtures/installed-version.ts`"
awaiting_user:
  - id: "U-253"
    workorder: "T1162"
    kind: "decision"
    source: "breakpoint-E"
    summary: "T1162（W6 bat-batch）直接合併結果 ct-merge/T1162 fede7511 要不要 ff 進 main"
    options:
      - "A 現在 ff，成功後刪 ct/T1162、ct-merge/T1162 並移除 worktree（推薦）"
      - "B 現在 ff，分支與 worktree 保留"
      - "C 先不合"
    recommended: "A"
    created_at: "2026-12-20T18:09:00+08:00"
  - id: "U-254"
    workorder: ""
    kind: "decision"
    source: "tower-question"
    summary: "ff 後 PLAN-078 W0～W6 全部到齊：要不要發 0.8.4-pre.4（含 push），讓 W6 bat-batch 能實機確認後結案 PLAN-078"
    options:
      - "A 發 0.8.4-pre.4，之後開 A-n 真跑 bat-batch，通過就結案 PLAN-078（推薦）"
      - "B 先不發，PLAN-078 等下一批一起發版再結案"
    recommended: "A"
    created_at: "2026-12-20T18:09:00+08:00"
reminders:
  - id: "weekly-log-review"
    title: "每週日誌清查（PLAN-067；到期時塔台開工會提示，只提示不派工）"
    ref: "PLAN-067"
    last_at: "2026-12-18"
    due_at: "2026-12-25"
---
# Tower State — better-agent-terminal

> 🛏 **第一百六十九 session 續收工**（2026-12-18 14:56 (UTC+8)，CT v6.10.1 開工、本機三端 14:32 已裝 CT 6.11.0；塔台 session `addbf5a6-d5a6-45f0-a537-477dbfe0c65c`）：PLAN-077 BAT 讀檔上限 DONE（CT 檔 4 MiB、決策頁分批、`ctReadLimitBytes`，D939～D965）；`v0.8.4-pre.1` 發佈；CT 6.11.0 聯合驗收 PASS；已 push。

> 最後更新:2026-12-18 14:56 (UTC+8) — **第一百六十九 session 續收工**：PLAN-077 DONE（D964）、CT 6.11.0 發布後 README 對照已更新（D965）；收工 push。
>
> **下次起手**：熱區無進行中工單、無待你決定 / 待你執行。
> - PLAN-067 週清查 2026-12-25：BUG-282 日誌（`[claude-session] provisional`、`launch-suspect … resumed without session-start`）；CT BUG-011 比對 `ask-invalid-input` / `no-message`（分界 12-18 14:32，之後應歸 0，結果回 CT）；renderer 記憶體。
> - 🔴 `ct/T1137` 是改寫前的舊歷史（含外部專案真名），不得 push（D959）。範例檔 `%LOCALAPPDATA%/bat-j4-accept/` 不在 repo，可刪。
> - 待外部：BUG-269（外部測試者A macOS 驗收）、BUG-273（卡頓資料），issue #39。下一條預覽版線 `0.8.4-pre.N`（發前確認）。

---

## 🛏 本 Session 收工快照 (第一百六十九 session, 2026-12-14 11:07 - 2026-12-18 14:56；12-18 為同一 session 續)

### 主軸：PLAN-076 Bun 評估（12-14）；PLAN-077 BAT 讀檔上限與 `v0.8.4-pre.1`（12-18）

#### 重點（時間取自系統 / git）

1. 11:07 第一百六十九 session 以 CT 6.10.1 開工（`7ebd0701`）
2. 15:53 使用者 `*plan` Bun 改寫評估 → PLAN-076（D935）；U-223：A、U-224：C → IN_PROGRESS 🔴 High，研究單 T1136 以 worktree 派工（D936 / D937）
3. 17:05 T1136 收單 DONE：七個模組都維持 Node（hook p99 13 ms，只占 1.8 s 時限約 3%；Bun 下 node-pty Linux 0/5；`process.binding`、`hrtime` 起點、`FORCE_COLOR` 三處會讓保護無聲失效；單一執行檔約 110 MiB 超過安裝檔上限）；使用者 Q-A 結案、Q-C 分支只保留 → PLAN-076 DONE（D938，`763f66c7`）
4. 18:37 使用者「收工」→ 收尾清單、封存（未 push）
5. 12-18 09:36 外部專案（專案A）與 CT 塔台 HANDOVER：放寬 512 KiB 讀檔上限 → PLAN-077、研究 T1137；週清查 T1138（D939 / D940）
6. T1137 建議 B → U-225：A（CT 檔 4 MiB / CT 預算 3 MiB）、U-226：A（`ctReadLimitBytes` 只給塔台）、U-227 → T1139～T1144（D941～D950）
7. T1145 合併 T1139 / T1140 / T1142 / T1143 ff 進 main（D953 / D954）；T1141 直接合併（D955 / D956）
8. push 前掃描命中外部專案真名 → U-232：A 以 `filter-branch` 改寫未 push 歷史（D958 / D959，新舊 SHA 對照在 D959）
9. 11:17 `v0.8.4-pre.1` 發佈＋三文件＋Pages（D960）
10. 13:39～14:20 CT 聯合驗收 T0669：J4 實機 PASS（A-47）、J8 程式證據（U-233：B）、CT 全部 PASS → PLAN-077 DONE（D961～D964）
11. 14:52 CT 6.11.0 發布 → README 對照列更新（D965）；14:56「收工 push」

### 本輪戰績
- 工單 11（T1136 / T1137 研究、T1138 週清查、T1139～T1143 實作、T1144 調查、T1145 合併，全部 DONE）；PLAN 新開 2、DONE 2（PLAN-076 / 077）；BUG-282 FIXED；決策 D935～D965；發版 1（`v0.8.4-pre.1`）；push 收工時

### 編號起始（下 session）
- **T1146** / **BUG-283** / **PLAN-078** / **D966** / **U-234** / **A-48**

---

## 🛏 前 Session 收工快照 (第一百六十六～一百六十八 session, 2026-12-12 09:16 - 2026-12-13 16:46)

### 主軸：待辦分頁「送出勾選」、檔案頁籤兩項、`v0.8.3` 正式版

#### 重點（時間取自系統 / git）

1. 第一百六十六（12-12 09:16）、一百六十七（12-12 16:49）session 只開工
2. 12-13 12:14 第一百六十八 session 以 CT 6.10.1 開工；12:48 第一次收工：T1128 驗收 spec 截圖每次執行一個子目錄（D916～D918，含 push 前去識別改寫未 push 歷史）
3. 14:28 使用者提出待辦分頁「全部送出」→ U-217：A（一則多行訊息）、U-218（⏸ / 🙋 各自一顆）、U-219（只送勾選的題）→ T1129（D919～D921）
4. 14:46 使用者要求預覽「以應用程式開啟」→ T1130（D922）→ 14:55 U-220：A ff 進 `main`（D923）
5. 14:56 使用者更正「在檔案總管開啟」= 選取該檔 → BUG-280 / T1131（D924）
6. 15:04 T1129 DONE，main 已有 T1130 產品檔 → 合併工單 T1132（模式 ②，D925）；15:07 T1131 DONE，整合 worktree 被占用 → T1132 執行中 #1 一起合（D926）；15:11 U-221：A ff 進 `main`（D927）
7. 15:13 刪 T1129～T1131 分支（D928）；候選開單 BUG-281 / T1134、T1133（D929）；15:17 使用者改發 `0.8.3` 正式版（D930）
8. 16:06 T1133 / T1134 DONE、依序合併，U-222：A ff（D931）→ push、`v0.8.3` tag → release run `49085357350`；T1135 版本文件（D932）
9. 16:33 `v0.8.3` 發佈（Latest）→ 更版重點、文件 push、Pages 綠、通知 CT 塔台（D933）；16:44 使用者驗收 BUG-280 / 281 通過 → CLOSED（D934）；收工、push

### 本輪戰績
- 工單 8（T1128～T1135 全 DONE；含合併工單 T1132）；BUG 新開 2、CLOSED 2（280 / 281）；決策 D916～D934；發版 1（`v0.8.3` 正式版）；push 3
- 流程：原生選單 3 次被使用者以文字回答取代（U-215、U-217～U-219、U-221），U-216 / U-220 / U-222 在選單作答；更正一次塔台說法（非 yolo 下模式 ② 仍要斷點 E，D926）；整合 worktree 被合併工單占用時，以執行中補充把下一張併入同一合併工單（D926）

### 編號起始（下 session）
- **T1136** / **BUG-282** / **PLAN-076** / **D935** / **U-223** / **A-47**

---

---

## 🌅 起手式（Quick Recovery）

> 最後更新：2026-12-20 13:17 UTC+8（第一百七十一 session 開工）

### 第一百七十一 session 開工（2026-12-20 13:17 (UTC+8)）
- CT v6.11.0、BAT `0.8.4-pre.1`；塔台 session `671b7bef-9afb-413a-addc-6c131fae61b1`；`--set-role tower --bat-contract 2 --mode on` exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）；`ctReadLimitBytes` 4,194,304，熱檔皆未超
- 補正 PLAN-067 frontmatter：`last_review_at` / `last_review_workorder` 改為 T1138（2026-12-18 09:48，T1138 收單時漏改，清查紀錄已有該列）
- 13:36 開 PLAN-078（訂閱 / API 額度分流、BAT「API 額度模式」，D966），等 U-234～U-236 對齊後開研究單；編號起始改為 PLAN-079 / D967 / U-237
- 13:40 U-234：B、U-235：A、B、C、D、U-236：A（D967～D969）→ PLAN-078 IN_PROGRESS、研究單 T1146（D970）；A-48 準備 API key 檔；編號起始 T1147 / D971 / A-49
- 13:47 A-48：完成（key 檔已填，只檢查長度與一行，D971）；編號起始 D972
- 13:56 T1146 收單 DONE（D972）：互動式 claude 帶 key 實測沒被擋、扣哪裡待 A-49 對帳；建議 API 模式分頁＝shell 分頁、key 用 safeStorage、拆 W0～W6 → U-237；A-50 建議設 workspace 上限；編號起始 T1147 / D973 / U-238 / A-51
- 13:59 U-237：A（D973）→ 開 T1147（W0 遮罩＋繼承 key 提示）、T1148（W1 key 加密存放），皆 `isolation: worktree` 並行；合併順序 T1147 → T1148（同改 `main.ts`、語系、CLAUDE.md、`api-credit-mode.md`）；W2 等 T1148 合併後開；W3 / W4 接著開；編號起始 T1149 / D974

### 第一百七十 session 開工（2026-12-18 15:08 (UTC+8)）
- CT v6.11.0、BAT `0.8.4-pre.1`；塔台 session `94995332-9fa9-4ec6-8286-8bfe1e94fb4a`；`--set-role tower --bat-contract 2 --mode on` exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）；`ctReadLimitBytes` 4,194,304 → 生效預算 3 MiB，熱檔皆未超

### 近期完成
- **PLAN-077 BAT 讀檔上限**（D939～D965）：CT 讀檔 4 MiB（`fs:readFile` `maxBytes`，其他讀檔 512 KiB 不變）、塔台 `bat_whoami` `ctReadLimitBytes`、決策頁分批 300 列＋封存詳情、重讀跳過沒變的檔；`v0.8.4-pre.1` 發佈；CT 6.11.0 聯合驗收 PASS（J8 已知未驗）；CT 6.11.0 2026-12-18 發布
- **`v0.8.4-pre.1`**（D960）：含 PLAN-077 W1～W5、BUG-282（T1143，一鍵恢復的 claude 分頁暫定 session id）、T1142（Markdown 未知語言、`--version` 第二實例）
- **PLAN-076 Bun 改寫評估**（D935～D938）：研究 T1136 結論七個模組都維持 Node、不開實作工單；PoC `c036b549` 在 `ct/T1136`（分支與 worktree 保留、不合併）；報告頁 https://claude.ai/artifact/9NT2xPPmfFfXqbVdVXE489（私人）；再評估條件見 T1136〈建議下一步〉
- **`v0.8.3` 正式版**（D930 / D933）：接續 `0.8.3-pre.6`；本版新增 T1129 待辦分頁 ⏸ / 🙋「送出勾選」（一則多行＋bracketed paste，退回逐行）、T1130 預覽「↗ 以應用程式開啟」、BUG-280（T1131，「在檔案管理員中開啟」選取該檔）、BUG-281（T1134，切檔不再閃前一檔）；BUG-280 / 281 實機驗收 CLOSED（D934）；T1133 送出勾選 e2e spec（真 claude 段 `BAT_E2E_REAL_MODEL=1`）
- **T1128**（D916 / D917）：6 個驗收 spec 的截圖與證據改成每次執行一個子目錄 `%TEMP%/bat-<id>-shots/<版號>-<時間>/`（共用 `e2e/fixtures/acceptance-shots.ts`），已進 `main` `982e9a5f`
- **`v0.8.3-pre.6`**（D914）：BUG-279 回答早於選單出現；實機驗收 A-46 PASS → CLOSED（D915）
- **`v0.8.3-pre.5`**（D907）：BUG-278 空的塔台輸入框被判定有草稿而扣住 Worker 通知；實機驗收 A-45 PASS → CLOSED（D908）
- **CT 6.10.1**（D911）：`menu_open` 與 `awaiting_user` 同一筆寫入、AskUserQuestion header = 題號；交接 RESOLVED
- **`v0.8.3-pre.4`**（D895）：BUG-277 舊式遠端 profile 失敗說明；安裝版驗收 T1124 PASS → CLOSED（D896）

### 待辦（依優先序；完整內容見 frontmatter `todo`）
1. 目前無待你決定 / 待你執行；熱區無進行中工單
2. PLAN-067 週清查 2026-12-25（BUG-282 日誌、CT BUG-011 `ask-invalid-input` / `no-message` 以 12-18 14:32 為分界、renderer 記憶體；`test:unit` 負載逾時觀察）
3. issue #39：BUG-269 等回報者以新版驗收、BUG-273 等卡頓資料
4. 低優先候選：決策日誌 D110～D118 有索引無詳細紀錄（D894）；其他見 frontmatter `todo`

### ⚠️ 鐵則
- **所有 `gh` 指令必須帶 `-R gowerlin/better-agent-terminal`**（L122）
- 版本驗證用 diff / 雜湊，不用 grep（L127）；每次發版：`gh release edit --notes-file` 更版重點 → 更新 `CHANGELOG.md` / `release-note.md` / `README.md` 並 push → Pages 綠燈、首頁版號、`link-check`，才回報已發佈（L150）
- 公開 repo（D176）：工單 / commit / BUG 不寫真名、客戶名、家目錄路徑；push 前跑 `.private/` 的檢查樣式
- 改 `_bug-tracker.md` / `_backlog.md` 不用全檔 `sed`，改完跑 parser 測試（L179）
- 網站驗證用最新 portal-layout `layout-check.mjs`（目前 v1.1.7）；網站改動 push 才會上線
- 產品改動回到 `main`（D344）：新工單從 `main` 開分支、合併回 `main`，從 `main` 發版
- 時間戳一律取系統時間（R-G001）；frontmatter 檢查與 commit 串接時以 `PASS` 判斷再 commit（L186）

### 快速連結
- Bug Tracker → [_bug-tracker.md](_bug-tracker.md)（熱區：Open 1 / Fixing 0 / Fixed 2 / Closed 142 / WONTFIX 1）｜ Backlog → [_backlog.md](_backlog.md)（IDEA 3 / PLANNED 0 / IN_PROGRESS 1 / DONE 36 / DROPPED 2）
- Decision Log → [_decision-log.md](_decision-log.md)（最大 D965；D001～D860 詳細紀錄分四檔封存在 `_archive/decisions/`，索引完整）｜ Learnings → [_learnings.md](_learnings.md)（最大 L187）
- PLAN-068 網頁版使用說明 → https://claude.ai/artifact/8mepgGP16ghS3m9hsu2Wst（私人）
- 網站 → https://gowerlin.github.io/better-agent-terminal/
- 歷史 sessions → [_archive/state-snapshots/INDEX.md](_archive/state-snapshots/INDEX.md)（180 entries；最新 `2026-Q4-d.md`）

### 編號起始
- **T1146** / **BUG-283** / **PLAN-078** / **D966** / **U-234** / **A-48** / **EXP-WFMINE-002**（其他 TOPIC 從 001） / **L188** / **CT-T023**

---


## 📦 基本資訊

| 欄位 | 內容 |
|------|------|
| **專案** | better-agent-terminal |
| **Fork 上游** | tony1223/better-agent-terminal（另有 `scandnavik` remote；⚠️ gh 預設解析到 upstream，見 L122） |
| **目前版號** | `main` `package.json` **0.8.3**（T1135；CI 以 `VERSION` 覆寫）；下一條預覽版線 `0.8.4-pre.N`（發前確認；從 `main` 發，D344） |
| **最新 release** | `v0.8.3` 正式版（2026-12-13 16:33 (UTC+8)，release run `49085357350`，`092b6745`，D933，Latest）；上一版 `v0.8.3-pre.6`（2026-12-12 04:16，D914，prerelease）；前一正式版 `v0.8.2`（D793） |
| **目前主軸** | `v0.8.3` 正式版已發佈（D933）；BUG-269 / 271 待外部驗收；PLAN-067 週清查 12-17 |
| **工單最大編號** | **T1136** DONE（Bun 評估研究單）；熱區全部終態 |
| **BUG 最大編號** | **BUG-281** CLOSED；熱區 Open 1（273）/ Fixing 0 / Fixed 2（269 / 271）/ Closed 141 / WONTFIX 1 |
| **PLAN 最大編號** | **PLAN-076** DONE（Bun 評估，研究 T1136：維持 Node，D938）；IN_PROGRESS 1（PLAN-067 常設）；PLANNED 0；IDEA 3；DONE 35 |
| **決策最大編號** | **D938**（T1136 收單：維持 Node，PLAN-076 結案） |
| **EXP 最大編號** | **EXP-WFMINE-001**（📊 CONCLUDED 2026-10-20）；EXP-GPUWHIS-001（CONCLUDED，已歸檔） |
| **塔台版本** | Control Tower **v6.10.1**（第一百六十四 session 起；BAT ↔ CT 契約 v2 ＋ `inbox_features` 含 `prefix`） |
| **unit test 基線** | `main`：**11657 passed / 650 files**（T1132 合併結果 `0646d569`）；typecheck 0 / 0 |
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
