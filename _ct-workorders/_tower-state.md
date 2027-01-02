---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.16.0"
inbox_features: ["recommended", "dismiss", "multi", "menu", "prefix"]
updated_at: "2027-01-02T16:30:41+08:00"
session: "2027-01-02 第一百八十七 session：`v0.8.5-pre.8` 已發佈（T1202 / T1204 / T1205）；等安裝後派 T1208"
next_ids:
  workorder: "T1209"
  decision: "D1167"
  bug: "BUG-292"
  plan: "PLAN-082"
  user: "U-309"
  action: "A-71"
todo:
  - "`v0.8.5-pre.8` 已發佈（2027-01-02 16:09，D1164；T1202 Git 面板 stage / unstage / commit、T1204 日誌小修、T1205 BUG-291）：CI 第一次 `release` job 建 server-bundle release 時 GitHub HTTP 500 → `rerun --failed` attempt 2 全綠；更版重點、CHANGELOG / release-note / README（Git 面板可 stage / commit）/ `npm version` 於 `ce7c9390` 已 push；Pages 綠（run `53270878489`）、link-check 1897 / 0 錯、首頁 0.8.5-pre.8；NSIS 不需要。安裝後（A-70）派 T1208（WSL 遠端 Git 寫入＋BUG-291 安裝版，D1160），A / B PASS → BUG-291 CLOSED、PLAN-081 PoC 驗收完成、再交使用者決定 PLAN-081 下一步（askpass / 逐段 stage / 衝突）。本 session 歷史曾改寫（D1163），記錄中的舊 SHA 依 D1163 對照"
  - "`v0.8.5-pre.7` 已發佈（2026-12-30 23:07，D1141；T1190～T1198：BUG-289 / 290、PLAN-080 決策索引封存、指揮塔 stamp、server bundle 抽查、bat-server 版本、bat-batch 估計）：U-298：A 第 4 次 rerun 全綠；更版重點、CHANGELOG / release-note / README 版本對照（`ctDecisionIndexArchive` 一列）/ `npm version` 於 `543b0c8f` 已 push；Pages 綠（run `52777961208`）、link-check 1891 / 0 錯、首頁 0.8.5-pre.7；NSIS 不需要。回覆檔 `_reply-2026-12-30-bat-085-pre7-ct617-joint-acceptance.md` 已由使用者轉交 BMad-Guide（A-67：完成，D1143），等 CT 開聯合驗收；pre.7 已安裝（A-68：完成，D1144）→ T1200 安裝版驗收 BUG-289 / 290"
  - "BMad-Guide 塔台 2026-12-30 20:05 HANDOVER（CT 6.17.0 決策日誌索引封存）→ PLAN-080＋T1195 DONE、已正式回覆 CT（`ctDecisionIndexArchive: 1`、效能 1.6 ms、遠端 bat-server 同版才有）；ADVISORY → BUG-289（T1196）＋BUG-290（T1198）FIXED；T1197 合併；四張都在 main（`369c181b`）、已 push（D1124～D1133）。CT 6.17.0-pre.1 已打包，等 BAT pre.7 版號開聯合驗收。低優先候選：BAT 整個重開時補回沒進存檔的 Worker 分頁、晚到的 `pty:create` 通用防護"
  - "CT 6.16.0 已生效（第一百八十五 session 起；MINOR，契約不變）：讀取預算 `_tower-state.md` 200 KB／`_decision-log.md` 400 KB；Worker 提問 `[需要使用者動手]` → `A-n`。本 repo `_decision-log.md` 約 0.5 MB，超過 400 KB → 待收斂（`decision-log-system.md` § 收斂；CT 6.17.0 定稿後索引列也可搬）"
  - "低優先候選批次（D1117，2026-12-29）：T1190 指揮塔根目錄檔沿用列目錄 stamp（M、worktree、訂閱，收單預期合併工單模式 ②）；T1191 `verify-server-bundle.js` 抽查清單、T1192 headless bat-server 啟動行 `version=`、T1193 bat-batch 一般估計 800 → 1,800（S、API、不隔離、main 上依序）；wsl-keepalive session end 重啟計時移出候選（T1047 設計）。13:14 已派 T1190（`ct/T1190`，base `b9d7addc`）、T1191（API，上限 USD 15.21），皆 `started:`；13:18 T1191 DONE（`5eb4834b`，USD 2.22，D1118）；13:20 派 T1192（API），T1193 等 T1192 收單後派；13:21 T1190 DONE（`ct/T1190` `da344186`，D1119），worktree 保留，T1192 / T1193 收單後派合併工單（模式 ②）；13:23 T1192 DONE（`309f6134`，USD 1.85，D1120）；13:24 派 T1193（API）；13:27 T1193 DONE（`a6ddccce`，USD 1.56，D1121）；13:31 合併工單 T1194 DONE（`ct-merge/T1190` `860bb49f`，USD 1.28，D1122）→ U-288：A（D1123）ff 進 main `5c855dfc`、`ct/T1190` 與 worktree 已刪、已 push。四張都在 main，未發版；下次發版更版重點寫 bat-batch 一般估計 1,800。低優先候選：verify-server-bundle 失敗時暫存目錄殘留、`_backlog.md` 根目錄 PLAN 檔沿用列表 stamp、`tools/api-prep` summarize 假設輸出 800"
  - "BUG-288 CLOSED（D1115）：`0.8.5-pre.6` 安裝版自動化驗收 T1189 A～E 三次 10 / 10 PASS；spec `e2e/t1189-acceptance-pre6.spec.ts` 經 U-287：A 進 main `f6c658ca`（D1116，分支與 worktree 已刪）"
  - "`v0.8.5-pre.6` 已發佈（2026-12-27 20:38，D1113；T1184 設定分頁列、T1185 reload hold `did-stop-loading`、T1186 `withStats`＋切換清空、T1187 共用快取＋快照）：CI 一次全綠；更版重點、CHANGELOG / release-note / `npm version`（README 無需更新）；NSIS 不需要；Pages 綠（run `52110027275`）、link-check 1885 / 0 錯、首頁 0.8.5-pre.6；A-65：完成（D1114，安裝版 exe / helper 皆 0.8.5-pre.6）→ T1189 自動化驗收 BUG-288（PDF 預覽後派工立即建立、有存活 PTY 時 View→Reload 仍跳提示、換頁中止後放行）與指揮塔切換工作區（不殘留、快照、↻）"
  - "使用者需求（2026-12-27 19:4x）：課程／案例影片字幕 TTS 配音的破音字處理技巧做成 SKILL → 素材在 BMad-Guide `courses/ct-bat-bmad-go-sms/tools/tts/`（`polyphone.py`、lexicon / policy TSV），已轉 CT 塔台（BMad-Guide · Tower）處理，BAT 不需動作"
  - "GitHub PR #42 / #43 / #44 → T1183 DONE（D1100）→ U-281：B（D1101）開四張：T1184 #42 cherry-pick DONE（D1104，進 main `3ea3c637` 已 push，API 額度 USD 2.03）、T1185 reload hold 補 `did-stop-loading` DONE（D1105，`ct/T1185` `9332e18e`，USD 3.71；經合併工單 T1188（模式 ②，USD 1.24）→ U-283：A ff 進 main `ad867ce7`（D1107，分支與 worktree 已刪）；T1186 #43 `withStats`＋切換清空 DONE（D1108，`ct/T1186` `0e89d0ab`，訂閱；CLAUDE.md 到 100,000 上限）→ U-284：A 模式 ① 進 main `a7cb2536`（D1109，分支與 worktree 已刪）→ T1187 #43 共用快取＋快照、T1141 規則改跨工作區保留 8 個 DONE（D1110，`ct/T1187` `6e109fa3`，四個缺陷有重現測試；選做未做→低優先候選）→ U-285：A 模式 ① 進 main `28bd9c6e`（D1111，分支與 worktree 已刪）；④ 分頁、⑤ archive 橫幅不做；U-282：A（D1102）#44 / #43 / #42 都已留言關閉（#42 在 T1184 進 main 後）；已回 CT 塔台：BAT 不做 archive 提醒"
  - "`v0.8.5-pre.5` 已發佈（2026-12-27 18:37，D1099；T1181 v7 票證樹＋T1182 BUG-288）：macOS runner 排不到 → `rerun --failed` 兩次後全綠；更版重點、CHANGELOG / release-note / README / `npm version` 於 `3bee64b3`；NSIS 不需要；Pages 綠（run `52096476765`）、link-check 1880 / 0 錯、首頁 0.8.5-pre.5；已回訊 CT 塔台版號；A-64 略過（D1103）：BUG-288 安裝版自動化驗收併到下一版（PDF 預覽後派工立即建立、View→Reload 仍跳提示，含 T1185）"
  - "CT 6.15.0 已發佈（2026-12-27 19:27，MINOR，契約不變、BAT 不需升級；BMad-Guide 通知）：熱區 `*archive` 提醒只由 CT 做（`archive_hint_threshold` 預設 300，與 BAT 定案一致）；工單最終態加 ABANDONED、熱區數含前綴工單；`auto-session.md` 第 6 點寫 BAT `>= 0.8.5-pre.5` 的 `RECOVERY_PENDING` 訊息；bmad7 adapter 0.2.2、pstack 0.2.7。本機 CT skill 檔已是 6.15.0（新塔台 session 載入後生效）；README CT 欄不需改"
  - "A-63 完成（D1095）：使用者在 0.8.5-pre.4 實機核對專案B TextChat 史詩頁，補齊故事檔後 M2 18/18 Done、0 個未建檔，T1178 以真實資料驗收通過"
  - "T1181 DONE（D1093）：v7.3.0 票證樹列表 → U-278：A 已合併進 main `c47fe13e`（模式 ①，D1094；分支與 worktree 已刪，已隨 `v0.8.5-pre.5` 發佈，D1099）；全套 test:unit 701 檔過；自造 v7 樣本實測兩頁計數與列表一致、v6 不回歸；T0699 三處更正已轉 BMad-Guide；後續候選：取得 Amelia 實際產出的 v7 專案後實機驗收"
  - "T1180 DONE（D1091）：日誌降噪＋啟動記版本，合併進 main `2af67770`（模式 ①，分支與 worktree 已刪）；API 額度 Worker USD 4.93；`app-paths-bootstrap.ts` 1 行屬塔台漏列、已接受補列；候選（未開單）：headless bat-server 啟動印版本；下次週清查量實際日誌量（預估少約 7 成）"
  - "`v0.8.5-pre.4` 已發佈（2026-12-25 05:03，D1092；T1178 史詩／工作流程頁 v6.12 spec 流程＋T1180 日誌降噪與啟動記版本）：CI 第一次 macOS runner 排不到被取消、`rerun --failed` 後全綠；更版重點、CHANGELOG / release-note / README（新增「BMad 史詩 / 工作流程」一行）/ `npm version` 已更新；Pages 綠、link-check 1875 / 0 錯、首頁 0.8.5-pre.4；NSIS 不需要"
  - "T1179 DONE（D1089）：PLAN-067 第 5 次週清查，新問題 0；CT BUG-011 PASS → CT 已 CLOSED（BMad-Guide D1313）；兩項提醒 CT 6.14.0 修文件（SKILL.md 摘要補 `--notify-id`、auto-session.md 加查版本方式），BAT 不需動作；BUG-282 無資料（維持 FIXED，下次再看）；BUG-273 第一次有 Windows renderer 停頓資料（已補進 BUG 單）；改善計畫 1（日誌降噪 a/b/c）、4（啟動記版本）→ U-277；再觀察：主行程 handle 1,840、renderer 長時間執行"
  - "U-275：A（D1085）→ CT 已定案（BMad-Guide D1309～D1311，交接 ACKNOWLEDGED，D1086）：每個 story 各跑一次 `bmad-build <spec-folder> <story-id>`、CT 不往方法論產出檔加欄位；隨 CT 6.14.0 發佈；BAT 不需改（T1178 讀取規則已符合）、預期無 BAT 版號需求；6.14.0 定案若改變再通知。bmad7-guide v7.3.0 已發布（BMad-Guide D1315，BAT 不需動作）；CT 6.14.0 已發佈（BMad-Guide D1338，2026-12-25，契約不變 bat_contract 2、BAT 不需升級）：bmad adapter 0.2.4 定案與 D1085 一致（多 story 工單：全 done 才 DONE、任一 failed 即 FAILED、其餘 PARTIAL），T1178 讀取規則已符合；bmad7 adapter 0.2.1 v7 執行改 Amelia（需 BMAD-METHOD 7.3.0＋active_initiative，結果檔 *-result.md）；T0699 段 B 版面表仍成立 → v7 票證樹列表已由 T1181 完成（D1093～D1094）"
  - "T1178 DONE（D1087）：`ct/T1178` `ee34e048`→ U-276：A 已合併進 main `6ed5bbd7`（模式 ①，D1088；分支與 worktree 已刪，未 push、未發版）；兩頁共用 `loadBmadProject`、經典＋spec 流程、`_bmad/config.toml` 四層、v7 只偵測；專案B TextChat 實測兩頁都有資料、計數與列表一致；全套 test:unit 696 檔過；回覆檔已 RESOLVED 並通知 BMad-Guide；專案B TextChat 補齊故事檔後實機驗收通過（A-63，D1095）；後續候選（未開單）：經典流程史詩狀態改讀 sprint-status `epic-N`（會改畫面，要決策）、工作流程頁依狀態分欄"
  - "D1067～D1074 Claude Opus / Sonnet 5.6 與 Codex 新模型：T1172（CLI 2.1.354 / SDK 0.3.354、5.6 模型與計價）、T1173（codex 0.179.0、`gpt-6.3-astra`）、T1174（預設 Codex 模型 `gpt-6.3-astra`、文件，API 額度 Worker USD 3.31）都在 main，分支與 worktree 已刪；`v0.8.5-pre.2` 已發佈（D1074）；`CT_RUN_MODE` 測試繼承已修（`72ee286e`，D1073）；A-61 以 T1175 自動化驗收結案（D1077）：Claude 5.6 PASS；Codex 預設 `gpt-6.3-astra` 在 ChatGPT 帳號不能用 → **BUG-287（high）CLOSED：T1176 進 main `5c4cac39`（D1079），`v0.8.5-pre.3` 已發佈（D1080），A-62 安裝後 T1177 安裝版自動化驗收全 PASS（D1082）**；CT 6.12.1 已補 5.6 價目表（CT D1290，BAT 不需動作，README CT 欄 `>= v6.12.0` 不改；CT 待驗 5.6 session 寫入的模型字串）。觀察：codex 0.175 起 `-c` 只收 legacy 鍵清單，之後每次升 codex 核對 `legacy_fields.rs`；候選（要決策，未開單）：用 codex 的 `startup/trust` OSC 子紀錄偵測信任畫面；5.6 的服務端最低 CLI 版本沒有官方來源，`HEALTHY_MIN` 維持 2.1.280"
  - "BUG-286 CLOSED（A-60，D1065）：`v0.8.5-pre.1` 實機驗收通過；`ct/T1171`、`ct-merge/T1171` 已刪（U-269：A，D1066）"
  - "PLAN-079 DONE（D1055）：BAT `v0.8.4` 正式版（D1054）＋CT 6.12.0 正式版（CT D1284）；W1～W3 T1165～T1167、W5 CT P4＋T1168 全 PASS；README 對照表已改。使用者 12-22 起 Console 對帳（CT A-33），本期 BAT 已用 3.1928＋T1169 2.4108"
  - "T1164 研究 DONE（D1037）：API 額度 Worker 可行，推薦 (a′) 派工 `--credit api`＋BAT 包裝程式跑 `claude -p`、CT 塔台依 `bat_whoami` 能力／剩餘預算／工單類型決定；剩餘附送額度無官方 API → BAT 自記帳估計；拆 BAT W1～W3＋CT W4＋驗收 W5；U-258：A（D1038）→ PLAN-079 DONE（D1055）"
  - "T1163 DONE、已進 main `880f5053`（U-256：A，D1031；分支與 worktree 已清）；BUG-285 CLOSED（`v0.8.4-pre.5` 真送 12 筆：輸入 77,249 ≤ 估計 96,919、USD 0.00888 ≤ 最壞 0.011，D1035）。候選（未開單）：dry-run 一般估計假設每筆輸出 800 token（兩次實測平均 1,818 / 1,674）"
  - "PLAN-078 DONE（D1028，D966～D1028）：W0～W6、API 預整理都在 main，`v0.8.4-pre.2`～`pre.4` 已發佈，bat-batch 真送 10 / 10（`.bat-batches/20261220-184149/`，gitignore）。①② 已開 T1163（D1029；② 更正：指南第 163 / 169 行本來就分 bash / PowerShell，改為補排錯提示）；低優先候選：③ `tools/api-prep` `.meta.json` `input_tokens` 只記非快取、`summarize` 本機輸出保留檔名、BAT 批次畫面入口"
  - "PLAN-067 第 4 次週清查 T1138 DONE（D942，下次 12-25）：BUG-271 CLOSED；後續單 U-227：A～D 已全部完成並隨 `v0.8.4-pre.1` 發佈（T1141 / T1142 / T1143，D954～D960）；日誌降噪（helper auth / Thumbnail render 佔 89%）與 recovery ERROR 降級列低優先候選；renderer 記憶體隨分頁數成長再觀察；`BAT-mem-sampling` 排程已移除、目錄依 U-228：A 已刪"
  - "PLAN-077 DONE（D964：CT 6.11.0 聯合驗收 CT T0669 全部 PASS，J8 已知未驗；CT 6.11.0 正式版 2026-12-18 14:47 發布（CT D1225），README 對照列已更新（D965））；歷程：（D939 / D941 / D943～D945）：U-225：A（CT 檔上限 4 MiB、CT 預算 3 MiB）、U-226：A（`ctReadLimitBytes` 只給已宣告塔台）；T1139（W1＋W2）DONE（D951，`ct/T1139` `0ec8667b`）、T1140（W3＋W4）DONE（D952，`ct/T1140` `8da520cd`）；合併工單 T1145 DONE（D953，`ct-merge/T1139` `17d9d33c`，驗收全綠、SHA 比對通過），U-229：A → 已 ff 進 main `dda1c453`、四個 worktree 與分支已清（D954）；T1141 DONE（D955）→ U-230：A 合進 main、U-231：A 發 `0.8.4-pre.1`（D956 / D957）——T1141 已合進 main `e279c412`、worktree 與分支已清；push 前掃描命中外部專案真名（D958）→ U-232：A 改寫未 push 歷史（D959，新舊 SHA 對照在 D959；`ct/T1137` 仍是舊歷史、不得 push）→ 已 push、`v0.8.4-pre.1` 已發佈（D960），CT 聯合驗收（CT T0669）進行中：BAT 協助的 J4 實機 PASS（A-47，D963）、J8 以程式與測試證據回覆（U-233：B，D962），已回 CT；範例檔 `%LOCALAPPDATA%/bat-j4-accept/` 可刪；三張都 worktree，合併時注意 `ControlTowerPanel.tsx`／語系檔衝突。CT 已採 B（CT D1213），已通知最終數字、欄位名與預計版號 `0.8.4-pre.N`，CT 收到即開 PLAN 出新版。PoC 分支 `ct/T1137` 與 worktree 保留"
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
  - "低優先候選（未開單，第一百五十一 session 從已結的 todo 條目收斂）：決策日誌 D110～D118 有索引無詳細紀錄（D894）；`[notify-hold] held` text / enter 行 `workorder=` 來源不一致；塔台重新宣告後自動再綁重建的 Worker 分頁（T1010 延伸）；W6 spec 加「升級後畫面有塔台宣告」斷言（T1025 後續）；T1017 限制：BAT 重開還原 / detached 視窗內的 helper agy 分頁縮圖照舊；Windows 分頁 shell 結束後附著程序持續輸出時晚顯示已結束（D656）；`headless-blocked-state-e2e` / `docker-bundle-volume` 負載下逾時觀察；CLAUDE.md「關閉分頁時的程序樹」可補一句 T1020；`ct-accept-act.mjs` 對非作用中分頁先切換或報錯；面板「▶ 執行」新派工在接回後塔台分頁未重送 `pty:create` 時可能判 `no-tower`（T1078 觀察）；agy 上游候選：全螢幕無可點 Jump to bottom、一般模式 resize 整段重印、ask_question Esc = Skip"
  - "後續候選（未開單）：`headless-helper-capability.test.ts` 平行偶發（日誌清查觀察）；BUG-239 未列入的 `AI_AGENT` / `TRACEPARENT` / `CLAUDE_CODE_STARTER_MAY_HOLD_CONNECTOR_FILE` / `CLAUDE_PLUGIN_ROOT`；Codex 面板 SDK env；registry `suggested` 欄位已無讀者；未加引號的時間值被讀成 Date；CLAUDE.md 已瘦身到 ≤ 100k（T1151；T1174 後 99,956 字元，以 UTF-8 字元數量；新增小節要同時精簡）；PowerShell 5.1 信任 JSON 引號；BAT 從 Git Bash 啟動時 Git Bash 分頁依繼承的 `ORIGINAL_PATH` 重建 PATH（T1002 觀察）；`bat_whoami` `restricted` 是否升為穩定契約欄位（CT D975）；Worker claude `/exit` 後同分頁手打 claude，get-state 仍是上一個 Worker 的 session 欄位（CT D975，低優先）；R8-BX codex 情境補跑（需 Codex 隔離環境）"
  - "PLAN-066 後續延後（D521）：`pty:create` 只送 env 差異（省約 3 MB 有上限高水位；之後有其他工單要改協定 / holder 時一起做）；由 BAT 關閉的分頁仍約 1 handle／分頁（node-pty 原生層，未查明）。分支：`ct/T0885`（Rust 評估，D307 保留不合併，worktree 保留）、`ct/T0886`（node-pty Worker 研究，worktree 已移除）"
  - "候選（未開單，D303 暫不安排）：T0830 後續 SSH / Docker 精靈長呼叫接 operation id；PLAN-052 fetch-fingerprint Docker 分支、docker-acceptance 純函式測試；PLAN-058 卡片等待時可送出（只涉 Claude Agent 面板）；PLAN-043 Phase 3（從零安裝＋重開機接續，W5～W8，需驗收 VM，要做時另開 PLAN，D779）"
  - "MSRC 回報 microsoft/node-pty（使用者自行處理，D255）"
  - "觀察：語音可用性檢查 macOS 未實機（`unknown(timeout)` 出現可把逾時提到 30 s，T0802）；t0757 偶發失敗再發生才開 BUG（D218）；PLAN-060（IDEA）macOS Developer ID 簽章"
  - "版號線：`v0.8.5-pre.3`（2026-12-22 13:26，D1080；BUG-287 Codex 面板預設模型依帳號目錄）；`v0.8.5-pre.2`（2026-12-22 12:22，D1074；Claude 5.6、codex 0.179.0、預設 Codex 模型 `gpt-6.3-astra`）；`v0.8.5-pre.1`（2026-12-21 15:13，D1064；BUG-286，預覽版線改 `0.8.5-pre.N`，D1063）；`v0.8.4` 正式版（2026-12-21 13:46，D1054；= `pre.6` 產品程式，tag `2d233193`）；下一條預覽版線發前確認；`v0.8.4-pre.6`（2026-12-21，D1048；PLAN-079 API 額度 Worker W1～W3，預設停用）；`v0.8.4-pre.5`（2026-12-20，D1033；BUG-285 估計修正）；`v0.8.4-pre.4`（2026-12-20，D1025；W6 `bat-batch`，真送 A-57 完成）；`v0.8.4-pre.3`（2026-12-20，D1018；W5 面板 API 模式、API 預整理工具、BUG-283 / 284，A-52～A-54 完成）；`v0.8.4-pre.2`（2026-12-20，D1000；PLAN-078 W0～W4，A-51 完成）；`v0.8.4-pre.1`（2026-12-18，D960；PLAN-077 DONE、BUG-282 待驗收）；`v0.8.3` 正式版（2026-12-13，D933）；`v0.8.2` 正式版（2026-12-09，D793）。`v0.8.5-pre.4`（2026-12-25 05:03，D1092；T1178＋T1180）；`v0.8.5-pre.6`（2026-12-27 20:38，D1113；T1184～T1187）；`v0.8.5-pre.5`（2026-12-27 18:37，D1099；T1181＋T1182）；目前預覽版線 `0.8.5-pre.N`，下一版 `0.8.5-pre.7`（`-pre.N` 最多到 pre.9）。T1189 spec `e2e/t1189-acceptance-pre6.spec.ts` 也在 `main`。驗收 spec：`e2e/t1115`／`t1116`／`t1121`／`t1124`／`t1129-inbox-send-checked`（真 claude 段 `BAT_E2E_REAL_MODEL=1`）都在 `main`，版號斷言經 `e2e/fixtures/installed-version.ts`"
