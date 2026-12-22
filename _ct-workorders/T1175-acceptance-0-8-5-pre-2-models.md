---
schema_version: 1
schema_kind: workorder
id: T1175
title: "`v0.8.5-pre.2` 自動化實機驗收（A-61）：已安裝的 BAT 上，Claude 面板 Opus 5.6 送一則、Codex 面板預設 gpt-6.3-astra 與 `persistent`"
type: verification
status: DONE
created_at: "2026-12-22T12:34:35+0800"
started_at: "2026-12-22T12:35:23+0800"
updated_at: "2026-12-22T12:44:41+0800"
completed_at: "2026-12-22T12:44:41+0800"
session_ids:
  - "536b9262-0e8e-4fe6-b912-bcdf7ab2e4a4"
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
depends_on:
  - T1174
related:
  - "A-61（D1074 / D1075）：使用者 12:33「A-61：完成」= 已更新安裝 `0.8.5-pre.2`，並交代「請你安排自動化測試」（D1076）"
  - "範本：`e2e/t1104`／`t1105`／`t1115`／`t1116`／`t1121`／`t1124`／`t1129-inbox-send-checked.spec.ts`（安裝版驗收，`e2e/fixtures/installed-version.ts`、`electron-isolation.ts`）；真模型段 `e2e/v072-real-model-claude-panel.spec.ts`、`BAT_E2E_REAL_MODEL=1`"
affects_files:
  - e2e/t1175-acceptance-pre2-models.spec.ts
  - _ct-workorders/T1175-acceptance-0-8-5-pre-2-models.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 驗收的是**已安裝**的 `C:\\Program Files\\BetterAgentTerminal`（`0.8.5-pre.2`），版號斷言經 `e2e/fixtures/installed-version.ts`。每個測試以 `electron-isolation.ts` 起自己的 runtime（`--runtime=e2e-t1175-*`、自己的 userData），🔴 不碰使用者正在用的 BAT 實例（不關、不重開、不改它的 settings / 工作區）、不重裝。結束後確認自己起的程序與暫存 userData 都清掉。"
  - "🔴 不改產品程式；只新增本 spec。發現產品問題 → 回報區列出並標 FAIL，不在本單修（塔台另開 BUG）。"
  - "🔴 真模型（花訂閱額度，最少回合、最短 prompt，例如「只回 OK」）：沿用既有 spec 的 claude 登入取用方式；🔴 不複製、不印出、不記錄任何憑證檔或權杖，不 dump env。Codex 真對話只在能沿用使用者本機 codex 登入、而且不需要複製 `auth.json` 時才跑；做不到就只驗 UI（模型清單、預設選中、effort 選單）並在回報區寫明「Codex 真對話未跑：<原因>」，不算 FAIL。"
  - "🔴 公開 repo（D176）：spec、回報區、commit 不寫家目錄路徑（用 `os.homedir()` 等執行時取值）、客戶名、key；截圖若含個人資訊不要 commit（放 temp、回報區只寫路徑描述）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。Git：只 commit `affects_files` 列的檔。"
---

# T1175 — `v0.8.5-pre.2` 自動化實機驗收（A-61）

## 元資料

- **工單編號**：T1175
- **類型**：verification
- **狀態**：DONE
- **優先級**：P2
- **建立時間**：2026-12-22 12:34 (UTC+8)

## 背景

`v0.8.5-pre.2`（D1074）加入 Claude Opus / Sonnet 5.6（T1172）、內嵌 codex 0.179.0 與 `gpt-6.3-astra`（T1173），並把 Codex 面板的 BAT 預設模型改成 `gpt-6.3-astra`（T1174）。各單都沒有以真實帳號實測。使用者已安裝 `0.8.5-pre.2`，要求以自動化測試完成 A-61。

## 任務（新 spec `e2e/t1175-acceptance-pre2-models.spec.ts`）

