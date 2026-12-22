---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.12.0"
inbox_features: ["recommended", "dismiss", "multi", "menu", "prefix"]
updated_at: "2026-12-22T11:48:22+08:00"
session: "2026-12-22 10:45 第一百七十六 session（CT 6.12.0，BAT 0.8.5-pre.1；175 只開工未收工）：Claude 5.6 / Codex 新模型 → T1172 已合併 main `9813b588`（D1069）、T1173 DONE（D1070），問 U-271～U-273"
next_ids:
  workorder: "T1174"
  decision: "D1071"
  bug: "BUG-287"
  plan: "PLAN-080"
  user: "U-274"
  action: "A-61"
todo:
  - "D1067 Claude Opus / Sonnet 5.6 與 Codex 新模型：T1172 DONE（D1068），U-270：A 已合併進 main `9813b588`、分支與 worktree 已刪（D1069），尚未 push、未發版；T1173（Codex＋內嵌 codex 升版，worktree）派工；CT 塔台已受理（CT D1285，研究單 CT T0693 11:22 派工：官方價格、本機 session 的 model 字串、API Worker 係數／預算表；CT 另缺 Sonnet 任何版本與 `claude-fable-5-2`），兩邊價格已比對一致（CT D1287；BAT D1068），CT 會出 6.12.1 PATCH（只更新 `pricing.json`，發布時間由使用者決定，發布後通知 BAT；BAT 不需動作）；T1173 收單後問使用者是否換 `BAT_DEFAULT_CODEX_MODEL`"
  - "BUG-286 CLOSED（A-60，D1065）：`v0.8.5-pre.1` 實機驗收通過；`ct/T1171`、`ct-merge/T1171` 已刪（U-269：A，D1066）"
  - "PLAN-079 DONE（D1055）：BAT `v0.8.4` 正式版（D1054）＋CT 6.12.0 正式版（CT D1284）；W1～W3 T1165～T1167、W5 CT P4＋T1168 全 PASS；README 對照表已改。使用者 12-22 起 Console 對帳（CT A-33），本期 BAT 已用 3.1928＋T1169 2.4108"
  - "T1164 研究 DONE（D1037）：API 額度 Worker 可行，推薦 (a′) 派工 `--credit api`＋BAT 包裝程式跑 `claude -p`、CT 塔台依 `bat_whoami` 能力／剩餘預算／工單類型決定；剩餘附送額度無官方 API → BAT 自記帳估計；拆 BAT W1～W3＋CT W4＋驗收 W5；A-n 草稿 3 個（A-3 免費）。等 U-258"
  - "T1163 DONE、已進 main `880f5053`（U-256：A，D1031；分支與 worktree 已清）；BUG-285 CLOSED（`v0.8.4-pre.5` 真送 12 筆：輸入 77,249 ≤ 估計 96,919、USD 0.00888 ≤ 最壞 0.011，D1035）。候選（未開單）：dry-run 一般估計假設每筆輸出 800 token（兩次實測平均 1,818 / 1,674）"
  - "PLAN-078 DONE（D1028，D966～D1028）：W0～W6、API 預整理都在 main，`v0.8.4-pre.2`～`pre.4` 已發佈，bat-batch 真送 10 / 10（`.bat-batches/20261220-184149/`，gitignore）。①② 已開 T1163（D1029；② 更正：指南第 163 / 169 行本來就分 bash / PowerShell，改為補排錯提示）；低優先候選：③ `tools/api-prep` `.meta.json` `input_tokens` 只記非快取、`summarize` 本機輸出保留檔名、BAT 批次畫面入口"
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
  - "後續候選（未開單）：`headless-helper-capability.test.ts` 平行偶發（日誌清查觀察）；BUG-239 未列入的 `AI_AGENT` / `TRACEPARENT` / `CLAUDE_CODE_STARTER_MAY_HOLD_CONNECTOR_FILE` / `CLAUDE_PLUGIN_ROOT`；Codex 面板 SDK env；registry `suggested` 欄位已無讀者；未加引號的時間值被讀成 Date；CLAUDE.md 已瘦身到 ≤ 100k（T1151，現 99,984，新增小節要同時精簡）；PowerShell 5.1 信任 JSON 引號；BAT 從 Git Bash 啟動時 Git Bash 分頁依繼承的 `ORIGINAL_PATH` 重建 PATH（T1002 觀察）；`bat_whoami` `restricted` 是否升為穩定契約欄位（CT D975）；Worker claude `/exit` 後同分頁手打 claude，get-state 仍是上一個 Worker 的 session 欄位（CT D975，低優先）；R8-BX codex 情境補跑（需 Codex 隔離環境）"
  - "PLAN-066 後續延後（D521）：`pty:create` 只送 env 差異（省約 3 MB 有上限高水位；之後有其他工單要改協定 / holder 時一起做）；由 BAT 關閉的分頁仍約 1 handle／分頁（node-pty 原生層，未查明）。分支：`ct/T0885`（Rust 評估，D307 保留不合併，worktree 保留）、`ct/T0886`（node-pty Worker 研究，worktree 已移除）"
  - "候選（未開單，D303 暫不安排）：T0830 後續 SSH / Docker 精靈長呼叫接 operation id；PLAN-052 fetch-fingerprint Docker 分支、docker-acceptance 純函式測試；PLAN-058 卡片等待時可送出（只涉 Claude Agent 面板）；PLAN-043 Phase 3（從零安裝＋重開機接續，W5～W8，需驗收 VM，要做時另開 PLAN，D779）"
  - "MSRC 回報 microsoft/node-pty（使用者自行處理，D255）"
  - "觀察：語音可用性檢查 macOS 未實機（`unknown(timeout)` 出現可把逾時提到 30 s，T0802）；t0757 偶發失敗再發生才開 BUG（D218）；PLAN-060（IDEA）macOS Developer ID 簽章"
  - "版號線：`v0.8.5-pre.1`（2026-12-21 15:13，D1064；BUG-286，預覽版線改 `0.8.5-pre.N`，D1063）；`v0.8.4` 正式版（2026-12-21 13:46，D1054；= `pre.6` 產品程式，tag `2d233193`）；下一條預覽版線發前確認；`v0.8.4-pre.6`（2026-12-21，D1048；PLAN-079 API 額度 Worker W1～W3，預設停用）；`v0.8.4-pre.5`（2026-12-20，D1033；BUG-285 估計修正）；`v0.8.4-pre.4`（2026-12-20，D1025；W6 `bat-batch`，真送 A-57 完成）；`v0.8.4-pre.3`（2026-12-20，D1018；W5 面板 API 模式、API 預整理工具、BUG-283 / 284，A-52～A-54 完成）；`v0.8.4-pre.2`（2026-12-20，D1000；PLAN-078 W0～W4，A-51 完成）；`v0.8.4-pre.1`（2026-12-18，D960；PLAN-077 DONE、BUG-282 待驗收）；`v0.8.3` 正式版（2026-12-13，D933）；`v0.8.2` 正式版（2026-12-09，D793）。下一條預覽版線 `0.8.4-pre.N`（發前確認）。驗收 spec：`e2e/t1115`／`t1116`／`t1121`／`t1124`／`t1129-inbox-send-checked`（真 claude 段 `BAT_E2E_REAL_MODEL=1`）都在 `main`，版號斷言經 `e2e/fixtures/installed-version.ts`"
