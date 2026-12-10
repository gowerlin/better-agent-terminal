---
schema_version: 1
schema_kind: workorder
id: T1093
title: "研究：評估 GitHub open PR #34～#38、#40 與 issue #39（BUG-269 處置建議、輸入法組字時無回應），提出採用方式與留言草稿（唯讀）"
type: research
status: PENDING
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-10T19:53:54+08:00"
updated_at: "2026-12-10T19:53:54+08:00"
depends_on: []
related:
  - "U-176：A（D809）；外部 PR 慣例：D119（PR #19 不 merge、取骨架自行實作、`Co-authored-by` 保留出處）、D750 / D752（PR #25～#30 以 PR 為參考自行實作，留言草稿先給使用者看，再留言致謝後關閉）；上次的評估範本 T1051（PR #25）"
  - "BUG-269（OPEN，macOS `--disable-skia-graphite` 讓 GPU 合成退回軟體繪圖；`decideSkiaGraphite`，`electron/gpu-status-log.ts`；T0669 / BUG-164）——issue #39 是回報者的日誌分析"
  - "CLAUDE.md 各對應節（PR 涉及：檔案預覽、待辦分頁已送出 T0942、縮圖預覽 T0667 / T0714、headless 登入 shell PATH T0755、macOS 選單與快捷鍵、snippet 面板 docking）；進行中工單 T1088（notify-hold / 待辦相關檔）——#34 若與 T1088 改到同一檔要註明"
affects_files:
  - _ct-workorders/T1093-research-github-prs-34-40-issue-39.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：只能寫本工單檔（`git commit --only _ct-workorders/T1093-research-github-prs-34-40-issue-39.md`）。不改產品程式、不改 BUG / PLAN 與 `_ct-workorders/_*` 檔。不切分支、不 push、不 checkout PR 分支到主 checkout（要跑 PR 的測試時只在暫存 worktree，結束後移除）。"
  - "🔴 GitHub 只讀：每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`；只用 `gh pr view` / `gh pr diff` / `gh pr checks` / `gh issue view` / `gh api` GET。🔴 不得留言、review、approve、merge、close、加 label、rerun workflow——對外動作一律由塔台交使用者決定（留言草稿寫在回報區）。"
  - "🔴 隱私（公開 repo，D176）：回報區提到貢獻者時用 GitHub 帳號以外的代稱（「#39 提出者」「#34 / #40 提出者」），不寫真名；不貼家目錄、權杖。issue 內的日誌若含路徑或識別資訊，只摘類別。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn。"
---

# T1093 — 研究：GitHub PR #34～#38、#40 與 issue #39

## 研究目標

GitHub 上有 6 個 open PR 與 1 個 open issue，依 D119 / D752 慣例評估：PR 不直接 merge，判斷內容是否正確、是否符合本專案不變式，決定「參考自行實作 / 不採用 / 已有等效實作」，並備妥致謝留言草稿。

| # | 內容（標題摘要） |
|---|---|
| #34 | 待辦分頁：已送出項目自動收合成精簡卡片＋卡片視覺（+375 / −47，12 檔） |
| #35 | snippet 面板停靠左右時填滿側欄寬度（+7 / −1） |
| #36 | macOS：App 快捷鍵改用 Command，選單加 Hide 項目（+67 / −3，6 檔） |
| #37 | 登入 shell PATH 探測加框線，避免 shell 橫幅污染 PATH（+38 / −7） |
| #38 | 縮圖預覽文字沒變時不送通知（+17 / −2） |
| #40 | 檔案預覽：背景檔案變更刷新時保留捲動位置（+183 / −9） |
| issue #39 | 日誌分析：macOS 預設停用 Skia Graphite 讓 GPU 合成退回軟體繪圖（BUG-269）；另有數次 11～14 秒無回應，時間上與輸入法組字相近 |

## 要回答（每個 PR 一節）

1. 解決什麼問題、問題是否真的存在（對照目前 `main` 的程式）。
2. 實作是否正確：邊界情況、與 CLAUDE.md 不變式的衝突（例：#37 對照「headless server 的登入 shell PATH」節的隨機標記與只取最後一組規則；#38 對照縮圖預覽 T0667 的上限與 flush；#36 對照 macOS 選單與既有快捷鍵；#34 對照待辦分頁 T0942 的已送出紀錄、🔴 只用文字節點；#40 對照檔案預覽）。CI 結果（`gh pr checks`）。
3. 建議：參考自行實作（範圍、要改的檔、要補的測試、與進行中 T1088 是否撞檔）／不採用（理由）／已有等效實作。
4. 致謝留言草稿（繁體中文，與 D752 同一語氣：感謝、說明我們的處理方式與差異、為何不直接 merge）。

issue #39：

5. 摘要回報者的實測（GPU 狀態、CPU、改用 `BAT_SKIA_GRAPHITE=1` 後的結果、BUG-164 當機是否再出現），提出 BUG-269 的處置建議：改預設（Electron 45 起 macOS 不加 `--disable-skia-graphite`）／設定頁開關／兩者；附理由與風險、要改的檔與測試（source guard `electron/__tests__/skia-graphite-switch.test.ts`）。
6. 「11～14 秒無回應、與輸入法組字相近」：從 issue 提供的資訊判斷可能原因與下一步（要再收什麼資料、或開 BUG）；BAT 端程式可讀，但無 macOS 實機時寫明限制。
7. issue 回覆草稿。

## 研究指引

- 回報區：每個 PR 一節（問題、正確性、建議、草稿）＋〈issue #39〉＋〈建議的工單拆分〉（依優先序，標出可併的）。

---
