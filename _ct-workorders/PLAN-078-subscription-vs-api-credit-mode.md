---
schema_version: 1
schema_kind: plan
id: PLAN-078
title: "訂閱額度與 API 額度分流：研究正確區分方式，設計 BAT 的「API 額度模式」（需要時才注入 API key、片段指定模式開新分頁、重複 / 批次工作的快捷）"
status: DONE
priority: medium
created_at: "2026-12-20T13:36:38+0800"
completed_at: "2026-12-20T18:44:40+08:00"
plan_type:
  - research
  - feature
links:
  source: "使用者 2026-12-20「開 PLAN 研究如何正確把 訂閱與API額度區分, 然後再來想 BAT 如何設定…在需要時才注入 ANTHROPIC_API_KEY, 程式碼片段可指定使用 API KEY 模式並直接開到新的終端頁籤…把經常需要重複或批次執行的工作建立快捷」；D966"
  related: [T1146, T1147, T1148, T1149, T1150, T1153, T1154, T1155, T1156, T1157, T1159, T1161, T1162]
---

# PLAN-078 — 訂閱額度與 API 額度分流（BAT「API 額度模式」）

## 元資料

- **標題**：訂閱額度與 API 額度分流
- **狀態**：✅ DONE（2026-12-20 18:44，D1028：`v0.8.4-pre.4` 已發佈（D1025）；A-57 真送 bat-batch `msgbatch_01WWMv5Wr3Db2vzRRDV3mhFp` 10 / 10 成功、估 USD 0.0076、約 2 分鐘，Console 對帳由使用者確認）。歷程：IN_PROGRESS（U-234：B、U-235：A、B、C、D、U-236：A，D967～D969；研究單 T1146 DONE（D972）；U-237：A（D973）→ W0 T1147 DONE（D978）、W1 T1148 DONE（D977）→ 合併工單 T1149 DONE，已 ff 進 main `38fdb075`（D981 / D983）；收尾 T1150 DONE、已進 main `1ea8f35a`（D985），W2 T1153 DONE、已進 main `d7d91d3a`（D992）；W3 T1154 DONE（D994）、W4 T1155 DONE（D995）→ 合併 T1156 DONE、已進 main `b0654552`（D998）；`v0.8.4-pre.2` 已發佈（D1000），A-51 真 key 實機確認完成（D1001）；U-245：W5、W6 依序（D1002）→ W5 T1157 DONE、已進 main `bd741920`（D1016），W6 之後（開工前先用 API 預整理）；API 預整理工具組＋學習指南 T1159 DONE（D1013）→ 與 W5 一起經 T1161 進 main（D1016）；`v0.8.4-pre.3` 已發佈（D1018），A-52 / A-53 完成（D1019）；W6 T1162 DONE（預整理摘要省下約 15～20% 盤點，D1022）、已進 main `cf03cf6b`（D1023）；`0.8.4-pre.4` 發佈中（D1024），之後 A-n 真跑 bat-batch 通過即結案；W5 面板 API 模式與 W6 Batches 未開）
- **優先級**：🟡 Medium
- **類型**：研究 → 功能設計
- **建立時間**：2026-12-20 13:36 (UTC+8)

## 動機

Max／Ultra 訂閱每月附一筆 Claude Platform API 額度（官方：Max USD 100、Ultra USD 200；當期沒用完就作廢），要連結一個 Console 組織，並用該組織的 API key 才會扣到。BAT 的塔台、Worker、手動分頁都是互動式 Claude Code，扣的是訂閱。使用者想：

1. 弄清楚怎樣「確定」一個執行扣的是訂閱還是 API 額度，不會在不知情時改扣 API（或反過來）。
2. 讓 BAT 能在**需要時**才對單一分頁 / 單一指令注入 API key，其他分頁完全不受影響。
3. 片段（snippet）可指定「API key 模式」並直接開到新的終端分頁執行。
4. 把經常重複或批次執行的工作做成快捷，固定消化每月額度。

## 塔台已知（第一百七十一 session 查證，未做程式分析）

官方說明（2026-12-20 查）：

- 驗證順序：`ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_API_KEY` / `apiKeyHelper` 優先於 `/login` 的訂閱登入。互動模式第一次遇到 `ANTHROPIC_API_KEY` 會問要不要用、並記住選擇；`-p` 模式有就直接用、不問（code.claude.com authentication）。
- 額度涵蓋：Claude API（Messages、Message Batches）、Managed Agents、Agent SDK，以及**自己用連結組織的 API key 執行的 `claude -p`**；用訂閱登入的 `-p` / SDK 扣訂閱；GitHub Action、IDE 擴充、桌面 app 啟動的 Claude Code 即使加 `-p` 也不算（support.claude.com 17154008）。
- 額度用完、組織沒有另外儲值 → API 請求停止，不改扣訂閱（platform.claude.com api-credits-for-subscribers）。
- 未確定：用連結組織的 key 開**互動式** claude 是否扣這筆額度（官方未明寫，第三方說不算）。
- `-p` 不能放進 BAT 的 Claude CLI 自訂參數：派工、手動 Claude CLI 分頁、「以塔台開啟 Claude」、⏻、一鍵恢復共用同一列（`electron/terminal-command-handlers.ts:1396`、`src/lib/agent-launch-settings.ts:79`），沒有提示詞的啟動會直接結束。