awaiting_user:
  - id: "U-271"
    workorder: "T1173"
    kind: "decision"
    source: "tower-question"
    summary: "T1173（內嵌 codex 0.179.0、Codex 面板 12 個新目錄模型）怎麼合併回 main"
    options: ["A 模式 ① 直接合併，合併後刪分支與 worktree（推薦）", "B 先不合併，保留分支等你實機看過"]
    recommended: "A"
    created_at: "2026-12-22T11:48:22+08:00"
  - id: "U-272"
    workorder: "T1173"
    kind: "decision"
    source: "tower-question"
    summary: "BAT 預設 Codex 模型 `BAT_DEFAULT_CODEX_MODEL`（現為 gpt-5.5，codex 0.179 已標 Legacy）要不要換"
    options: ["A 換成 gpt-6.3-astra（codex 0.178 起的預設、priority 1；請先在 Codex 面板實際對話一次）（推薦）", "B 換成 gpt-6.2-sol（可用方案較廣）", "C 維持 gpt-5.5"]
    recommended: "A"
    created_at: "2026-12-22T11:48:22+08:00"
  - id: "U-273"
    workorder: "T1173"
    kind: "decision"
    source: "tower-question"
    summary: "要不要開小單更新兩份過時文件（codex 0.179 信任畫面會送 OSC 子紀錄）＋註解，再和 T1172 / T1173 一起發 `0.8.5-pre.2`"
    options: ["A 開小單（docs，可派 API 額度 Worker），連同 U-272 的改動一起做完後發 `0.8.5-pre.2`（推薦）", "B 不開小單，合併後直接發 `0.8.5-pre.2`", "C 先不發版"]
    recommended: "A"
    created_at: "2026-12-22T11:48:22+08:00"
reminders:
  - id: "weekly-log-review"
    title: "每週日誌清查（PLAN-067；到期時塔台開工會提示，只提示不派工）"
    ref: "PLAN-067"
    last_at: "2026-12-18"
    due_at: "2026-12-25"
---
# Tower State — better-agent-terminal

> 🛏 **第一百七十四 session 收工**（2026-12-21 15:31 (UTC+8)，CT v6.12.0、BAT `0.8.5-pre.1`；塔台 session `a9489140-ebd6-4233-9909-adef7b227586`；第一百七十三 session `b94d0b00-b2d3-49b6-bced-ee0af3b2df9a` 未收工、換新對話續為 174）：PLAN-079 API 額度 Worker → `v0.8.4-pre.6` 與 `v0.8.4` 正式版、PLAN-079 DONE（D1048 / D1054 / D1055）；14:07 收工後續：BUG-286（VS Code 10 秒被關）T1170 調查＋T1171 修正 → `v0.8.5-pre.1`、實機驗收 CLOSED（D1056～D1066）；已 push。

> 最後更新:2026-12-22 10:45 (UTC+8) — **第一百七十六 session 開工**：CT v6.12.0、BAT `0.8.5-pre.1`；塔台 session `0ea494a3-22fe-4aeb-a19b-495e975e5b66`；第一百七十五 session `beee1bec-db31-4058-9ce4-c27aeed4491c` 只開工、未收工；`--set-role tower --bat-contract 2 --mode on` exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）；`ctReadLimitBytes` 4,194,304 → 預算 3 MiB，熱檔皆未超；熱區 T 567 / BUG 150 / PLAN 44 / EXP 1，無非終態工單；`main` 領先 `origin/main` 1 個塔台 commit；`apiCreditWorker` enabled、剩餘估計 148.1218 / 200；PLAN-067 上次 12-18（未滿 7 天）。
>
> 前次:2026-12-21 17:33 (UTC+8) — **第一百七十五 session 開工**：CT v6.12.0、BAT `0.8.5-pre.1`；塔台 session `beee1bec-db31-4058-9ce4-c27aeed4491c`；`--set-role tower --bat-contract 2 --mode on` exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）；`ctReadLimitBytes` 4,194,304 → 預算 3 MiB，熱檔皆未超；熱區 T 567 / BUG 150 / PLAN 44 / EXP 1，無非終態工單；`main` = `origin/main`；`apiCreditWorker` enabled、剩餘估計 148.1218 / 200。
>
> 前次:2026-12-21 15:31 (UTC+8) — **第一百七十四 session 收工**（14:07 收工後續到 15:31）：交接見起手式「第一百七十五 session 起手」。
>
> **下次起手**：熱區無進行中工單、無待你決定 / 待你執行。
> - PLAN-067 週清查 2026-12-25：BUG-282 日誌；CT BUG-011 比對 `ask-invalid-input` / `no-message`（分界 12-18 14:32）；renderer 記憶體。可先用 API 預整理 `node tools/api-prep/run.mjs logs` 預篩。
> - 🔴 `ct/T1137` 是改寫前的舊歷史（含外部專案真名），不得 push（D959）。
> - 待外部：BUG-269（外部測試者A macOS 驗收）、BUG-273（卡頓資料），issue #39。

---

## 🛏 前 Session 收工快照 (第一百七十三～一百七十四 session, 2026-12-21 08:56 - 15:31；173 未收工、換新對話續為 174；14:07 收工後續到 15:31)

### 主軸：PLAN-079 API 額度 Worker（W1～W3、CT P4＋T1168 驗收）→ `v0.8.4-pre.6` 與 `v0.8.4` 正式版、PLAN-079 DONE

#### 重點（時間取自系統 / git）