- **A. 安裝版本**：`installed-version.ts` 斷言 `0.8.5-pre.2`。
- **B. Claude 面板（真模型，`BAT_E2E_REAL_MODEL=1`）**：在隔離實例開 Claude Agent 面板 → 模型選單有 `Opus 5.6 (1M)` / `Sonnet 5.6 (1M)`（且 5.5 仍在）→ 選 Opus 5.6 送一則最短訊息 → 收到回覆、沒有 `claude_code_version_too_old` 或其他錯誤；記錄回覆所用的 model id（若面板 / SDK 回報看得到）與花費。
- **C. Codex 面板 UI**：Settings「Codex 預設模型」留空 → 開 Codex 面板新對話 → 模型按鈕是 `gpt-6.3-astra`；模型清單第一個是 GPT-6.3-Astra、`gpt-5.5` 仍在；選 `gpt-6.3-astra` 時 effort 選單有 `persistent`；換成不支援 `persistent` 的模型時 effort 照 `codexEffortForModel` 校正。
- **D. Codex 面板真對話（條件式，見 memory_overrides 第 3 點）**：以 `gpt-6.3-astra` 送一則最短訊息，收到回覆。
- 跑法：先不帶 `BAT_E2E_REAL_MODEL` 跑一次（A、C 應通過，B、D skip），再帶 `BAT_E2E_REAL_MODEL=1` 跑一次。

## 驗收條件

- [x] A～C 結果逐項 PASS / FAIL＋證據（測試輸出行、截圖描述）；D 跑了就列結果，沒跑寫原因
- [x] 回報區列兩次執行的 `N passed / skipped` 與耗時、真模型花費（看得到的話）
- [x] 沒有殘留程序 / 暫存 userData；`git diff --stat` 只有本 spec 與工單
- [x] 回報區通過 D176 與金鑰檢查

---

## 回報區

### 結論

**驗收結果：FAIL（2 項，同一根源）**。Claude 面板 Opus／Sonnet 5.6 全部 PASS（含真模型 Opus 5.6 一回合）；Codex 面板的 BAT 內建清單、預設模型按鈕、`persistent` 與 effort 校正全部 PASS；**但在使用者實際的 codex 帳號上，BAT 新預設模型 `gpt-6.3-astra` 不可用**：

- **C2 FAIL**：模型清單來自使用者 codex home 的 `models_cache.json`（codex 0.179.0 今天 12:35 從伺服器抓的「這個帳號」的目錄），`visibility: list` 只有 `gpt-6-luna`、`gpt-5.6-luna`；`gpt-6.3-astra` 與 `gpt-5.5` 都不在清單裡，清單中也沒有任何項目被標成目前選中（按鈕卻顯示 `gpt-6.3-astra`）。
- **D FAIL**：以 `gpt-6.3-astra`（effort `low`）送「只回 OK」，codex 回 `The 'gpt-6.3-astra' model is not supported when using Codex with a ChatGPT account.`（另有 `Model metadata for \`gpt-6.3-astra\` not found. Defaulting to fallback metadata…`），回合以 `error` 結束、0 token。

⇒ 設定「Codex 預設模型」留空的使用者（ChatGPT 登入），v0.8.5-pre.2 的 Codex 面板新對話**第一則訊息就失敗**。T1174 程式註解已寫「Catalog flags only, not tested」，本單是第一次實測。依 memory_overrides 第 2 點不在本單修，建議塔台開 BUG（方向見〈後續建議〉）。

### 逐項結果

