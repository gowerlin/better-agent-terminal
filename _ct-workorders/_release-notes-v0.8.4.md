版號 0.8.4，接續 `v0.8.4-pre.6`。這是 `0.8.4` 預覽版線（`0.8.4-pre.1`–`0.8.4-pre.6`）的正式版。

本版重點：BAT 可以把訂閱與 API 額度分開使用：API key 以作業系統加密保存，只在你指定的「API 額度」終端分頁、Claude Agent 面板與批次工具中使用；開啟「自動判斷使用 API 額度」後，塔台可以把適合的工單改派給扣 API 額度的 Worker。指揮塔與待辦分頁讀大型 Control Tower 檔案也更快、更不容易讀不到。`pre.6` 之後沒有新的使用者可見變更。

## 0.8.4 版本線重點（`0.8.4-pre.1`–`0.8.4-pre.6`）

### 新增

- **API 額度 key**（PLAN-078）：設定 → 進階「API 額度 key」可貼上、測試、清除 API key；key 以作業系統加密保存，無法加密時拒絕儲存，畫面、日誌、設定檔都不會出現 key。啟動時若從環境繼承到 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN`，會提示一次（只顯示名稱）。
- **「終端（API 額度）」分頁**（PLAN-078）：「+」→「終端（API 額度）」開出只有這個分頁帶 key 的 shell，縮圖與標題有「API」標示，重開或 ⏻ 後仍是 API 分頁；沒有 key、會繼承 `ANTHROPIC_AUTH_TOKEN`、或是遠端視窗時不建立，也不會退回一般分頁。
- **片段「在新的 API 額度分頁執行」**、**工作區預設 API 額度模式**（只影響「+」手動開的一般終端，塔台、agent 分頁與派工不受影響）（PLAN-078）。
- **Claude Agent 面板 API 額度模式**（PLAN-078）：「+」→「Claude Agent（API 額度）」，只有這個面板用 key，模型列顯示 key 來源與成本提示。
- **批次工具 `bat-batch`**（PLAN-078）：在 API 額度分頁以 Message Batches 批次處理多個檔案（預設 Haiku、可設預算、`--dry-run` 先估花費、可續取）；花費估計刻意偏高，讓預算檢查成為真正的上限（BUG-285）。開發者另有 API 預整理工具與學習指南 `docs/api-prep-guide.md`。
- **API 額度 Worker**（PLAN-079）：設定 → 進階「API 額度 Worker」開啟「自動判斷使用 API 額度」（**預設停用**）並設每期預算、帳單日、安全邊際，可用 Console 的數字校正；塔台會依剩餘額度估計，把適合的工單改派給在 API 額度分頁以 `claude -p` 執行的 Worker，分頁顯示易讀的進度，結束後回報花費，Worker 沒有自己通知時由 BAT 代為通知塔台。開關關著、沒有 key 或遠端視窗時拒絕派工，不會改扣訂閱。
- **指揮塔與待辦分頁讀大型 CT 檔**（PLAN-077）：讀檔上限從 512 KB 放寬到 4 MB（其他讀檔不變）；決策頁每次顯示 300 列＋「顯示更多」，搜尋仍搜全部；展開已封存的決策看得到詳情；重讀時跳過沒變的檔，大型專案重讀明顯變快。

### 修正

- 一鍵恢復的 claude 分頁在下次 Windows 關機後，仍可接回原本的對話（BUG-282）。
- 片段編輯視窗「限定此工作區」勾選框不再被撐寬、文字折行（BUG-283）；工作區設定的預設 Agent 下拉與啟動參數欄位改成深色樣式（BUG-284）。
- Markdown 預覽遇到未支援的程式語言改顯示純文字，不再寫錯誤日誌，並補上 PowerShell、批次檔、nginx 的語法標示；只帶 `--version` / `--help` 啟動第二個 BAT 時，不再在執行中的 BAT 開新視窗。

### 更新

- 終端輸出遮罩多涵蓋「`sk-` 開頭…末碼」的 key 寫法，縮圖預覽與 agy 畫面預覽也一律經過遮罩。

## 已知事項

- API 額度 Worker 需要搭配 **Control Tower 6.12.0**（目前是預覽版 `6.12.0-pre.2`，正式版發佈前請以 CT Portal 為準）；BAT 端開關預設停用。
- `--max-budget-usd` 是軟上限：claude 每一輪結束才檢查，第一輪（載入 skill 與 CLAUDE.md）就可能超過（實測一輪約 USD 0.28～0.81），建議每張工單預算至少 USD 1。剩餘額度是 BAT 自己記帳的估計（`claude -p` 回報的花費約比 Console 低 10%；手動在 API 分頁跑的指令、別台電腦或 Console 直接用同一把 key 的花費都記不到），請以 Console 為準並在設定中校正。
- 附送額度用完後，若 Console 組織還有儲值餘額會接著扣儲值，BAT 不會自動改扣訂閱；要「用完就停」，請在 Console 為這把 key 的 workspace 設每月上限、不要開自動儲值。
- 互動式 `claude` 在 API 分頁裡問「要不要使用這把 API key」時建議選 No（繼續使用訂閱）：互動式 Claude Code 不在附送 API 額度涵蓋範圍，選擇後 claude 會把 key 的末 20 碼記在 `.claude.json`。
- API 額度模式只支援本機視窗；Claude Agent 面板 API 模式的模型清單是以訂閱登入的 claude 讀取，可能與 key 能用的模型不同。Message Batches 最長可能要 24 小時才完成。
- 放寬後的 4 MB 讀檔上限只對回答該視窗的主機生效：遠端視窗（WSL / SSH / Docker）要等遠端主機的 bat-server 更新到本版；Control Tower 要 6.11.0 以上才會依新上限放寬檔案大小預算。
- 用 Ctrl+W 刪字清空、或 claude 的 vim 模式，仍可能被當成塔台輸入框有字；遇到時按「我沒在輸入」或「立即送出」即可。
- agy：不讀 `CLAUDE.md`（它讀 `AGENTS.md` / `GEMINI.md`）；只在 macOS / Linux 主機上使用 agy 尚未實測；由塔台派出的 agy Worker 分頁還沒有全螢幕滾輪加速。Windows PowerShell 5.1 分頁派 agy / Codex Worker 時，工作資料夾路徑含單引號（'）仍可能傳遞失敗。
- 關機中斷的提示只支援 Windows，登出也會顯示「關機或重新開機」的文字。
- 從 `0.8.0` 升級：第一次接回時塔台分頁要重新宣告一次（執行 `/control-tower`）。降級到 `0.7.4-pre.9` 或更早的版本會結束所有終端，而且重開後沒有說明。
- Control Tower 版本：待辦分頁需要 6.1.0 以上、送出勾選 6.2.0、產出文件 6.10.0、依新讀檔上限放寬預算 6.11.0、API 額度 Worker 6.12.0。
- 待驗收：BUG-282（需要 Windows 關機才能重現，發版後由日誌確認）；BUG-269（macOS 的 Skia Graphite 預設）仍待 macOS 使用者回報。
- macOS 偶發 11～14 秒無回應（BUG-273）仍在追查；遇到時請附上日誌（`[main-stall]` 等診斷行）。
- macOS 版沒有 Apple 公證，與先前版本相同。

macOS 仍只提供 Apple Silicon（arm64）版。

**Full Changelog**: https://github.com/gowerlin/better-agent-terminal/compare/v0.8.3...v0.8.4