### 第一百七十三 session 開工（2026-12-21 08:56 (UTC+8)）
- CT v6.11.0、BAT `0.8.4-pre.5`；塔台 session `b94d0b00-b2d3-49b6-bced-ee0af3b2df9a`；`--set-role tower --bat-contract 2 --mode on` exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）；`ctReadLimitBytes` 4,194,304 → 預算 3 MiB，熱檔皆未超
- 熱區 T 559 / BUG 149 / PLAN 43 / EXP 1；無非終態工單；`main` = `origin/main` `afd7d556`；PLAN-067 上次清查 12-18（未滿 7 天）
- 08:58 使用者問 Worker 派工後不需對話能否扣 API 額度 → 說明現行 Worker 是互動式 claude（不在附送額度範圍，PLAN-078 原則 1 刻意排除）→ U-257
- 09:00 U-257：A（D1036）→ 研究單 T1164；派工 `--mode yolo --no-interactive` exit 0、`started:`（claude-cli）；編號起始 T1165 / D1037 / U-258
- 09:03 使用者「若須 CT 配合比較好控制也可通知 CT 塔台」→ T1164〈塔台補充（執行中 #1）〉：Q4 / Q6 可納入 CT 配合方案、另列〈要 CT 配合的事〉，Worker 不直接聯絡 CT；已傳訊請 Worker 重讀。CT 塔台（`BMad-Guide · Tower`）待收單有具體提案再通知
- 09:05 使用者補充方向「讓 CT 塔台判斷，若可用且 API 尚有免費額度，可指派 Worker 使用」→ T1164〈塔台補充（執行中 #2）〉：可用判斷、剩餘額度怎麼查（Admin API／BAT 自累計）、中途用完的接手、CT 判斷規則草案；已傳訊請 Worker 重讀
- 09:13 T1164 收單 DONE（D1037）：commit `94c91732` / `01cd2c60` 只改工單檔；`session_ids` 已有；實測 6 次 `-p`、暫存已刪；`--close-worker T1164 --delay-ms 10000` exit 0；收單快照略過。結論：可行、推薦 (a′)，`-p` 結束碼不代表完成（需包裝程式）、剩餘附送額度無官方 API；→ U-258；編號起始 D1038 / U-259
- 09:15 U-258：A（D1038）→ PLAN-079（IN_PROGRESS）、HANDOVER 送 CT（DRAFT）、W1 T1165（worktree）；編號起始 T1166 / PLAN-080 / D1039 / U-259
- 09:17 T1165 派工 `--isolation worktree` exit 0、`started:`（worktree `.bat-worktrees/better-agent-terminal/T1165`、`ct/T1165`、base `1d5fe331`）；跨 session 通知 `BMad-Guide · Tower`（HANDOVER 摘要＋路徑，送達）
- 09:19 使用者「BAT 設定可設定啟用或停用『自動判斷使用 API 額度』」（D1039）→ W3 加開關（預設停用）、whoami `enabled`、拒絕原因 `disabled`；HANDOVER 追記 #1、PLAN-079 已更新，W1 不變；已傳訊 CT；編號起始 D1040
- 09:20 CT 塔台回訊：已收 HANDOVER，回覆稿 BMad-Guide `_reply-2026-12-21-api-credit-worker.md`（DRAFT，`2167887`，CT D1237）；初查 exit 14、`CT_RUN_MODE`、`--credit` 無衝突，W1 可照草案做；C-1～C-9、Q-3、Q-4 交 CT 研究單 T0677（09:19 派工），結論後補正式答覆
- 09:20 CT 塔台回訊：追記 #1 已併進 CT T0677（執行中補充 #1：`enabled`、`disabled`），另請其 Worker 評估 CT 端是否還要自己的設定鍵（避免兩層開關）；正式答覆仍待補
- 09:37 T1165 收單 DONE（D1040）：產品 `defe2bba`（12 檔，`ct/T1165`）、工單 `218e2582` / `774e10ce`；worktree-status ahead 1 / behind 5（main 只多塔台檔）、dirty 0、衝突 0、範圍外 0；`--close-worker --worktree keep` exit 0；偏離 8 點接受（D1040）→ U-259；編號起始 D1041 / U-260
- 09:41 CT 塔台正式答覆（D1041）：原則接受，請 BAT 改 C-5 ①②③、C-6 ①②，CT 排 6.12.0（pre.1 T0678 已派、pre.2 等 BAT 確認）；使用者裁示（CT 端）：`api_credit_worker` 預設 auto、中途用完 CT 自動改派訂閱一次、模型跟工作區 → BAT 全部接受、HANDOVER 追記 #2（ACKNOWLEDGED）、PLAN-079 更新、已回訊 CT；編號起始 D1042
- 09:42 U-259：B（D1042）→ 模式 ① 直接合併：整合 worktree `ct-merge/T1165` `--no-ff` 合併 `398dd626`（parent1 `8301391b` = base_main_sha、parent2 `defe2bba` = validated_sha，產品樹 = head）→ `main` ff 到 `398dd626`；整合 worktree detach、T1165 worktree remove；分支保留；W2 未派 → U-260；編號起始 D1043 / U-261
- 09:44 U-260：A（D1043）→ `git branch -d ct/T1165 ct-merge/T1165`；開 W2 T1166（worktree）；CT 回訊：追記 #2 收到、契約定稿、pre.2 開成 CT T0679（等 pre.1 T0678 完成後派），pre.1 / pre.2 打包後通知；編號起始 T1167 / D1044
- 09:59 CT 回訊：6.12.0-pre.1 已打包（未安裝，ct-exec `CT_RUN_MODE=print`，條文 ct-exec/SKILL.md 77～111）、pre.2 09:58 開工（CT D1245）、`*insights sessions` 已納入 worktree（91 → 282 張）→ T1166〈塔台補充（執行中 #1）〉：CT 5 項實測、上限 ≤ 12 次、塔台採納加 `--permission-prompts none`；已傳訊 Worker 重讀
- 10:16 T1166 收單 DONE（D1044）：產品 `d2719151`（31 檔）；worktree-status ahead 1 / behind 4（main 只多塔台檔）、dirty 0、衝突 0；範圍外 4 個 channel 清單測試（`electron/remote/__tests__/`）由塔台補進 `affects_files` 後範圍外 0；`--close-worker --worktree keep` exit 0；Q-3 實測結果與重複通知問題已轉 CT；→ U-261；編號起始 D1045 / U-262
- 10:17 CT 回訊：W2 實測已併進 CT pre.2（CT T0679 補充 #1，CT D1246）；重複通知分工同意並加條件 → 工單「找不到／同號多張」時：claude 正常結束 → 包裝程式不代送（由 CT print ⑤ 的 Worker 單方送）；claude 中途出錯（`key-source-mismatch`、`claude-error`、`credit-exhausted`、`budget-reached`、`max-turns`）→ 包裝程式照樣代送（重複無害、CT 只處理一次）；W3 一起改（HANDOVER 追記 #3、PLAN-079 W3 列）；CT 處置表加 `key-source-mismatch` / `claude-error`；CT P4 前先把 6.12.0 裝到使用者層
- 10:25 CT 回訊：6.12.0-pre.2（塔台端）已打包（未安裝，CT D1247）；W3 對照條文：`BMad-Control-Tower-v6.12.0-pre.2/skills/control-tower/references/` auto-session.md 1727～1741（whoami 條件：supported / enabled / keyStored、version==1、remainingUsdEstimate 數字、budgetUsd 非 null、每張派前讀）、1776～1804（參數順序 `… [--isolation worktree] --credit api --max-budget-usd <n> [--model <id>] --wait-started 30000`）、1806～1828（exit 14 處置）；tower-config.md 143～160（`api_credit_worker`）；work-order-system.md 430～472（代送分辨、9 個代號）、495～507（收單讀 `apiCost.final`）；CT 要 W3 出版後告知 BAT 版號；P4 真 key 驗收 8 情境在 BMad-Guide T0679 回報區〈給塔台〉2
- 10:32 U-261：A（D1045）→ 模式 ① 直接合併：`ct-merge/T1166` `--no-ff` → `c6d3208f`（parent1 `3b26c266` = base_main_sha、parent2 `d2719151` = validated_sha，產品樹 = head）→ `main` ff；整合 worktree detach、T1166 worktree remove、`ct/T1166` / `ct-merge/T1166` 已刪；開 W3 T1167；編號起始 T1168 / D1046
- 10:53 [提問] T1167 Q-1（`electron/handlers/terminal.ts` 加 3 行轉接 `recordApiCreditSpend`）→ 範圍內，塔台答 A（`--answer` exit 0），該檔補進 T1167 `affects_files`
- 10:56 T1167 收單 DONE（D1046）：產品 `606c6ef9`（44 檔）；worktree-status ahead 1 / behind 5（main 只多塔台檔）、範圍外 0、衝突 0、dirty 0；`--close-worker --worktree keep` exit 0；偏離 7 點接受；→ U-262；編號起始 D1047 / U-263
- 10:58 U-262：A（D1047）→ 模式 ① 直接合併：`ct-merge/T1167` `--no-ff` → `b896da41`（parent1 `0c9ea863`、parent2 `606c6ef9`，產品樹 = head）→ `main` ff；worktree remove、分支已刪；push 前掃描 39 個 commit 全 0 → push、觸發 `pre-release.yml -f version=0.8.4-pre.6`；編號起始 D1048
- 11:23 `v0.8.4-pre.6` 發佈完成（D1048）：CI run `50717938872` 全綠（發佈 11:20）→ `gh release edit` 更版重點（已確認非自動內容）→ `CHANGELOG.md` / `release-note.md` / `README.md`（整合點表版號、版本對照加一列）`4061a6ad`（掃描 0）→ push → Pages run `50720611264` 綠、link-check 1848 / 0 錯、首頁 pre.6；NSIS 不需要；通知 CT 版號；開 A-59；編號起始 D1049 / A-60
- 11:27 CT 回訊（CT D1249 / D1250）：6.12.0 等 P4 真 key 驗收通過才定稿；CT 6.12.0-pre.2 裝到使用者層（CT T0680，11:27 派工，先備份 6.11.0）；CT 原請使用者「打開開關」→ BAT 塔台回覆：開關延到 P4 驗收單第一步才開（裝到使用者層後所有專案塔台都跟 BAT 全域開關走，提前開可能在驗收前扣額度），A-59 維持「開關停用」
- 11:28 CT 採納（CT D1251）：CT A-25 改成與 A-59 一致（開關維持停用）；P4 驗收單第一步才開開關並以 `bat_whoami.apiCreditWorker.enabled: true` 確認，開了通知 BAT 開 W5；P4 開始時提醒其他專案塔台也可能派 API Worker
- 11:29 A-59「完成」查證（D1049）：helper `v0.8.4-pre.6` ✅、`bat_whoami.apiCreditWorker` `supported: true`、`keyStored: true`、`enabled: false` ✅，但 `budgetUsd: null`、`periodEndsAt: null`；`<userData>/settings.json` 沒有 `apiCreditWorker*` 鍵、最後修改 2026-12-20 13:18 → 預算與帳單日沒存進去，A-59 保留，請使用者確認 Settings 畫面
- 11:32 CT 回訊（CT D1252～D1255，`2ec31e7`）：CT 6.12.0-pre.2 已裝使用者層（6.11.0 已備份）；使用者已填預算與帳單日；P4 在下一個 CT 塔台 session 跑（新 session 才載入 pre.2），第一步開開關、`enabled: true` 後通知 BAT 開 W5；P4-1～4、P4-7 必做，P4-5／6／8 選做 → 塔台以 `bat_whoami` 查證：`budgetUsd: 200`、`periodEndsAt: 2027-01-05T00:00:00+08:00`、`remainingUsdEstimate: 160`（200 ×（1 − 20%））、`enabled: false`、`keyStored: true` → A-59 完成（D1050）；編號起始 D1051
- 11:35 使用者以 Console 校正本期已用 USD 0.68（Settings 頁內確認「已校正本期已用」）→ `bat_whoami` `remainingUsdEstimate` 160 → 159.32（= 200 × 80% − 0.68），校正生效；版面候選（未開單）：區塊標題 `API 額度 WORKER` 被轉大寫、說明文字與勾選框縮排不齊
- 11:39 CT 通知 P4 開始（CT D1256）：CT 塔台已載入 6.12.0-pre.2，使用者已開開關（`enabled: true`、剩餘 159.32）；依序 P4-1～4、P4-7，選做 5／6／8 → 開 W5 T1168（verification，唯讀查 BAT 日誌／帳本／whoami，不花額度），CT 跑完後派（D1051）；編號起始 T1169 / D1052
- 11:46 CT P4 進度：P4-1 T0681 PASS（apiCost 0.6537 final）、P4-2 PASS、P4-3a／3b PASS（exit 14 `disabled` → 改派訂閱）；P4-4 T0684 預算 0.05 實花 0.2794（`budget-reached`、代送「需要協助」、CT 自動 Renew 訂閱、本 session 停派 API；CT U-92 裁示中）；P4-7 待新 CT session → 塔台回覆 CT：BAT 不在一輪中途攔（第一個請求就已計費）、帳本扣實際（`remainingUsdEstimate` 159.32 → 158.3869 = − 0.6537 − 0.2794）、軟上限已知（T1164 r3）；建議 CT 預算 ≥ USD 1；BAT 不改程式，候選：api-credit-mode.md 已知限制補實測數字（第一輪約 0.28～0.65）
- 11:55 CT 回訊：CT U-92：A（CT D1262）不算 BUG、P4 繼續、開關保持開；CT P3 定稿寫「軟上限，可能多花一輪」、塔台個別覆寫下限 USD 1；P4-1～P4-4 全 PASS（T0684 訂閱 Renew `b17c6bd`）；P4-7 等下一個 CT session，選做交使用者；P4 全跑完再通知 → 再派 T1168