| 項目 | 結果 | 證據（測試輸出行摘錄） |
|---|---|---|
| A 安裝版本 | PASS | `app.getVersion() = 0.8.5-pre.2; expected 0.8.5-pre.2 (source installed-package-json)` |
| B1 Claude 模型清單 | PASS | 清單 19 項，前 7 項 `Opus 5.6 (1M)`、`Opus 5.5 (1M)`、`Fable 5.2 (1M)`、`Fable 5.1 (1M)`、`Sonnet 5.6 (1M)`、`Sonnet 5.5 (1M)`、`Haiku 5.5 (1M)`；SDK 段另有 `Default (recommended)`、`Sonnet 5`、`Opus 5`、`Fable 5`、`Opus 4.8` |
| B2 Opus 5.6 真模型一回合 | PASS | 選 `Opus 5.6 (1M)` 後按鈕 `Model: claude-opus-5-6`；`result {"subtype":"success","totalCost":0.3363288}`、`errors []`、`status model "claude-opus-5-6"`、5 s；`[Claude result]` 的 `modelUsage` 有 `claude-opus-5-6`（in 2／out 4／cache write 42,014，US$0.3362）與 `claude-haiku-5-5`（CLI 的附帶請求，in 1,208／out 16，US$0.000129）；面板文字含 `OK`、不含 `claude_code_version_too_old` |
| C1 Codex 預設模型按鈕 | PASS | settings.json 無 `codexDefaultModel`；按鈕 `</> gpt-6.3-astra`、title `Model: gpt-6.3-astra (click to select)`；分頁存的 model `gpt-6.3-astra`、effort `high` |
| C2 Codex 模型清單（使用者 codex home） | **FAIL** | `getSupportedModels: 2 entries, source ["cache"], ids ["gpt-6-luna","gpt-5.6-luna"]`；UI 清單 `["GPT-6-Luna","GPT-5.6-Luna"]`、active `[]`。cache 共 5 筆：`gpt-reserve`（hide）、`gpt-6-luna`（list）、`gpt-5.6-terra`（hide）、`gpt-5.6-luna`（list）、`codex-auto-review`（hide），`client_version 0.179.0` |
| C3 `persistent`＋effort 校正（使用者 codex home） | PASS | astra 不在清單 → effort 選單列出全部等級（T0370 行為），含 `persistent`；選 `persistent` → 換 `gpt-6-luna`（efforts low…max、default medium）→ `codexEffortForModel` = `medium`，實際 `effort medium`、選單不再有 `persistent` |
| C1b 預設模型按鈕（空 CODEX_HOME，BAT 內建清單） | PASS | 同 C1 |
| C2b 模型清單（BAT 內建清單） | PASS | `source ["builtin"]` 18 項，第一個 `GPT-6.3-Astra`（active），`GPT-5.5` 仍在（第 12 項） |
| C3b `persistent`＋effort 校正（BAT 內建清單） | PASS | astra efforts `low…ultra, persistent`；選 `persistent` → 換 `gpt-6.2-sol`（無 persistent、default low）→ `codexEffortForModel` = `low`，實際 `effort low`、選單無 `persistent`；換模型前的 `dialog:confirm`（「在 Codex 工作階段中切換模型將會重新啟動 session…」）由隔離實例答 OK |
| D Codex 真對話 gpt-6.3-astra | **FAIL** | 見〈結論〉；`turn end {"reason":"error","error":"The 'gpt-6.3-astra' model is not supported when using Codex with a ChatGPT account."}`、`status {"model":"gpt-6.3-astra","totalCost":0,"inputTokens":0,"outputTokens":0}`、3 s |