awaiting_user:
  - id: "U-307"
    workorder: "T1208"
    kind: "decision"
    source: "breakpoint-E"
    summary: "T1208 驗收 spec（`e2e/t1208-acceptance-wsl-git-write.spec.ts`，1 檔）已在 `ct-merge/T1208` `155a8131` 合併好，要不要 ff 進 main"
    options: ["A ff 進 main，刪 `ct/T1208`、`ct-merge/T1208` 與 worktree（推薦）", "B 先不合併，分支與 worktree 保留"]
    recommended: "A"
    created_at: "2027-01-02T16:30:41+08:00"
  - id: "U-308"
    workorder: "T1208"
    kind: "decision"
    source: "tower-question"
    summary: "PLAN-081 PoC 已發佈且 WSL 遠端驗收通過，下一步要做哪些（可複選；都不做就回放棄）"
    options: ["A 研究單：fetch / pull / push 與認證（先評估只靠 credential helper / SSH agent，要不要在 BAT 內輸入密碼，含資安審查）（推薦）", "B 研究單：逐段 stage（要不要引入 diff 檢視元件，新增執行期相依要決策）", "C 小修：衝突檔在變更清單加標示、提供「在 VS Code 開啟」", "D PLAN-081 改 DONE，之後有需要再開"]
    recommended: "A"
    multi: true
    created_at: "2027-01-02T16:30:41+08:00"