### 第一百七十四 session 開工（2026-12-21 12:05 (UTC+8)，第一百七十三 session 未收工、換新對話）
- CT v6.12.0-pre.2（使用者層，CT T0680）、BAT `0.8.4-pre.6`；塔台 session `a9489140-ebd6-4233-9909-adef7b227586`；`--set-role tower --bat-contract 2 --mode on` exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）；`ctReadLimitBytes` 4,194,304 → 預算 3 MiB，熱檔皆未超
- `apiCreditWorker`：`enabled: true`、`keyStored: true`、剩餘估計 158.3869 / 預算 200（帳單日 2027-01-05）；本專案 `api_credit_worker` 未設定（= 預設 auto）
- 熱區 T 564 / BUG 149 / PLAN 44 / EXP 1；非終態工單只有 T1168（PENDING，等 CT P4 全部跑完再派）；`main` 領先 `origin/main` 9 個塔台 commit（未 push）；PLAN-067 上次 12-18（未滿 7 天）；frontmatter 清掉 33 行空白、`ct_version` 改 6.12.0-pre.2
- 12:41 CT P4-5b（CT T0688，CT D1271）：使用者把預算調到 3.3 後，CT 仍以讀 whoami 時的判斷派 `--credit api`（上限 3.92），BAT exit 0、照常建分頁 → 回覆 (a) 設計如此：契約 C-3（D1045）沒有剩餘不足的拒絕原因，剩餘由 CT 判斷，最後防線是 `--max-budget-usd` 與 Console 月上限；請 CT P3 寫明 whoami 到派工之間的空窗；BAT 不改契約。apiCost 跑完由 CT 轉來對帳
- 12:4x CT P4-5b PASS（CT D1272）：T0688 apiCost 0.765272、final、20 輪、reason ok → 對帳一致：帳本 T0688 0.7653（12:41:34），本期已用 3.1928（校正 0.68＋T0681 0.6537＋T0684 0.2794＋T0685 0.8144＋T0688 0.7653），whoami 預算 3.3 → 剩餘 0（2.64 − 3.1928，下限 0）；預算調回 200 後應為 156.8072。S4（P4-6 auth-token＋收尾）在下一個 CT session，P4 全部結束再通知 → 派 T1168
- 13:0x CT P4-6（auth-token）改兩半（CT U-93：A，D1274）：CT 端以替身 helper 驗處置（T0689 / T0690，不花額度）；BAT 端交 T1168 → 工單加 B-9（P4-5b 紀錄）、B-10（跑 auth-token 相關單元測試＋唯讀查 `creditSpawnRefusal` 是否涵蓋工作區 / 全域環境變數）；B-8 範圍改 P4-5 / 8
- 13:01 CT 通知 P4 全部結束、全部 PASS（開關保持開，CT U-94：A，D1277；API 合計 2.5128，本期已用 3.1928；使用者 12-22 起 Console 對帳 CT A-33）：情境工單 T0681～T0690 → 派 T1168（verification，不適合 API → 訂閱；`--mode yolo --no-interactive --agent default` exit 0、`started:`，claude-cli，分頁 `e50cf0ec…`）；B-10 結論出來轉 CT
- 13:06 T1168 收單 DONE（D1052）：`4b6e00b7` 只改工單檔；`session_ids` 已有；`--close-worker T1168 --delay-ms 10000` exit 0；收單快照略過。B-1～B-10 全 PASS、不開 BUG；B-10：auth-token 測試 100／100＋helper 35／35，`creditSpawnRefusal` 查 host env＋分頁實際 `customEnv`；工作區／全域環境變數不進 helper 派的 API Worker（只在那裡設不會 exit 14，也不會進分頁）→ 非漏判。PLAN-079 W5 完成、等 CT 6.12.0 正式版；B-10 結論已轉 CT；編號起始 D1053
- 13:15 使用者「若整合測試無誤 BAT 發 v0.8.4 正式版」（D1053）：產品程式 = `v0.8.4-pre.6`、安裝路徑未改（不需 W6 / NSIS）；掃描 222 行 0 命中 → push `main` `2d233193` → `tests.yml` run `50733747206`（等）；開 T1169（docs，API 額度 Worker，上限 8）；tests 綠才打 `v0.8.4` tag；編號起始 T1170 / D1054
- 13:2x T1169 收單 DONE：`5ac673ee`（CHANGELOG `[0.8.4]`、release-note、`api-credit-mode.md` 已知限制補 4 條、`npm version 0.8.4`、草稿 `_release-notes-v0.8.4.md`；README 無需更新；去識別 0 命中）；API 額度 Worker apiCost final USD 2.4107832／35 輪（上限 8）→ `api_cost_usd` 已寫；`--close-worker T1169 --delay-ms 10000` exit 0；收單快照略過。等 `tests.yml` 結束
- 13:22 `tests.yml` run `50733747206` success（`2d233193`）→ 打 annotated tag `v0.8.4`（`2d233193`）並 push → `release.yml` run `50734730636` 進行中
- 13:48 `v0.8.4` 正式版發佈完成（D1054）：release run 全綠、Latest（13:46）、`gh release edit` 更版重點（已確認）、掃描 2 個已知誤判 → push `49526bd9`、Pages run `50737821758` 綠、link-check 1855 / 0 錯、首頁 0.8.4；NSIS 不需要；已通知 CT；編號起始 D1055
- 13:52 CT 通知 CT 6.12.0 正式版（13:46，CT D1284，PLAN-034 DONE）→ README 對照表 CT 欄去掉「預覽中」（產品 commit）、PLAN-079 DONE、`_backlog.md` 同步（D1055）；`api-credit-mode.md` P4 實測候選已由 T1169 完成、todo 移除；編號起始 D1056
- 13:22～13:48 `tests.yml` 綠 → tag `v0.8.4`（`2d233193`）→ release run `50734730636` 全綠 → `v0.8.4` 正式版（Latest 13:46）、更版重點、Pages 綠、通知 CT（D1054）
- 13:52 CT 6.12.0 正式版（CT D1284）→ README 對照表 CT 欄去掉「預覽中」、PLAN-079 DONE（D1055），push `4dea2b19`
- 14:07 使用者「完成後收工 push（BAT 已更新版本）」：本機 BAT 已裝 `0.8.4`（`resources/package.json`）→ 收尾清單、封存 Session 170～171、push
- 14:29 收工後使用者回報：從 BAT 工作區用 VS Code 開專案C 資料夾開了就關 → U-263（其他資料夾也會嗎）、U-264（開 BUG＋調查）；14:30 U-263：C、U-264：A（D1056 / D1057）→ BUG-286 OPEN、T1170 research
- 14:31 T1170 派工（訂閱，research 不適合 API；`--mode yolo --no-interactive --agent default` exit 0、`started:`，claude-cli，分頁 `ac6ea391…`）
- 14:36 T1170 收單 DONE（D1058）：`5401ef9c` 只改工單檔（掃描 0）；`session_ids` 已有；`--close-worker T1170 --delay-ms 10000` exit 0；收單快照略過。原因：`main.ts:4071` `execFile` 10 秒逾時殺掉 VS Code 主程序（與路徑無關；已開著 VS Code 時正常）；另 Windows 預設 `code`／`.cmd` 不能用 → U-265（修正範圍）、U-266（日誌路徑）
- 14:38 U-265：A、U-266：A（D1059 / D1060）→ BUG-286 FIXING、開 T1171（bugfix，worktree；任務含實機啟動 VS Code 對照實驗 → 不符 API 判斷表「不需要實機」，訂閱派工）
- 14:39 T1171 派工 `--isolation worktree` exit 0、`started:`（worktree `.bat-worktrees/better-agent-terminal/T1171`、`ct/T1171`、base `13100b5b`，claude-cli，分頁 `8c239d09…`）
- 14:51 T1171 收單 FIXED（D1061）：產品 `8fea7ce9`（8 檔，`ct/T1171`）、工單 `fc68656e` / `578bd736`；worktree-status ahead 1 / behind 3（main 只多塔台檔）、dirty 0、範圍外 0、衝突 0；掃描 529 行 0 命中；`--close-worker --worktree keep` exit 0；收單快照略過。typecheck 0 / 0、test:unit 12,241 passed、vite build OK；實機 6 / 6 視窗 30 秒仍在。偏離接受：spawn 不帶 `windowsHide`（帶了會隱藏 VS Code 視窗，E0）。→ U-267 合併、U-268 發版
- 14:55 U-267：A、U-268：A（D1062 / D1063）→ 模式 ① 直接合併：整合 worktree `ct-merge/T1171` `--no-ff` → `167b51e5`（parent1 `531609a5` = base_main_sha、parent2 `8fea7ce9` = validated_sha，產品樹 = head；main 只在 `_ct-workorders/` 前進）→ `main` ff；整合 worktree detach、T1171 worktree remove；分支保留；接著發 `0.8.5-pre.1`
- 15:16 `v0.8.5-pre.1` 發佈完成（D1064）：pre-release run `50746645856` 全綠（發佈 15:13）→ `gh release edit` 更版重點（已確認）→ CHANGELOG / release-note / `npm version 0.8.5-pre.1` `8fae1aa5`（掃描 0；README 無需更新）→ push → Pages run `50749649523` 綠、link-check 1859 / 0 錯、首頁 0.8.5-pre.1；NSIS 不需要；開 A-60（BUG-286 實機驗收）；編號起始 D1065 / A-61
- 15:22 A-60：完成（D1065）：查證本機 BAT `0.8.5-pre.1`、debug log 兩次 `[open-in-editor] spawned …Code - Insiders.exe`（15:20:47 / 15:20:55）、無 `Failed to open` → BUG-286 CLOSED；→ U-269 刪分支
- 15:29 U-269：A（D1066）→ `git branch -d ct/T1171 ct-merge/T1171`（`8fea7ce9` / `167b51e5`）；熱區無進行中工單、無待你決定 / 待你執行