截圖（只在本機 temp，**不 commit**：D 的截圖含 codex 對使用者 `config.toml` 的警告，裡面有家目錄路徑）：`%TEMP%\bat-t1175-shots\0.8.5-pre.2-20261222-124206\`（真模型那次；`b1`／`b2`／`c1`～`c3`／`c1b`～`c3b`／`d-codex-reply.png` 與 `t1175-results.json`）、`…-124327\`（HEAD 上的無真模型那次）。
- `b2-claude-opus56-reply.png`：面板顯示送出的 prompt 與回覆 `OK`。
- `c2-codex-model-list.png`：「Select a Codex model」只有 GPT-6-Luna、GPT-5.6-Luna 兩項，都沒有選中標記。
- `d-codex-reply.png`：`Codex CLI 0.179.0 (embedded)`、effort low、prompt 之後三行 `Error:`（metadata not found、兩次 not supported with a ChatGPT account）；底部按鈕仍是 `gpt-6.3-astra`。另有一行 codex 警告「user config.toml 的 `env` 被忽略」（使用者自己的 codex 設定，與 BAT 無關）。

### 執行紀錄

| 次 | 條件 | SHA | 結果 | 耗時 |
|---|---|---|---|---|
| 1 | 無 `BAT_E2E_REAL_MODEL` | `72a13844`（HEAD） | 2 passed、1 failed；case：A／B1／C1／C3／C1b／C2b／C3b PASS，C2 FAIL，B2／D SKIP | 7.3 s（playwright） |
| 2 | `BAT_E2E_REAL_MODEL=1` | 工作目錄＝`72a13844` 減開頭註解（見〈SHA〉） | 2 passed、1 failed；case：A／B1／B2／C1／C3／C1b／C2b／C3b PASS，C2／D FAIL | 15.4 s（playwright；12:42:05～12:42:21） |

- 跑法：`BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" npx playwright test e2e/t1175-acceptance-pre2-models.spec.ts`（第 2 次另加 `BAT_E2E_REAL_MODEL=1`）。playwright 以 test 為單位計：test 1＝A＋C＋D、test 2＝C1b～C3b、test 3＝B。
- 真模型花費：Claude 一回合 **US$0.3363288**（session `total_cost_usd`；Opus 5.6 首回合寫入 42,014 token 的 1h cache 佔絕大部分）；Codex 0 token（模型在送出前被拒）。
- 開發過程另跑過 2 次無真模型的版本（12:38、12:40，抓 spec 自身的問題，見〈遭遇問題〉），未花模型額度。

### 與工單的偏離

1. **B 拆成 B1／B2**：工單寫「B 在無真模型那次 skip」。查證列模型不送模型請求（`getSupportedModels` 用 T0729 `idleSdkPrompt`），所以 B1（模型清單）每次都跑，只有 B2（送訊息）受 `BAT_E2E_REAL_MODEL` 控制。
2. **加了 C1b～C3b**：C2 在使用者 codex home 失敗後，為了分開「BAT 內建清單（T1173／T1174 本身）」與「帳號目錄」，以空的暫存 `CODEX_HOME`（沒有 cache、沒有登入、不送訊息）再驗一次 C1～C3。C1～C3 本身照工單斷言、不放寬。
3. **D 排在 C3 之前**：C3 會把模型換掉，而 cache 路徑下清單裡沒有 `gpt-6.3-astra` 可換回，所以 D 先跑，確保送出時是預設的 `gpt-6.3-astra`。D 送出前把 effort 設成 `low`（最短回合）。

### 隔離、清理與 D176

- 每個 test 各起自己的 runtime（`e2e-t1175-codex-*`／`e2e-t1175-codexb-*`／`e2e-t1175-claude-*`），沒有碰使用者正在用的 BAT；env 去掉 `BAT_*`／`CT_*` 與繼承的 `ANTHROPIC_*`／`CLAUDE*`／`CODEX_*`／`OPENAI_*`（保留 `CLAUDE_CONFIG_DIR`／`CODEX_HOME`，本機兩者都沒設）。沒有開啟、複製或印出任何憑證檔（codex `auth.json` 只檢查是否存在），沒有 dump env。
- 換模型的確認框：在隔離實例的主行程替換 `dialog.showMessageBox`，答 OK 並記錄文字（`answerConfirmOk`），與 T1124 同手法。
- 清理（每次執行的 log）：runtime userData `removed: true`、Terminal Server `alive after teardown: false`、`%ProgramData%` 工作區 `removed: true`、空 `CODEX_HOME` `removed: true`；真模型那次移除了本次產生的 `~/.claude/projects` 資料夾 1 個與 codex rollout 檔 1 個（只刪今天新增、內容含本次工作區名稱的檔；其他 session 的新檔 0 個、未動）。
- 收尾檢查：`%APPDATA%` 下沒有 `*t1175*` runtime 目錄、`%ProgramData%` 下沒有 `*t1175*`、沒有命令列含 `--runtime=e2e-t1175` 的程序。
- `git diff --stat 2851d4fe..72a13844`：只有 `e2e/t1175-acceptance-pre2-models.spec.ts`（+463）；工單在 main checkout 另行 commit。
- D176／金鑰：spec 以 `grep -nE "sk-ant-[A-Za-z0-9_-]{20,}|C:[/\\]Users|<使用者名稱>"` 掃描 0 筆；家目錄一律 `os.homedir()`／`CODEX_HOME` 執行時取值；回報區只寫 `%TEMP%`／`%APPDATA%`／`~` 形式，沒有權杖、key、客戶名。