reminders:
  - id: "weekly-log-review"
    title: "每週日誌清查（PLAN-067；到期時塔台開工會提示，只提示不派工）"
    ref: "PLAN-067"
    last_at: "2027-01-02"
    due_at: "2027-01-09"
---
# Tower State — better-agent-terminal

> 🛏 **第一百八十五 session 收工**（2026-12-30 22:20 (UTC+8)，CT v6.16.0、BAT `0.8.5-pre.6`；塔台 session `342f936b-9f3f-4fd3-8669-21bf6f993ef6`）：HANDOVER / ADVISORY → T1195～T1198 全部 DONE、進 main、已 push；BUG-289 / 290 FIXED；`0.8.5-pre.7` 卡在 GitHub Actions 事件，延到下個 session。
>
> 前次 🛏 **第一百八十三 session 收工**（2026-12-29 13:54 (UTC+8)）：低優先候選 T1190～T1194 進 main、已 push。

> 最後更新:2026-12-30 22:20 (UTC+8) — **第一百八十五 session 收工**：交接見起手式「第一百八十六 session 起手」。

---

## 🛏 前 Session 收工快照 (第一百八十四～一百八十五 session, 2026-12-30 16:06 - 22:20；184 只開工)

### 主軸：BMad-Guide 塔台 HANDOVER（CT 6.17.0 決策日誌索引封存）與 ADVISORY（記憶體耗盡後 renderer 卡住）→ T1195～T1198；`0.8.5-pre.7` 發版卡在 GitHub Actions