### 本輪戰績
- 工單 8（T1164 研究、T1165～T1167 W1～W3、T1168 W5 驗收、T1169 正式版文件（API 額度 Worker，USD 2.41）、T1170 研究、T1171 修正，全部 DONE / FIXED）；PLAN-079 新開並 DONE；BUG-286 新開並 CLOSED；決策 D1036～D1066；發版 3（`v0.8.4-pre.6`、`v0.8.4` 正式版、`v0.8.5-pre.1`）；HANDOVER 1（CT ACKNOWLEDGED）
- 流程：API 額度 Worker 首次在本專案派工（T1169，docs，塔台覆寫上限 8）；CT P4 期間與 CT 塔台跨 session 對帳（帳本 = apiCost）

### 編號起始（下 session）
- **T1172** / **BUG-287** / **PLAN-080** / **D1067** / **U-270** / **A-61**

---

## 🛏 前前 Session 收工快照 (第一百七十二 session, 2026-12-20 18:18 - 2026-12-21 01:33)

### 主軸：`v0.8.4-pre.4` / `pre.5` 發佈、PLAN-078 結案、BUG-285 bat-batch 估計修正與驗收

#### 重點（時間取自系統 / git）

### 第一百七十二 session 開工（2026-12-20 18:18 (UTC+8)）
- CT v6.11.0、BAT `0.8.4-pre.3`；塔台 session `1743ad65-06e6-4908-9c7e-530d9d499464`；`--set-role tower --bat-contract 2 --mode on` exit 0（`bat-contract: 2`、`hooks: ok (injected, set 2)`）；`ctReadLimitBytes` 4,194,304 → 預算 3 MiB，熱檔皆未超
- `v0.8.4-pre.4` CI run `50611626209`：除 Windows build 外全綠，背景等候中
- 18:34 `v0.8.4-pre.4` 發佈完成（D1025）：CI 綠（發佈 18:32）→ 更版重點 → 三文件 `acc85324`（掃描 0）→ push `cf03cf6b..acc85324` → Pages run `50613928661` 綠、link-check 1839 / 0 錯、首頁 pre.4；開 A-56 真跑 bat-batch；編號起始 D1026 / A-57
- 18:37 使用者在 Git Bash API 分頁照 A-56 的 PowerShell 寫法跑 → `MODULE_NOT_FOUND`（`$env:` 不展開）；A-56 指令改 Git Bash 寫法（`f0d736d8`）
- 18:39 A-56：完成（D1026）；`bat-scripts.log` 只有 dry-run（10 筆、估 USD 0.004），無真送 → 開 U-255 問結案方式；編號起始 D1027 / U-255
- 18:40 U-255：A（D1027；選單被使用者中斷、改以文字回答）→ 開 A-57 真送一小批；編號起始 D1028 / U-256 / A-58
- 18:44 A-57：完成（D1028）：`msgbatch_01WWMv5Wr3Db2vzRRDV3mhFp` 10 / 10 成功、input 61,981 / output 18,183 tokens、估 USD 0.0076、約 2 分鐘；日誌 `created` / `ended` 只有 id、筆數、花費 → PLAN-078 DONE；編號起始 D1029
- 18:48 使用者「開一張工單修這兩個小問題」→ BUG-285（FIXING）＋T1163（worktree，D1029）；② 更正為補排錯提示；編號起始 T1164 / BUG-286 / D1030
- 18:49 T1163 派工（worktree，`started:`）；18:57 DONE（`bd8add0f`，估計改偏高：76,499 / 最壞 USD 0.0089 ≥ 實際，test:unit 12,073 通過）→ BUG-285 FIXED、`--close-worker --worktree keep` exit 0、U-256 合併（D1030）；編號起始 D1031 / U-257
- 18:59 U-256：A（D1031）→ 整合 worktree `ct-merge/T1163` `--no-ff` 合併 `880f5053`（parent1 `bde2c4b2` / parent2 `bd8add0f`，產品樹 = head）→ `main` ff；worktree remove、`ct/T1163` / `ct-merge/T1163` 已刪；編號起始 D1032
- 19:01 使用者「push」→ 掃描 12 個 commit 全 0 → push `acc85324..3ebfee79`
- 19:03 使用者「收工」→ Session 169 快照封存到 `2026-Q4-d.md`（INDEX 188）、收尾清單
- 19:47 使用者「發佈下一個預覽版」→ 掃描 0、push `af621939`、`pre-release.yml -f version=0.8.4-pre.5` run `50621086671`（D1032）；編號起始 D1033
- 20:14 `v0.8.4-pre.5` 發佈完成（D1033）：CI 綠（發佈 20:12）→ 更版重點 → `CHANGELOG.md` / `release-note.md` `ac6498f7`（掃描 0）→ push → Pages run `50623607033` 綠、link-check 1844 / 0 錯、首頁 pre.5；開 A-58 真送確認 BUG-285；編號起始 D1034 / A-59
- 21:16 A-58「完成」只有 dry-run（D1034）：12 筆、估計輸入 96,919、最壞 USD 0.011；`.bat-batches/` 沒有新資料夾、log 無 submit → A-58 保留，請使用者拿掉 `--dry-run` 真送；編號起始 D1035 / A-59
- 21:22 A-58：完成（D1035）：真送 `msgbatch_01U4MsXfMkXRABvP2q59Yt47` 12 / 12，`.bat-batches/20261220-211849/`；輸入 77,249 ≤ 估計 96,919、USD 0.00888 ≤ 最壞 0.011 → BUG-285 CLOSED；user_actions 清空；編號起始 D1036 / A-59
- （A-58 前後，時間未記）BMad-Guide 塔台通知 vitepress-portal-layout v1.1.8（只換 `layout-check.mjs`）、v1.1.9（`layout.css` 多一條 Mermaid 標籤規則＋「圖內文字被裁」檢查）已裝到本機；BAT 站沒有 Mermaid、量測結果不變 → 不另部署，下次更新站點時順便升級
- 01:33 使用者「收工 push」→ 收尾清單、掃描、push