### 遭遇問題（spec 自身，已修）

- 第一次執行時 C2 失敗後模型清單沒關，輸入區被隱藏，C3 的 effort 選單等不到可見 → 連鎖失敗。改成 C2 不論結果都在 `finally` 按 Esc 關清單。
- C3b 換模型後按鈕不變：Codex 面板換模型前會先 `dialog:confirm`（主行程原生對話框），測試沒回答 → 加 `answerConfirmOk`。

### 後續建議（給塔台）

- **開 BUG（建議 High，預覽版已發佈）**：ChatGPT 登入的 codex 帳號不支援 `gpt-6.3-astra`，而 BAT 在「Codex 預設模型」留空時固定用它（T1174 `BAT_DEFAULT_CODEX_MODEL`）；codex 0.179.0 bundled catalog 把它排第一，但這個帳號的伺服器目錄（`models_cache.json`）沒有它。可能方向（供決策，未驗證）：預設值改取 `models_cache.json` 第一個 `visibility: list` 的模型、cache 不在時才用內建預設；或保留內建預設但在 cache 存在且不含它時改用 cache 第一項；清單中沒有目前模型時給提示。修正後可直接重跑本 spec（C2、D 會轉 PASS 或需改斷言，視決策而定）。
- 另觀察（不一定是 BUG）：cache 路徑下，面板模型不在清單時 effort 選單列出全部等級（含 `minimal`／`persistent`），使用者可能選到該模型不支援的等級（T0370 既有行為）。

### SHA

- branch：`ct/T1175`
- base_sha：`2851d4fe89f0848eb4387a2a5bdd6fc5a6546f65`
- validated_sha：`72a13844f0e7eeb6068bd04f597b596bd99cd1b2`（第 1 次，無真模型）。第 2 次（真模型）在 commit 前跑，當時的 spec 與 `72a13844` 只差檔頭註解（補上 C1b～C3b／D 順序的說明與 test 編號），程式碼相同，所以沒有再花一次模型額度重跑。
- head_sha：`72a13844f0e7eeb6068bd04f597b596bd99cd1b2`

### 互動紀錄

- [12:35] 開工（`CT_MODE=yolo`、`CT_INTERACTIVE=0`、`CT_RUN_MODE` 未設）。沒有向塔台提問：C2／D 的失敗依 memory_overrides 第 2 點「回報區列出並標 FAIL」處理，不需決策。

### 落點檢查

- 結果：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS；C-1：工單在 `$CT_HOME/_ct-workorders/` → PASS；C-3：`affects_files` 的 spec 祖先 `e2e/` 存在 → PASS；C-2：工單無 `branch` 欄位。
- `CT_HOME` = main checkout、`CT_WORKTREE_BRANCH` = `ct/T1175`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- 依賴：worktree 原本沒有 `node_modules`，依專案慣例跑 `npm ci`（exit 0）；本單只用已安裝的 BAT，沒有 build。

### 完成狀態

- **狀態**：DONE（工單範圍的驗收已全部執行並逐項回報；產品驗收結論為 FAIL：C2、D）
- **完成時間**：2026-12-22 12:44 (UTC+8)
- **Commit**：產品 `72a13844`（worktree `ct/T1175`）；工單於 main checkout 另行 commit
- **session_id**：536b9262-0e8e-4fe6-b912-bcdf7ab2e4a4