#### 重點（時間取自系統 / git）
- 16:06 第一百八十四 session 開工（只開工）；17:54 CT 6.16.0 發佈（記錄於 `424df6fc`）
- 20:04 第一百八十五 session 開工：CT v6.16.0 生效、BAT `0.8.5-pre.6`；塔台 session `342f936b-9f3f-4fd3-8669-21bf6f993ef6`；宣告 exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）
- 20:05 BMad-Guide 塔台送 HANDOVER＋ADVISORY → BUG-289；U-289：A → PLAN-080＋T1195、U-290：A → T1196（D1124 / D1125）；20:14 兩張 worktree 平行派工
- 20:27 T1195 DONE（決策頁合併讀 `_decision-index-*`、`ctDecisionIndexArchive: 1`，D1126），已正式回覆 CT（鍵名、預計 pre.7、效能 1.6 ms）
- 20:36 T1196 DONE（`unresponsive` 記錄＋提示重新載入、`exitCode=34` 查證，D1127），BUG-289 FIXED；後續建議 1 → BUG-290
- 20:37 U-291：A → 合併工單 T1197（API USD 1.31）、U-292：A → T1198（D1128 / D1129）；20:42 T1197 DONE（D1130）→ U-293：A ff 進 main `56806322`（D1131）
- 21:03 T1198 DONE（補送 renderer 沒處理的分頁事件，D1132），BUG-290 FIXED → U-294：A 合併進 main `369c181b`（D1133）
- 21:06 U-295：A 發 `0.8.5-pre.7`：掃描通過、push `515abd4b`；觸發 CI 回 HTTP 422 Actions 停用 → A-66：完成（D1134 / D1135）
- 21:07～22:10 CI run `52756351783` 三次都只有 `server-bundle (darwin-arm64, macos-15)` 拿不到 runner；chrome-live 查證：非帳單，GitHub 事件「Delays in Actions runner group updates」（D1136～D1138）
- 22:16 U-297：C 發版延到下個 session（D1139）；之後收工 push