### 本輪戰績
- 工單 1（T1163 DONE，直接合併）；BUG 新開 1（BUG-285 CLOSED）；PLAN-078 DONE；決策 D1025～D1035；發版 2（`v0.8.4-pre.4` 收尾、`pre.5` 完整）；push 5
- 流程：A-56 / A-58 兩次「完成」都只有 dry-run 證據 → 收 A-n 前先查 `bat-scripts.log` 與 `.bat-batches/`；A-56 給了只有 PowerShell 的指令，使用者在 Git Bash 分頁失敗 → 之後 A-n 指令依分頁 shell 寫（API 額度分頁預設 Git Bash）；A-56「完成」只有 dry-run 證據 → U-255 補真送；原生選單又被使用者以文字回答取代（U-255），之後一律文字問

### 編號起始（下 session）
- **T1164** / **BUG-286** / **PLAN-079** / **D1036** / **U-257** / **A-59**

---

## 🌅 起手式（Quick Recovery）

> 最後更新：2026-12-21 15:31 UTC+8（第一百七十四 session 收工）

### 第一百七十五 session 起手（第一百七十四 session 收工交接，2026-12-21 15:31 (UTC+8)）
- 熱區無進行中工單；無待你決定 / 待你執行；`main` 已 push（收工時與 origin 同步）
- `v0.8.4` 正式版已發佈（D1054）；之後 `v0.8.5-pre.1`（D1064，BUG-286 修正；預覽版線改 `0.8.5-pre.N`，D1063）；本機 BAT 已裝 `0.8.5-pre.1`；CT 6.12.0 正式版 → PLAN-079 DONE（D1055）；BUG-286 實機驗收 CLOSED（D1065）
- API 額度 Worker 已啟用（BAT 開關開、本專案 `api_credit_worker` 預設 auto）：docs／合併／`sizing: S` 實作工單派工前讀 `bat_whoami`，判斷表成立就派 `--credit api`（CT `auto-session.md` § API 額度 Worker）；收單讀 `bat_get_state.apiCost` 寫 `api_cost_usd`。本期 BAT 已用約 USD 5.60（校正 0.68＋CT P4 2.51＋T1169 2.41）
- 使用者 12-22 起到 Console 對照實際扣款（CT A-33，CT 端追蹤）
- 給使用者的 A-n 指令：API 額度分頁預設是 Git Bash，指令寫 `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/…"`（D1026）；問 U-n 用文字，不開原生選單；收「A-n：完成」前先查證據（D1034）
- 下一件排定的事：PLAN-067 週清查 2026-12-25

