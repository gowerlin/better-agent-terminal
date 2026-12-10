---
schema_version: 1
schema_kind: workorder
id: T1105
title: "v0.8.3-pre.1 自動驗收 B：待辦分頁已送出卡片版面（T1102）、snippet 面板停靠側欄（PR #35 / T1095）"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-10T22:35:25+08:00"
started_at: "2026-12-10T22:36:56+08:00"
updated_at: "2026-12-10T22:49:54+08:00"
completed_at: "2026-12-10T22:49:54+08:00"
session_ids:
  - "42e4dc84-bc9d-423e-ae19-1f1bdf6290b4"
depends_on: []
related:
  - "使用者指示（D845，2026-12-10）：v0.8.3-pre.1 已安裝，安排自動化實機驗收（A-42）"
  - "T1102（PR #34 方案 C，已送出項目自動收合成精簡卡片，D826 / D833）；T1095 回報區〈#35 實機驗收〉四個步驟"
  - "可沿用的 e2e：`e2e/t0913-tower-inbox-integration.spec.ts`（待辦分頁、契約 2 清單與回答）、`e2e/fixtures/electron-isolation.ts`（`BAT_E2E_EXECUTABLE` 跑安裝版）；設計文件 `docs/agent-guide/tower-inbox.md`「已送出（T0942）」"