### 本輪戰績
- 工單 4（T1195 / T1196 / T1198 實作、T1197 合併，全部 DONE、已在 main、已 push）；PLAN-080 新開（IN_PROGRESS）；BUG-289 / BUG-290 新開並 FIXED（等發版驗收）；決策 D1124～D1139；API 額度 Worker 1 張 USD 1.31
- 跨塔台：BMad-Guide（HANDOVER 已正式回覆；ADVISORY 已轉 BUG-289；CT 6.17.0-pre.1 已打包，等 BAT pre.7 版號開聯合驗收）
- 新低優先候選：BAT 整個重開時補回沒進存檔的 Worker 分頁（T1198 後續 1）；晚到的 `pty:create` 替已關閉 id 起 shell 的通用防護（T1198 後續 2）

### 編號起始（下 session）
- **T1199** / **BUG-291** / **PLAN-081** / **D1140** / **U-298** / **A-67**

---

## 🛏 前前 Session 收工快照 (第一百八十三 session, 2026-12-29 12:30 - 13:54)

### 主軸：低優先候選批次 T1190～T1193（由塔台安排）＋合併工單 T1194

#### 重點（時間取自系統 / git）
- 12:30 開工：CT v6.15.0、BAT `0.8.5-pre.6`；塔台 session `2109d2f3-74b7-4097-bfbd-b5609e2ab711`；宣告 exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）
- 13:11 使用者「從低優先候選挑幾項開單，由塔台安排」→ D1117 開 T1190～T1193；wsl-keepalive session end 重啟計時移出候選（T1047 設計）；re-probe 競態、標題轉大寫（出處待補）、D110～D118 補詳細暫不安排
- 13:14 派 T1190（M、worktree、訂閱）＋T1191（S、API）；三張 S 單不隔離、在 main 依序跑，避免平行 worktree 都要合併工單
- 13:18 T1191 DONE（`5eb4834b`，USD 2.22）：抽查清單改讀 `serverBundleHelperScripts`，補 5 個漏列 helper（D1118）
- 13:21 T1190 DONE（`ct/T1190` `da344186`）：指揮塔根目錄 5 檔沿用列表 stamp，每輪 `fs:stat` 5 → 0（D1119）
- 13:23 T1192 DONE（`309f6134`，USD 1.85）：headless bat-server 啟動行尾 `version=`，解析端都不受影響（D1120）
- 13:27 T1193 DONE（`a6ddccce`，USD 1.56）：bat-batch 一般估計假設輸出 800 → 1,800（D1121）→ 合併工單 T1194（模式 ②，API）
- 13:31 T1194 DONE（`860bb49f`，USD 1.28，無衝突、驗收全綠）→ 斷點 E U-288（D1122）→ U-288：A ff 進 main `5c855dfc`、分支與 worktree 已刪、push（D1123）
- 13:53 使用者「收工 push」→ 收尾清單、封存 Session 178 快照、push

### 本輪戰績
- 工單 5（T1190～T1193 實作、T1194 合併，全部 DONE、已在 main、已 push、未發版）；決策 D1117～D1123；API 額度 Worker 4 張共 USD 6.91（T1190 訂閱）
- 新低優先候選：verify-server-bundle 失敗時暫存目錄殘留；`_backlog.md` 根目錄 PLAN 檔沿用列表 stamp；`tools/api-prep` summarize 假設輸出 800
- 下次發版更版重點要寫：bat-batch 一般估計 1,800、headless bat-server 啟動印版本、指揮塔少做 `fs:stat`

### 編號起始（下 session）
- **T1195** / **BUG-289** / **PLAN-080** / **D1124** / **U-289** / **A-66**

---

## 🌅 起手式（Quick Recovery）

> 最後更新：2026-12-30 22:20 UTC+8（第一百八十五 session 收工）