### 近期完成
- **`v0.8.4` 正式版**（D1053 / D1054）：`tests.yml` 綠才打 tag；release 全綠、Latest 2026-12-21 13:46；NSIS 不需要；文件 T1169（API 額度 Worker 執行，USD 2.41）
- **PLAN-079 API 額度 Worker DONE**（D1036～D1055）：T1164 研究、W1 `--credit api`（T1165）、W2 包裝程式 `bat-p-worker.mjs`＋`apiCost`（T1166）、W3 帳本／Settings「自動判斷使用 API 額度」／`bat_whoami.apiCreditWorker`（T1167）、W5 CT P4（T0681～T0690）＋BAT 端 T1168 B-1～B-10 全 PASS；CT 6.12.0 正式版
- **PLAN-078 DONE**（D1028）：訂閱 / API 額度分流（key、API 分頁、片段、工作區預設、面板 API 模式、`bat-batch`、API 預整理）；BUG-285 / T1163 CLOSED（D1035）
- **PLAN-077 BAT 讀檔上限**（D939～D965）：CT 讀檔 4 MiB、`ctReadLimitBytes`、決策頁分批；CT 6.11.0 聯合驗收 PASS

### 待辦（依優先序；完整內容見 frontmatter `todo`）
1. PLAN-067 週清查 2026-12-25（BUG-282 日誌、CT BUG-011 `ask-invalid-input` / `no-message` 以 12-18 14:32 為分界、renderer 記憶體；可先跑 API 預整理 `logs`）
2. issue #39：BUG-269 等回報者以新版驗收、BUG-273 等卡頓資料
3. 低優先候選：API 額度 Worker 設定區塊標題被轉大寫、說明與勾選框縮排不齊（D1050 附近觀察）；bat-batch dry-run 一般估計假設每筆輸出 800 token（實測平均 1,818 / 1,674，一般估計低於實際，D1030 / D1035）；`tools/api-prep` `.meta.json` 的 `input_tokens` 只記非快取輸入、`summarize` 本機輸出保留檔名、BAT 批次畫面入口（D1019 / D1022）；決策日誌 D110～D118 補詳細（可用 API 預整理 `summarize D110-D118`）；其他見 frontmatter `todo`