affects_files:
  - e2e/t1105-acceptance-pre1-b.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1105-verify-pre1-inbox-card-snippet-dock.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增或相加式擴充測試（新 spec、`e2e/fixtures/` 相加）；既有案例與 fixture 行為不變。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 受測對象是已安裝的 `v0.8.3-pre.1`：`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，一律隔離實例（`--runtime=e2e-*`）。開工先確認 exe 版號是 `0.8.3-pre.1`；安裝版無法由 Playwright 啟動時改跑 worktree 的 source build（`main` 與 tag `v0.8.3-pre.1` 產品碼相同，只差文件），回報區註明。"
  - "🔴 截圖不 commit：存到 `%TEMP%/bat-t1105-shots/`（結束後保留給塔台看，回報區列完整絕對路徑）；其他 temp 目錄結束後刪除。不碰使用者正在用的 BAT 與設定；不用真的 API 金鑰。"
  - "🔴 不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP，不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。T1104 可能同時在另一個 worktree 跑隔離 e2e：失敗先單獨重跑一次再判 FAIL，回報區記重跑結果。"
---

# T1105 — v0.8.3-pre.1 自動驗收 B：已送出卡片版面、snippet 停靠側欄

## 背景

`v0.8.3-pre.1` 已發佈並安裝在本機（D844）。A-42 的四個實機項目中，本單處理兩個版面類項目（原工單寫「AI 無法可靠判斷版面感受」）：改成可量測的斷言＋截圖，最後的觀感由塔台看截圖判斷。

## 任務

worktree 內 `npm ci`（跑 source build 時另 `npx vite build`），然後新增 `e2e/t1105-acceptance-pre1-b.spec.ts`：

1. **待辦分頁已送出卡片**（T1102）：隔離實例的工作區放契約 2 `_tower-state.md`（同 t0913 的作法），`awaiting_user` 至少 3 題（含一般選項、多選 `multi`、自由回答）、`user_actions` 至少 2 項。
   - S1：送出其中 2 題與 1 項 → 這些列收合成精簡卡片（膠囊「✓ 已送出 · HH:MM」、「回答：…」、「修改 / 重送 ▾」），未送出的列不變；展開 / 收合切換正常；失敗的送出不收合（可用沒有塔台的情況製造）。
   - S2：深色、淺色兩種主題各截一張待辦分頁（多題並列：已送出卡片與未送出列相鄰）。以 `getComputedStyle` 量膠囊文字、「回答：」文字、色條對背景的對比值（WCAG 公式），文字 < 4.5 或色條 < 3 記為「對比偏低」並附數值（不算 FAIL，交塔台判斷）。
   - S3：卡片在側欄寬度窄（約 280px）與寬（約 600px）時不溢出（`scrollWidth <= clientWidth`），長回答文字會截斷或換行、`title` 有完整整行。
2. **snippet 面板停靠側欄**（PR #35，T1095〈#35 實機驗收〉四步）
   - P1 / P2：snippet 面板停靠到右側欄、再到左側欄；各把側欄調到 > 280px（例如 500px）與 < 280px（例如 220px）：面板寬度 = 側欄內容寬度（±2px、不留空白）、沒有水平溢出、標題列按鈕與清單可見（`boundingBox` 在側欄內）。
   - P3：停靠在側欄時外框只有一條（量 wrapper 與面板的 border，不應兩層都有可見邊框）。
   - P4：停靠回工作區分頁 → 填滿分頁。
   - 每個狀態各截一張圖。側欄寬度若只能由拖曳改，用 Playwright 拖曳分隔線；若有存檔設定可用，寫在回報區用了哪種方式。
3. commit 新增的 spec 到 `ct/T1105`。

## 驗收

- T1102 卡片、#35 停靠各一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）；對比數值表與截圖清單（完整絕對路徑）。
- 回報區寫明受測的是安裝版還是 source build、版號。
- 不改產品程式；既有案例與 fixture 行為不變；沒有動到使用者的 BAT 與設定。

---

## 回報區

### 完成狀態

- **狀態**：DONE（兩項都 PASS；淺色主題 SKIP，原因見下）
- **session_id**：42e4dc84-bc9d-423e-ae19-1f1bdf6290b4
- **受測對象**：**安裝版** `C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`，`resources/package.json` 與 `app.getVersion()` 都是 `0.8.3-pre.1`（檔案版本 `0.8.3-pre.1`）。Playwright 可以直接啟動安裝版，沒有改跑 source build。helper（`--set-role`）用安裝版的 `resources/scripts/bat-terminal.mjs`。
- **隔離**：每個案例一個 `--runtime=e2e-t1105-*` 隔離實例（`launchIsolated`），結束時 userData 已刪、Terminal Server 已結束（log：`runtime userData removed: true`、`alive after teardown: false`）。沒有動到使用者正在用的 BAT 與設定，沒有用 API 金鑰（塔台分頁跑 `e2e/fixtures/fake-line-editor.mjs`）。

### 結論（一行一項）

- **T1102 已送出卡片：PASS**：S1 / S2 / S3 全部斷言通過；在 commit 後的 HEAD 上完整跑 3 次（含 commit 前 2 次）都通過，0 次重跑。淺色主題：**SKIP — 無法自動驗收**：BAT 沒有淺色 UI 主題，`src/styles/base.css` 只定義深色變數，`settings.theme`（`'dark' | 'light'`）只有 setter，沒有任何程式讀它（grep `settings.theme` / `prefers-color-scheme` / CSS `light` 都是 0 筆）。T1102 待確認的「淺色主題對比」在產品上不存在，只量深色。
- **#35 snippet 停靠側欄：PASS**：P1 / P2 / P3 / P4 全部斷言通過；同樣 3 次都通過。另有一項不屬於 #35 的觀察（右側欄 220px 時分頁列的 `»` 凸出 3px），見〈觀察〉。

### T1102：案例與數值

狀態檔：契約 2、`inbox_features: ["recommended", "dismiss", "multi"]`，⏸ 4 題（U-1 單選＋推薦、U-2 多選 `multi: true`、U-3 自由回答、U-4 不作答）、🙋 2 項（A-1 送出、A-2 不動）。

- **S1**
  - 失敗不收合：還沒有宣告塔台時送 U-3 → `data-inbox-answer-status="no-target"`，列沒有 `data-inbox-collapsed`，也沒有膠囊。
  - 宣告塔台（`--set-role tower --bat-contract 2`）後送出 U-1（`U-1：A`）、U-2（`U-2：A、C`）、A-1（`A-1：完成`）、U-3（約 400 字長回答），假 TUI 依序收到這 4 行。
  - 4 列都收合：膠囊「✓ 已送出 · 22:47」（class `inbox-sent-pill-sent`）、「回答：A 先看窄側欄（推薦）」/「回答：A、C」/「回答：完成」/「回答：T1105 長回答：…」、「修改 / 重送 ▾」（`aria-expanded=false`），收合時表單不在。
  - 未送出的 U-4、A-2：沒有 `data-inbox-collapsed`，`innerText` 與送出前相同，U-4 的選項還在。
  - 展開 / 收合（U-1、A-1）：展開後顯示整行「✓ 已送出：U-1：A（HH:MM）」、按鈕 `aria-expanded=true`；再按一次又收合。
- **S2 對比**（WCAG 2，背景由元素往上逐層合成：背景色＋90deg 漸層，漸層以 premultiplied alpha 內插。每張卡片頂端留白處取 4 個點和實際像素比對，16 個點每個色版差 ≤ 1，代表模型可信）

  | 寬度 | 項目 | 前景 | 背景 | 對比 | 門檻 | 判定 |
  |---|---|---|---|---|---|---|
  | 280px | 膠囊文字（4 張卡相同） | `#3fb950` | `#293a2c` | 4.78 | 4.5 | 通過（餘裕小） |
  | 280px | 「回答：」文字 | `#3fb950` | `#262c28` | 5.61 | 4.5 | 通過 |
  | 280px | 色條 vs 卡外 | `#3fb950` | `#252526` | 6.03 | 3 | 通過 |
  | 280px | 色條 vs 卡內 | `#3fb950` | `#262d28` | 5.53 | 3 | 通過 |
  | 500px | 膠囊文字 | `#3fb950` | `#293a2c` | 4.78 | 4.5 | 通過 |
  | 500px | 「回答：」文字 | `#3fb950` | `#262d28` | 5.55 | 4.5 | 通過 |
  | 500px | 色條 vs 卡外 / 卡內 | `#3fb950` | `#252526` / `#272e28` | 6.03 / 5.51 | 3 | 通過 |

  「對比偏低」：0 項。膠囊是 10.5px 粗體小字，4.78 只比 4.5 高一點。
