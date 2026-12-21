版號 0.8.5-pre.1，接續 `v0.8.4`。

## 修正

- 從側欄工作區右鍵「以 VS Code 開啟」時，VS Code 開了約 10 秒就被關掉的問題已修正：BAT 啟動 VS Code 後不再等它結束、也不會把它關掉（之前只有在 VS Code 已經開著時才正常）（BUG-286）。
- Windows 上「VS Code 路徑」留空、或填 `bin\code.cmd`／`bin\code-insiders.cmd` 時也能開啟：BAT 會改用同一安裝目錄的 VS Code 主程式（`Code.exe`／`Code - Insiders.exe`）。之前留空會顯示找不到 VS Code，填 `.cmd` 則沒有任何反應（BUG-286）。
- 以 VS Code 開啟失敗時一律顯示提示，不再沒有反應；設定頁的 VS Code 路徑說明改成符合實際行為（Windows 可填 `Code.exe`／`code.cmd`，或留空自動找）（BUG-286）。

## 已知事項

- 本版只在 Windows 的 VS Code Insiders 實機確認過；VS Code 穩定版、macOS、Linux 由單元測試涵蓋，歡迎回報。
- 待驗收：BUG-286（本版修正，請從 BAT 側欄右鍵「以 VS Code 開啟」，在沒開著 VS Code 時開一個資料夾，30 秒後視窗應仍在）；BUG-282（需要 Windows 關機才能重現，由日誌確認）；BUG-269（macOS 的 Skia Graphite 預設）仍待 macOS 使用者回報。
- macOS 偶發 11～14 秒無回應（BUG-273）仍在追查；遇到時請附上日誌（`[main-stall]` 等診斷行）。
- API 額度 Worker 需搭配 Control Tower 6.12.0 以上；`--max-budget-usd` 是軟上限，建議每張工單預算至少 USD 1（同 `v0.8.4`）。
- macOS 版沒有 Apple 公證，與先前版本相同。

macOS 仍只提供 Apple Silicon（arm64）版。

**Full Changelog**: https://github.com/gowerlin/better-agent-terminal/compare/v0.8.4...v0.8.5-pre.1