### 第一百八十七 session（2027-01-02）
- 14:40 第一百八十七 session 開工：CT v6.16.0、BAT 安裝版 `0.8.5-pre.7`（helper `--version` 與 exe 皆是）；塔台 session `a2117250-f5ab-4531-8cc3-a5c80aa3b806`；宣告 exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）；`ctReadLimitBytes` 4 MiB、`ctDecisionIndexArchive: 1`、API 額度剩餘估計 USD 29.94（本期到 2027-01-05）；熱區 110 張全 DONE；線上塔台只有專案A，BMad-Guide · Tower 不在線（A-67 維持）；PLAN-067 週清查上次 2026-12-25、到期 2027-01-01
- pre.7 已於第一百八十六 session 發佈（D1141），下方「先發 pre.7」為已完成的舊交接
- 14:42 使用者 `*PLAN` 研究 VS Code git 延伸模組用到 BAT → PLAN-081（IDEA）＋研究工單 T1199（M、訂閱、不隔離、唯讀；報告 `_ct-workorders/research/T1199-vscode-git-extension-reuse.md`）；與 PLAN-014 / T0152 的差別：只看 MIT 的內建 `extensions/git`（D1142）；14:44 派 T1199（claude-cli、`started:`）
- 14:44 A-67：完成（D1143，回覆檔已轉交 BMad-Guide，等 CT 開聯合驗收）；A-68：完成（D1144）→ T1200 安裝版自動化驗收 BUG-289 / 290（worktree、訂閱）；14:46 派 T1200（`ct/T1200`，base `259e514b`，`started:`）
- 14:47 使用者「開這週的日誌清查工單」→ T1201（PLAN-067 第 6 次，research、S、訂閱、不隔離、唯讀；範圍 2026-12-24 20:14Z 起，重點 T1180 降噪效果、啟動 `version=`、BUG-282、pre.4～pre.7 新功能紀錄；排除 T1200 隔離實例，D1145）
- 14:55 T1199 DONE（`6b0c606c`，D1146）：直接用不划算（121 個 `vscode` 符號、UI 全在 workbench、codingame git 套件已停更）；只移植 `git.ts`（3,670 行、7 個 `vscode` 符號、MIT）划算；推薦短期維持現狀、要補寫入功能時走路線 C；Worker 分頁已排程回收（exit 0）→ U-299
- 14:56 T1200 DONE（`ct/T1200` `13f6046c`，D1147）：安裝版 pre.7 A / B / C 三次跑最後全 PASS → BUG-289 / BUG-290 CLOSED；Worker 分頁 `--worktree keep` 回收（exit 0）；五條判準成立 → 模式 ①：`ct-merge/T1200` `5db648e5`（parent1 `7edb85a3`、parent2 `13f6046c`）→ U-300（ff 進 main）
- 14:59 U-299：C（D1148）→ PLAN-081 IN_PROGRESS；T1202 PoC（路線 C：移植 `git.ts` status / add / reset / commit，Git 面板 stage / unstage / commit；L、worktree、訂閱）；15:00 派 T1202（`ct/T1202`，base `9ae7ef05`，`started:`）
- 15:01 U-300：A（D1149）：main 在合併後只多塔台檔 → 整合分支再合併一次 main（`3f242b10`）後 ff；main = `3f242b10`（含 `13f6046c`），`ct/T1200`、`ct-merge/T1200` 與 T1200 worktree 已刪；整合 worktree detached 在 main；未 push
- 15:03 T1201 DONE（`3ffede92`，D1150）：T1180 降噪全生效（6.9 → 1.1 MB / 天）、`version=` 14 / 14、3 次升級全接回、`--notify-id` 漏帶 0、CI 最終 0 失敗；BUG-282 無資料；新候選 1（信任提示 T1097 沒記錄）；BUG-273 +1（已補 BUG 單）；PLAN-067 `last_review_at` 更新、下次 2027-01-09；Worker 分頁已排程回收 → U-301
- 15:05 U-301：A、B、C、D（D1151）→ T1203 研究（信任提示沒被 T1097 偵測，M、訂閱、不隔離、唯讀、隔離實例重現）＋T1204 日誌小修三項（longtask 附面板、`[mem]` 每 6 小時、MutationObserver 只記 #1 與里程碑；M、worktree、訂閱、CLAUDE.md 不改）；15:06 兩張都派出、`started:`（T1204 `ct/T1204` base `6f612a0d`）
- 15:15 T1203 DONE（`3b2a3cdb`，D1152）：claude 2.1.354 起信任畫面改成「Trust this folder?」、沒有 `Quick safety check` → T1097 永遠判定不到（watcher 有 arm、ANSI 處理正常）→ BUG-291（OPEN，low）；Worker 分頁已排程回收 → U-302
- 15:17 U-302：A（D1153）→ BUG-291 FIXING、T1205（標記組、新版 fixture、docs 升版檢查改擷取、隔離實例實機派工；S、worktree、訂閱——要實機驗收不符 API 條件）；與 T1202 都可能改 CLAUDE.md（T1205 只在常數改名時改一句、字數不增）；15:18 派 T1205（`ct/T1205`，base `eeb0349a`，`started:`）
- 15:18 T1204 DONE（`ct/T1204` `b026d6a2`，D1154）：`[renderer-longtask]` 行尾 `right= terminals= orders=`、主行程 `[mem]` 每 6 小時（只有數字、headless 不接）、MutationObserver 只記 #1 與每 100 次；CLAUDE.md 未改；關卡全綠；Worker 分頁 `--worktree keep` 回收；五條判準成立 → 模式 ① `ct-merge/T1204` `a61c902d` → U-303
- 15:19 U-303：A（D1155）：同步 main 後 ff → main = `97dfeac9`（含 `b026d6a2`），`ct/T1204`、`ct-merge/T1204` 與 worktree 已刪；未 push、未發版（下次發版更版重點寫 `[mem]` 與停頓日誌欄位）
- 15:26 T1205 DONE（Worker 寫 FIXED，塔台改正 DONE；`ct/T1205` `c40b8bf0`，D1156）：標記組、測試 23 項、docs 升版檢查改擷取；隔離實例實機 `launch-suspect` / ⚠️ PASS → BUG-291 FIXED（等發版後安裝版驗收）；Worker 分頁 `--worktree keep` 回收；main 在 base 後多了 T1204 產品檔 → 判準第 1 條不成立 → 合併工單 T1206（模式 ②，API 額度，上限 USD 3.27）；15:27 派 T1206（API，`started:`）
- 15:28 T1202 DONE（`ct/T1202` `5aa734d9`，32 檔，D1157）：移植 `git.ts`（MIT、來源 `3d82c900`）＋`bat-git-service.ts`，新 channel `git:changes` / `git:stage` / `git:unstage` / `git:commit`（含 amend），Git 面板勾選＋提交框；隔離實例本機實測 PASS、helper 拒絕、路徑逃出拒絕、舊 bat-server 停用；關卡全綠；CLAUDE.md 99,991（加一節、三行原文移 docs）；WSL 實機未驗 → A-69；Worker 分頁 `--worktree keep` 回收。main 已含 T1204 產品檔、整合 worktree 正由 T1206 使用 → T1206 ff 後再派合併工單（模式 ②）
- 15:31 T1206 DONE（API USD 1.32，D1158）：`ct-merge/T1205` `77b2f81b`（parent1 `d2d22986`、parent2 `c40b8bf0`）無衝突、範圍外無、驗收全綠（test:unit 719 檔 / 12,503）；main 之後只有塔台檔 → 整合分支再合併 main → `fcd881c9`；Worker 分頁已排程回收 → U-304
- 15:33 U-304：A（D1159）：同步 main 後 ff → main = `1077c03b`（含 `c40b8bf0`），`ct/T1205`、`ct-merge/T1205` 與 worktree 已刪；BUG-291 修正進 main（未發版）→ 合併工單 T1207 合併 T1202（模式 ②，base `1077c03b`，預測無衝突，API 上限 USD 3.27；`bat_whoami` 剩餘估計 USD 58.62——使用者調低了安全邊際）；15:34 派 T1207（API，`started:`）
- 15:35 A-69：略過、安排自動驗收（D1160）→ T1208 建檔 PENDING（WSL 遠端 Git 寫入＋BUG-291 安裝版，隔離實例＋`/tmp` 測試 server，不動使用者的 WSL bat-server）；等 T1207 合併、pre.8 發佈安裝後才派
- 15:37 T1207 DONE（API USD 1.25，D1161）：`ct-merge/T1202` `22a8be2b`（parent1 `1077c03b`、parent2 `5aa734d9`）無衝突、範圍外無；驗收全綠（test:unit 723 檔 / 12,558、legacy 33 / 472、單跑 8 檔 286 項）、CLAUDE.md 99,991；同步 main → `99579137`；Worker 分頁已排程回收 → U-305
- 15:38 U-305：A（D1162）：同步 main 後 ff → main = `44d579e9`（含 `5aa734d9`），`ct/T1202`、`ct-merge/T1202` 與 worktree 已刪；本 session 產品改動全部在 main（T1200 / T1202 / T1204 / T1205），未發版、未 push
- 15:43 push 前掃描：開工條目寫了專案A 真名 → 修正 `07a024ce`、U-306：A（D1163）→ `filter-branch` 改寫 `origin/main..main` 57 個 commit（tip tree 不變、0 命中）；本 session 記錄裡的 SHA 都是舊值，對照表在 D1163
- 15:46 push `543b0c8f..d560137d`、觸發 pre-release run `53268032972`；16:10 `release` job 建 server-bundle release HTTP 500（GitHub 狀態正常）→ `rerun --failed` → 16:13 全綠；16:09 `v0.8.5-pre.8`（4 檔）、`server-bundle-v0.8.5-pre.8`（7 檔）；更版重點寫入、三文件＋`npm version` `ce7c9390` push；Pages `53270878489` 綠、link-check 1897 / 0、首頁 0.8.5-pre.8（D1164）→ A-70 安裝後派 T1208
- 16:17 A-70：完成（D1165）：安裝版 helper / exe / `resources/package.json` 皆 0.8.5-pre.8 → 派 T1208（worktree、訂閱）；16:17 `started:`（`ct/T1208`，base `4db4d9d4`）
- 16:30 T1208 DONE（`ct/T1208` `bea1556d`，D1166）：安裝版 0.8.5-pre.8＋`server-bundle-v0.8.5-pre.8`，A（WSL 遠端 stage / unstage / commit / amend、路徑轉換、日誌）全 PASS、B（BUG-291）PASS → BUG-291 CLOSED；Worker 分頁 `--worktree keep` 回收；模式 ① `ct-merge/T1208` `155a8131` → U-307（ff）、U-308（PLAN-081 下一步）