- **S3**：右側欄 280px（實際 280）、500px（右側欄上限 `MAX_SNIPPET_WIDTH` = 500，無法到 600），加上停靠到工作區分頁（面板 859px，代替「寬約 600px」）。三種寬度下 `.inbox-panel`、每一列、列內的標題列 / 摘要 / 回答列 / 回答都沒有 `scrollWidth > clientWidth`（刻意以 `…` 截斷的摘要不算），面板右緣沒有超出側欄。長回答以 `pre-wrap` 換行（280px 時高 475px、500px 時高 196px，沒有截斷）；回答的 `title` 含完整一行 `U-3：<全文>`；U-1 長摘要以 `…` 截斷成一行、`title` 有全文。移到工作區分頁後 4 張卡仍是收合狀態。

### #35：案例與數值

用分頁的右鍵選單移動（「← 移到左側」、「↗ 移到主區」），寬度用 Playwright 拖曳 `.resize-handle` 調整（沒有用存檔設定）。左側欄上限 `MAX_SIDEBAR_WIDTH` = 400，所以寬的情況用 400（工單寫 500）。

| 狀態 | 側欄 / 內容寬 | 面板寬 | 差 | 面板內水平溢出 | 標題列 / ＋鈕 / 清單 / 第一項在側欄內 | 垂直框線 |
|---|---|---|---|---|---|---|
| P1 右 500 | 500 / 499 | 499.33 | −0.33 | 無 | 是 / 是 / 是 / 是 | 1 條（wrapper `border-left` 0.67px）；面板左右 0 |
| P1 右 220 | 220 / 219 | 219.33 | −0.33 | 無 | 是 / 是 / 是 / 是 | 1 條；面板左右 0 |
| P2 左 400 | 400 / 399 | 399.33 | −0.33 | 無 | 是 / 是 / 是 / 是 | 1 條（wrapper `border-right`）；面板左右 0 |
| P2 左 220 | 220 / 219 | 219.33 | −0.33 | 無 | 是 / 是 / 是 / 是 | 1 條；面板左右 0 |
| P4 工作區分頁 | 1139 / 1139 | 1139.33 | −0.33 | 無 | 是 / 是 / 是 / 是 | 0（高 635 = 635，填滿分頁） |

（差 −0.33 是 DPI 1.5 的次像素取整；snippet 面板沒有收合鈕 `.snippet-collapse-btn`，所以不檢查。清單有兩筆測試用 snippet，其中一筆標題很長，以 `…` 截斷。）

### 觀察（不屬於本單的驗收範圍，交塔台判斷要不要開 BUG）

1. **右側欄窄時分頁列的 `»` 超出側欄**：右側欄 220px 時 `.right-sidebar-wrapper` 的 `scrollWidth` 222 大於 `clientWidth` 219，原因是 `.right-sidebar-tabs` 裡的 `button.right-sidebar-collapse`（`»`）右緣 1590，側欄內緣 1587（凸出 3px，截圖 `snippet-P1-right-220.png` 右上角看得到 `»` 被切到）。這是側欄分頁列（5 個分頁擠在 220px），不是 snippet 面板，#35 沒有改這裡；左側欄 220px 沒有這個情況（`.left-sidebar-tab` 有 `overflow: hidden; text-overflow: ellipsis`，右側沒有）。
2. **長回答讓收合卡片很高**：「回答：」以 `pre-wrap` 全文換行，右邊還有「修改 / 重送 ▾」按鈕，所以 280px 時回答欄只剩 131px 寬，約 400 字的回答撐到 475px 高（截圖 `s2-dark-right-280-top.png`）。沒有溢出，符合「截斷或換行」；收合卡片是否要限制行數交塔台判斷。

