# API 預整理學習指南（PLAN-078 / T1159）

讓便宜的模型先把資料讀完、寫成摘要檔，費用扣在 Claude 訂閱附送的 **API 額度**；塔台與 Worker 之後只讀摘要，省下訂閱額度。工具在 `tools/api-prep/`，搭配 BAT 的片段「在新的 API 額度分頁執行」可以一鍵啟動。

> 這是開發者工具：只在本 repo 使用，不會打包進 BAT 安裝檔。安裝版 BAT 的使用者請看〈[安裝版也能用：bat-batch](#安裝版也能用bat-batch)〉（批次摘要，任何資料夾都能用）。

## 一句話原理

**預整理＝便宜模型先讀，主力只讀摘要。**

- 開工前盤點、篩日誌、整理背景這類工作，大部分 token 花在「讀」，不需要主力模型。改由 Haiku 先讀完、寫成幾頁摘要，主力 session 只讀摘要。
- 這些呼叫在 BAT 的 **API 額度分頁**裡執行：那個分頁的 shell 帶有 Settings 存的 API key，`claude -p` 會用這把 key，費用扣 API 額度，不扣訂閱。
- 為什麼要「空目錄＋指定模型」：A-51 實測，沒有指定模型、在 repo 根目錄跑 `claude -p`，只回一句「OK」就花了 **USD 0.56**（載入 CLAUDE.md 等內容約 11 萬 token，用的是預設的主力模型）；T1146 實測 Haiku 在空目錄只要約 USD 0.003～0.004。工具因此一律：
  - 在**暫存空目錄**執行（不載入 repo 的 CLAUDE.md），再加 `--bare`（不讀 hooks、外掛、自動記憶），並關掉所有工具；
  - 材料由腳本先收集好，經 **stdin** 交給 `claude -p`；
  - 預設用 Haiku 5.5（更版重點與 diff 預審預設 Sonnet 5.5），送出前估算 token，超過上限就停。

## 前置準備

1. **在 Settings 存 API key**：Settings → 進階設定 →「API 額度 key（PLAN-078）」。key 在本機加密保存，只有「API 額度分頁」會帶入。
2. **到 Console 設月上限**（A-50）：在 Anthropic Console 為這把 key 所屬的工作區設每月花費上限，萬一出錯也不會超支。
3. **確認可以開 API 額度分頁**：「+」→「終端 ▸」→「終端（API 額度）」能開出帶「API」徽章的分頁。
4. 電腦上要有 `claude`（PATH 上找得到）與 `node`。

## 先用 `--dry-run` 試

每個用例都可以加 `--dry-run`：只印出將送出的提示詞摘要、材料大小、估計 token 與估計花費，**不呼叫 claude、不需要 key、不寫檔**。第一次用某個用例，或改了參數，先 dry-run 看看：

```text
node tools/api-prep/run.mjs workorder T1160 --dry-run
```

`node tools/api-prep/run.mjs --help` 列出所有用例與選項。

## 建立片段（通用步驟）

每個用例都建議做成一個片段，之後雙擊就會開一個新的 API 額度分頁並執行：

1. 打開片段面板，按「＋」（新增片段）。
2. **標題**：填建議名稱（各用例一節有寫）。
3. **格式**：選「純文字」。
4. **雙擊：** 下拉選單選「**在新的 API 額度分頁執行**」。雙擊時一定按 Enter，不會寫進目前的分頁。
5. **限定此工作區**：建議**勾選**，因為指令裡有這個 repo 的路徑，其他工作區用不到。
6. **內容**：貼上該用例的一行指令（把 `<repo 路徑>` 換成你的 repo 位置，例如 `D:/src/better-agent-terminal`，Windows 也用正斜線）。

指令格式是 `cd "<repo 路徑>"; node tools/api-prep/run.mjs <用例> [參數]`，在 PowerShell 7、Git Bash、bash、zsh 都能用（cmd.exe 不支援 `;`，請把 API 額度分頁的 shell 設成上述之一）。

**改參數**：在片段面板編輯片段，改「內容」那一行即可（例如加 `--model claude-sonnet-5-5`、`--since 2026-12-01`）。需要每次不同參數的用例（工單編號、分支），可以把片段格式設成「純文字」、雙擊方式改成「貼上至終端」並取消自動執行，貼上後補參數再按 Enter；但這樣要先自己開好 API 額度分頁。

## 輸出在哪、怎麼確認扣的是 API 額度

- 每次執行在 repo 根目錄寫兩個檔：`.api-prep/<YYYYMMDD-HHMMSS>-<用例>.md`（摘要）與同名 `.meta.json`（紀錄）。`.api-prep/` 已被 `.gitignore` 擋住，不會進版控。
- `.meta.json` 的重點欄位：
  - `apiKeySource`：必須是 `ANTHROPIC_API_KEY`（Batches 用例寫 `ANTHROPIC_API_KEY（Message Batches API 直接呼叫）`）。工具在 claude 回報的來源不是 API key 時會**立刻停止、不寫結果**。
  - `total_cost_usd`：這次實際花費（claude 回報；Batches 用例是依用量估算，`cost_is_estimate: true`）。
  - `model`、`input_tokens` / `output_tokens`、`duration_ms`、`sources`（送了哪些材料、各多大）、`redactions`（遮罩了幾處疑似金鑰）。
- 對帳：Console 的 Usage 頁會看到同一時間、同一模型的用量；和 `.meta.json` 的花費對一下。
- 終端最後一行也會印出：`花費：USD …（apiKeySource=ANTHROPIC_API_KEY；…）`。

## 交給塔台／Worker

摘要只是「先讀過一遍」的結果，細節仍以原始檔為準。交接方式：

- 開工單時在工單寫一行：`預整理摘要：$CT_HOME/.api-prep/20261220-170000-workorder-T1160.md`（worktree 派工時 Worker 的 cwd 是 worktree，要用 `$CT_HOME` 指回主 checkout）。
- 或直接在塔台對話貼路徑：「先讀 `.api-prep/…md` 再決定」。
- 摘要裡標「不確定」「材料不足」的地方，要讀原始檔確認。

## 用例 A：工單開工前程式盤點

- **何時用**：派一張中大型工單之前，想讓 Worker 少花時間找檔案。
- **輸入**：工單編號。工具讀工單（不含回報區）、把 `affects_files` 展開成實際存在的檔與大小（不存在的標「可能由工單新建」）、對工單裡用反引號標的函式名 / 檔名做 `git grep`（只取命中行與前後一行）、找出相關 `docs/agent-guide/*.md` 並列出節標題。
- **輸出**：`.api-prep/<時間>-workorder-T####.md`：一句話、相關檔案與函式、既有規則（🔴）、可能的衝突點、建議先讀的順序、材料不足之處。
- **建議片段**：標題「預整理：工單盤點」，內容（每次改工單編號；或用「貼上至終端」方式）：

  ```text
  cd "<repo 路徑>"; node tools/api-prep/run.mjs workorder T1160
  ```

- **大約花費**（估計）：Haiku 5.5，常見材料 1～3 萬 token → 約 USD 0.003～0.01。本 repo 對 T1159 dry-run：約 24,000 token、估計 USD 0.004。

## 用例 B：每週日誌清查預篩（PLAN-067）

- **何時用**：每週日誌清查開工單前，先知道這週日誌哪裡異常。
- **輸入**：BAT 的日誌目錄（API 額度分頁裡有 `BAT_USER_DATA`，會自動找到 `<使用者資料夾>/AppData/Roaming/BetterAgentTerminal/Logs`；也可 `--log-dir` 指定）。範圍預設從 PLAN-067 的 `last_review_at` 起，可用 `--since 2026-12-01` 改。
- **怎麼做**：工具在**本機**逐行統計 ERROR / WARN、`[main-stall]`、`[renderer-longtask]`、`[git] slow`、`late pong`、`launch-suspect`、`ask-invalid-input`、bat-scripts 失敗事件、Terminal Server recovery 等樣式（次數、第一次與最後一次、每日分布、最常見訊息），**只把統計表與每類最多 3 行樣本送給模型**；樣本先遮罩金鑰樣式，家目錄換成 `<使用者資料夾>`。原始日誌不會送出。
- **輸出**：`.api-prep/<時間>-logs.md`：摘要、異常類別、趨勢、建議深查項目；最後附上本機統計原表（未經模型）。
- **建議片段**：標題「預整理：日誌清查」：

  ```text
  cd "<repo 路徑>"; node tools/api-prep/run.mjs logs
  ```

- **大約花費**（估計）：統計表通常 1～5 千 token → Haiku 約 USD 0.001～0.003。

## 用例 C：更版重點初稿

- **何時用**：發版前，先有一份照本專案格式寫好的更版重點草稿。
- **輸入**：上一個 `v0.x` tag 到 `HEAD` 的 commit（排除標題結尾 `(ct)` 的塔台記帳與 `merge(ct)`；`fix(ct): …` 保留）、這些 commit 提到的工單〈結果摘要〉、`_ct-workorders/_local-rules.md`〈更版重點（Release notes）必寫〉、`release-note.md` 最新一版當範例。可用 `--from <tag>` 指定起點。
- **輸出**：`.api-prep/<時間>-release-notes-from-<tag>.md`：版號留 `<待定>` 的繁中草稿（新增／修正／更新／已知事項），看不出使用者影響的項目標「（待確認）」。
- **建議片段**：標題「預整理：更版重點初稿」：

  ```text
  cd "<repo 路徑>"; node tools/api-prep/run.mjs release-notes
  ```

- **大約花費**（估計）：預設 Sonnet 5.5（措辭品質較重要）。本 repo 自 `v0.8.4-pre.1` 起 dry-run：約 8,000 token、估計 USD 0.05。改用 Haiku 可加 `--model claude-haiku-5-5`（約 USD 0.002）。

## 用例 D：決策／歸檔批次摘要

- **何時用**：要一次摘要很多份文件，例如整理歸檔工單、補寫缺少的決策詳細紀錄（例：決策日誌 D110～D118 只有索引、沒有詳細紀錄）。
- **輸入**：
  - 檔案 glob（可多個）：`summarize "_ct-workorders/_archive/2026-11/*.md"`，每個檔各自摘要；
  - 或決策範圍：`summarize D110-D118`，每筆決策收集索引列、詳細紀錄（有的話）、它提到的工單、`git log --grep D###`，請模型寫「詳細紀錄草稿」。**只產草稿，不會改決策日誌。**
- **批次與半價**：文件數 ≥ 4（`--batch-threshold`）且有 API key 時，走 **Message Batches API**（費用約一半，但非同步，可能等幾分鐘到幾小時）。工具每 60 秒查一次（`--poll-interval`，最少 30 秒）；按 Ctrl+C 只停止等待，batch 仍在處理，之後用 `--resume-batch <batch id>` 續取。少量文件，或加 `--no-batch`，就逐份呼叫 `claude -p`。
- **輸出**：一份彙整檔 `.api-prep/<時間>-summarize-….md`，每份文件一節。
- **建議片段**：標題「預整理：決策 D110～D118 草稿」：

  ```text
  cd "<repo 路徑>"; node tools/api-prep/run.mjs summarize D110-D118
  ```

- **大約花費**（估計）：D110～D118 dry-run 9 份共約 19,000 token；Haiku 逐份約 USD 0.006、Batches 半價約 USD 0.003。

## 用例 E：收單前 diff 預審

- **何時用**：Worker 回報完成、塔台收單前，先讓模型掃一遍 diff 列出可能的問題。
- **輸入**：分支名，`git diff <merge-base>..<分支>`（排除 `_ct-workorders/**` 與 lock 檔）；分支是 `ct/T####` 時一併附上工單（判斷有沒有超出範圍）。可用 `--base` 改基準分支、`--path` 只看部分路徑。
- **輸出**：`.api-prep/<時間>-review-<分支>.md`：依嚴重度列「正確性／回歸風險／範圍不符／缺測試」，每條附 `檔案:行`。**這只是第一輪，塔台仍要逐條複核；沒列出的不代表沒有問題。**
- **建議片段**：標題「預整理：diff 預審」（每次改分支名）：

  ```text
  cd "<repo 路徑>"; node tools/api-prep/run.mjs review ct/T1160
  ```

- **大約花費**（估計）：預設 Sonnet 5.5，依 diff 大小：小 diff（約 4,000 token）約 USD 0.04；5 萬 token 的 diff 約 USD 0.13。diff 超過 `--max-input-tokens`（預設 150,000）會停止，請用 `--path` 縮小。

## 安裝版也能用：bat-batch

上面的 `tools/api-prep/` 只在本 repo 裡。安裝版 BAT 附了一個批次執行器 **`bat-batch.mjs`**（PLAN-078 W6），在任何資料夾都能用：把一組檔案（或一個 JSONL）送成一個 **Message Batches**（費用約一半、非同步），等它跑完，把結果寫在工作目錄。

- **在哪裡**：BAT 的每個終端分頁都有環境變數 `BAT_HELPER_DIR`，指向 helper 所在的資料夾；用 `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs"`（PowerShell：`node "$env:BAT_HELPER_DIR/bat-batch.mjs"`）執行。`--help` 列出所有選項。
- **一定要在 API 額度分頁**：沒有 `ANTHROPIC_API_KEY` 就停止（「請在 API 額度分頁執行」，結束碼 4），不會扣訂閱。
- **輸入**（擇一）：
  - `--files <glob…>`：每個檔案一筆，例如 `--files "notes/*.md"`、`--files "docs/**/*.md" README.md`；
  - `--jsonl <檔>`：每行一筆 `{"id": "q1", "prompt": "…"}`（整段提示）或 `{"content": "…"}`（材料，套用指示）。
- **指示**：`--prompt-file <檔>` 放共同的指示（例如「用三點列出重點」）；沒給時預設是「逐份摘要成繁體中文 Markdown」。
- **先試**：加 `--dry-run` 只印筆數、估計 token、估計花費與最壞情況，不需要 key、不連網路、不寫檔。
- **輸出**：`.bat-batches/<YYYYMMDD-HHMMSS>/` 下三個檔（可用 `--out-dir` 改）：
  - `summary.md`：給人看的彙整，每筆一節；
  - `results.jsonl`：每筆一行（id、狀態、文字、token）；
  - `meta.json`：batch id、筆數、成功／失敗、模型、token、花費估計（`cost_is_estimate: true`，實際以 Console 為準）。
  - `.bat-batches/` 第一次建立時會放一個內容為 `*` 的 `.gitignore`，不會進版控。
- **等待與續取**：每 60 秒查一次（`--poll-interval`，最少 30）。Ctrl+C 只停止等待，batch 仍在處理；畫面會印出續取指令，之後在同一個資料夾執行 `… bat-batch.mjs --resume <batch id>` 即可。
- **花費上限**：送出前以「每筆都寫滿 `--max-tokens`（預設 2048）」的最壞情況估算，超過 `--max-budget-usd`（預設 1）就不送；模型預設 `claude-haiku-5-5`（`--model` 可改，只接受有單價的模型）。token 是離線估計、刻意偏高（英數約 1.8 字一個、其他字元一字兩個），所以 dry-run 的數字通常比實際多兩到三成。
- **大約花費**（實測）：本 repo 10 份歸檔工單（T0280～T0289）以 Haiku 送 Batches，實際輸入 61,981／輸出 18,183 token、約 USD 0.0076；dry-run 估計輸入約 76,000 token、最壞情況約 USD 0.009。

**片段範例：把某資料夾的 md 逐份摘要**

1. 片段面板按「＋」，**標題**「批次摘要：notes 資料夾」，**格式**「純文字」，**雙擊**「在新的 API 額度分頁執行」，**限定此工作區**依需要勾選。
2. **內容**（把 `<資料夾>` 換成你的路徑，Windows 也用正斜線）：

   ```text
   cd "<資料夾>"; "${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-batch.mjs" --files "*.md"
   ```

   API 額度分頁的 shell 是 PowerShell 7 時改用：

   ```text
   cd "<資料夾>"; node "$env:BAT_HELPER_DIR/bat-batch.mjs" --files "*.md"
   ```

   > **分不清是哪個 shell？** 看分頁的提示列：Git Bash 會有 `UCRT64` 或 `MINGW64`、最後是 `$`；PowerShell 開頭是 `PS C:\…>`。
   > 看到 `Error: Cannot find module '…\:BAT_HELPER_DIR\bat-batch.mjs'`（`MODULE_NOT_FOUND`）就是在 Git Bash 用了 PowerShell 的寫法：bash 不認得 `$env:`，換成上面 bash 那行即可。反過來在 PowerShell 用了 bash 那行，`${BAT_HELPER_NODE:-node}` 也會出錯，換成 PowerShell 那行。

3. 想先看花費，先把內容最後加 ` --dry-run` 跑一次，再拿掉。要自訂指示就在資料夾放一個 `prompt.txt`，內容加 ` --prompt-file prompt.txt`。
4. 跑完看 `.bat-batches/<時間>/summary.md`；對帳看 `meta.json` 的 `batch_id`、token、花費估計，與 Console 的 Usage／Batches 頁。

結束碼：0 全部成功、1 錯誤、2 參數錯誤、3 超過上限、4 不在 API 額度分頁、6 有筆數失敗（結果已寫）、130 中斷（batch 保留）。開發者規則見 [api-credit-mode.md「Batches 批次執行器（W6 / T1162）」](agent-guide/api-credit-mode.md)。

## 共用選項

| 選項 | 說明 |
|---|---|
| `--dry-run` | 只估算，不呼叫 claude |
| `--model <id>` | 覆寫模型（例 `claude-sonnet-5-5`、`claude-haiku-5-5`） |
| `--max-input-tokens <n>` | 估計輸入超過就停止（預設 150,000） |
| `--max-budget-usd <n>` | 交給 `claude -p` 的花費上限（預設 1）；Batches 用最壞情況估算比較 |
| `--allow-subscription` | 沒有 API key 也照跑（扣訂閱；不建議） |
| `--out-dir <目錄>` | 輸出目錄（預設 `<repo>/.api-prep`） |
| `--repo <目錄>` | repo 根目錄（預設：目前目錄的 git 根目錄） |
| `--claude <路徑>` | claude 執行檔（預設 PATH 上的 claude） |

花費的估計值：Haiku 5.5 每百萬 token 輸入 USD 0.10／輸出 USD 0.50，Sonnet 5.5 輸入 USD 2／輸出 USD 10（取自 BAT 的計價表；Batches 再打五折）；token 數是離線估計、刻意偏高（英數約 1.8 字一個 token、中文等其他字元一字兩個；T1163 依實測調整），實際以 `.meta.json` 為準。

## 常見錯誤

| 訊息／結束碼 | 原因與處理 |
|---|---|
| 「請在 API 額度分頁執行（或加 --allow-subscription）」／4 | 目前的 shell 沒有 `ANTHROPIC_API_KEY`：在一般分頁執行了。改用片段（會開 API 額度分頁），或手動開「終端（API 額度）」。 |
| 「apiKeySource 是 … 不是 ANTHROPIC_API_KEY」／5 | claude 沒有用 API key（例如 key 失效）。工具已停止、沒有寫結果；檢查 Settings 的 key 與 Console。 |
| 「估計輸入 ≈ … 超過上限」／3 | 材料太多。縮小範圍（`--path`、較短的 `--since`、較少的檔案），或確定要花再加 `--max-input-tokens`。 |
| 「PATH 上只找到 claude.cmd」 | npm 安裝的 claude 無法直接啟動，用 `--claude` 指定 `claude.exe`，或安裝原生版 claude。 |
| Batches 等很久 | Message Batches 最長可能要數小時。可以 Ctrl+C 離開，之後 `summarize --resume-batch <id>` 續取；急的話加 `--no-batch`（全價、立即）。 |
| claude 回報失敗／6 | 看錯誤訊息（例如 Not logged in、模型名稱錯誤）；沒有寫結果。 |

結束碼：0 成功、1 錯誤、2 參數錯誤、3 超過上限、4 不在 API 額度分頁、5 apiKeySource 不符、6 claude 失敗、130 中斷。

## 安全須知

- key 不會被印出、寫檔或放在命令列：`claude -p` 從環境變數繼承；Batches 用例只把 key 放在請求標頭。
- 送給模型的材料一律先遮罩疑似金鑰（與 BAT 讀取輸出時相同的規則），家目錄路徑換成 `<使用者資料夾>`。
- 摘要檔只在本機（`.api-prep/` 不進版控）；要貼到公開的地方前，自己再看一次內容。