### 第一百八十六 session 起手（第一百八十五 session 收工交接，2026-12-30 22:20 (UTC+8)）
- 23:02 第一百八十六 session 開工：CT v6.16.0、BAT `0.8.5-pre.6`；塔台 session `a241a1ce-2b04-4305-a480-75e77d17886e`；宣告 exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）；pre.7 run `52756351783` 仍 attempt 3 failure、Release 未建立
- 23:03 U-298：A（D1140）rerun --failed → attempt 4 全綠；23:07 `v0.8.5-pre.7` 建立 → 更版重點、三文件 `543b0c8f` push、Pages 綠、首頁 0.8.5-pre.7（D1141）；BMad-Guide 塔台不在線 → 回覆檔待轉交（A-67）、安裝 pre.7（A-68）
- 熱區無進行中工單；沒有待你決定 / 待你執行
- 🔴 **先發 `0.8.5-pre.7`**（U-295：A，D1134～D1139）：main 已 push（產品 T1190～T1198）；CI run `52756351783` 只差 macOS server-bundle（GitHub runner 事件）→ 看 githubstatus → `gh run rerun 52756351783 -R gowerlin/better-agent-terminal --failed` → 更版重點／三文件（草稿在本機 `.private/handoff/`）→ Pages → 通知 BMad-Guide · Tower 版號；步驟全文在 frontmatter `todo` 第一條；NSIS 不需要
- PLAN-080：pre.7 發佈後 BMad-Guide 開 CT 6.17.0-pre.1 聯合驗收（BAT 決策頁讀索引封存檔、`ctDecisionIndexArchive`）
- BUG-289 / BUG-290 FIXED，隨 pre.7 發佈後驗收（畫面卡住提示、重新載入後補送分頁事件）
- ⚠️ `_decision-log.md` 約 0.5 MB，超過 CT 6.16.0 塔台讀取預算 400 KB → 照 `decision-log-system.md` § 收斂（CT 6.17.0 定稿且 BAT 有 `ctDecisionIndexArchive` 後，索引列也能搬）
- CLAUDE.md 99,991 字元（上限 100,000）：任何增加都要先在同一節精簡
- 🔴 `ct/T1137` 是改寫前的舊歷史（含外部專案真名），不得 push（D959）
- 合併：base 之後 main 只有塔台檔 → 直接合併（模式 ①）；有產品檔 → 合併工單（模式 ②）；非 yolo 的 ff 前一律問使用者（斷點 E）
- API 額度 Worker：合併／docs／`sizing: S` 工單派工前讀 `bat_whoami`（剩餘估計約 USD 43，本期到 2027-01-05）
- 下一件排定的事：PLAN-067 週清查 2027-01-01

### 近期完成
- **第一百八十五 session**（D1124～D1139）：T1195 決策頁索引封存（PLAN-080）、T1196 renderer 沒回應提示（BUG-289）、T1198 補送分頁事件（BUG-290）、T1197 合併；pre.7 卡在 GitHub
- **第一百八十三 session**（D1117～D1123）：低優先候選 T1190～T1193（指揮塔 stamp、server bundle 抽查、bat-server 版本、bat-batch 估計）＋合併工單 T1194
- **第一百八十 session**（D1096～D1116）：BUG-288 修正與補強 → CLOSED；PR #42 / #43 採用；`v0.8.5-pre.5` / `pre.6`；T1189 安裝版驗收
- **第一百七十八 session**（D1084～D1095）：T1178 史詩／工作流程頁 v6.12 spec 流程、T1180 日誌降噪 → `v0.8.5-pre.4`；T1181 v7 票證樹列表
- **PLAN-079 / PLAN-078 DONE**（D1028 / D1055）：API 額度 Worker、訂閱 / API 額度分流