### ⚠️ 鐵則
- **所有 `gh` 指令必須帶 `-R gowerlin/better-agent-terminal`**（L122）
- 版本驗證用 diff / 雜湊，不用 grep（L127）；每次發版：`gh release edit --notes-file` 更版重點 → 更新 `CHANGELOG.md` / `release-note.md` / `README.md` 並 push → Pages 綠燈、首頁版號、`link-check`，才回報已發佈（L150）
- 公開 repo（D176）：工單 / commit / BUG 不寫真名、客戶名、家目錄路徑；push 前跑 `.private/` 的檢查樣式
- 改 `_bug-tracker.md` / `_backlog.md` 不用全檔 `sed`，改完跑 parser 測試（L179）
- 網站驗證用最新 portal-layout `layout-check.mjs`（本機已裝 v1.1.9；站點 assets 仍是 v1.1.7，下次更新站點時順便升級，BAT 站沒有 Mermaid 所以畫面不變）；網站改動 push 才會上線
- 產品改動回到 `main`（D344）：新工單從 `main` 開分支、合併回 `main`，從 `main` 發版
- 時間戳一律取系統時間（R-G001）；frontmatter 檢查與 commit 串接時以 `PASS` 判斷再 commit（L186）

### 快速連結
- Bug Tracker → [_bug-tracker.md](_bug-tracker.md)（熱區：Open 1 / Fixing 0 / Fixed 2 / Closed 146 / WONTFIX 1）｜ Backlog → [_backlog.md](_backlog.md)（IDEA 3 / PLANNED 0 / IN_PROGRESS 1 / DONE 38 / DROPPED 2）
- Decision Log → [_decision-log.md](_decision-log.md)（最大 D1066；D001～D860 詳細紀錄分四檔封存在 `_archive/decisions/`，索引完整）｜ Learnings → [_learnings.md](_learnings.md)（最大 L187）
- PLAN-068 網頁版使用說明 → https://claude.ai/artifact/8mepgGP16ghS3m9hsu2Wst（私人）
- 網站 → https://gowerlin.github.io/better-agent-terminal/
- 歷史 sessions → [_archive/state-snapshots/INDEX.md](_archive/state-snapshots/INDEX.md)（189 entries；最新 `2026-Q4-d.md`）

### 編號起始
- **T1172** / **BUG-287** / **PLAN-080** / **D1067** / **U-270** / **A-61** / **EXP-WFMINE-002**（其他 TOPIC 從 001） / **L188** / **CT-T023**

---


## 📦 基本資訊

| 欄位 | 內容 |
|------|------|
| **專案** | better-agent-terminal |
| **Fork 上游** | tony1223/better-agent-terminal（另有 `scandnavik` remote；⚠️ gh 預設解析到 upstream，見 L122） |
| **目前版號** | `main` `package.json` **0.8.5-pre.1**（CI 以 `VERSION` 覆寫）；預覽版線 `0.8.5-pre.N`（下一版 pre.2，發前確認） |
| **最新 release** | `v0.8.5-pre.1`（2026-12-21 15:13，D1064，prerelease，BUG-286）；`v0.8.4` 正式版（2026-12-21 13:46，D1054，Latest）；前一正式版 `v0.8.3`（D933） |
| **目前主軸** | 無進行中主軸；PLAN-067 週清查 12-25 |
| **工單最大編號** | **T1171** FIXED（BUG-286 VS Code 修正，main `167b51e5`）；熱區全部終態 |
| **BUG 最大編號** | **BUG-286** CLOSED（D1065）；熱區 Open 1（273）/ Fixing 0 / Fixed 2（269 / 282）/ Closed 146 / WONTFIX 1 |
| **PLAN 最大編號** | **PLAN-079** DONE（API 額度 Worker，D1055）；IN_PROGRESS 1（PLAN-067 常設）；IDEA 3；DONE 38 |
| **決策最大編號** | **D1066**（刪 T1171 分支） |
| **EXP 最大編號** | **EXP-WFMINE-001**（📊 CONCLUDED 2026-10-20）；EXP-GPUWHIS-001（CONCLUDED，已歸檔） |
| **塔台版本** | Control Tower **v6.12.0**（第一百七十四 session 起；12-21 13:46 正式版） |
| **unit test 基線** | `main`：**12,073 passed / 684 files**（T1163 `bd8add0f`）；typecheck 0 / 0 |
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