### 截圖與結果（保留給塔台，未 commit）

目錄 `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\`（最後一次執行的檔案）：

- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\s1-u1-expanded.png`：U-1 展開
- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\s2-dark-right-280-top.png`：深色，280px，已送出卡片（U-1～U-3）＋未送出 U-4 相鄰
- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\s2-dark-right-280-actions.png`：深色，280px，🙋 區（A-1 卡片＋A-2 未送出）
- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\s2-dark-right-500-top.png`：深色，500px，⏸ 區
- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\s2-dark-right-500-actions.png`：深色，500px，🙋 區
- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\s3-dark-main-859.png`：停靠在工作區分頁（859px）
- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\snippet-P1-right-500.png`、`C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\snippet-P1-right-220.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\snippet-P2-left-400.png`、`C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\snippet-P2-left-220.png`
- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\snippet-P4-main-1139.png`、`C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\snippet-P4-window.png`（整個視窗）
- `C:\Users\Gower\AppData\Local\Temp\bat-t1105-shots\results.json`：所有量測數值（對比、像素比對、溢出、邊框、元件位置）

### 變更檔案

- 新增 `e2e/t1105-acceptance-pre1-b.spec.ts`（2 個 test：① 待辦卡片、② snippet 停靠）。執行方式：`BAT_E2E_EXECUTABLE="C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe" npx playwright test e2e/t1105-acceptance-pre1-b.spec.ts`（不設時跑 source build，要先 `npx vite build`）；只在 Windows 執行。
- `e2e/fixtures/` 沒有改（spec 只用 `launchIsolated` / `closeIsolated` / `testLogger` 與既有的 `fake-line-editor.mjs`）。產品程式（`src/`、`electron/`、`scripts/`、`build/`）沒有改。

### 驗證證據

- worktree 內 `npm ci` exit 0；受測的是安裝版，所以沒有跑 `npx vite build`。
- 在 HEAD `31e878f4` 上 `npx playwright test e2e/t1105-acceptance-pre1-b.spec.ts` → `2 passed (25.9s)`。commit 前同一份內容也跑過 2 次，都是 `2 passed`。
- 開發過程中失敗過 4 次，都是 spec 自己的問題，不是產品問題，修正後才有上面的結果：
  - snippet 在面板掛載後才建立，所以清單是空的；改成先建立再 reload。
  - 側欄 wrapper 的溢出算進了面板；改成分開回報。
  - 漸層用非 premultiplied 內插，背景算錯，對比數值偏低；改正後以像素比對確認。
  - 截圖前沒有捲回頂端。
- 期間沒有遇到 T1104 並行造成的失敗。

### Worktree 證據

- `CT_HOME`：`D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`
- `branch`：`ct/T1105`
- `base_sha`：`b0a9924103e76b9ae570adf2ee4a583c986c42ed`
- `validated_sha`：`31e878f4134440d9cf896a9880dfeb2383418536`
- `head_sha`：`31e878f4134440d9cf896a9880dfeb2383418536`
- `git -C "$CT_WORKTREE" status --porcelain`：空（Playwright 輸出 `e2e-results/` 已刪）

### Landing check

- 結論：PASS。
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。
- C-1：工單位於 `$CT_HOME/_ct-workorders/` 底下。
- C-3：`e2e/fixtures/` 存在；`e2e/t1105-…` 的上層 `e2e/` 存在。
- C-2：工單沒有 `branch` 欄位；目前分支 `ct/T1105`。
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`
- `CT_MODE`：`yolo`；`CT_INTERACTIVE`：`0`

### 遭遇問題

- 工單寫的寬度上限和產品不同：右側欄上限 500px（`MAX_SNIPPET_WIDTH`），沒辦法量「約 600px」，改量 500px 加上停靠在工作區分頁（859px）；左側欄上限 400px（`MAX_SIDEBAR_WIDTH`），寬的情況改用 400px。
- 淺色主題不存在，見〈結論〉。
- 這兩點都是範圍內的替代做法，不影響判定，沒有問塔台。

### 互動紀錄

- [22:36] 開工（yolo，`CT_INTERACTIVE=0`）。沒有向塔台提問。