### 待辦（依優先序；完整內容見 frontmatter `todo`）
1. 發 `0.8.5-pre.7`（見上）→ 通知 BMad-Guide 開聯合驗收
2. PLAN-067 週清查 2027-01-01（T1180 後實際日誌量、BUG-282 日誌、`front=` 加查）
3. `_decision-log.md` 收斂（超過 400 KB 塔台讀取預算）
4. issue #39：BUG-269 等回報者以新版驗收、BUG-273 等卡頓資料
5. 低優先候選：BAT 整個重開時補回沒進存檔的 Worker 分頁；晚到的 `pty:create` 通用防護；re-probe 期間又 View→Reload 的競態；verify-server-bundle 失敗時暫存目錄殘留；`_backlog.md` 根目錄 PLAN 檔沿用列表 stamp；`tools/api-prep` 小項；其他見 frontmatter `todo`

### ⚠️ 鐵則
- **所有 `gh` 指令必須帶 `-R gowerlin/better-agent-terminal`**（L122）
- 版本驗證用 diff / 雜湊，不用 grep（L127）；每次發版：`gh release edit --notes-file` 更版重點 → 更新 `CHANGELOG.md` / `release-note.md` / `README.md` 並 push → Pages 綠燈、首頁版號、`link-check`，才回報已發佈（L150）
- 公開 repo（D176）：工單 / commit / BUG 不寫真名、客戶名、家目錄路徑；push 前跑 `.private/` 的檢查樣式
- 改 `_bug-tracker.md` / `_backlog.md` 不用全檔 `sed`，改完跑 parser 測試（L179）
- 網站驗證用最新 portal-layout `layout-check.mjs`（本機已裝 v1.1.9；站點 assets 仍是 v1.1.7，下次更新站點時順便升級，BAT 站沒有 Mermaid 所以畫面不變）；網站改動 push 才會上線
- 產品改動回到 `main`（D344）：新工單從 `main` 開分支、合併回 `main`，從 `main` 發版
- 時間戳一律取系統時間（R-G001）；frontmatter 檢查與 commit 串接時以 `PASS` 判斷再 commit（L186）

### 快速連結
- Bug Tracker → [_bug-tracker.md](_bug-tracker.md)（熱區：Open 1 / Fixing 0 / Fixed 4 / Closed 18 / WONTFIX 0）｜ Backlog → [_backlog.md](_backlog.md)（IDEA 3 / PLANNED 0 / IN_PROGRESS 2 / DONE 14 / DROPPED 1）
- Decision Log → [_decision-log.md](_decision-log.md)（最大 D1139；D001～D860 詳細紀錄分四檔封存在 `_archive/decisions/`，索引完整）｜ Learnings → [_learnings.md](_learnings.md)（最大 L188）
- PLAN-068 網頁版使用說明 → https://claude.ai/artifact/8mepgGP16ghS3m9hsu2Wst（私人）
- 網站 → https://gowerlin.github.io/better-agent-terminal/
- 歷史 sessions → [_archive/state-snapshots/INDEX.md](_archive/state-snapshots/INDEX.md)（195 entries；最新 `2026-Q4-d.md`）

### 編號起始
- **T1199** / **BUG-291** / **PLAN-081** / **D1140** / **U-298** / **A-67** / **EXP-WFMINE-002**（其他 TOPIC 從 001） / **L189** / **CT-T023**

---


## 📦 基本資訊

| 欄位 | 內容 |
|------|------|
| **專案** | better-agent-terminal |
| **Fork 上游** | tony1223/better-agent-terminal（另有 `scandnavik` remote；⚠️ gh 預設解析到 upstream，見 L122） |
| **目前版號** | `main` `package.json` **0.8.5-pre.7**（CI 以 `VERSION` 覆寫）；預覽版線 `0.8.5-pre.N`（下一版 pre.8，發前確認；最多 pre.9） |
| **最新 release** | `v0.8.5-pre.7`（2026-12-30 23:07，D1141，prerelease）；`v0.8.5-pre.6`（2026-12-27 20:38，D1113）；`v0.8.5-pre.5`（18:37，D1099）；`v0.8.5-pre.3`（2026-12-22，D1080）；`v0.8.4` 正式版（2026-12-21 13:46，D1054，Latest） |
| **目前主軸** | 發 `0.8.5-pre.7`（GitHub runner 事件延後，D1139）→ PLAN-080 聯合驗收；PLAN-067 週清查 2027-01-01 |
| **工單最大編號** | **T1198** DONE（BUG-290，D1132 / D1133）；熱區全部終態 |
| **BUG 最大編號** | **BUG-290** FIXED（T1198）；熱區 Open 1（273）/ Fixing 0 / Fixed 4（269 / 282 / 289 / 290）/ Closed 18 / WONTFIX 0 |
| **PLAN 最大編號** | **PLAN-080** IN_PROGRESS（決策日誌索引封存讀取端，D1124）；IN_PROGRESS 2（PLAN-067 常設、PLAN-080）；IDEA 3；DONE 38 |
| **決策最大編號** | **D1139**（U-297：C，pre.7 延到下個 session） |
| **EXP 最大編號** | **EXP-WFMINE-001**（📊 CONCLUDED 2026-10-20）；EXP-GPUWHIS-001（CONCLUDED，已歸檔） |
| **塔台版本** | Control Tower **v6.16.0**（第一百八十五 session 起） |
| **unit test 基線** | `main`：**12,480 passed / 716 files**（T1198 `97a7ceb8`）；typecheck 0 / 0 |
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

- 2026-12-22 15:28 *archive（D1083）：工單 485 → `_archive/workorders/`、BUG 131 → `_archive/bugs/`、PLAN 25 → `_archive/plans/`；豁免 104 張（被未結單據、EXP-WFMINE-001、起手式或 frontmatter `todo` 引用）。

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
| 熱區單據 | **T:89 / BUG:20 / PLAN:19 / EXP:1**（2026-12-22 *archive 後，D1083） | BUG：OPEN 1 / FIXED 2 / CLOSED 17（與 `_bug-tracker.md` 一致）；PLAN：IDEA 3 / IN_PROGRESS 1 / DONE 14 / DROPPED 1 |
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

- 2026-12-22 第一百七十六 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（T1172 / T1173 加 `--isolation worktree`；T1174 API 額度 Worker `--agent claude-cli --credit api --max-budget-usd 14.97`）；3 張全部 `started:`、DONE、無提問；`worker_auto_close` 回收 3 次；直接合併 2 次；`v0.8.5-pre.2` 發佈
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