BAT 相關位置（研究單要讀）：

- PTY env 唯一組裝點 `PtyManager.buildPtyEnv()`（`electron/pty-manager.ts`）、繼承 claude 身分的清除 `electron/claude-session-env.ts`（BUG-239）、Terminal Server 的 `buildServerPtyEnv`
- 加密保存的範例：`electron/remote/secrets.ts`（safeStorage async，T0785）
- 片段：`electron/snippet-db.ts` 與 renderer 片段 UI
- 工作區層級設定：`src/lib/agent-launch-settings.ts`、`WorkspaceEnvDialog.tsx`
- claude runtime / 更新防護 env：`claudeUpdateGuardEnv`（`electron/claude-resolver.ts`）

## 必守原則（草案，研究單可修正）

1. **預設零變化**：沒有開啟 API 模式的分頁、派工、面板，env 與命令逐字不變，一律扣訂閱。
2. **key 不外洩**：key 值不寫日誌、不寫存檔明文、不進命令列（只走 env 或 `apiKeyHelper`）、不進其他分頁的 env、不傳給遠端 profile（除非另行設計），與 `BAT_REMOTE_TOKEN` 同級對待。
3. **看得出來**：API 模式的分頁要有明顯標示（縮圖 / 標題），使用者一眼分得出哪個分頁在扣 API。
4. **用完就停**：建議連結組織不儲值；BAT 不替使用者儲值或改帳單設定。
5. **公開 repo**：工單、測試、文件不放任何真實 key 或帳號資訊。

## 研究要回答的事（草案）

1. 怎樣可靠判斷一個 claude 執行扣訂閱還是 API（`/status`、`claude -p` 的輸出 / `--output-format json`、Console Usage、`apiKeyHelper` 行為）；互動式 + key 是否扣額度（實測方式依 U-234）。
2. 注入方式比較：`ANTHROPIC_API_KEY` env vs `apiKeyHelper`（`--settings` 會讓 BAT hooks 不注入，需避開）vs 其他；互動模式第一次的「要不要用 key」提示怎麼處理。
3. BAT 的 key 存放（依 U-236）：safeStorage 加密保存 vs 只引用外部指令 / 環境變數名稱；遠端 profile 怎麼辦。
4. 功能切分（依 U-235）：API 模式分頁、片段指定模式開新分頁、批次快捷、工作區預設；每項的入口、標示、與既有規則（`buildPtyEnv`、BUG-239 env 清除、`DISABLE_UPDATES`、BAT MCP / hooks 注入、claude session 名稱）的互動。
5. 適合固定消化額度的工作清單（例：PLAN-067 週清查日誌預篩、更版重點初稿、批次摘要），各用 `claude -p` 還是 Message Batches API。

## 研究結論（T1146，D972）

- 會扣附送額度：`claude -p` 帶 key、Agent SDK 帶 key、Messages / Batches API。互動式 claude 帶 key 官方說不算，但實測（M6）沒被擋、實際扣哪裡待 A-49 對帳。
- 判斷信號：`claude -p --output-format json|stream-json` init 的 `apiKeySource`（官方未記載，只當盡量顯示）；互動模式看 `/status`；開場「API Usage Billing」不能用來判斷。
- 互動模式核准 / 拒用 key 都會把 key 最後 20 碼寫進 `.claude.json`，詢問畫面也會顯示；現行 `redactTerminalSecrets` 遮不到這個樣式。
- 設計：API 模式分頁＝**shell 分頁**（跑 `claude -p` / 腳本），不提供帶 key 的互動式 Claude CLI；key 以 safeStorage 加密保存（明文退回模式拒存），主行程 spawn 時只注入該 PTY / SDK env；遠端第一版不支援；工作區預設只影響手動開的一般終端，塔台 / Worker / 派工一律不受影響。
- 建議原則修正：原則 2 補「BAT 不啟動帶 key 的互動式 claude；詢問畫面要遮罩；key 在該分頁 process env 內是 env 注入的固有限制」；原則 4 補「用完就停要靠組織不儲值、不開 auto-reload、專用 workspace 設上限（A-50）」。
- 建議拆單：W0 遮罩補強＋繼承 key 提示、W1 key 加密存放＋Settings、W2 API 模式終端分頁、W3 片段 `api-tab`、W4 工作區預設、W5（A2）面板 API 模式（待 A-49）、W6 Batches runner（第二階段）。

## 後續

- U-234～U-236 已對齊（D967～D969）→ 研究單 T1146（D970）→ 依結論開實作工單。
