# Project Learnings — better-agent-terminal

> 塔台自動追加的觀察紀錄。帶 `candidate: global` 標記的項目,下次 /ct-evolve 時考慮晉升到 `~/.claude/control-tower-data/learnings/`

---

## L001 - 2026-04-10 — 不依賴訓練知識驗證產品技術底層

**觸發條件**：需求對齊階段出現「像某產品一樣」「類似 XX 的體驗」
**反面教訓**:T0001 執行前假設 VSCode Speech = 本地 Whisper。實測發現是 Azure Speech SDK。
**修正**:未來此類問題必須先派研究工單用 WebFetch 驗證
**候選晉升**：✅ candidate: global

---

## L002 - 2026-04-10 — 小社群 npm 套件必須先 PoC 再承諾

**觸發條件**：技術評估發現最佳匹配的 npm 套件 stars < 100 或標記 experimental
**規則**:
- stars < 50:**強制** PoC + 雙軌 plan(不可省略)
- stars 50-100:建議 PoC,雙軌 plan 列為 contingency
- stars > 100:依常規流程,但仍需驗證「核心宣稱功能」

**數據點**:whisper-node-addon 14 stars → T0002 PoC 發現 streaming 和 GPU 兩項核心宣稱都是假的
**候選晉升**:✅ candidate: global

---

## L003 - 2026-04-10 — 工單前置條件檔案路徑必須可驗證

**觸發條件**：塔台產生工單時在「前置條件」/「修改範圍」/「使用 util」列出具體檔案路徑
**問題**:
- T0001（2026-04-10）寫 `electron/electron.d.ts`,實際在 `src/types/electron.d.ts`
- T0149（2026-04-17）指示 Worker 用 `src/utils/execFileNoThrow.ts`，但該檔案**不存在於本專案**（塔台把 Claude Code 主 codebase 的 util 誤以為專案內建）
**修正**:
- 塔台寫工單引用具體檔案路徑 / util 名稱前，**先執行 Glob 或 Read 驗證存在**
- 若無法確認，改寫為「慣例位置可能位於 A/B/C」或「Worker 自行 grep 定位」
- T0149 案 Worker 採等價 pattern 合理化（專案既有 `execFile` + Promise wrapper），塔台事後認可 — 說明 Worker 判斷力可補塔台疏漏，但不應依賴
**候選晉升**：🌐 **candidate: global**（2026-04-17 T0149 證據升級 — 同一 pattern 跨 7 天再現，value proven）

---

## L004 - 2026-04-10 — 研究工單對 WebFetch 權限要有備援

**觸發條件**:RESEARCH 工單需要查 npm 套件資訊
**備援順序**:registry.npmjs.org → GitHub → jsdelivr → unpkg
**候選晉升**:Project 層

---

## L005 - 2026-04-10 — 【重要】研究工單的「功能宣稱」必須在 PoC 中實測

**觸發條件**:研究工單(如 T0001)在報告中引用第三方套件的「功能列表」或「支援情境」
**模式**:
- 研究工單可以做到:收集官方文件、比較 API 表面、評估許可證
- 研究工單**做不到**:驗證文件宣稱的功能是否真的可用
- **只有 PoC 工單能證明「宣稱 = 實際」**

**反面教訓**(T0002 實測發現):
T0001 §B 寫 whisper-node-addon「支援 PCM 串流 + GPU 自動偵測」— 兩條都是 sub-session 從 README 讀到後寫進報告,**未實測**。實測後:
- ❌ 串流 API 不存在
- ❌ prebuilt binary 沒有 GPU 編譯

**修正規則**:
1. 研究工單的「功能宣稱」區段必須加上 **「(未實測,需 PoC 驗證)」** 標記
2. 後續 PoC 工單必須把研究報告中的**每一個關鍵宣稱**列為驗證項目
3. 實測結果若與研究報告不符,必須更新原研究報告、記錄到學習紀錄、重新評估技術選型

**候選晉升**:✅ candidate: global

---

## L006 - 2026-04-10 — Whisper 多語模型的繁簡中問題

**觸發條件**:使用 Whisper 模型進行中文辨識
**問題**:
- whisper `language: 'zh'` 預設輸出**簡體中文**
- 沒有直接的 `zh-TW` 或 `zh-Hant` 參數
- 需要後處理 OpenCC(s2t)或 prompt engineering

**建議**:Phase 1 用 OpenCC(成熟、穩定、輕量),Phase 2 若品質不足再考慮 fine-tuned model
**候選晉升**:候選 global(繁中專案共通問題)

---

## L007 - 2026-04-11 — vite build 通過 ≠ 型別正確(tsc --noEmit 才是真實閘門)

**觸發條件**:專案用 vite / esbuild / swc / 其他不做型別檢查的建置工具時
**模式**:
- `vite build` / `esbuild` 跳過型別檢查以加速
- 導致 `.d.ts` 宣告與實際 runtime 物件嚴重落差時仍能 build 成功
- 直到有人跑 `tsc --noEmit` 才會暴露

**數據點**(T0003 揭露):
better-agent-terminal 跑 `npx tsc --noEmit` 會報 **256 個既有型別錯誤**,但 `vite build` 全部通過。

**規則**:
- 實作類工單的驗收條件應該**同時要求** `vite build` 和 `tsc --noEmit`
- 若既有技術債過多,至少要求「新增/修改的程式碼不產生新的 tsc 錯誤」(ratcheting)
- CI 應該跑兩個閘門

**候選晉升**:✅ candidate: global

---

## L008 - 2026-04-11 — 平行工單必須明確檔案所有權邊界

**觸發條件**:塔台派發可平行的工單(T0004 + T0005 同時執行)
**模式**:
- 平行工單若未明確檔案所有權,容易出現 merge conflict 或覆蓋
- 必須在工單**元資料後**立即加一個「平行工單警告 + 檔案所有權表」
- 表格分類:獨占 / 共享唯讀 / 禁止觸碰
- 明確指示「若需要跨越邊界,停下回報」

**驗證結果**:T0005 sub-session 完美遵守邊界,未觸碰任何 electron/、package.json、共享唯讀區
**套用時機**:所有平行派發的工單組合
**候選晉升**:Project 層(塔台工單產生規範)

---

## L011 - 2026-04-11 — `position: fixed` 在有 CSS `transform` 的祖先容器內會失效

**觸發條件**:
- UI 出現右鍵功能表 / tooltip / popover / modal 位置錯誤
- 特別是當位移量看起來像「某個 UI 元件的固定尺寸」時(sidebar 寬 / titlebar 高)

**CSS 規範**:
- `position: fixed` 的元素**預設**相對於 viewport 定位
- **例外**:當任一祖先元素有以下屬性時,會**創建新的 containing block**,`position: fixed` 改為相對於該祖先定位:
  - `transform: *`(不只 scale,任何 transform 都會觸發)
  - `filter: *`
  - `perspective: *`
  - `will-change: transform` / `will-change: filter` / `will-change: perspective`
  - `contain: layout` / `contain: paint` / `contain: strict`
- **結果**:使用者點擊位置計算出的 `clientX / clientY` 是相對於 viewport,但 `position: fixed` 卻相對於 transformed 祖先 → 偏移量剛好等於「viewport 到祖先原點的距離」

**數據點**(T0008 BUG-002):
- better-agent-terminal 的 `FileTree.tsx` / `GitHubPanel.tsx` / `Sidebar.tsx` 的 context menu 在 Windows 150% DPI 下偏移 x=+250, y=-50
- 250 ≈ sidebar 寬度,50 ≈ titlebar 高度
- 終端縮圖區(`TerminalThumbnail.tsx`)曾於 commit `dab2b82` 修過此問題,使用 React Portal 繞開
- 其他元件沒跟進同樣的 pattern,所以 bug 仍在

**正確解法**:**React Portal 到 document.body**
```typescript
import { createPortal } from 'react-dom';

// ❌ 錯誤:在父容器內 render
{contextMenu && (
  <div style={{ position: 'fixed', left: x, top: y }}>...</div>
)}

// ✅ 正確:portal 到 document.body
{contextMenu && createPortal(
  <div style={{ position: 'fixed', left: x, top: y }}>...</div>,
  document.body
)}
```

**注意事項**:
- Portal 改變 React tree 但**不**改變 DOM 事件冒泡(事件仍會冒泡到原 parent)
- `click-outside detection` 用 `document.addEventListener` + ref 仍然正常運作
- 可能需要注意 CSS inherit(portal 後的元素不繼承原 parent 的 CSS class / context)

**塔台除錯原則**:
- 遇到「位移量很工整」的 bug,先懷疑 CSS containing block 被 transform 改變
- 用 DevTools 的 Inspect → Computed → Layout 查看元素的 offsetParent 是不是 viewport

**套用時機**:
- Context menu / tooltip / popover / dropdown / modal 位置異常
- 任何使用 `position: fixed` 但結果不是相對於 viewport 的情境
- 發現元件在某些 UI 樹下正常、另一些樹下異常時

**候選晉升**:✅ candidate: global(CSS 行為是通用知識,所有前端專案都可能踩)

---

## L010 - 2026-04-11 — Native N-API addon 的 `undefined` 陷阱

**觸發條件**:使用 N-API binding 套件(whisper-node-addon、sharp、better-sqlite3 等)
**問題**:
- JavaScript 裡 `{ foo: undefined }` 和 `{}` 在純 JS 是等價的
- 但 N-API 會把 `undefined` 當成「傳入了一個無效值」,拋出 `"A string was expected"` 類型錯誤
- 必須用**條件建構物件**(`if (x) options.foo = x;`),**不能**用 `{ foo: x ?? undefined }`

**數據點**(T0004):
```javascript
// ❌ 錯誤 — whisper addon 會 throw
const options = { language: userLang ?? undefined };
whisper.transcribe(file, options);

// ✅ 正確 — 條件建構
const options = {};
if (userLang) options.language = userLang;
whisper.transcribe(file, options);  // auto-detect
```

**修正規則**:
- 呼叫 native addon 前,移除所有 `undefined` 值
- TypeScript 的 `Partial<T>` 和 `exactOptionalPropertyTypes` 可幫忙,但 runtime 還是要注意

**候選晉升**:✅ candidate: global(所有 Node.js native addon 開發通用)

---

## L009 - 2026-04-11 — GUI/硬體工單在 headless sub-session 無法 runtime 驗證

**觸發條件**:
- UI 工單(React/Vue/Svelte 元件、視窗佈局)
- 需要硬體(麥克風、相機、GPS、USB 裝置)的工單
- 需要使用者互動(點擊、拖曳、表單輸入)的工單

**模式**:
Sub-session 在 CLI 環境執行,無 GUI、無硬體存取。能做的驗證:
- ✅ `npx vite build` / `tsc --noEmit` / lint
- ✅ 程式碼審查(import、型別、路徑)
- ✅ 單元測試(若有)
- ✅ Mock 層級的邏輯驗證

**不能**做的驗證:
- ❌ 實際啟動 GUI
- ❌ 點擊按鈕、輸入文字
- ❌ 開麥克風、相機
- ❌ 真實使用者情境測試

**數據點**(T0005):
Sub-session 完成所有程式碼交付、build 通過、檔案所有權遵守,但 §3 7 個手動麥克風測試情境**全部**標記「待使用者驗證」。塔台接受 PARTIAL 狀態並聚合到 T0009 整合測試階段。

**塔台處理規則**:
1. 產生 GUI/硬體工單時,**預期會回報 PARTIAL**,不視為失敗
2. 工單驗收條件明確區分「程式碼層」和「runtime 層」,runtime 層標註「交由使用者或 T0009 驗證」
3. 所有延後的 runtime 驗證項目**必須記錄到 `_tower-state.md` 的待處理事項**,不可遺漏
4. T0009(或等效的整合測試工單)必須聚合所有延後的 runtime 驗證項目

**反面做法**(要避免):
- 把 PARTIAL 當失敗重派(sub-session 做不了就是做不了)
- 忘記把延後項目寫進 tower state(會導致整合測試階段漏測)
- 試圖讓 sub-session 「模擬」 runtime 測試(mock 太深失去意義)

**候選晉升**:✅ candidate: global(所有涉及 GUI/硬體的塔台工作流通用)

---

## L013 - 2026-04-11 — 「Evidence-first 原則」的過度套用:已知最佳方案時不需再分步診斷

**觸發條件**:BUG 調查中,塔台已擁有**行業知識等級**的根因線索(例如「這個 API 被 deprecated 且有已知 bug」),但仍選擇「分步驗證」路線做漸進式小改動。

**反模式**:BUG-004 處理中,塔台從 T0015 起就知道:
1. ScriptProcessorNode 2014 年被 W3C deprecated
2. Chromium 有已知 bug 報告
3. AudioWorklet 是官方推薦替代
但仍推薦方案 E(一行改 sink)+ 策略 Alpha(tick checkpoint 診斷),**把 AudioWorklet 當備援**。結果:
- T0016(方案 E)失敗,白花 35 分鐘
- T0017-α(tick 診斷)在已知最佳方案的情況下仍跑,白花 15-30 分鐘
- **本應 T0016 就直接上 AudioWorklet**

**為什麼會這樣**:塔台核心原則「evidence > assumption」被誤套用。**正確理解應該是**:
- evidence 不足時 → 先收集再行動
- evidence **已充分** → 直接行動
- 行業知識級別的證據 = 充分,不需再「在本專案 codebase 驗證」

**數據點**:
- BUG-004 從 T0015 DONE(根因假設 H1)到 T0017-α 派發,經過 T0016 失敗 + T0016-pre 的 V8/cppgc 反駁
- 浪費時間:~50-65 分鐘
- **關鍵誤判點**:在 T0016 選型時,若塔台直接問「ScriptProcessorNode 的業界現況是什麼?」就會走 AudioWorklet
- 使用者反饋(觸發此 learning):「那為什麼你沒推薦直接以新的技術改寫」

**套用時機**:
1. 每次面對 3 個以上修復方案候選時,**先問**:「有沒有方案是行業公認的最佳解?」
2. 若有,且成本 < 10 小時,**直接採用**
3. 不要用「分步驗證」當保險費,除非:
   - 根因真的不確定
   - 最佳方案成本極高(> 1 天工)
   - 修復方案會造成不可逆改動
4. **辨識信號**:當塔台自己在推薦時提到「但某某是 deprecated / has known bugs」這類**行業知識**,那就是應該直接採用新方案的訊號
5. Phase 1 進行中尤其適用 — 阻斷越久成本越高

**候選晉升**:✅ candidate: global(所有塔台決策都適用)

**實戰驗證**(2026-04-11 13:49):
- **首次實戰**:T0017-β AudioWorklet migration
- **原則套用**:使用者質疑後,塔台跳過 T0017-α runtime 測試,直接派 T0017-β 以行業最佳方案(AudioWorkletNode)治本
- **結果**:程式碼 **4 分鐘**完成(13:32 → 13:36),一次 runtime 驗證通過,BUG-004 崩潰徹底消失
- **成本對照**:若走原本的「漸進驗證」路線,T0017-α 測試 + 分析需 ~15-30 分鐘,再派 T0017-β → 總計 20-40 分鐘
- **實際節省**:~15-35 分鐘
- **品質驗證**:修復治本程度 100%(完全替換 deprecated API,無殘留)
- **關鍵學習**:L013 **不只是省時間**,更避免了「漸進驗證反而引入新技術債」的風險(tick counter 若保留會變成無用程式碼)
- **信心等級**:HIGH — 此學習已從「候選」升級為**經實戰驗證的可複用原則**

**第二次實戰驗證**(2026-04-11 14:00,連續命中):
- **實戰**:T0018 whisper native addon 動態 require 修復(BUG-005)
- **原則套用**:使用者回報「從未正常過 + 不記得 T0004 設定」,塔台未派診斷工單,直接依業界標準(Vite external `.node` + commonjs rollup plugin 知識)產出治本藍圖
- **結果**:Sub-session Phase A 探勘確認 Case 1 即命中,Phase B 4 分鐘完成(13:56 → 14:00),atomic commit `9003f29`,1 檔案 +8/-1 行
- **Runtime 驗證**:使用者實測,首次成功端到端語音轉寫(「語音 測試 測試 測試 測試」)
- **成本對照**:若走診斷 + 保守修復路線,預估 60-120 分鐘;實際 4 分鐘 + 使用者驗證時間
- **跨領域驗證**:第一次是 Audio API 底層(React/Web Audio),第二次是 build 系統設定(Vite/Rollup)。**完全不同的技術領域,同樣的 4 分鐘 + 一次命中**

**升級為 GOLDEN rule**(2026-04-11 14:0?):
- 條件滿足:連續兩次實戰命中 + 零失敗 + 跨兩個不同領域 + 節省時間數倍
- 新狀態:**GOLDEN** — 所有塔台決策必讀,優先級高於「evidence-first」原則
- 使用情境:當塔台在推薦方案時自己提到「這是業界標準」或「deprecated / has known bugs」這類**行業知識**,就是訊號,**直接採用**
- 反向約束:塔台若刻意迴避 L013(例如強推「讓我們先驗證」而忽略行業知識),使用者可直接以「L013」為關鍵字糾正

**第三次實戰驗證**(2026-04-11 15:47,連三命中):
- **實戰**:T0020 Vite packaged build worklet load 失敗(BUG-006)
- **原則套用**:Sub-session 在工單輸入上下文中即被提示「Vite 打包 `.ts` worklet 會被轉為 `data:video/mp2t` URL」(業界已知陷阱),直接採用 `public/` static asset 路徑解決,不繞遠路
- **結果**:Sub-session 一次到位,使用者**直接採用 sub-session 產出的 packaged build**(無後續修改、無重新打包)執行 runtime 驗證,一次通過
- **跨三個不同技術層領驗證**:
  1. T0017-β:Web Audio API / React 生命週期(Audio processing layer)
  2. T0018:Rollup build plugin / CommonJS externals(Bundler config layer)
  3. T0020:Vite asset pipeline / Electron resource loading(Build output layer)
- **效率升級**:T0017-β/T0018 是「塔台派 hotfix + 4 分鐘實作」,T0020 是「sub-session 直接掌握業界知識 + 一次到位 + 使用者零重打包」,意味著 L013 GOLDEN 已能在 sub-session 層級自主套用
- **品質**:0 rollback(三次)、0 重做(三次)、100% 治本(三次)
- **新論點**:當 L013 被文件化為 GOLDEN rule 並明確寫入工單上下文,sub-session 能「按圖索驥」使用業界最佳方案,不需塔台每次都親自壓陣。**L013 已成為跨 session 可傳承的塔台工程文化**。

---

## L012 - 2026-04-11 — VS Code tasks 能讓 Worker 做部分 runtime verification,但 GUI 互動仍需人

**觸發條件**:派發 runtime verification 工單時,誤以為「sub-session 跑不了 Electron → 全部延後給使用者」。

**模式**:專案 `.vscode/tasks.json` 有 `開發: 啟動 Dev Server (Runtime)` → `npm run dev-runtime` → `cross-env BAT_DEBUG=1 BAT_RUNTIME=1 vite`。Worker `run_in_background: true` 可以啟動 dev server,配合 `.vscode/scripts/kill-dev.ps1` 可精準清理。**能做檔案層驗證(log 產生、輪替、格式檢查),但無法點 UI 按鈕 / 執行 DevTools Console 指令**。

**數據點**:
- T0014 的 Part 1(基礎 log)+ Part 5(輪替)可自動化 → 約 30%
- T0014 的 Part 2-4 + Part 6-7 需 GUI 互動 → 70% 仍需人
- `dev-runtime` 多 `BAT_RUNTIME=1` 旗標,是為 runtime test 設計的
- `kill-dev.ps1` 精準殺 Vite+Electron,不誤殺

**套用時機**:
1. 派發含 runtime verification 的工單前,**先估算可自動化比例**:
   - >70% → 工單要求 Worker 用 `dev-runtime` task 全自動跑
   - 30-70% → 拆「Worker 自動 + 使用者 checklist」兩階段
   - <30% → 全部交使用者(T0014 就是這種)
2. Backlog:評估建立 CDP(Chrome DevTools Protocol)自動化層 → 可把比例提升到 ~90%,但需 1-2h 基礎設施投入
3. 對照 D013「Runtime Verification Deferral」之前的「全部延後」結論,這條是**部分翻案**:Worker 並非完全無能,只是 GUI 互動受限

**候選晉升**:✅ candidate: global(所有 Electron/GUI 專案通用)

---

## L014 - 2026-04-11 — 塔台 state 檔案構成原子 commit 群組

**觸發條件**：Session 結束前的 git 整理（如 T0019 類 consolidation 工單）。

**模式**：
`_tower-state.md` + `_learnings.md` + `_tower-config.yaml` 形成**一個語意連貫的原子 commit**，訊息格式：

```
chore(tower): update state after <milestone>

- Add <checkpoint description>
- Upgrade <learning number> to <status>
- <other tower-specific changes>
```

**為什麼**：這三個檔案都是塔台自己的記憶系統，commit 它們屬於「塔台營運」而非「功能開發」，用 `chore(tower)` scope 清楚分開，方便未來 git log 篩選「什麼時候 tower 做了什麼決策」。

**數據點**：T0019 Group 1 完全符合此模式，commit `d9345cf`：
```
chore(tower): update state after BUG-004/005 resolution
_ct-workorders/_learnings.md      (L013 升級為 GOLDEN)
_ct-workorders/_tower-state.md    (13:49 + 14:0? checkpoint)
_ct-workorders/_tower-config.yaml (新增 project-level config)
```

**套用時機**：
1. 每次 session 關閉前的 git 整理工單中，作為第一個 group 執行
2. 若 session 中途要做 checkpoint commit（避免遺失），也可單獨 commit 這三個檔案
3. 絕不和功能程式碼混進同一個 commit（會讓 `git log --grep="chore(tower)"` 查不乾淨）

**候選晉升**：🟡 candidate: global（1 次實戰，邏輯自洽，可套用任何啟用塔台的專案）

---

## L016 - 2026-04-11 — 塔台目錄 git 管理:「預設公開、明確保密」細化策略

**觸發條件**：新專案啟動塔台時，決定 `_ct-workorders/` 是否進 git repo。

**反模式 A**：`_ct-workorders/` 整個進 `.gitignore`
- 問題：L014 失效、跨機器同步失效、`chore(tower)` commit 要 `git add -f`

**反模式 B**：整個目錄直接進 repo，無任何過濾
- 問題：研究草稿 / 個人思考 / 敏感資料外洩風險

**推薦模式**：「預設公開、明確保密」細化規則
1. 塔台目錄整體進 repo（類別 1：工程日誌，對 open source 有價值）
2. 排除 `_ct-workorders/reports/`（類別 2：研究草稿）
3. 排除 `_ct-workorders/.private/`（類別 2：敏感內容專用）
4. 排除 `_ct-workorders/*.draft.md`（類別 2：草稿後綴）
5. 簡單 pre-commit hook WARN 檢查密碼 / API key / SSH key（不 block）

**為什麼**：
- 類別 1（`_tower-state`、`_learnings`、`T*.md`）是工程資產，對未來維護者和社群有價值
- 類別 2 有專門目錄/後綴/hook 保護
- L014 自然運作，不需 `-f` workaround
- 跨機器同步透過 git pull 自然接手

**套用時機**：
1. 每個新專案啟動塔台，第一個工單就建立細化的 `.gitignore`
2. 若發現專案已啟動塔台但 `.gitignore` 排除整個塔台目錄，立即開 prep 工單修正

**數據點**：
- 本專案 T0021 暴露 `.gitignore:21` 排除 `_ct-workorders/` 的陷阱
- T0022-prep 實作細化規則，解決 L014 衝突
- 跨機器 continuity 是 global 晉升機制的核心設計意圖

**候選晉升**：🔴 candidate: global（跨專案強烈推薦）

---

## L015 → 已晉升 Global (TG008) · 2026-04-11

**標題**:Electron 應用 dev 與 packaged build 的 runtime 行為分歧是頭號陷阱

**狀態**:🟢 已晉升 Global Layer 2
**Global 位置**:`~/.claude/control-tower-data/learnings/tech-gotchas.md` → **TG008**
**晉升時間**:2026-04-11 16:xx(*evolve 分流決策:使用者選 [A] Global)
**晉升依據**:本專案連續三個 bug(BUG-004 / BUG-005 / BUG-006)皆屬「dev 正常、packaged 壞掉」的結構性陷阱,且規則適用於所有 Electron + Vite/Rollup 專案,非個案

**本專案實戰案例**(保留供追溯):
| BUG | 現象 | 根因 | 修法 | 工單 |
|-----|------|------|------|------|
| BUG-004 | AudioContext 崩潰 | ScriptProcessorNode deprecated + Chromium bug | 改 AudioWorklet | T0017-β |
| BUG-005 | whisper addon `undefined` | `.node` 在 asar 內無法 require | Vite external + asar unpack | T0018 |
| BUG-006 | worklet `addModule` aborted | `.ts` → `data:video/mp2t` URL 無效 | 改 `public/*.js` static asset | T0020 |

**實戰效率紀錄**:
- 三次全部命中 L013 GOLDEN「業界最佳方案直接採用」模式
- 單次最快 4 分鐘、0 rollback、0 重打包
- 使用者對 T0020 甚至「直接拿 sub-session 產出的 packaged build」跑測試一次通過

**完整規則 / 對策 / 觸發條件**:見 TG008

---

## L017 - 2026-04-11 — pre-commit hook 關鍵字掃描的 false positive 策略

**觸發條件**：專案 pre-commit hook 對 commit 內容做關鍵字掃描（`password=`, `api_key`, `secret` 等），檔案中出現這類**歷史描述字串**或 **markdown 引述**時
**模式**：
- Hook 掃描到字串如 `password=test123`，無法區分「真實 credential」與「引述說明」
- 若 hook 設計為 **strict block**，會誤擋合法 commit，sub-session 陷入無法自行解決的困境
- 若 hook 設計為 **warn but not block**，sub-session 可繼續但需人工判讀
**數據點**：
- 2026-04-11 18:08 T0023 commit：pre-commit hook 對 `T0022-prep-closure-and-push.md:235` 的字串 `password=test123` 觸發 WARN
- 該字串出處：前次 session 記錄「曾用 password=test123 測試 hook 行為」的說明性引述
- Hook 實際設計：`[tower-hook][WARN] this hook does NOT block commit; please review manually`
- 結果：commit 成功產生（`dc76077`），push 通過
**套用時機**：
1. 設計 pre-commit hook 時，**預設採「警告但不阻擋」策略**，避免 false positive 形成 CI/CD 死鎖
2. Sub-session 遇到 hook WARN 時，在工單回報區的 **「Pre-commit hook 觸發結果」** 欄位固定記錄：
   - WARN 的完整輸出
   - 人工判讀結論（真 / 假陽性）
   - 判讀依據（為何判為假陽性）
3. 塔台審閱回報時，若連續 N 次同類 false positive，可評估升級 hook 邏輯（排除 markdown code fence、排除引述塊）
4. 本條目適用於所有會接觸 pre-commit hook 的專案 → 候選晉升 global
**候選晉升**：candidate: global（pre-commit hook false positive 是跨專案通用現象；本條目引用的具體字串 `password=test123` 是本專案歷史，但策略普適）
**相關條目**：L016（塔台目錄 git 治理細化策略，hook 屬於治理層）、GA006（self-containing workorder，Commit dc76077 同批驗證）
**狀態**：🟢（1 次實戰驗證：T0023 commit dc76077 成功通過 WARN）

---

## 記錄格式模板

```
## L<編號> - <日期> — <一句話標題>

**觸發條件**：何時會遇到這個模式
**模式**：觀察到的具體現象或反模式
**數據點**：具體的數字、檔案、案例
**套用時機**：未來什麼情況下應該想起這條學習
**候選晉升**：global / project / 無
```

---

## L018 — Playwright + Electron 測試與 single-instance lock

**首次記錄**：2026-04-11（T0022 Playwright E2E infra bootstrap）

**觸發條件**：使用 Playwright `electron.launch()` 啟動 Electron app 做 E2E 測試時

**現象**：`electron.launch: Target page, context or browser has been closed` 錯誤，測試一開始就 fail

**根因**：專案 main 程式有 `app.requestSingleInstanceLock()`，Playwright 啟動的測試實例被現有實例踢掉

**解法**：啟動參數加入 `--runtime=<unique-id>` 隔離 userData 與 lock：
```ts
const app = await electron.launch({
  args: ['.', `--runtime=e2e-smoke-${Date.now()}`],
});
```

**通用性評估**：**跨專案通用**。所有使用 `requestSingleInstanceLock()` 的 Electron 專案，在導入 Playwright E2E 測試時都會遇到同樣問題。

**候選晉升**：**candidate: global**（下次其他專案導入 Playwright + Electron 時驗證，第 2 次成功可升 GA007）

**相關工單**：T0022-playwright-e2e-infra-bootstrap（首次實戰）

**發現者**：sub-session（T0022 執行時自行依 L013 GOLDEN 原則選此解法）


## L019 — Investigation 假設集必須包含「第三方 lib 內部」選項

**首次記錄**：2026-04-11（T0027 BAT 右鍵互動 Part A investigation）

**觸發條件**：塔台對「某個行為差異」提出多個假設並派發 investigation 工單驗證時

**反模式**：塔台假設集建立在「本家程式碼有主動邏輯」的前提上，全部候選都在自家 `src/` 範圍內，忽略第三方 lib 可能才是真正決策點。

**具體案例**：
- 使用者觀察到 BAT 裡 Copilot CLI 右鍵直接 paste / Claude Code CLI 不會
- 塔台提出 4 個假設（H1 alt buffer / H2 mouse tracking / H3 bracketed paste / H4 React component state）
- **4 個假設全部指向 BAT 本家程式碼的主動邏輯**
- T0027 grep 結果：`src/` 全部 no match，實際決策點在 `node_modules/@xterm/xterm/src/common/*`

**根因偏見名稱**：**Self-code-centric bias**（自家 code 中心偏見）

**解法 / 原則**：
1. Investigation 工單的假設集**必須明確包含一條「第三方 lib 內部才是決策點」**
2. Grep 策略先 `src/`，若無匹配則主動擴展到 `node_modules/<核心 lib>/`
3. 假設驗證結論要能接受「全部不成立」並自動 pivot 到新的假設方向（如 T0027 sub-session 正確做的）

**通用性評估**：**跨專案通用**。所有依賴第三方核心 lib（xterm.js / monaco / React / Vue 等）的專案都會遇到。

**候選晉升**：**candidate: global**（下次類似 investigation 情境驗證後可升為 GA007 或 meta-learning）

**相關工單**：T0027-bat-rightclick-investigation-part-a

**發現者**：使用者（dogfood 觀察提出研究問題）+ Sub-session（執行時自然 pivot 到 xterm 內部）+ 塔台（事後檢討自己的假設集偏見）


## L020 — Sub-session 語氣邊界：執行者 vs 規劃者

**首次記錄**：2026-04-11（T0027 回報被使用者點出「越權」現象）

**觸發條件**：任何工單執行後，sub-session 產出回報或 commit message 時

**反模式**：Sub-session 使用**塔台視角的敘事語氣**，例如：
- 「接下來我會收尾更新工單回報區與 _tower-state.md」（未來式 + 主觀宣告 + 塔台私域檔案）
- 「我決定採用方案 A」（「決定」是塔台的動詞）
- 「下一步建議派發 Txxxx」（規劃是塔台職責）

**正解 / 語氣規範**：
- ✅ **過去式 + 客觀描述**：「Step 8 已執行：_tower-state.md checkpoint 已追加」
- ✅ **事實回報**：「Commit 1 建立於 HH:MM，hash: xxxxxxx」
- ✅ **遇阻 STOP**：「Step 5 驗證失敗，grep 無匹配結果，STOP 回報」
- ❌ 不用「接下來我會」、「我決定」、「我建議下一步」等塔台語氣
- ❌ 不在回報中宣告未來行動（未來行動是塔台決策）

**核心原則**：
```
Sub-session = 執行者（Executor），不是規劃者（Planner）
規劃 / 敘事 / 下一步的宣告是塔台的專屬語氣
Sub-session 只做：驗證 → 執行 → 回報事實
```

**工單模板改進**：未來工單的「Sub-session 執行指示」段應明確加入一句：
> 回報時使用過去式客觀描述（「已執行 / 已完成 / 遭遇問題」），避免塔台敘事語氣（「接下來我會 / 我決定 / 下一步建議」）。

**通用性評估**：**跨專案通用**。所有使用 control-tower 架構的專案都該有此邊界。

**候選晉升**：**candidate: global**

**相關工單**：T0027（首次觀察到的實例）

**發現者**：使用者觀察 sub-session 回報語氣問題


## L021 — Tower state 維護職責分界（**結構性 meta**）

**首次記錄**：2026-04-11（使用者觀察 Worker 為何會知道 `_tower-state.md` 存在）

**觸發條件**：工單需要更新塔台私域檔案（`_tower-state.md` / `_learnings.md` / `_tower-config.yaml` / 其他 `_ct-workorders/_*.md`）

**反模式（塔台 structural bug）**：
塔台為了 atomic commit 便利性，在工單「Sub-session 執行指示」中給 Worker 模板，讓 Worker 填寫塔台私域檔案的內容。

**具體案例**（本 session 連續 4 張工單都犯）：
- T0022：Worker 被要求更新 `_tower-state.md` 和 `_learnings.md`（T0024 尾巴連動）
- T0025：Worker 寫入 L018 到 `_learnings.md` + checkpoint 到 `_tower-state.md`
- T0026：Worker 寫入 UX-001 checkpoint 到 `_tower-state.md`
- T0027：Worker 依模板填寫 checkpoint（含 H1/H2/H3/H4 結論、NEXT SESSION TODO 等**塔台決策內容**）

**為什麼這是錯的**：
1. `_tower-state.md` = 塔台**私人記憶 + 決策日誌**，內容是塔台的視角和措辭
2. `_learnings.md` = 塔台**學習記錄**，何時升級、如何分類是塔台決定
3. Worker 在填寫這些內容時，實際上是**替塔台做決策**
4. 這違反「Worker 是執行者，塔台是規劃者」的角色分界
5. 也是 L020（sub-session 語氣）的**結構根源** — Worker 會寫塔台語氣，是因為被要求寫塔台內容

**正解架構**：

```
Tower Session 會寫：
  ├ _tower-state.md     ← 塔台決策 / checkpoint / 記憶
  ├ _learnings.md       ← 塔台學習記錄
  ├ _tower-config.yaml
  └ 工單 .md（新增 / 修訂，不含回報區）

Sub-session 會寫：
  ├ 產品程式碼
  ├ 產品 reports / docs
  └ 工單 .md 的回報區

Sub-session 絕對不碰：
  └ _ct-workorders/_*.md（所有塔台私域 meta 檔）
```

**Commit 策略（Option A — 推薦）**：
1. Worker 完成工單 → 只 commit 產品程式碼 + 工單回報區
2. Worker 呼叫 `/ct-done` 回報塔台
3. **塔台在 tower session 內直接 Edit 塔台私域檔案**
4. 此時 working tree 有塔台寫的 M 檔
5. 塔台派下一張工單，**前置條件明確列出**：
   > 恰好 N 個 M：`_ct-workorders/_tower-state.md`、`_ct-workorders/_learnings.md`（塔台記憶更新，**請勿修改內容**，只需原樣 stage 到 Commit N）
6. Worker 在 Commit N 中**原樣 stage** 這些 M，不改內容

**工單模板改進**：
1. 刪除所有「Step X 塔台 meta 更新」段落（含模板）
2. 在「前置條件」中明確列出「預期的塔台 meta M 檔案清單」
3. 在「執行步驟」中明確說明 Worker 的責任：「原樣 stage `_ct-workorders/_*.md` 的 M，不修改內容」
4. 在「不動範圍」中加上：「不新增內容到 `_ct-workorders/_*.md`；塔台 meta 檔由塔台負責」

**核心原則**：
```
Worker 的筆寫產品，塔台的筆寫塔台記憶
Worker 不該「知道」 _tower-state.md 的內容結構，
更不該「決定」要寫什麼進去
```

**通用性評估**：**跨專案通用 + 結構性**。所有使用 control-tower 架構的專案都該遵守此分界。

**候選晉升**：**candidate: global**（應該直接升為 GA007 或 core protocol；為保守起見先記為 Project 層 candidate，等其他專案驗證後升級）

**相關工單**：T0022 / T0025 / T0026 / T0027（全部 4 張都違反此分界，history 已 committed，作為歷史教訓保留）

**發現者**：使用者（觀察到「Worker 怎麼會知道 `_tower-state.md` 存在」這個結構性問題，直接點出塔台的 protocol 盲區）

**塔台檢討**：
- 塔台在本 session 連續 4 張工單違反此分界，根源是**追求 atomic commit 便利性**而犧牲角色分界
- 這是**塔台設計錯誤**，不是 Worker 執行錯誤
- 從 T0028 開始套用新架構，L021 作為結構性更正的起點

**L021 首次完整測試結果（2026-04-11 21:01 T0028）**：
- ✅ Worker 未寫入 `_tower-state.md`（Commit 2 不含此檔）
- ✅ `_learnings.md` 原樣 stage L019/L020/L021，無新增內容
- ✅ Worker 回報語氣過去式客觀（L020 遵守）
- ✅ Commit 2 恰好 2 檔（T0028.md + _learnings.md）
- **結論**：L021 新架構於 T0028 驗證成功，可繼續沿用

**L021 隱藏約束發現（2026-04-11 對話中）**：
塔台對 tower 私域檔案的 Edit **只能發生在「工單間隔窗口」**，不能在工單執行期間寫，否則會與 Worker 的 diff 驗證產生 race condition。此為 L021 架構特徵，非 bug；命名為 **Tower Edit Synchronization Window**。


## L022 — Computational Feedback Sensor 作為 CT/BAT 下一階段架構方向

**首次記錄**：2026-04-11（使用者分享 Harness Engineering Birgitta Böckeler 的 Feedback Sensor 概念 + Claude Code v2.1.100+ 新 feature）

**來源**：使用者 dogfood 期間分享的外部技術文章摘要

**核心概念**：
Feedback Sensor — 系統自動偵測狀態變化、收集相關 context、餵給 agent 完成後續動作的機制。分為兩種類型：
- **Computational**：程式化、確定性、**不消耗 LLM tokens**（grep / 檔案監聽 / git hook / regex pattern match）
- **Inferential**：LLM 推理、主觀判斷（每次都消耗 context 和 tokens，可能幻覺）

**對 CT 的架構啟發**：

CT 已經具備的 computational sensors（驗證現有方向正確）：
- `*sync` 指令（grep 工單比對狀態）
- 工單元資料解析（`狀態` / `開始時間` / `完成時間` 欄位）
- Git status 前置條件驗證
- Pre-commit hook 關鍵字掃描
- Tower config 三層載入（session / project / global）

CT 缺少的 computational sensors（演化方向）：
1. **Workorder 狀態主動監聽**（FS watch `_ct-workorders/T*.md`，自動通知塔台）
2. **Drift auto-detection**（Git post-commit hook 偵測元資料 vs 回報區不一致）
3. **Stale heartbeat 偵測**（工單執行期間 heartbeat 檔，塔台啟動時檢查 stale）
4. **跨 session 塔台協調**（檔案鎖 + 活動 timestamp，computational 解衝突）
5. **L021 同步窗口偵測**（避免 tower edit 與 worker 執行撞期，對應 Tower Edit Synchronization Window 約束）

**CT Inbox 架構草案**：

```
~/.claude/control-tower-data/
├── ct-inbox/                       ← Computational sensor 輸出
│   ├── {project-hash}/
│   │   ├── workorder-done.jsonl
│   │   ├── drift-alerts.jsonl
│   │   ├── heartbeat/
│   │   └── last-sync.timestamp
│   └── global-alerts.jsonl
└── learnings/
```

塔台啟動 Step 0 流程更新提案：
1. 環境偵測（既有）
2. 讀 `_tower-state.md`（既有）
3. 🆕 讀 `ct-inbox`（新增，computational input）
4. 合併呈現「使用者不在時發生了什麼」摘要

**這不違反塔台 protocol**：
- Inbox 是程式寫入，不是 LLM 推理
- 塔台讀取並呈現，不直接執行（人仍是決策者）
- 所有操作仍透過工單派發（保留現有執行層）

**對 BAT 的架構啟發**：

BAT 目前的 backlog 研究（`_ct-workorders/reports/bat-agent-orchestration-research.md`）本質上就是跨 agent 的 Computational Feedback Sensor 平台。新聞驗證了這個方向的正確性。

可新增的 BAT-level computational sensors：
1. Per-tab output 掃描器（regex error pattern，不用 LLM）
2. 跨 tab context 橋接（Tab A 的 error 自動餵給 Tab B 的 Claude Code）
3. Test failure auto-ingest（npm test 失敗 → 自動彈出「開新 session 修嗎？」）
4. Build watch relay（tsc --watch 錯誤自動寫 shared context）

**戰略意義**：

```
傳統 agent 互動: 使用者 → 貼 log → agent 推理 → 回答
                         ↑ 高 context,高成本,可能漏細節

Feedback Sensor: 系統 → 偵測 → 結構化 input → agent 聚焦推理 → 精準回答
                          ↑ 便宜,可靠,零幻覺
```

這對應塔台既有原則「不直接讀 log / 源碼」— computational sensor 是這個原則的**演化實作**：不是放棄讀取，而是把讀取從 inferential 移到 computational 層。

**具體的下一步候選**（等使用者 review 後決定）：
- [選項 1] 寫 ADR 文件深度評估，不立即實作
- [選項 2] 派 Research 工單做 spike PoC（CT inbox + 1-2 個 sensor）
- [選項 3] 跟 BAT agent orchestration research 整合，統一規劃
- [選項 4] 暫時留為 backlog seed，等 Phase 1 完全收官後再啟動

**通用性評估**：**跨專案通用 + 戰略級**。不只影響本專案，影響整個 control-tower plugin 的設計演化。

**候選晉升**：**candidate: global + strategic**（建議作為 control-tower v3.7 的設計方向討論點）

**相關文件**：
- `_ct-workorders/reports/bat-agent-orchestration-research.md`（既有 BAT 研究）
- 未來可能的 ADR：`reports/ADR-CT-computational-feedback-sensor.md`

**發現者**：使用者（分享外部新聞）+ 塔台（映射到 CT/BAT 既有架構 + 發現 L021 同步窗口約束）

---

## L023 — UI 工單驗收能力落差 + dogfood gate 協議

**類型**：Tower protocol meta-learning（候選 global）
**發現時間**：2026-04-11 23:00（T0029/T0030 連鎖 debugging 過程中使用者自省）

### 模式

UI 類工單（`feat(ui)` / `fix(ui)` / `chore(ui)`）的**驗收標準**（視覺正確性、layout 完整性、互動可用）**高於**目前 Worker 執行環境的**執行能力**（編譯成功、型別過、lint 過）。兩者之間存在結構性錯配。

### 反模式（實際發生的失誤鏈）

1. Worker 執行 UI 工單 → 編譯成功 → 自填 DONE
2. 塔台接受 DONE → 派下一張
3. 多張 UI 工單連續 zero-rollback 收尾
4. **某一張實際有 regression，但因為無視覺閘門而混入 main**
5. N 張 commit 後使用者才透過 dogfood 發現
6. **凶手定位變得困難**（T0029/T0030 故事：花了整晚排除 T0028、T0026 才真正找到）

### 根因

- 工具能力 vs 驗收標準的**結構性錯配**（Worker 看不到 GUI，但 UI 工單的驗收依賴 GUI）
- 塔台缺少**類型敏感**的收尾閘門（所有類型工單一視同仁）
- L013「zero-rollback GOLDEN」慣性放大了樂觀偏誤（連續成功後放鬆警覺）

### 修法：UI Dogfood Gate 協議

對於 type 為 `feat(ui)` / `fix(ui)` / `chore(ui)` / 任何會影響視覺的工單，強制：

```
1. Worker 完成 build + npm run dev 啟動
2. Worker **不可自填 PASS**，驗證區只能填 UNKNOWN - awaits user visual gate
3. Worker 停工，工單 status 改為 AWAITING_USER_GATE
4. 塔台收到 AWAITING_USER_GATE 後主動拋出 micro-task 給使用者：
   "請開 BAT 主視窗，檢查下列觀察點：[具體清單]
    回：視覺 OK / 視覺異常：___"
5. 使用者回「OK」→ 工單正式 DONE
6. 使用者回「異常」→ 立刻在同一 session 派修正工單，維持熱度
```

### 強化版（T0022 E2E infra 成熟後）

等 Playwright E2E 基礎建設完整後，加入自動化 baseline screenshot diff：
- 每張 UI 工單派發前，Worker 先跑 baseline screenshot capture
- 工單執行後再 capture
- 兩者 diff 超過閾值（e.g. >2% 像素差）即標 FAIL
- 和人工 dogfood gate **並行**，不替代

### 候選晉升

**candidate: global**——所有使用塔台、任何有 UI 元素的專案都適用。

### 關聯

- **L013** zero-rollback 慣性偏誤
- **L019** 假設集遺漏
- **L022** computational feedback sensor（E2E diff 是 sensor 的一種）
- **L024** baseline control
- **L025** differential observation

### 發現者

使用者（自省「沒在每張工單實測」）→ 塔台（分攤責任到系統性層級，不讓使用者扛）

---

## L024 — Hypothesis verification requires controlled baseline

**類型**：Debug methodology meta-learning（候選 global）
**發現時間**：2026-04-11 22:55（T0030 HMR 幻影事件）

### 模式

Revert / hypothesis test 前必須確保**環境乾淨**。汙染的 baseline 會讓 evidence 不可信，差點造成誤判。

### 反模式（差點發生的失誤）

T0030 的完整時間線：

1. Worker 啟動 T0030 → `git revert fd3e7af` → 建立 commit `92ba15f` → `npm run dev`
2. **但使用者的另一個 dev server 未終止**，兩個 dev server 同時跑
3. Worker 的 dev server 啟動但隨後因處理程序錯誤結束，狀況不明
4. 使用者手動查看 → 初次觀察**padding 仍在**（幾乎讓塔台誤判「假設推翻，T0026 不是凶手」）
5. 使用者發現舊 dev server 還在跑 → 終止 → 重啟乾淨 dev server → **padding 消失**
6. 實際的假設是對的，但**差點被 HMR 幻影誤導**

### 塔台的警覺（成功攔截）

當使用者回報「重啟 dev server 後 padding 回復正常」時，塔台立刻識別出這是**有混淆因子的結論**，建議做 disambiguation test（把 revert 撤回看 padding 是否再現）。使用者確認已實測 → 才安心進入 Phase A。

### 修法：假設測試前的 baseline checklist

實驗前必須確認：

1. ✅ 所有**舊 dev server / watch process** 已終止（`ps` / `Get-Process` / `netstat -ano`）
2. ✅ Browser / Electron 確實**重新載入新 bundle**（不是用 cached）
3. ✅ **Working tree 乾淨**（無 uncommitted 變更干擾）
4. ✅ **Module cache / HMR 狀態**清空（必要時 `rm -rf node_modules/.vite` / `.cache`）
5. ✅ 記錄 **baseline 狀態 snapshot**（screenshot 或 state dump），實驗後對照

### 候選晉升

**candidate: global**——適用於任何 JS/TS + HMR 工具鏈（Vite / Webpack / Turbopack / Next / etc）的 debug 工作。

### 關聯

- **L019** 假設集遺漏（這是假設**驗證**的配套學習）
- **L023** UI dogfood gate
- **L025** differential observation

### 發現者

塔台（警覺 confounding factor，提議 disambiguation test）+ 使用者（手動清理 baseline、實測確認）

---

## L025 — Differential observation as debug tool

**類型**：Debug methodology meta-learning（候選 global）
**發現時間**：2026-04-11 22:40 – 23:00（BUG-008 + BUG-010 debug 過程）

### 模式

面對**難以復現**或**無明顯入口**的 bug 時，尋找「行為正常」vs「行為異常」的同類實例，**關鍵差異點**就是根因候選。

### 真實案例

**案例 1：BUG-008 ghost**
- **行為異常**：Claude Code CLI 在 BAT 終端有 overlay ghost
- **行為正常**：Copilot CLI 在 BAT 終端無 ghost
- **差異**：Claude Code 用 Ink TUI 會啟用 alt screen buffer；Copilot 直接線性輸出用 normal buffer
- **結論**：指向 BAT event handler 對 alt buffer 事件的訂閱缺失（H1-refined）
- **剪枝效果**：從「所有 overlay / Portal / focus bug」縮小到「alt buffer event pipeline」

**案例 2：BUG-010 input freeze**
- **行為異常**：BAT 中 Claude Code CLI streaming 時 ESC / 鍵盤完全 freeze
- **行為正常**：Windows Terminal 中 Claude Code CLI streaming 時 ESC 可中斷
- **差異**：BAT 有自家的 xterm.js 包裝層 + event dispatcher；Windows Terminal 是原生實作
- **結論**：問題不在 Claude Code、不在 xterm.js、不在 Electron 本身，**定位在 BAT integration layer**
- **剪枝效果**：從「xterm.js 內部、JS 單執行緒、Electron IPC、Claude Code 輸出特性」四大方向，縮小到「BAT 的 event dispatcher 實作」

### 為什麼差分觀察有效

- **剪枝假設空間**：把「有可能是什麼」限制在「A 有 B 無」的差異點
- **可重現**：差異點本身是可控實驗，不依賴模糊的「有時候會發生」
- **低成本**：觀察即實驗，不需要搭建環境

### 最佳使用場景

- 神祕 bug（「it just broke」「有時候會」）
- 跨平台 / 跨版本不一致
- 觀察到但難以歸因的 regression
- 新工具整合後某個組合才壞

### 反模式（不要這樣用）

- **盲目比對所有差異**：差分要鎖定**和現象相關的層級**（例如 UI bug 比對 render pipeline，而不是 package.json）
- **假設差異即根因**：差分給的是**候選**，仍需要 positive evidence 確認（e.g., 實際讀 alt buffer event subscription 程式碼）

### 候選晉升

**candidate: global**——適用於任何 debug 場景。

### 關聯

- **L019** 假設集遺漏（差分觀察是「擴充假設集」的具體方法）
- **L022** computational sensor（差分觀察結果可變成 sensor data）
- **L023** UI dogfood gate（UI 差分是 dogfood 自然會觸發的觀察）

### 發現者

使用者（提供「Claude 有 / Copilot 無」+「BAT 有 / 標準終端無」兩組差分）+ 塔台（識別模式、升級為通用 debug 方法）

---

## L026 — BAT Alt Buffer Event Family Hypothesis (Project-Specific Tech Gotcha)

**類型**：Project-specific tech gotcha（**不晉升 global**，但背後的「自訂終端包裝層需處理 alt buffer」pattern 未來若累積更多證據可抽象化）
**發現時間**：2026-04-11 22:40 – 23:00

### 現象家族

BAT 在 **alt screen buffer**（`\e[?1049h`）情境下，**多個 event pipeline 同時失靈**：

| Bug | 症狀 | 推測 event pipeline |
|-----|------|---------------------|
| **BUG-008** | Overlay 定位不更新，scroll 後 ghost | Scroll / viewport change event 訂閱缺 alt buffer 路徑 |
| **BUG-010** | ESC / 鍵盤輸入在 streaming 期間無法送達 PTY | Keyboard event routing 或 PTY write 在 alt buffer 情境下有 race / block |

### 假設（H1-refined，待 T0032 驗證）

**BAT 的 xterm.js 包裝層 event subscription 只訂閱 normal buffer 的事件來源**，在 Claude Code CLI（Ink TUI → alt buffer）運作期間：

- xterm.js 的 canvas render 正常更新（使用者看得到文字在動）
- **但 BAT 的 React overlay / keyboard handler 從來沒被觸發**（因為 event source 錯了）
- 結果：overlay 停在最初座標（ghost）、鍵盤事件進不了 PTY（freeze）

### 支持證據（smoking gun 級）

1. Claude Code CLI 是 Ink-based TUI，**Ink 預設使用 alt screen buffer**
2. Copilot CLI **不使用 alt buffer**（線性輸出），無相關 bug
3. **Windows Terminal 中** Claude Code CLI streaming 時 ESC 可中斷，**BAT 中不能**
4. BAT 中 Claude Code CLI「**有滿滿內容但無 scrollbar，wheel 可捲**」——alt buffer 經典特徵（alt buffer scrollback=0，但 xterm.js 把 wheel 轉給 alt buffer 內部）

### 待驗證實驗（T0032 scope）

1. **實驗 1**：在 BAT 中開 `vim` / `less` / `htop`（都使用 alt buffer），測試：
   - 是否都有 overlay ghost（驗證 BUG-008 家族）
   - 是否都會 freeze 鍵盤（驗證 BUG-010 家族）
2. **實驗 2**：Chrome DevTools Performance 錄製 Claude Code streaming session，看 main thread long task
3. **實驗 3**：抓 Claude Code vs Copilot 的 raw ANSI stream，確認 `\e[?1049h` 的出現
4. **實驗 4**：讀 BAT 源碼：
   - scroll event subscription
   - keyboard event routing
   - PTY IPC read/write channel 設計
   - `terminal.buffer.active.type` 使用情況

### 治本方向候選（若假設確認）

| 方向 | 成本 | 覆蓋範圍 |
|------|------|---------|
| BAT event subscription 改為 buffer-agnostic（同時監聽 main + alt）| 中 | BUG-008 + BUG-010 |
| 訂閱 xterm.js 的 `onBuffer` / `onRender` 事件（buffer 切換即觸發）| 中 | 主要解 BUG-008 |
| PTY IPC 改為 read/write 獨立 channel（避免 backpressure）| 高 | 主要解 BUG-010 |
| 把 xterm.js parser 移到 WebWorker | 高 | 全部（結構性治本）|

**最佳路徑**：T0032 先驗證 H1，再根據 root cause 決定治法。**不要一次上最貴的修法**。

### 為什麼標 project-specific

- 假設和驗證實驗都**緊扣 BAT 的源碼結構**
- 其他使用 xterm.js 的 Electron 終端（VS Code、Hyper）都沒有這些 bug → 不是 xterm.js 本身問題
- 具體修法和 BAT 的 IPC 設計緊密耦合
- **但**「自訂終端包裝層必須處理 alt buffer 事件」的**pattern** 是通用的，未來若在其他專案看到類似家族，可抽象為 global tech gotcha

### 關聯

- **L019** 假設集遺漏（T0028 把 ghost 歸因於 scroll event 而非 alt buffer）
- **L025** differential observation（本假設的主要證據來源）
- **L022** computational sensor（T0032 的實驗產出可能變成 sensor data）
- **BUG-008 + BUG-010** 本身
- **T0028** 失敗的 Pattern C 修法

### 發現者

塔台（H1-refined 假設建構）+ 使用者（提供三組差分證據 + alt buffer smoking gun 觀察）

## L027 - 2026-04-12 — 先修 Debug 工具再做根因調查

### 模式
當 debug 輔助工具（如 Redraw 按鈕）本身有缺陷時，先修好工具再進行根因調查。

### 規則
- **觸發**：調查類工單的測試/驗證工具本身不可用
- **做法**：拆為兩張工單，先修工具（T0040），再做調查（T0041）
- **效益**：調查過程中可即時驗證假設（如用 Redraw 區分「渲染問題」vs「buffer 問題」）

### 數據點
- T0040（Redraw 修復，8 min）→ T0041（BUG-012 調查，73 min）
- T0041 調查中多次使用 Redraw 按鈕驗證：resize 清除殘影 = buffer 問題而非 renderer 問題
- 若沒有 T0040，T0041 需要更長時間才能排除 renderer 假設

### 適用範圍
- Terminal emulator 開發（Redraw / fit / resize 工具）
- 任何有「診斷工具」的 debug 場景

### 狀態
🟡（1 次驗證，terminal 特定）

## L028 - 2026-04-12 — 跨版本驗證強化 Upstream Issue 說服力

### 模式
提交 upstream issue 前，先在多個版本/配置下重現問題，排除「升級可解」的反駁。

### 規則
- **觸發**：準備向上游提交 bug report
- **做法**：在獨立分支升級相關依賴到最新版，重現問題，將對比結果納入 issue
- **效益**：issue 附帶「v5 + v6 + DOM + canvas 四組合皆重現」→ 直接排除版本/renderer 因素

### 數據點
- T0043：xterm v5.5.0 → v6.0.0 升級，BUG-012 殘影行為完全相同
- T0042 issue（anthropics/claude-code#46898）因此包含 Cross-version verification 段落
- 分支策略：`T0043-xterm-v6-test` 保留不 merge，升級本身也有獨立價值

### 適用範圍
- 向開源專案提交 issue
- 依賴版本敏感的 bug 調查

### 狀態
🟡（1 次驗證）

## L029 - 2026-04-12 — _local-rules.md 啟動時未被自動讀取

### 問題
Control Tower skill 的「三層載入合併邏輯」架構描述中提到 Layer 3 應載入 `_local-rules.md`，但「Step 0: 環境偵測」的 11 項檢查清單中**沒有明確的讀取步驟**。導致新 session 啟動時可能跳過 `_local-rules.md`，不遵循專案附加規則。

### 根因
架構描述 ≠ 執行清單。skill 定義中 Layer 3 載入是描述性文字，不是環境偵測的強制步驟。AI 啟動時按 Step 0 清單逐項執行，但清單上沒有「讀取 _local-rules.md」這一項。

### 本專案暫時解法
在專案 CLAUDE.md 加入強制提醒，確保每次對話都載入此規則。

### 建議回報 Control Tower skill 專案
- **議題**：Step 0 環境偵測應新增一項：偵測並讀取 `_local-rules.md`（若存在）
- **建議位置**：放在 #3（塔台狀態）之後、#4（ECC 學習）之前
- **偵測邏輯**：`test -f _ct-workorders/_local-rules.md` → 若存在則完整讀取並套用
- **面板顯示**：新增一行 `Local Rules  ✅ 已載入 / 📋 無`
- **嚴重度**：中高 — 不讀取會導致專案自訂規則（單據類型、索引同步、歸檔策略）全部失效

### 標記
🔴 **UPSTREAM-FEEDBACK**: 需回報 BMad-Control-Tower skill 專案
📋 **狀態**：待回報

### 適用範圍
- 所有使用 `_local-rules.md` 的 Control Tower 專案

### 狀態
🟢（已驗證：本 session 確實遺漏，加入 CLAUDE.md 後可防止）

---

## L030 - 2026-04-17 — 連環 bug 的 log 時間序毫秒級定位法

**觸發條件**：一次實作 / PR 後出現多個症狀，疑似 regression、edge case、race condition 交織
**模式**：
1. 優先讀 log，尋找 **毫秒級時間序**（不只秒級）
2. 把事件按時間排列，觀察因果先後
3. 若兩事件間隔 <100ms → 可能是 race / watchdog 誤觸發（不是正常 sequential flow）
4. 分辨：同一根因 vs 新 bug 的判據 = log 證據鏈是否連貫

**本 session 數據（2026-04-17）**：T0144 一次實作引爆 3 隻 bug，每層都靠 log 時間序秒殺根因：
- **BUG-033**（Tray bypass Dialog）：對比 Tray click log 與 before-quit trigger log，5 分鐘定位 `isAppQuitting=true` 被手動設
- **BUG-034**（reconnect early-return）：log `saved profile` → `terminal server stopped` 間隔 1ms（遠低於 SIGTERM → exit 的必要延遲），鐵證 early-return 成立
- **BUG-035**（watchdog re-fork race）：`.814 TCP closed` → `.814 died — attempting recovery` → `.815 re-forking` → `.833 re-forked pid 26412`，4 行 log 在 20ms 內跑完，race 現場可見

**反面**：若只看 console 秒級 timestamp，看不出 race condition；若只讀 code，猜根因可能耗時數小時

**候選晉升**：🌐 **candidate: global**（Electron、Node.js 後端、任何有結構化 log 的系統都適用）

---

## L031 - 2026-04-17 — BUG 追蹤紀律：已 FIXED 不退回，新症狀開新 BUG

**觸發條件**：FIXED 狀態的 BUG 驗收後發現「症狀還在」/「還是有問題」
**規則**：
1. **先看證據**：log / metric 是否證實原根因已修？
   - ✅ 原根因已修 → **BUG 保持 FIXED**，新症狀開**新 BUG** 追蹤（不同根因）
   - ❌ 原根因未修 → 退回 FIXING，附失敗說明
2. 判斷關鍵：原 BUG 的「根因」欄位描述的問題是否仍存在？還是產生了衍生問題？

**本 session 範例（2026-04-17）**：
- T0149 commit `cd460d2` 修 BUG-034 early-return
- 打包實測：`via TCP shutdown` log 出現 ✅（原根因已修）但 server 仍殘留 ❌（新症狀）
- 決策：**BUG-034 保持 FIXED**（證據為 log），開 **BUG-035**（pre-existing watchdog race）
- 結果：兩 BUG 根因完全不同，各自修法也不同；若強行退回 BUG-034 會汙染追蹤（無法分辨是 `cd460d2` 還是後續修補起作用）

**反面**：假退回 FIXING 會造成
- 追蹤數據錯亂（修過的 bug 看起來沒修）
- 原本的 commit 證據被稀釋
- 後續修補無法歸屬正確的根因

**候選晉升**：🌐 **candidate: global**（所有有 BUG 生命週期管理的專案都適用）

---

## L032 - 2026-04-17 — Skill 模板與 parser 必須雙向對齊

**觸發條件**：Skill 定義了檔案產出模板（如 section headers、表格 schema），同時有 parser 讀取產物
**問題**：兩端不同步 → 資料正確但顯示錯誤 / 統計對但單項 fallback Unknown

**本 session 範例（BUG-036，2026-04-17）**：
- Skill 模板 `_backlog.md` 定義 section：`## Completed`
- Parser `src/types/backlog.ts:55` 的 `sectionToStatus`：只認 `DONE` / `已完成`
- 結果：PLAN-012 在 Completed section 被 fallback 到 'IDEA' → UI 顯示 Unknown
- 雙因合力：Completed section schema 也沒「狀態」欄 → `rowStatusToStatus` 無法 override

**規則**：
1. Skill 模板變更時（如改 section heading 或 table schema）必須 grep 所有 parser 同步
2. Parser 測試 case 應涵蓋模板的**所有可能產物值**（DONE / Completed / 已完成 都要對應）
3. Parser 設計優先「寬鬆匹配」+ 明確 fallback log，勝於「嚴格匹配」+ 靜默 fallback
4. Schema 設計若有「row 狀態」欄位 override，section 仍需有正確 default（雙重保險）

**候選晉升**：🌐 **candidate: global**（修復對所有使用 CT Panel 的專案適用，類似 PLAN-011 upstream PR 模式 — 建議後續評估推回 CT 上游）

---

## L033 - 2026-04-17 — Worker 主動追加 follow-up 的處理紀律

**觸發條件**：Worker 在原工單範圍外發現相關問題並主動修復（scope creep 的正面形式）
**本 session 範例（T0151，2026-04-17）**：
- 原工單：修 BUG-036（status 顯示 Unknown）
- 使用者在 Worker 執行中追加：「priority 也顯示 Unknown」
- Worker 自行判斷：兩者屬同一 UI parser 缺陷 → 擴範圍補修
- 產出：主修 `cb0d535` + meta `feb84df` + follow-up `4d9fba4`
- 塔台事後認可（D046）

**規則**：
1. 若 Worker 的擴充修復在原工單語境內（相同 bug、相同 UI、相同 parser）→ **允許並認可**
2. 塔台事後在工單回報區明確記載「追加 follow-up」及其 commit，避免追蹤混亂
3. 若 Worker 擴充修復超出原工單語境（跨模組、跨功能）→ 要求 Worker 停下回報，由塔台開新工單
4. 原則：**塔台寬鬆認可同 scope 內的 follow-up，嚴格拒絕跨 scope 的 creep**

**反面**：若塔台每次都堅持「一單一修」，Worker 會為了合規停下手上的小修，UX 變差，對使用者額外提出的小問題反應遲鈍

**候選晉升**：🟡 Project 層（流程文化相關，通用性取決於團隊風格）

---

## L034 - 2026-04-17 — UI bug 的「雙因合力」診斷習慣

**觸發條件**：UI 顯示異常（Unknown / 空白 / 錯誤 label），已修某個 parser 或條件後仍異常
**模式**：UI 顯示 = parser 輸出 + schema mapping + enum fallback，**任一失效都會 Unknown**

**本 session 範例（BUG-036，2026-04-17）**：
- 主因：section parser `sectionToStatus` 不認 `COMPLETED`（返回 undefined → fallback IDEA）
- 從動因：Completed table schema 無「狀態」欄（`rowStatusToStatus` 無法 override）
- 單修主因不夠：因為若有 row override 就會蓋掉 section 判斷，這條路徑也是壞的
- 雙修才穩：section 層 + row 層各自獨立都要能正確回傳

**診斷 checklist**（UI Unknown 時）：
1. Parser 能否識別這筆資料？（regex / switch case）
2. 若識別到，enum / mapping 有對應的 UI label？
3. 有沒有 row-level override 路徑？是否同步覆蓋？
4. fallback 路徑顯示什麼？預設是否合理？

**候選晉升**：🟡 Project 層（UI 架構特定，但診斷思路可普及）

---

## L035 - 2026-04-18 — Dockable panel 新增時雙 render 路徑同步檢查

**觸發條件**：新增 `DockablePanel` 成員（本專案的 `'git-graph'` / `'git'` / `'github'` / `'files'` / 等），Panel 可能 docking 至 main zone 或 left/right sidebar。

**架構事實**（2026-04-18 確認）：
- `src/App.tsx::renderDockablePanel` 處理 **left/right sidebar** 的 panel render（可用 lazy + Suspense）
- `src/components/WorkspaceView.tsx::renderTabContent` 處理 **main zone** 的 tab render（其他 case 皆直接 import，非 lazy）
- 同一 `DockablePanel` 成員在不同 docking zone 走**不同 render path**

**反面教訓**（BUG-037, T0155~T0158）：
- T0155 建立 `'git-graph'` panel，只補了 `App.tsx::renderDockablePanel`
- T0156 實作 SVG graph，假設 panel 已能掛載
- 使用者 dev UAT → panel 全黑（main zone 預設 docking）
- T0157 靜態分析定位：WorkspaceView switch 漏 `case 'git-graph'` → `default: return null`
- T0158 方案 A 修復（補 case），方案 C（抽 shared helper）標記為後續 refactor

**Checklist**（新增 DockablePanel 成員時）：
1. `src/types/`（或 panel type 宣告處）新增成員字面量
2. `src/App.tsx::renderDockablePanel` 加分支（sidebar path）
3. `src/components/WorkspaceView.tsx::renderTabContent` 加 case（main zone path）
4. `WorkspaceTab` / `PinnedContentType` / `loadWorkspaceTab` 字串 union 同步擴展（localStorage 持久化需要）
5. `renderDockablePanel` 若用 `LazyXxx`，WorkspaceView 對應 case 可維持直接 import 以保持 case 一致性（目前 convention）
6. 驗收必跑 `npm run dev` 切到 main zone 的 tab 肉眼確認非空白

**結構性修復候選**（未來 refactor）：
- 抽 `renderPanelContent(panel, ctx)` shared helper，消除雙路徑
- 或改為 panel 成員自帶 render function 的註冊表模式

**候選晉升**：🟡 Project 層（架構特定，但「多 render path 漏 case」反模式通用，value-proven 後可考慮 global 抽象為「dispatch table 應單一真實來源」）

---

## L036 - 2026-04-18 — Electron IPC 雙層 bridge 的 PROXIED_CHANNELS scaffold checklist

**觸發條件**：新增 `electron/` 下的 IPC handler，**特別是**走自訂 `handler-registry`（`registerXxxHandlers()` 模式）而非直接 `ipcMain.handle()` 的情境。

**架構事實**（2026-04-18 確認）：
- 本專案 Electron IPC 走**雙層註冊**：
  1. 業務層：`registerGitScaffoldHandlers()` 等把 handler 塞進自訂 `handler-registry` Map
  2. Bridge 層：`electron/remote/protocol.ts::PROXIED_CHANNELS` Set 列出允許的 channel 名稱
  3. `bindProxiedHandlersToIpc()`（`electron/main.ts:2359`）讀 `PROXIED_CHANNELS` → 從 registry 取 handler → 註冊到 `ipcMain.handle`
- 若 `PROXIED_CHANNELS` 沒列，handler 註冊了但 **ipcMain 從未 bridge**，runtime renderer 會收到 `No handler registered for 'xxx:yyy'`

**反面教訓**（BUG-037 Layer 2, T0155 scaffold 缺口）：
- T0155 加了 `git-scaffold:healthCheck` / `getRepoInfo` / `listCommits` 到 `registerGitScaffoldHandlers()`
- **忘記更新** `PROXIED_CHANNELS`
- T0156/T0157 未捕獲（靜態 build + 研究階段都沒觸發 IPC call）
- T0158 UAT 才炸（renderer 打 `git-scaffold:healthCheck` → handler missing）
- Worker 依 F-11 問 [A/B/C]，使用者選 [B] 擴展修復 → `electron/remote/protocol.ts` 追加 3 channels

**Checklist**（新增 `registerXxxHandlers()` 風格 IPC 時）：
1. 在 `registerXxxHandlers()` 內 `registerHandler('namespace:action', ...)` 登記業務邏輯
2. **同步**在 `electron/remote/protocol.ts::PROXIED_CHANNELS` Set 加入相同 channel 字串
3. 若有 `preload.ts` / `electronAPI` 暴露：同步加 typed wrapper
4. Runtime 驗證：renderer 呼叫對應 API 一次（最穩的是 `healthCheck` 類冪等 call）確認不噴 `No handler registered`
5. Build-only 驗證**不足**，因為 bridge 是 runtime 行為

**結構性修復候選**（未來 refactor）：
- 讓 `registerHandler` 自動把 channel 名稱加入 `PROXIED_CHANNELS`（或合併為單一註冊函式）
- 或 lint rule：scan `register*Handlers` 的字串字面量，diff against `PROXIED_CHANNELS`

**候選晉升**：🟢 Project 層（Electron 特定 + 本專案 bridge 架構特定，global 價值低；但「scaffold 完成後的 runtime 最小 smoke test」概念可普及）

---

## L037 - 2026-04-18 — 一次性大批 deps 升級的失敗率極高

**觸發條件**：單次 PR / commit 一口氣升級超過 3 個 major / 10+ 個 minor 依賴。

**反面教訓**（T0159 考古發現）：
- `b5b3d1a`（2026-04-12）一次性大批 npm 升級，覆蓋 +7557 / -813 行
- 後續 `d8ee82a` 直接 revert 整批，損失 3 小時測試 + 混亂 git history
- 根因：多個升級同時進行時，regression 來源無法歸因，只能整批回滾

**規則**：
1. 單次 PR 最多升級 **1 個 major + 數個相關 plugin**（如 vite 7 + 3 plugin）
2. 跨 major 依賴之間不混用（不要同時升 vite 7 + electron 41 + electron-builder 26）
3. 升級鏈用「原子 commit + EXP worktree 隔離」策略驗證，成功才 merge

**正面驗證**（2026-04-18 本輪）：
- vite 5→7（T0163 獨立 commit `83ae7cf`）
- electron 28→41（EXP-ELECTRON41-001 worktree）
- electron-builder 24→26（EXP-BUILDER26-001 worktree）
- 三條獨立鏈全綠，無 regression，無 revert

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP023）

---

## L038 - 2026-04-18 — 大型升級的 Worker time 估算常過度悲觀

**觸發條件**：塔台派發 semVerMajor 升級 EXP / 實作工單，預估 Worker 耗時 > 2 小時。

**觀察數據**（本輪 3 條實證）：
| 工單 | 原估 Worker time | 實際 Worker time | 偏差 |
|------|------------------|------------------|------|
| EXP-ELECTRON41-001 | 4-8h | 27 分鐘 | **-90%** |
| T0163（vite 5→7） | 3-5h | 13 分鐘（續接 Worker） | **-95%** |
| EXP-BUILDER26-001 | 4-6h | 34 分鐘 | **-90%** |

**根因**：
- 估時基於「最壞情境」（config breaking + rebuild 失敗 + 依賴衝突）
- 實際路徑上述風險多半不觸發，Worker 跑直線路徑
- 研究階段若已收斂目標版本 / breaking changes，實作其實很快

**修正規則**：
1. 工單預估拆成兩層：**Worker time**（可控）+ **wall-clock time**（含使用者驗收間隔）
2. EXP 工單估時應基於 P50 情境而非 P95，避免低估急迫性
3. 使用者驗收間隔通常是 wall-clock 的主要變數（本輪 EXP-BUILDER26-001 wall-clock 60 分鐘 = Worker 34min + 驗收 26min）

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP024）

---

## L039 - 2026-04-18 — BAT 內跑 Electron dev 需清 ELECTRON_RUN_AS_NODE

**觸發條件**：在 BAT（better-agent-terminal）內部終端執行 `npm run dev` 或 Electron 相關子進程。

**反面教訓**（BUG-038 / T0161）：
- BAT 用 Electron-as-Node 模式 fork PTY helper，傳 `ELECTRON_RUN_AS_NODE=1` env var
- 此 env var **洩漏到子 shell**，導致子 shell 跑 `npm run dev` 時 Electron 以 Node 模式啟動 → renderer 無法載入
- 現象：主視窗黑屏，log 顯示 `ELECTRON_RUN_AS_NODE=1` 在 child env 中

**修復**（T0161 commit `9d734a8`）：
- `pty-manager.ts` + `terminal-server.ts` 在 spawn 子進程前 `delete process.env.ELECTRON_RUN_AS_NODE`
- 已寫入 CLAUDE.md Electron Runtime 段

**候選晉升**：🟡 Project（BAT 架構特定，但「Electron-as-Node env 洩漏」模式對任何 Electron IDE 類產品通用；value-proven 後可考慮 global）

---

## L040 - 2026-04-18 — Electron-based IDE self-lock 陷阱

**觸發條件**：在 Electron-based IDE（VSCode / Cursor / Claude Code / BAT 等）內跑 `npm install` 或 `npm rebuild` 時。

**反面教訓**（D050 / T0160 期間實戰）：
- VSCode 鎖定 `node_modules/` 內的 `.node` 檔案（sharp、better-sqlite3 等 native modules）
- 同一 VSCode 內的 integrated terminal 跑 `npm install` 會 EBUSY 失敗
- 現象隱蔽：錯誤訊息常是 `EPERM` / `EBUSY` / `ENOTEMPTY`，使用者以為 npm 壞掉
- **循環依賴**：若這個 Electron IDE 本身就是要升級的專案，更糟（self-lock）

**修復規則**：
1. 所有 `npm install` / `npm rebuild` / `electron-builder` 動作**強制在外部終端執行**（Windows Terminal / PowerShell / iTerm 等）
2. 工單「執行步驟」中明確警示：「⚠️ L040：關閉 VSCode 或用外部終端」
3. 寫入 CLAUDE.md 類慢記憶（讓 Worker 自己 onboarding 時讀到）

**正面驗證**（2026-04-18 本輪）：
- T0163 + EXP-BUILDER26-001 均在外部終端執行，零 EBUSY 問題

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/tech-gotchas.md` TG011，🟢 reliable）

---

## L041 - 2026-04-18 — Repo 層 + Runtime 層雙軌驗證

**觸發條件**：PLAN 實作完成，判定「驗收通過」前。

**原則**：
- **Repo 層**：`npm install` / `npm run compile` / `npm run build` 綠色、lockfile 變動合理、commit 乾淨
- **Runtime 層**：手動啟動 app、執行核心 flow、觀察 runtime log、確認無 regression
- **兩層都需過才算 DONE**

**反面教訓**（D050 Electron 41 事件鏈）：
- T0160 repo 層全綠 → commit merge main → 宣告 DONE
- 但使用者 runtime 啟動失敗（BUG-038：ELECTRON_RUN_AS_NODE 洩漏）
- 需要 T0161 二次修復才能 runtime 通過

**規則**：
1. 工單 DONE 定義：repo build 綠 + 使用者或 AI runtime smoke test 通過
2. 特別是 semVerMajor 升級，**runtime VERIFY 不可省略**
3. 若無法立即 runtime 驗收（如需外部機器），標記為 FIXED / CONCLUDED-PENDING-VERIFY，不直接 CLOSED / DONE

**正面驗證**（2026-04-18 本輪）：
- EXP-BUILDER26-001 採用 Step 5.4 使用者手動驗收的設計，CONCLUDED 前等使用者實機測試通過
- PLAN-016 Phase 2 最終 D051 閉環靠使用者手動 installer + app smoke test

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP025）

---

## L044 - 2026-04-18 — Phase 1 靜態查 devDependencies 判斷升級限制不精確

**觸發條件**：研究工單評估套件 A 升級會不會破壞套件 B，透過讀 `node_modules/B/package.json` 的 `devDependencies` 判斷。

**反面教訓**（T0162 Phase 1 vs Phase 2）：
- Phase 1 讀 `node_modules/vite-plugin-electron/package.json` 的 `devDependencies` 發現 vite 5.x，誤判「plugin 依賴 vite 5，不支援 vite 7/8」
- Phase 2 查 npm registry + 上游 README 發現：該 plugin 明確宣告「supports vite 5/6/7/8」，且本身用 dynamic import 載入 vite，**無任何 peerDependencies 硬限制**
- Phase 1 的「plugin 鎖 vite 5」判斷完全證偽

**根因**：
- `devDependencies` 反映的是上游**本地開發時**使用的版本，不是對外**相容性承諾**
- 對外相容性應看 `peerDependencies` + 上游 README / changelog
- 靜態 `node_modules` 只反映本地當時安裝決策

**修正規則**：
1. 評估套件升級相容性：先查 npm registry 的 `peerDependencies` 欄位
2. 若 `peerDependencies` 為空或寬鬆，查上游 README / release notes 的相容性宣告
3. `devDependencies` 只作為「上游開發者最近測試過的組合」參考，不作為相容性判定

**候選晉升**：🌐 **candidate: global**（套件評估原則通用）

---

## L045 - 2026-04-18 — 跨 major 升級研究需分階段（Phase 1 盤點 + Phase 2 解 OQ）

**觸發條件**：研究工單評估 semVerMajor 依賴升級（如 vite 5→8、electron-builder 24→26）。

**觀察**（T0162 雙階段運作）：
- **Phase 1**：靜態盤點（讀 package.json / node_modules / grep 用法），產出「保守擔憂清單」（Open Questions）
- **Phase 2**（Renew）：針對 OQ 查權威來源（npm registry / 上游 README / release notes），多半能證偽 Phase 1 的擔憂
- T0162 案例：Phase 1 列 3 個 OQ，Phase 2 證偽 2 個 + 實證 1 個

**規則**：
1. 研究工單預期至少會 Renew 一次（Phase 2 解 OQ），塔台不應期待一次研究就給確定方案
2. Phase 1 產出的「保守擔憂」列為 OQ 而非結論，留給 Phase 2 驗證
3. Worker 跑 Phase 2 時應主動查 registry / 上游 docs 而非沿用 Phase 1 的 node_modules 靜態資料（L044 的應用）

**正面驗證**（T0162）：Phase 1 預估「升 vite 8 需研究 plugin beta」，Phase 2 證偽「plugin stable 已支援 vite 7/8」，直接跳過 beta 風險。

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP026）

---

## L046 - 2026-04-18 — Worker 中斷續接的成本取決於工單結構完整性

**觸發條件**：Worker 在工單執行中途異常中止（crash / context 耗盡 / 使用者打斷），續接 Worker 從同一工單續跑。

**正面數據點**（T0163）：
- 前任 Worker 在 Step 5 驗收前中斷（自 kill）
- 續接 Worker 從 Step 1 盤點驗證接手到 Step 8 收尾，**13 分鐘完成**
- 續接成本遠低於重派工單（重派需重跑 Step 1-4，至少 30 分鐘）

**成本低的前提**（缺一則高）：
1. 工單「執行紀錄」區段結構完整（Step 1 / 2 / 3... 分界明確）
2. Step 之間有可驗證的 checkpoint（如 git commit hash、package.json diff）
3. 中斷前 Worker 已回填至少一個 Step 的結果（前任 Worker 至少 package.json 已 commit）

**反模式**：
- 工單無分 Step 的連續大段文字
- Worker 從未回填執行紀錄就中斷
- 中斷原因不明，續接 Worker 不敢判斷進度

**規則**：
1. 工單模板強制「執行紀錄」分 Step 結構（當前塔台模板已符合）
2. Worker 每完成一個 Step 就該回填一小段紀錄（不要憋到 Step 9 才一次填）
3. 續接 Worker 先掃描「執行紀錄」判斷中斷點，再從下一個 Step 接手

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP027）

---

## L047 - 2026-04-18 — npm audit 指向具體 fix 版本時可跳過研究工單

**觸發條件**：npm audit 報告某套件有 CVE，且 `fixAvailable.version` 明確指向一個可用版本。

**觀察**（EXP-BUILDER26-001）：
- npm audit 指向 `electron-builder@26.8.1` 為 fix 版本
- 無需研究「該升 26 / 27 / 哪個 patch」
- 直接進實作（EXP worktree 模式）即可，Step 1 邊實作邊查 breaking changes

**適用條件**：
1. audit 指向具體版本（非「unknown」或「no fix available」）
2. 目標版本同 major 或僅跨 1 個 major（風險可控）
3. 專案 config 結構不複雜（本專案無 electron-builder.yml，僅 package.json `build` 欄位）

**不適用情境**：
- audit 建議「降級」（如 whisper-node-addon 建議 1.0.2 → 0.0.1，是錯誤反向建議）
- 跨 2+ major（如 vite 5→8）
- 配置複雜（多 yml + 自訂 hooks）

**候選晉升**：🟡 Project（本專案實踐紀律，非跨專案通用原則）

---

## L048 - 2026-04-18 — EXP worktree 模式適合的三條件

**觸發條件**：塔台評估是否用 EXP worktree 隔離實作 vs 直接派 T#### 實作工單。

**EXP worktree 適合條件**（全部滿足才用）：
1. **semVerMajor 升級**（依賴或架構改動大）
2. **Config 格式不明**（是否有 breaking changes 不確定）
3. **主線 commit 乾淨**（主線有其他風險容忍度低的工作進行中）

**反條件**（不該用 EXP）：
- 已研究清楚目標版本 + 無 breaking changes → 直接 T#### 實作（如 T0163 vite 7 升級時，T0162 研究已確認零 breaking 命中）
- 小 patch 升級 → 過度工程
- 研究成本 < EXP 成本 → 先研究更划算

**正面驗證**（本輪）：
- EXP-ELECTRON41-001（Electron 28→41，三條件全中）：27 分鐘 CONCLUDED，主線零污染
- EXP-BUILDER26-001（electron-builder 24→26，三條件全中）：34 分鐘 CONCLUDED，失敗成本 = `git worktree remove`

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP028）

---

## L049 - 2026-04-18 — EXP worktree 的 Worker 完成率實證

**觸發條件**：評估 EXP worktree 成本 vs 研究工單成本。

**數據點**（本輪兩條 EXP）：
- EXP-ELECTRON41-001：27 分鐘 CONCLUDED
- EXP-BUILDER26-001：34 分鐘 CONCLUDED
- **平均 Worker time：30 分鐘，比典型研究工單（1-2h）更快**

**隱含規則**：
- 當升級目標明確但細節未知時，EXP 實作 = 邊做邊研究，資料密度高於純研究
- EXP 產出的「執行紀錄 + 互動紀錄 + 遭遇問題」三區結構可作為日後回溯參考
- 失敗成本僅 worktree 清理

**限制**：
- 本觀察只涵蓋 2 條 EXP，樣本小
- 專案 config 複雜度影響大（本專案簡單）
- 使用者需 available 執行 worktree 建立 + runtime 驗收

**候選晉升**：🟡 Project（樣本不足支持 global 普及，需更多實證）

---

## L050 - 2026-04-18 — auto-session + auto_commit 組合在升級鏈中的實戰

**觸發條件**：Config 設 `auto-session: on` + `auto_commit: ask`，連續執行多個升級工單。

**正面觀察**（本輪）：
- `auto-session: on`：BAT 環境內工單派發後塔台嘗試開新 session（未實測是否成功觸發，本輪主要靠使用者手動開 sub-session）
- `auto_commit: ask`：每次 commit 前塔台先給使用者過目訊息，使用者僅需回「A/OK」即可執行
- 兩者組合降低使用者打字負擔，但保留關鍵決策權

**適用情境**：
- 使用者深度參與 session（隨時可回答）
- 任務類型對 commit 精確性要求高（如依賴升級）
- 本輪 session 實測可用

**不適用情境**：
- 使用者長時間離開（auto_commit: ask 會卡住流程）
- 這時 `auto_commit: on` 更合適但風險高

**候選晉升**：🟡 Project（CT 功能特定，跨專案僅在用 Control Tower 系列的情境適用）

---

## L051 - 2026-04-18 — Worker time 和 wall-clock time 應分開估算

**觸發條件**：工單預估耗時。

**觀察**（EXP-BUILDER26-001）：
- Worker 可控 time：34 分鐘（Step 1-3 + 5.1-5.3 + 5.5 + 6-8）
- 使用者驗收間隔（Step 5.4）：26 分鐘（4:59 → 5:25）
- Wall-clock total：60 分鐘

**規則**：
1. 工單預估欄位分兩層：**Worker time**（AI 可控）+ **Acceptance interval**（人工可控）
2. Worker time 可基於 P50 情境估（多半樂觀）
3. Acceptance interval 取決於使用者 availability + 手動驗收複雜度
4. 催促使用者驗收 = 壓縮 acceptance interval，不影響 Worker time 估算準確性

**反模式**：
- 單一「預估 4-6h」欄位混淆兩者 → 使用者看到會誤以為 Worker 會花 4-6h
- 實際 Worker 30 分鐘就完成，剩 3-5h 是使用者驗收間隔的期望值

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP029）

---

## L052 - 2026-04-18 — Worker 遇 schema breaking 應查 release notes 定位精確 migration path

**觸發條件**：Worker 執行升級工單，`npm install` 後跑 build / test 遇到 schema / config 驗證錯誤。

**正面數據點**（EXP-BUILDER26-001 P1）：
- Worker 跑 `npm run build:dir` 遇 `configuration.mac.notarize should be a boolean`
- Worker 不 rollback、不 bypass，而是**讀 electron-builder v26.0.0 release notes**
- 定位到「`mac.notarize` 物件格式 → boolean，teamId 改走環境變數」
- 修改 1 行 `notarize: { teamId: X }` → `notarize: true`，並在 CLAUDE.md 寫下 migration notes

**規則**：
1. 遇 schema validation error：第一步查上游 release notes（不是 stack overflow）
2. 目標：找到**精確的 migration path**（官方推薦寫法）而非 workaround
3. 修復後必須在 CLAUDE.md / migration notes 文件化，避免日後復發

**反模式**：
- 遇 error → 改 config 讓 error 消失（可能偏離官方推薦）
- 遇 error → 降級到未報 error 的版本（技術債疊加）
- 遇 error → rollback 整個升級

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP030）

---

## L053 - 2026-04-18 — CONCLUDED-PENDING-X 中間狀態回報格式

**觸發條件**：EXP / 實作工單的 Worker 可控部分完成，但需使用者手動驗收（如 installer 安裝 smoke test）。

**觀察**：
- EXP-BUILDER26-001 Worker 完成 Step 1-8 + 5.5 後，Step 5.4 需使用者手動執行
- 使用者自創回報格式「CONCLUDED-PENDING-5.4」精準表達：
  - `CONCLUDED`：Worker 判定工單結論成立
  - `PENDING-5.4`：但有特定 Step 待使用者驗收
- 塔台識別此格式為中間態，不 merge 不 abandon，等使用者驗收結果

**規則**：
1. EXP / 實作工單模板應明確標示哪些 Step 需使用者手動驗收（類似本次 Step 5.4）
2. Worker 完成可控部分時的回報格式為 **CONCLUDED-PENDING-<Step#>**
3. 使用者驗收完後回報 **<Step#> 通過 / 失敗**
4. 塔台閉環時才正式升狀態為 CONCLUDED / ABANDONED

**候選晉升**：🟡 Project（Control Tower 工作流 pattern，需併入 EXP / 實作工單模板）

---

## L054 - 2026-04-18 — 「安全升級日」集中作業模式

**觸發條件**：專案累積多條依賴升級需求（本輪 Electron + electron-builder + vite 三條）。

**正面實證**（2026-04-18 本輪）：
- 單日連續 3 條 major 升級鏈（Electron 28→41 / electron-builder 24→26 / vite 5→7）
- 全綠，無 regression，無 revert
- 總耗時 ~3-4 小時（含研究 + EXP + 使用者驗收）

**優點**：
- 工具鏈記憶熱：同一 session 內 package.json、npm install、打包流程反覆操作
- 測試驗收可疊加：一次 runtime smoke test 驗證三條鏈的組合效果
- CLAUDE.md 同時段寫入：三段 Build Toolchain / Electron Runtime 筆記語氣一致

**風險 / 限制**：
- 單日 context load 高（本 session ~3h，大量工單穿插）
- 需嚴格用 EXP worktree 隔離，避免多條升級在主線混淆
- 使用者需 available 連續處理多個驗收 checkpoint

**適用條件**（建議同時滿足）：
1. 累積 2+ 條獨立升級需求
2. 有 4-6h 連續作業窗口
3. 使用者可隨時回應驗收請求
4. 每條升級都用獨立 EXP 或 commit 隔離

**不適用**：
- 單條升級（直接跑，不需「日」規模）
- 無連續作業窗口（分次做即可）

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP031）

---

## L055 - 2026-04-18 — Success Criteria 具體化加速 PLAN 結案判定

**觸發條件**：PLAN 建立時撰寫 Success Criteria（完結條件）。

**正面數據點**（PLAN-016）：
- 6 條具體可驗證的 Success Criteria（`npm install` 無錯 / native module rebuild / `npm run dev` 啟動 / `npm run build:dir` / smoke test / 無 regression）
- 使用者詢問「可以做了嗎」時，塔台 5 分鐘內完成 6/6 驗收對照 → 直接宣告 DONE
- 無需派新工單，無需 runtime 二驗

**反模式**：
- 模糊條件：「升級完成」「工作結束」「驗收通過」→ 判定時需要重新對齊
- 缺乏量化指標：「性能提升」「無 regression」→ 無法回溯驗證
- 條件綁特定 commit：「T0160 通過後」→ T0160 內容改了就脫鉤

**規則**：
1. 每條 Success Criteria 必須包含**具體可執行的驗證指令或觀察項**（`npm run X` / 使用者確認 Y / audit 減到 Z）
2. 驗證來源引用具體工單或 commit hash（如本次 PLAN-016 引用 D051 + EXP-BUILDER26-001 Step 5.4）
3. 6 條以內為佳，過多會稀釋每條的權重

**候選晉升**：✅ **promoted to global 2026-04-18**（→ `~/.claude/control-tower-data/learnings/patterns.md` GP032）

---

## L056 - 2026-04-18 — 跨 PLAN 依賴關係應在 PLAN 元資料明寫

**觸發條件**：一個 PLAN（如 PLAN-016）的某個 Phase 依賴另一個 PLAN（如 PLAN-005）完成。

**反面教訓**（PLAN-016 vs PLAN-005）：
- PLAN-016 Phase 3 原文：「順便帶 PLAN-005（electron-builder 26）— native module 重建已完成，builder 升級走同 EXP 尾聲」
- 實際執行：Phase 3 並未「順便」，PLAN-005 獨立走了自己的 EXP-BUILDER26-001
- 結案時塔台差點沒注意到 Phase 3 = PLAN-005 已完成 → 使用者主動問「PLAN-016 可以做了嗎」才觸發對齊

**規則**：
1. PLAN 元資料表新增「**依賴 PLAN**」欄位，列出所有綁定的其他 PLAN 編號
2. Phase 分解時，每個 Phase 若綁其他 PLAN，**在 Phase 名稱中明寫**（如「Phase 3 ≡ PLAN-005」）
3. 當綁定的 PLAN 完成時，**自動觸發** parent PLAN 的 Phase 狀態更新（人工或 `*sync`）
4. PLAN 閉環判定時，先確認所有 Phase / 依賴 PLAN 狀態，再宣告 DONE

**候選晉升**：🟡 Project（Control Tower 工作流專用，需在 PLAN 模板和 `*sync` 邏輯整合）

---

## L064 - 2026-04-18 — yolo 「斷點 C」概念在 SKILL.md vs yolo-mode.md 規格 drift

**觸發條件**：T0174 Phase 5 dogfood — 使用者輸入「停」嘗試觸發「斷點 C」，塔台執行時發現規格不一致。

**規格不一致**：

| 文件 | 「斷點 C」定義 |
|------|---------------|
| `references/yolo-mode.md:212-241` | Worker 回報區建議跨出當前 PLAN 範圍（regex 偵測 `(?:另開\|新開\|建議.*派\|建議.*開)`） |
| `SKILL.md` 啟動警語段落（YOLO MODE ACTIVE） | 「隨時輸入『停』可觸發斷點 C 暫停」（暗示使用者主動暫停） |

**實戰觀察（本 session）**：
- **Phase 4** 真正符合 `yolo-mode.md` 斷點 C 定義 — T0173 回報「建議實作工單列表 T-NEXT-1/2/3」跨出 PLAN-020，塔台正確 PAUSE。但塔台當下稱「無下一張」，未識別為斷點 C。
- **Phase 5** 使用者輸入「停」— 規格未定義此事件類型，塔台沿用 SKILL.md 警語語意稱「斷點 C」。
- 結果：同一 session 兩次「斷點 C」實際是兩個不同事件，記錄會混淆。

**根因**：
- yolo 規格演進中產生 drift — `yolo-mode.md` 是技術規格（Worker 觸發），`SKILL.md` 啟動警語是 UX 提示（使用者觸發），兩者用同一名詞但語意不同。
- 缺少「使用者手動暫停」的正式事件類型。

**修法建議**：
1. **保留 `yolo-mode.md` 斷點 C 定義**（Worker 跨 PLAN 建議，技術判準明確）
2. **SKILL.md 警語改稱「使用者中斷」或「斷點 U（User）」**，避免與斷點 C 衝突
3. **`_tower-state.md` YOLO 歷程新增事件類型**：`[使用者中斷]` / `[斷點 U]`，獨立於 A/B/C
4. 上游 skill 修正：CP-T#### 跨專案工單到 `claude-control-tower`（與 L057-L063 同批處理）

**候選晉升**：🟡 Project（先在本專案 dogfood 確認，後續評估是否上游）

**2026-04-18 16:25 更新**：CT-T003 已閉環 — SKILL.md + yolo-mode.md 改為「使用者中斷」獨立事件類型（v4.2.1 tag），drift 修正生效。本 learning 轉歷史價值（根因已解）。

---

## L062 - 2026-04-18 — 對方塔台實作比 Worker 草稿更嚴謹

**觸發條件**：CT-T002 yolo skill patch 由 Worker 在本塔台起草為「yolo 硬鉤子」初版，CP-T0094 對方塔台實作時識別出「鉤子失敗不應執行 Step 11」避免狀態重複。

**觀察**：對方塔台在「吸收 DELEGATE 工單」時，多了一層對自己 skill 架構的理解，能補 Worker 草稿未察的狀態邊界。

**意義**：跨專案草稿 + 對方塔台審核 = 自然的多重審視機制，比單一塔台/Worker pipeline 更嚴謹。

**修法建議**：跨專案 DELEGATE 在「規格修改」類任務時，優先走「本塔台草稿 → 對方塔台審核 + 吸收」而非「本塔台 Worker 直接改對方 skill」。

**候選晉升**：🟡 Project（需 2-3 次實證，考慮晉升 Global GP）

---

## L063 - 2026-04-18 — yolo 警語缺 session-only vs persisted 區別

**觸發條件**：T0174 Phase 1 dogfood — 塔台啟動警語面板未區分「本次 session 暫啟動 yolo」vs「yolo 已持久化至 `_tower-config.yaml`」。

**影響**：使用者無法從警語判斷 yolo 是一次性還是永久生效，造成 UX 困惑（特別是跨 session 恢復時）。

**修法建議**：
1. 塔台偵測 yolo 啟用來源（session / project config / global config）
2. 警語面板加區別標記：
   - 「⚠️ YOLO MODE ACTIVE（session-only，本次啟動生效）」
   - 「⚠️ YOLO MODE ACTIVE（已持久化於 `_tower-config.yaml`）」
   - 「⚠️ YOLO MODE ACTIVE（全域配置 `~/.claude/control-tower-data/config.yaml`）」
3. 持久化來源下，追加「輸入 `*config auto-session off --save project` 可關閉」提示

**候選晉升**：🟡 Project（yolo-mode.md 警語規格強化，成熟後可送上游 CT skill）

---

## L065 - 2026-04-18 — 跨專案 DELEGATE 工單 repo 結構假設缺口

**觸發條件**：CT-T003 派發時，工單模板預設「獨立 repo + `git checkout -b + push`」流程，實際目標 `BMad-Control-Tower-v4.2.0/` 是 `BMad-Guide` monorepo 子目錄，Worker 需臨時調整為「直接 commit 到 dev-main」。

**影響**：Worker 動手前才發現結構不符，臨時 inference 調整（符合互動規則第 1 條但回報需額外說明）；monorepo 其他未 commit 變更可能被無意干擾。

**修法建議**：
1. DELEGATE 工單派發前，塔台或 Worker 先 `git rev-parse --show-toplevel` 偵測
2. 工單 Step A 改為條件式（獨立 repo / monorepo 二擇一分支）
3. 模板中加「前置檢查」段落，Worker 不符時明示採用哪種
4. 已晉升 Global GP043（patterns.md），本條為 project-layer 補充記錄（含 CT-T003 完整時序）

**候選晉升**：🔵 已晉升 Global（GP043, 2026-04-18）

---

## L066 - 2026-04-18 — PLAN 🟢 IDEA 節點作為「歷史知識索引」會鎖住歸檔

**觸發條件**：`*archive --dry-run` with `archive_days: 1` 偵測到 3 張候選（T0149 / T0150 / BUG-034），執行後全數觸發「活躍引用豁免」還原。

**根因**：PLAN-013 🟢 IDEA（Installer 檔案鎖定詢問 kill）作為**未實作的設計參考節點**，在內文引用了整串 PLAN-012 已完成的閉環單據作為「日後實作時的設計依據」：
- `_bug-tracker.md` L40：`BUG-034：被 Active PLAN-013 🟢 IDEA 引用`
- `PLAN-013.md` L63：`T0149 commit / T0150 commit：PLAN-012 最終實作`

**影響**：10+ 張閉環單據（BUG-031/033/034/035/036 + T0144/T0145/T0147/T0149/T0150）因被 IDEA 節點引用，**無限期保留在熱區**，無法歸檔。

**現況**：SKILL.md `archive-system` 規格明示「被其他活躍單據引用的已完成單據（活躍引用豁免）」— 嚴格執行的話，只要 IDEA 節點不被實作或刪除，引用鏈上所有閉環永不能歸檔。

**提案修法**（待塔台規格演進決定，記錄為 learning）：
1. **引用快照策略**：歸檔工單時，把被引用的關鍵段落（commit hash、現象描述、根因摘要）inline 複製到 IDEA 節點，解除原檔依賴後再歸檔
2. **archive_days 調高 + 容忍**：保守設定（如 7-30 天），讓熱區能容納歷史知識節點，不過度激進
3. **IDEA 狀態歸檔例外規則**：若引用來源是「PLAN IDEA」且為「設計參考」而非「依賴關係」，允許歸檔（需塔台偵測引用語意，複雜度高）
4. **定期 IDEA 清理**：IDEA 超過 N 個 session 未進展 → 提醒使用者「評估實作 or DROPPED」，解鎖引用鏈

**本輪處置**：採方法 2 — 將 `archive_days` 從 `1` 改回 `7`（保守預設），等引用鏈自然隨 PLAN-013 演進解鎖，或塔台規格升級支援快照策略。

**候選晉升**：🔵 Global 候選（CT 通用 — 歸檔策略與 IDEA 節點語意，非本專案特定）

---

## L067 - 2026-04-18 — payload-pty-env 管線半成品為 BUG-040 技術債根源

**觸發條件**：BUG-040 根因追溯 — `bat-terminal.mjs` 透過 `invokePayload.customEnv` 傳環境變數到 `terminal-server.ts` 再到 `pty-manager.ts`，最終 spawn PTY 時用 `{ ...process.env, ...customEnv }` 注入。

**根因層級**：
1. BUG-031 修復時只解決 renderer → main 的 workspace 傳遞（第 1 層）
2. main → pty-manager 的 workspace 傳遞留在原本的 `activeWorkspaceId` fallback（第 2 層半成品）
3. pty-manager 建 PTY 時若 customEnv 沒帶 workspace id，fallback `activeWorkspaceId` 會黏著前一張 Worker 結尾的 cwd → BUG-040 顯現

**關鍵原則**：**跨層欄位應一次貫通全部 N 層，中間 fallback = 半成品 = 未來 BUG 溫床**。

**修法範例**（T0176 實證）：
- BAT 端 `bat-terminal.mjs` 接收 `--workspace` flag → `invokePayload.customEnv.BAT_WORKSPACE_ID = <uuid>` → PTY spawn 時穿透全程 → Worker 讀 `process.env.BAT_WORKSPACE_ID`
- 全鏈路 5 個定位，一次改到位，無中間 fallback

**專案內類似技術債風險位置**：
- `main.ts` terminal:create-with-command handler（行 1556-1590 附近）
- 其他 IPC 訊息類似「前 2 層傳，第 3 層 fallback」的設計
- 建議開 audit 工單用 grep 找出所有 `fallback\|activeXXX\|defaultXXX` 模式驗證

**候選晉升**：🏠 Project-specific（本專案 BAT + customEnv spread 架構特定）

**相關**：BUG-040（主觸發）、BUG-031（前債未盡）、T0176（修法實證）

---

## L068 - 2026-04-18 — 塔台自主 ops 執行邊界

**觸發條件**：使用者明確授權塔台執行跨 repo ops（rename / tag / push / sync）

**允許清單**（ops 領域，非程式碼修改）：
- `git mv`（目錄改名）
- `git commit`（ops chore，非 code change）
- `git tag` + `git push tag`
- `git push origin <branch>`
- `cp -r / rm -rf`（skill sync 等檔案操作）
- `*archive` 的 `git mv`（原本就在 SKILL 允許範圍）

**禁止清單**（Worker 領域，需派工單）：
- 任何 source code 修改
- debug、讀 log、讀原始碼分析
- 複雜 refactor 或新功能

**本 session 實證**：
- Session 1：`*archive --dry-run` + 批次 `git mv` 歸檔 ops（2026-04-15）
- Session 5：跨 repo directory rename + tag + push + 8 skill sync（2026-04-18）
- 2 次使用者明確授權「塔台自己執行」→ 0 失誤

**邊界判定原則**：
- 動到 source code / 需讀檔 → Worker
- 動到 repo 結構 / 發布 / 同步 → 塔台可執行（需授權）
- 邊界灰色時 → 問使用者

**候選晉升**：🟡 candidate: global（ops 邊界原則跨專案有效，但需跨 3+ 專案驗證再升 GP）

**相關**：D062（Worker 無狀態）、SKILL.md § 嚴格禁止

---

## L069 - 2026-04-18 — Upstream sync 遇設計分歧以權威規格為準

**觸發條件**：fork 從 upstream sync 新功能時，發現實作方向不一致

**T0183 實例**：
- Upstream `3a0af80` `path-guard.ts` 採 **deny-list**（拒敏感路徑如 `~/.ssh`）
- T0181 研究報告 §D 權威規格要求 **workspace allowlist**
- Worker 按 §D 實作 allowlist，於工單回報「遭遇問題」明確記錄差異

**規則**：
1. Upstream 提供實作參考，**非**強制採用
2. 若研究報告 §權威規格與 upstream 衝突 → 以權威規格為準
3. Worker 回報區必須明示「規格 vs upstream 分歧」+ 採用理由
4. 影響評估：allowlist 比 deny-list 嚴格（block 任何 workspace 外的讀取），若破壞 workflow 塔台可考慮後續放寬為混合模式

**反例預防**：
- ❌ 盲目套 upstream patch（繞過權威規格）
- ❌ 發現分歧不回報（使用者無法判斷合理性）

**候選晉升**：🟡 candidate: global（fork 管理通用）

**相關**：T0183（修正實作）、T0181 §D（權威規格）

---


## L070 - 2026-04-19 — 研究工單規模爆擊暫停門檻

**觸發條件**：研究型工單執行中,grep / 盤點結果遠超預期規模

**前 session 觸發**：T0185 PLAN-019 TS debt 預估 ~20 errors,實際 133 → 範圍 6.5x 爆擊

**本 session 對照**：T0194 BUG-044/045 預先框架 4 個子問題（Q1-Q4）+ 限定 5 張 PLAN 樣本 + 明確盤點目標 → 規模可控,Worker 10 min 完成（est 30-45 min）

**規則**：
1. 研究工單 framing 階段先**設定範圍 hard limit**:
   - 子問題列表（必須全部回答）
   - 樣本上限（如「Read 不超過 N 個檔案」）
   - 盤點動作上限（grep N 個關鍵字,read N 個目錄）
2. 執行中發現實際規模 > 預估 3x → **立即 `*pause` 回報**,不要硬吃
3. 回報時提供 (a) 實際規模 (b) 已處理的部分 (c) 剩餘範圍評估 (d) 建議拆單方案
4. 塔台收到 pause → 評估 Renew（補方向）vs 拆新工單

**反模式**：
- ❌ Worker 硬吃 200+ files 不回報,context 被打爆
- ❌ 沒框架的「找出所有 X」（用詞模糊 → 範圍無界）

**正模式**：
- ✅ T0194 預設 4 個 Q + 5 張 PLAN 樣本 + 步驟時間箱（<10/<10/<15/<10 min）
- ✅ Worker 在框架內自由發揮,但有 hard stop

**狀態**：🟢 reliable（前後 session 對照實證）

**相關**：GP044（研究報告品質）、L061/GP042（Worker time 估時）

---

## L071 - 2026-04-19 — 本 repo 多次 session 累積 commits 未 push 風險

**觸發條件**：dogfood / 高頻 session 期間,專注完成工單但忘記 push

**現象**：
- 本 session 結束時：T0194/T0195/T0196 + BUG 元資料更新 + tracker 更新 = ~6+ commits 未 push
- 前 session 結束時:PLAN-018 三張 + meta 改動未 push（snapshot 明確記錄）
- 連兩 session 累積 → 若機器壞 / repo 損毀 → 工作整批遺失

**規則**：
1. session 收尾流程必含 `git push origin <branch>`
2. 收尾 SOP:`*evolve` → 更新 `_tower-state.md` → **push** → 退出
3. 若中途長時間（>1h）穩定態,可考慮 mid-session push（保險）
4. push 失敗（衝突 / 權限）必須當場解決,不要丟給下 session

**反模式**：
- ❌ 「下次再 push」（忘掉的機率隨時間指數上升）
- ❌ commit 後不檢查 `git status`（漏掉 untracked 工單）

**正模式**：
- ✅ session 結束 checklist 含 push
- ✅ 退出前 `git log origin/main..HEAD` 確認本地領先狀態 = 0

**狀態**：🟡 reliable（連兩 session 觸發,需建立 checklist）

**相關**：L068（塔台 ops 邊界）

---

## L074 - 2026-04-19 — Diagnostic logging 自身要驗證寫入路徑

**觸發條件**：BUG-046 期間發現 `bat-scripts.log` 從 6486 bytes → 1570 bytes,先前 entries 全消失

**根因**：BAT app 啟動時某機制清空了診斷 log 檔（推測,未確認）

**影響**：
- 失去歷史對照樣本,需重新累積
- 翻案推論被「日誌看起來沒記錄」誤導（實際是被 truncate）
- T0192/T0193 的儀表設計目標（「BUG-043 再現分析」）被部分削弱

**規則**：
1. Append-only NDJSON log **必須測試 BAT app restart 後是否被 truncate**
2. 寫入失敗 / 檔案被清的情況**必須有 warn 留訊**（至少 stderr）
3. Diagnostic log 的「失敗政策」（never throw / never block）不應掩蓋「日誌本身遺失」的次要問題
4. 累積樣本期間,定期備份 log 檔（如 `bat-scripts.log.YYYY-MM-DD.bak`）

**反模式**：
- ❌ 假設 `appendFileSync` 永遠 append（檔案可能被外部清空）
- ❌ 沒驗證日誌 retention 行為就上儀表

**正模式**：
- ✅ 設計時驗證:啟動 → 寫入 → restart → 寫入 → 確認舊 entries 仍在
- ✅ 加 startup log entry (`{"event":"startup","logFileSize":<bytes>}`),可偵測截斷

**狀態**：🟢 reliable（BUG-046 翻案期間實證）

**相關**：BUG-046（dispatcher silent fail）、T0192/T0193（儀表設計）

---

## L075 - 2026-04-19 — SNI RFC 6066 不接受 IP literal(Node.js tls.connect edge case)

**候選 global**:candidate:global(Node.js 通用行為,但本次在本專案發生)

**情境**:T0202b 將 `MinimalWS.connect` 從 `net.createConnection` 改為 `tls.connect`,依 Electron remote-client.ts 寫法加上 `servername: host`,直接踩 `ERR_INVALID_ARG_VALUE: Setting the TLS ServerName to an IP address is not permitted`。

**根因**:RFC 6066(SNI 規範)明定 servername 必須是 hostname,**不可是 IP literal**(IPv4 / IPv6)。Node.js `tls.connect` 嚴格遵守,傳 IP 會 throw。

**為何 remote-client.ts 沒踩**:用 `new WebSocket(url, ...)` 高階 API,URL parser 會自動偵測 IP hostname 並省略 SNI。直接 `tls.connect` 無此保護。

**修法**:
```javascript
const isIpLiteral = /^[0-9.]+$/.test(host) || host.includes(':')  // IPv4 / IPv6
tls.connect({
  host,
  port,
  rejectUnauthorized: false,
  ...(isIpLiteral ? {} : { servername: host })
})
```

**適用情境**:
- 本專案 dispatcher(localhost `127.0.0.1`)永遠踩 IP literal case
- Tailscale IP `100.x.x.x` 也是 IP literal
- 任何 self-hosted / LAN 用 IP 直連的 client 都會遇到

**搜尋關鍵字**:`ERR_INVALID_ARG_VALUE`、`TLS ServerName`、`SNI IP literal`、`RFC 6066`

**相關**:T0202b(首次踩坑)、GP054(TLS mismatch family)、remote-client.ts 反例(高階 API 免疫)

**晉升條件**:若在另一專案也遇到同錯(Node.js `tls.connect` + IP),升 Global GP

---

## L076 - 2026-04-19 — bat-notify.mjs / bat-terminal.mjs MinimalWS duplication(PLAN-023 候選)

**情境**:BUG-049 修復時發現 `scripts/bat-notify.mjs` 和 `scripts/bat-terminal.mjs` 各自 duplicate 一套 `MinimalWS` class(L246-400,約 150 行),遵循「zero-deps CLI」原則以利單檔運行,但代價是修復時容易漏改姊妹 script(BUG-046 → BUG-049 的模式,耗時 ~7 小時才浮現)。

**現況**:
- 兩個 script 各自獨立維護 MinimalWS
- T0205 已 mirror `bat-terminal.mjs` 的 TLS 修復到 `bat-notify.mjs`
- 短期一致,長期再發生同類 drift 風險仍存在

**PLAN-023 候選**(重構建議,本 session 未開單):
- **方案**:抽出 `scripts/_bat-minimal-ws.mjs` shared module
- **優點**:修復一次全覆蓋,drift 風險歸零
- **缺點**:違反 zero-deps CLI 原則(每個 script 需多一個 import),構建 / bundle 工具需介入(如用 esbuild / rollup 合併成單檔 deliverable)
- **折衷**:在兩個 script 頂部加 marker comment 提醒「此 class 也 copy 在 X.mjs,修改時記得同步」(最低成本,不改架構)

**觸發 PLAN-023 的條件**:
- 第三次發生 sibling drift(未來某次 MinimalWS 改動再次漏改)
- 或:新增第三個 script 也 duplicate 同一 class(擴大 drift 面)

**搜尋關鍵字**:MinimalWS duplication, zero-deps CLI trade-off, sibling script drift

**相關**:GP056(sibling fix 漏修 pattern)、BUG-046 / BUG-049(實證案例)、T0202a / T0202b / T0205(修復鏈)

---

## L077 - 2026-04-19 — PTY input buffer 無法分辨人類 vs Worker(BAT YOLO 架構 trade-off)

**情境**:YOLO 模式下 Worker 透過 `bat-notify.mjs --submit` 寫入塔台 terminal 的 PTY input buffer + 附加 `\r` 觸發自動送出。此機制**本質上無法區分人類 input 與程式化 input**(皆為 byte stream),若使用者正在打字時 Worker 完成,會發生 race condition 強插中斷。

**使用者原始洞察**(第十 session):
> 「bat-notify.mjs 其實是送到 input buffer 然後 \n 應該無法辨別是人類 input 還是 Worker 用程式送出」

**設計 trade-off**:
- ✅ **優點**:Worker 自動化與人類操作對 CLI 端**不可區分**,不需特殊 protocol,bat-notify 實作 trivial
- ❌ **風險**:PTY 是單一 byte stream,無法在塔台端 audit 訊息來源(誰送的?何時送?),依賴 `bat-notify --source` 欄位在 BAT log 層追蹤
- ❌ **Race condition**:使用者打字中 Worker auto-submit → buffer 內容錯亂 + `\r` 觸發送出錯誤字串

**Claude Code CLI 機制限制**:
- 沒有背景 IPC 管道 / side channel
- Hooks 是單向 CLI → 外部,無法 inject 訊息進 conversation
- MCP 是 RPC 工具呼叫,不是 push 訊息
- SessionStart hook 只作用於新 session,對 running session 無效

**四方案評估**(完整內容見 `_report-yolo-pty-race-condition-analysis.md`):
- [A] BAT 前端 input activity detection(中等成本,80-90% race 消除)
- [B] Notification banner(高成本,100% race 消除,但失去 YOLO 精神)
- [C] 雙 PTY 模式(依賴 Anthropic,不可行)
- [D] Simple stdin guard(低成本,60-70% race 消除)

**塔台階段建議**:短期 [D] → 中期 [A] → 長期 [B] 作為 yolo 的友善降級選項。本輪**不開 PLAN**,僅以研究報告存檔。

**觸發開 PLAN 的條件**:
- 實際 race 受害案例發生 ≥1 次
- YOLO dogfood 使用率顯著提升,race 頻率上升
- 使用者主動要求收斂此風險

**相關**:BUG-049(修復後暴露此議題)、PLAN-020(YOLO dogfood)、`_report-yolo-pty-race-condition-analysis.md`(完整研究報告)、GP059(dogfood-driven bug discovery)

---

## L078 - 2026-04-19 — BUG-043 真根因追溯(「Worker YOLO 偶發失效」CLOSED 決策誤判)

**情境**:BUG-043 於第八 session 複測「正常」後 CLOSED,當時歸因為「疑為 BUG-046 副作用誤判」。第十 session 修復 BUG-049(bat-notify TLS 漏修)後追溯發現,BUG-043 的真根因**很可能就是 BUG-049 的早期徵兆**。

**當時決策(第八 session)**:
- 使用者回報「Worker YOLO 偶發失效」
- 複測一次正常 → 塔台標 CLOSED
- 備註:「複測正常,疑前期觀察為 BUG-046 副作用誤判(dispatcher 阻擋 + 手動派發不注入 CT_MODE → banner 缺失)」

**當時忽略的線索**:
- 「正常」複測可能只是 notify 偶然成功送達
- 使用者可能無意間手動觸發(輸入 `T#### 完成`)
- BUG-046 修復期間 dispatcher 層不穩,可能掩蓋了 bat-notify 層的 silent hang

**新事實(第十 session)**:
- T0205 修復前,bat-notify 100% silent hang(log 只有 invoke + parsed,無 send/exit)
- BUG-046 CLOSED 後(T0202b 解鎖 dispatcher),BUG-049 症狀應該 100% 重現,但仍標為「已 CLOSED」
- BUG-043 CLOSED 決策**錯誤**:真根因未確認,bug 從未被真正修復

**教訓**(呼應 GP058「偶發症狀不應快速 CLOSED」):
1. 「偶發」bug 複測「正常」只是**觸發到另一條成功路徑**,不等於根因消除
2. 類似 BUG 重複浮現時,**主動回頭追溯歷史 CLOSED** 是否為同根因
3. CLOSED 決策應附根因證據,不只是「這次沒事」

**本 L 不改 BUG-043 狀態**(已 CLOSED 保留歷史紀錄),但本 L 作為「決策追溯」存檔,提醒未來遇到類似症狀時避免重蹈覆轍。

**相關**:GP058(偶發症狀不等於根因消除)、BUG-043(已 CLOSED 誤判案例)、BUG-049(真根因)、第八 session 紀錄

---

## L079 - 2026-04-19 — FileTree useEffect deps race 模式(本專案易再出現)

**模式**(`src/components/FileTree.tsx:77-91` 修復前狀態):
```ts
useEffect(() => {
  if (!entry.isDirectory || !expanded || children !== null || loading) return  // ← guard 含 loading
  let cancelled = false
  setLoading(true)              // ← effect 內部 setState 自身 dep
  asyncWork().then(...).catch(...)
  return () => { cancelled = true }
}, [..., loading])               // ← loading 在 deps
```

**race window**:
1. `setLoading(true)` → state 變 → deps 變 → effect 重跑
2. 重跑時 cleanup 執行 → `cancelled = true`
3. guard `loading===true` early return,真正 work 不再執行
4. async resolve 時 cancelled 為 true → skip 所有 setState
5. 結果:loading 永遠卡 true,UI 顯示 `...` 永久 stuck

**修復**(T0213 Option A,commit `f839dc0`):
- 從 deps 移除 `loading`
- 從 guard 移除 `loading`
- `children !== null` 已負責「成功後不重抓」
- collapse → re-expand 由 cleanup `cancelled=true` 處理 stale promise
- duplicate dispatch 不會發生(因 expanded 才會進)

**本專案易再出現的場景**:
- 任何 controlled async load 元件(autocomplete / 樹狀結構 / 無限滾動 / 圖片預載)
- 任何 `setLoading(true)` + deps 含 `loading` 的組合

**檢查清單**(寫此類 hook 時必過):
- [ ] `loading`(或同類 self-set state)是否在 deps?
- [ ] guard 條件是否依賴 self-set state?
- [ ] 二者其一存在 → 改用 ref 或從 deps/guard 移除

**AI 驗收限制**:此類 race 純 code walk 看不出來,需 runtime smoke test 或 React Testing Library 跑 effect cycle。

**相關**:T0207(引入 race 的 commit)、T0208(AI 驗收漏抓,觸發 GP060)、T0213(修復 commit)、GP060(AI 驗收 runtime 限制)

---

## L080 - 2026-04-19 — 塔台 YOLO 模式派發確認債

**問題**:
塔台 `auto-session: yolo` 配置下,使用者明確選擇 A/B/C 後(例如「派研究工單」、「修 Option A」),塔台仍習慣性顯示派發 panel + 問「派發?[A/B/C]」,造成**重複確認債**。

**違反 YOLO 語意**:
- yolo = 「Worker 自動送出 + 塔台自主決策下一張」
- 使用者已給方向 = 決策已成立,塔台應直接執行
- 重複確認 = 塔台退回 ask 模式行為,變相變回非 yolo 工作流

**正確邏輯**:
| 節點 | YOLO 行為 |
|------|---------|
| 需求對齊 | 問(必要,YOLO 不跳過對齊) |
| Q1/Q2/Q3/Q4 設計選擇 | 問(待決策節點) |
| 風險決策(刪檔、force push) | 問(safety) |
| 已決策後的執行(派發、commit、sync) | **直接做,不問** |

**錯誤示例**(本 session 觸發):
```
使用者:「C(派研究工單)」
塔台:「派發?[A] 執行 / [B] 只顯示 / [C] 微調」  ← 多餘
```

**正確示例**:
```
使用者:「C」
塔台:[直接執行 dispatch,顯示結果]
```

**檢查時機**:
- 每次塔台準備出 [A/B/C] 選項時,自問:「使用者剛剛是否已給方向?」
- 是 → 跳過確認,直接執行
- 否 → 才出選項

**相關**:GP061(塔台主動性)、本 session 修正紀錄

---

## L081 - 2026-04-19 — BUG-047 三 session 連環解 → 萃取 GP065/GP066/GP042 UPDATE

**觸發**:第十六 session BUG-047 smoke pass + BUG-051/052 雙 CLOSED 後執行 `*evolve`,三連環全綠觸發學習萃取。

**萃取來源**:
- 第十四 session:T0219(PLAN-021 UX,非 BUG-047 直接相關但鋪路)
- 第十五 session:T0220 research(3 min)→ T0221 fix(5 min)
- 第十六 session:T0222 research(3 min,破紀錄)→ T0223 fix(4 min)

**萃取三條 pattern(均分流到 Layer 2 global)**:

1. **GP065** — Worker 從套件源碼挖跨環境 ground truth(擴展 GP054)
   - 實例:T0222 讀 `install.cjs:174-178` 證實 `claude.exe` 跨平台檔名,省 macOS/Linux 實機驗
   - 價值:research 壓縮下限破 ~7-13x

2. **GP066** — T 修復連擊(分層拆解 vs 單張大工單)
   - 實例:BUG-047 root → T0221 修 A 面 → T0222 挖 B 面(BUG-052) → T0223 合併修
   - 價值:分層比單張大工單快 6-8x,單張失敗可 Renew 不影響其他層

3. **GP042 UPDATE** — Worker time 連 42+ hit,升 Skill 條件全達
   - 覆蓋:13+ 工單類型 / 5+ session / research + code fix 雙面穩固
   - 下一步:`/ct-evolve --skill worker-time-estimation` 建議下 session 執行

**候選晉升**:✅ 三條均已晉升 Layer 2(`~/.claude/control-tower-data/learnings/patterns.md`),本條為紀錄 pointer。

**相關**:GP065 / GP066 / GP042 UPDATE(Layer 2)、BUG-047/051/052(本專案 tracker)、T0220-T0223(本專案工單)

---

## L082 - 2026-04-20 — 塔台狀態欄位必須嚴格遵守 state machine,不自創語意詞彙

**觸發情境**:
第十六 session *rescan 時,塔台標 T0197 狀態為「🗑️ SUPERSEDED」以表達「被後續工單鏈取代」。使用者立即回報:**CT panel UI 顯示為 Pending**,非預期。

**根因**:
CT panel(`src/types/workorder*`、parser)只認 state machine 中的 standard states:
- 工單:📋 TODO / 🔄 IN_PROGRESS / 👀 REVIEW / ✅ DONE / ⚠️ PARTIAL / ❌ FAILED / ❌ BLOCKED / ⏸ PAUSED / 🔥 URGENT
- BUG:📂 OPEN / 🔧 FIXING / ✅ FIXED / 🧪 VERIFY / 🚫 CLOSED / ⛔ WONTFIX
- PLAN:💡 IDEA / 📋 PLANNED / 🔄 IN_PROGRESS / ✅ DONE / 🚫 DROPPED
- EXP:🧪 EXPLORING / 📊 CONCLUDED / 🚫 ABANDONED

未知狀態(如 SUPERSEDED / DEPRECATED / OBSOLETE / MERGED)→ parser fallback → UI 顯示錯誤(Pending/Unknown),**tracker 同步也會出錯**。

**反模式**:
塔台為表達更精確的情境(「被取代」「合併到其他工單」「過期作廢」),自創新 state 值

**正確做法**:
- 用 standard state(工單→ DONE / FAILED;BUG → CLOSED / WONTFIX)
- 在狀態欄的**備註括號**內說明特殊情境
- 範例:`✅ DONE(純研究交付,無 commit;被 T0198-T0223 鏈取代)` ← T0197 修正後格式

**檢查清單**(修改任何 T / BUG / PLAN / EXP 狀態前):
1. ❓ 這個 state 值在 `_local-rules.md` 或 SKILL.md state machine 裡嗎?
2. ❓ 若不在 → 改用最接近的 standard state + 備註
3. ❓ 若真有需求新增 state → 先更新 state machine + CT panel parser(不只改工單)

**相關**:
- CT panel state machine 規格:`src/types/*-tracker.ts` 的 `sectionToStatus` / state mapping
- 本專案 local-rules.md「擴充單據類型」段落(state 流)
- Core skill SKILL.md「狀態符號與流轉」段落

**候選晉升**:✅ candidate: global(所有專案的 CT panel parser 都可能有同問題,pattern 通用)

**來源**:第十六 session T0197 rescan 升級操作,使用者即時回報 UI 不符預期(2026-04-20)

---

## L083 - 2026-04-20 — 工單建議 flag 與實際派發 flag 不一致(yolo dogfood 三連觀察)

**觸發情境**:
PLAN-025 yolo 三連擊(T0225/T0226/T0227)期間,Worker 在工單「建議派發指令」區塊給出一組 flag(例如 `--mode on`),但塔台實際派發時依據 session 的 `auto-session: yolo` 覆蓋成 `--mode yolo`。三次連續發生,使用者需跨 session context 才能察覺。

**根因**:
Worker skill 的建議組態來源為工單本身(靜態),塔台派發時讀 session/project config(動態)。兩者不同步,Worker 無從得知塔台會覆寫哪些 flag。

**反模式**:
- Worker 撰寫建議派發指令時硬編 `--mode X`,未加「實際以塔台 config 為準」提示
- 塔台派發時未在面板顯示「建議 vs 實際」差異

**正確做法**(本專案 dogfood 結論):
1. Worker 建議區塊前綴「若 session 無覆寫則:」
2. 塔台派發面板加一行「flag diff」(建議 vs 實際),不一致時高亮
3. 若差異屬預期(yolo 覆寫 on)→ 無行動;若意外(使用者手動 `--mode off` 但塔台仍送 yolo)→ 暫停並詢問

**觀察 hit 次數**:3(T0225/T0226/T0227 連續三張 yolo 工單)

**相關**:
- `~/.claude/skills/control-tower/references/auto-session.md` § Mode 與互動旗標協定
- GP063 IPC boundary 注入(概念類比:Worker 撰寫時不假設塔台決策邏輯)

**候選晉升**:🟡 candidate: global(若其他使用 worker skill 的專案也出現 flag drift,再晉升)

**來源**:better-agent-terminal PLAN-025 yolo 三連擊 dogfood(2026-04-20 本 session)

---

## L089 - 2026-04-22 — 跨專案 DELEGATE 連續派發,本端塔台角色降為追蹤中心

**觸發情境**:
第十八 session 中,CT-T009(v4.3.3)→ CT-T010(v4.4.x meta-PLAN)連續兩張跨專案 DELEGATE 工單派發到 BMad-Guide。本端(BAT)塔台的角色從「執行主體」降格為「追蹤中心 + 回填站」,後續實際工作(主 PLAN 拆解 / Phase 工單派發 / Worker 進度追蹤)由對端 repo 塔台接手。

**模式(本輪觀察)**:
- 本端只保留 `_cross-references.md` + 對端 commit hash 追蹤表
- 不複製對端 PLAN 或工單內容到本地(避免雙端 drift)
- 本地 PLAN(如 PLAN-028)定位為「dogfood 驗證追蹤」,不試圖主導
- 等對端回報主 PLAN 編號後,才回填本地追蹤 PLAN 與 `_cross-references.md`
- 本 session 在派完 CT-T010 後即告結束(BAT 任務完成分界線清晰)

**反模式**(未發生但須警惕):
- 本端塔台複製對端 PLAN 進度到本地 state(雙端同步成本爆)
- 本端 consumer 自己開 fork 實作 skill 改動(等同 consumer 變 skill 維護者,drift 災難)

**相關**:
- GP072(本 session 萃取的 Global pattern — 三層驗證分工)
- `_cross-references.md` 首建(2026-04-22)
- L088 ⭐ / GP070 ⭐ devcontainer drift 根因教訓(同系列:分工邊界模糊 → drift)

**候選晉升**:🟡 candidate: global(本模式還在驗證,等 CT-T010 → Phase 1-4 整個迴圈跑完再評估升 GP)

**來源**:better-agent-terminal 第十八 session CT-T009/T010 連續 DELEGATE(2026-04-22)

---

## L090 - 2026-04-22 — BAT 專案:preload + electron.d.ts 必須同步維護

**類型**:Project pattern(BAT 特有架構)
**觸發**:Electron 加新 IPC API 時

**問題**:
- T0230 Worker 加 `claude:detectRuntime` IPC + preload bridge,**漏補** `src/types/electron.d.ts`
- T0232 Worker 實作 UI 呼叫該 API 時 tsc 報 `TS2339: Property detectRuntime does not exist`
- 必須就地補 d.ts 宣告才能推進

**正確模式**(BAT 加新 `window.electronAPI.xxx.yyy` 時的三檔同步):
1. **`electron/main.ts`**:`registerHandler(channel, async (ctx, ...args) => ...)` 實作
2. **`electron/preload.ts`**:`xxx: { yyy: (args) => ipcRenderer.invoke(channel, args) }` bridge
3. **`src/types/electron.d.ts`**:對應 TypeScript interface 宣告

**反模式**:
- 只改 preload,沒補 d.ts(tsc 會爆,但 Worker 可能沒跑 tsc 就交)
- 先改 d.ts,沒實作 main handler(runtime call 會失敗但 compile 過)

**檢查 checklist**:
- [ ] main.ts handler 註冊
- [ ] preload.ts bridge(`window.electronAPI.xxx.yyy`)
- [ ] electron.d.ts type 宣告
- [ ] `npx tsc --noEmit` 綠

**來源**:
- T0230 Worker 漏補 → T0232 Worker 發現 → T0235/T0234 沒再犯
- 2026-04-22 PLAN-027 Phase 1

**候選晉升**:本規則限 BAT 專案(electron + preload 分離架構),不升 Global

---

## L091 - 2026-04-22 — BAT Worker 實作效率係數:research R5 估 ÷ 實際 ≈ 4-5x

**類型**:Project observation
**觸發**:Research 類工單交付 R5 拆單估時後,計算 Phase 實作工單效率

**觀察**(2026-04-22 PLAN-027 Phase 1):

| # | R5 估 | 實際 | 倍率 |
|---|------|------|------|
| T0230 | 60 min | 4 min | 15x |
| T0231 | 45 min | 10 min | 4.5x |
| T0232 | 60 min | 14 min | 4.3x |
| T0233 | 45 min | 15 min | 3x |
| T0235 hotfix | 45 min | 11 min | 4.1x |
| T0234 | 30 min | 9 min | 3.3x |
| **合計** | **285 min** | **63 min** | **~4.5x** |

**解釋**:
- Research(T0229)把 scope 拆得很細,Worker 不需再判斷架構問題
- Worker 可直接引用研究報告的具體 regex / API / decision tree
- yolo 模式省去來回確認時間
- 型別 + IPC 框架已在前一張工單 freeze,後續工單 plug-in 即可

**應用**:
- R5 估時**不修正**(保留保守估計給排程用)
- 心理上可知道 **Phase 1 實際 1-2 小時可收**,不用卡整天
- 若某張工單實際 > 估的 1x(不打折),可能需要 Renew 或檢查 scope

**反模式**:
- 用實際時間重估下個 Phase → 造成排程緊繃
- 誤認 Worker 能力無限 → scope 失控

**來源**:2026-04-22 PLAN-027 Phase 1 全程量測(本 session)

**候選晉升**:本規則限 BAT + PLAN-027 這類「Research 先行 + 明確 R5 拆單」模式,不升 Global(其他專案 workflow 可能不同)


---

## L092 - 2026-04-23 — Worker Step 合併/跳過決策的合理條件(對照 D062)

**觸發條件**:Worker 收到多 Step 工單,主動合併或跳過某 Step
**規則**:對照 D062「Worker 無狀態原則」,Worker 合併/跳過 Step 合理的條件:
- 有明確外部約束(如 VSCode 單例鎖、OS 層檔案鎖定)使獨立 Step 無法執行
- 合併後產出符合原 Step 驗收標準
- 回報區明確記錄「跳過/合併理由」讓塔台可審查

**案例**:T0242 Worker SKIP Step 2 + 合併 Path A→B,理由為 VSCode 單例鎖阻止獨立測試 dir/ mode;塔台事後認可
**反模式**:Worker 為省時間合併 Step 但未記錄理由,塔台無從審查
**候選晉升**:🏠 Project(本規則與 BAT 的 Worker 風格強相關,跨專案 Worker 行為可能不同)

---

## L093 - 2026-04-23 — BAT 打包版啟動失敗 zombie 進程殘留

**觸發條件**:BAT(或類似 Electron multi-window)打包版啟動崩潰後重試
**症狀**:Task Manager 殘留 3 個 `BetterAgentTerminal.exe` 進程(主程序 + 2 個 child windows),uninstall 前未清除會導致新版安裝時檔案鎖定
**對策**:
- Windows NSIS installer uninstall 前**強制 `Stop-Process`** 所有相關進程
- 或在 installer 加 `!define FILESMUSTMATCH` + kill logic
- 使用者 workaround:Task Manager 手動結束所有 `BetterAgentTerminal.exe` 再跑 installer
**候選晉升**:🏠 Project(BAT 專屬,其他 Electron app 進程名不同)

---

## L094 - 2026-04-23 — 研究工單 Worker 不總需要觸發使用者互動

**觸發條件**:研究型工單標 `intervention_type: context-dependent` + `互動模式: enabled`
**規則**:`context-dependent` 是**允許**互動而非**強制**互動。若 Worker 判斷純靜態分析(讀檔 + grep)已可收斂到單一根因,應直接完成不需提問。
**案例**:BUG-058 T0246(7 分鐘,0 互動)純靜態分析定根因 — 讀 `package.json` build.extraResources + grep `import` statement + 比對 filter glob,三步收斂到「filter 漏列 `_bat-*.mjs`」;推薦方案 A + 預防建議一次到位
**反模式**:Worker 機械地問「$BAT_HELPER_DIR 路徑?」之類可自行推斷的問題,增加使用者打擾
**塔台學到**:寫研究工單時指引要包含「若能靜態收斂則不需提問」,避免 Worker 過度保守
**候選晉升**:🏠 Project(本觀察對應本專案 Worker 風格與塔台寫工單習慣,其他專案 Worker 行為可能不同)

---

## L095 - 2026-04-23 — Packaging regression 的 4-workorder hotfix pattern 候選

**觸發條件**:packaged runtime 出現缺檔 / 漏打包 / 路徑錯誤類 regression,已有 release 版本出事
**pattern 草稿**(4 張工單鏈路):
1. **研究工單**(`research` + `context-dependent`):靜態分析 build config + import graph + 歷史先例比對 → 定根因 + 推薦修復方案 + 預防建議
2. **修復工單**(`execution` + `fire-and-forget`):按研究結論做最小補丁 + 本機 `build:dir` 快速驗證
3. **預防工單**(`execution` + `fire-and-forget`):新增 build-time static check 防同類 regression 復發
4. **Release 工單**(`execution` + `fire-and-forget`):本地 CHANGELOG + bump + commit,push/tag 留給使用者手動觸發 CI

**時間證據**(session 24 實測):
- T0246 研究 7 分鐘
- T0247 修 10 分鐘(含 build:dir)
- T0248 預防 60 分鐘(含 CLAUDE.md 文件)
- T0249 release 6 分鐘
- 總計 ~1.5 小時 從發現 BUG 到本地 commit ready

**當前狀態**:1 次觀察(BUG-058),候選 playbook 化
**晉升條件**:累積 2-3 次類似 packaging regression 驗證相同鏈路 → `*evolve --playbook` 升 `_playbooks/packaging-regression-hotfix.md`
**候選晉升**:🏠 Project(BAT 特有 release 流程與硬規則「塔台不 push」);若跨專案 3 次驗證 → Global

---

## L096 - 2026-04-23 — VSCode 同開鎖 electron-builder asar(本機 build 環境 gotcha)

**觸發條件**:Windows 本機跑 `npm run build:dir` / `build` / `build:release`,同時 VSCode workspace 開在專案根
**症狀**:electron-builder 清舊 `release/win-unpacked/` 失敗 — `app.asar` 報 `The process cannot access the file because it is being used by another process`(Access Denied)
**根因推測**:VSCode 的 file watcher / Indexer / 背景 linter 掃 167 MB asar 時持 file handle 不放
**解法**:
- **最簡單**:build 前關 VSCode(或 Git Bash 跑 `code --reload-window` 先關掉 watcher)
- **繞過**:`npx electron-builder --dir --config.directories.output=release-<tag>` 換新 output dir
- **根治**:加 `release/` 到 VSCode `files.watcherExclude` + `search.exclude`(可 project 設定)
**不適用場景**:GitHub Actions CI 無此問題 — 不開 VSCode,走乾淨 runner
**候選晉升**:🏠 Project(Windows + BAT + VSCode 三件組特有)
**相關**:PLAN-013(已 DROPPED,scope 不同但起源相同)、Session 24 T0247 Worker 遭遇實錄

---

## L100 - 2026-04-25 — Install hook + auto-update 同根因模式(BAT embedded claude SDK 專屬)

**觸發條件**:dev 環境出現 `<binary>.old.<ts>` 殘留 + packaged 環境出現 binary missing 兩類觀測同時或先後出現

**模式描述**:
BAT 內嵌 `@anthropic-ai/claude-code` SDK 作為 default agent runtime。該 SDK 行為:
- **dev 環境(npm install 階段)**:install hook 走 update flow,把 `node_modules/@anthropic-ai/claude-code/bin/claude.exe` rename 成 `claude.exe.old.<ts>`,然後 `npm install -g` 到使用者 npm prefix
- **packaged 環境(BAT runtime spawn)**:auto-update flow 走相同邏輯,把 `app.asar.unpacked/.../bin/claude.exe` rename 成 `.old.<ts>`,然後安裝到使用者 npm prefix(不在 BAT 路徑)
- **共同根因**:embedded claude CLI 在所有環境皆走 update flow,rename + 重新安裝到固定 npm prefix path

**反例(分頭調查的浪費)**:
- BUG-055(2026-04-23):dev `claude.exe.old.<ts>` 殘留,當時誤判為 install hook 小瑕疵 → WONTFIX
- BUG-059(2026-04-25):packaged `claude.exe` missing 導致 worker session 整條鏈路斷 → 起初當作獨立 packaged regression 調查
- T0250 反組譯後發現:**兩者同根因**,都是 update flow 觸發 binary rename + npm-global 安裝

**正確模式**:當 BAT 出現「dev 殘留 + packaged regression」雙報告時:
1. **第一反應**:cross-ref 檢查兩條 BUG 是否同根因,不要拆 2 個獨立 BUG 並行修
2. **研究方法**:T0250 反組譯模式,讀 SDK source code 找 update flow(對照 GP092)
3. **修復方法**:spawn env flag 注入(對照 GP094,T0251 `DISABLE_AUTOUPDATER=1`)
4. **驗證方法**:dev `npm install` 後檢查 `.old.*` 殘留 + packaged spawn 後檢查 binary 完整性,**兩端同步驗證**

**為什麼這是 Project 而非 Global**:
- BAT 同時管理 dev runtime + packaged runtime + embedded SDK 三件組,結構特殊
- 一般專案只面對單一 runtime 場景(dev OR packaged),不會碰到雙端同根因
- 套件名稱 `@anthropic-ai/claude-code` 是 BAT 專屬依賴

**通則的部分(已晉升 Global)**:
- GP092(反組譯研究):本 L100 的研究方法
- GP093(WONTFIX reopen trigger):BUG-055 的反例教訓
- GP094(spawn env flag):本 L100 的修復方法

**相關**:
- D086 / D087 / D088(session 25 三條決策)
- BUG-055 / BUG-059(同根因雙閉環)
- T0250 / T0251(研究 → 修復鏈)
- GP092 / GP093 / GP094(本輪同 session 萃取的通則)

**狀態**:🟢 reliable(本 session 同時跨 dev + packaged 兩端驗證,T0251 commit `426d6fc` AC1-5 全綠)

---

## L101 - 2026-04-25 — YOLO + interactive enabled 但零互動的邊界判斷力（BAT 客製合併場景）

**情境**：T0258 工單元資料 `互動模式: enabled`，本意是給 ClaudeAgentPanel.tsx 重客製的 cherry-pick 手併「保留詢問空間」（BAT_BUILTIN_MODELS / MODEL_PRICING / worker / supervisor 等客製）。

**結果**：Worker 全程零互動完成 4 個 cherry-pick（含 #6 empty / #7 conflict 解 / #8 auto-merge），所有決策點都自主處理。

**Worker 自主決策點清單**：
1. #6 empty commit 是否保留 → 看到 BAT 已抽 fn `chat-markdown.ts` 套同等修復 → 採 empty + trailer 路線
2. #7 `autoCompactWindow` 兩行如何處理 → grep BAT `setModel` 簽名確認不含此參數 → 丟棄
3. #5 ClaudeAgentPanel/CodexAgentPanel 採 ours / theirs → 看到 stage 1/2/3 + working tree 比對得到「使用者已採 ours」線索 → 沿用
4. #8 fork-session abort flow → git auto-merge 無 conflict → 直接 commit

**收穫**：
- `interactive enabled` ≠ 「Worker 必須問」，是「給 Worker 詢問權」
- Worker 邊界判斷力的觸發條件：**決策點是否有可從 repo 內挖出的明確線索**
  - 有線索（grep / git history / 既有抽 fn / 簽名變動）→ 自主處理
  - 無線索 / 多種合理解 → 觸發互動詢問
- ClaudeAgentPanel 重客製不等於「逢改必問」— 客製欄位 vs 行為修復可分流

**對 BAT 工單派發的啟示**：
- 重客製檔的 cherry-pick 不必預設互動 enabled，可先試 disabled fire-and-forget
- 若 Worker 回報 BLOCKED 或 Renew → 那次再升 enabled
- 此模式可省下 ~10-15 min/工單的「等使用者回應」wall time

**反例邊界**（何時 enabled 真的需要）：
- 客製欄位 vs upstream 行為修復**直接衝突**且雙方都有合理理由
- 客製功能的測試不存在 → 改了不知道有沒有破

**證據**：
- T0258（2026-04-25）：4 個 cherry-pick + version.json + 母工單收尾，wall ~20 min（vs 估 40-60 min），零互動，零 Renew

**狀態**：🟢 reliable（本專案場景重複觀察 2 次 — T0254 + T0258）

**相關**：
- L094（研究工單 Worker 不總需要觸發使用者互動）：本 L 是 implementation 工單版本
- GP084（研究型工單神速交付三要素）

---

## L102 - 2026-04-25 — Verification 工單必須明示 build 層級（compile / full / packaged）

**情境**：T0259 工單頭寫 `npm run build`，但 BAT 的 `npm run build` 完整鏈是 `verify-native-modules → verify-helper-bundle → vite build → electron-builder`，最後一步 NSIS installer 打包與「verification 工單不跑 packaged installer」精神衝突，且 wall time 估計 5-10 min 不足以跑完 electron-builder。

**Worker 折衷**：自行改跑 `npm run compile`（= vite build 4 entries）。AC1 字面未通過但精神上達成。

**根因**：BAT 的三層 build chain 有不同成本與目的：
| 層級 | 命令 | wall time | 目的 |
|------|------|----------|------|
| compile | `npm run compile` | ~1-2 min | TS / vite 編譯級驗證（無 native build 確認） |
| full | `npm run build` | ~5-8 min | + native modules / helper bundle 靜態驗證 |
| packaged | `npm run build` 全鏈 | ~10-15 min | + electron-builder NSIS 實機可裝 |

**對工單模板的修正**：
- Verification 工單 AC 必須明示「驗收哪一層」
  - 例：`AC1: vite compile exit 0`（layer = compile）
  - 例：`AC1: full build chain exit 0（含 verify-native）`（layer = full）
  - 例：`AC1: packaged installer 可裝（NSIS 重裝測試）`（layer = packaged）
- Wall time 預估必須對齊指定層級
- 嚴格禁止段必須對齊（compile 層不跑 dev server，full 層不跑 NSIS 等）

**對塔台派發的啟示**：
- cherry-pick / 純 source 改動 → compile 層驗收即可
- native module / packaging 配置變動 → full 層
- release 前最終驗收 → packaged 層（必須跑完 NSIS 實機重裝，BUG-058 教訓）

**Worker 折衷處理範例**（T0259）：
1. 觀察工單命令與精神衝突 → 不盲跑
2. 折衷選擇 + 明確標註「採用偏離」段落
3. 回報塔台「若堅持 full / packaged，請另派工單跑」

**證據**：
- T0259（2026-04-25）：採折衷跑 compile 層通過，明確列出偏離原因 + 替代命令選項

**狀態**：🟡 candidate（首次觀察，需在 release / hotfix 場景再次驗證模板對齊）

**相關**：
- GP097（Verification 工單必跑 baseline diff 校驗）：本 L 是 build 層級維度的補充
- L095（Packaging regression 的 4-workorder hotfix pattern）：對應 packaged 層 verification

---

### L-cand-098: Worker bundle/layout 策略授權邊界（candidate: global）

**情境**：派 PLAN-007 Phase 1 工單時，spec doc 在某些技術選擇上故意留 2-3 個選項供 Worker 自決：
- T0270：channel set 名稱以 codebase 實際為準（spec 列表是建議）
- T0271：native rebuild「複製 host / 在 worker 重 build / 環境變數降級」三選一
- T0272：bundle layout 「A: esbuild entry / B: bat-server.mjs CLI」二選一

**觀察**：3 樣本 Worker 全部能：
1. 拿到「[A]/[B]/理由」表格後自決
2. 在回報區明確勾選 + 解釋理由
3. 選擇結果都合理（後續工單可順利接力）

**塔台行動**：
- 工單模板加「Worker 自決區段」格式：選項清單 + 必填理由
- 派工 spec 凍結但留 2-3 個技術選項是「合理 scope」而非「規格不完整」
- 反例：超過 3 個選項或選項間 trade-off 巨大 → 應派研究工單先收斂

**儲存目標**：candidate global（觀察 5+ 樣本後晉升 GP）

**證據**：T0270/T0271/T0272（2026-04-26 session 28）

---

### L-cand-099: Worker 主動補強的容忍邊界（candidate: global，延伸自 session 28 前段觀察）

**情境**：Worker 在執行工單時做出「scope 邊緣補強」或「為 AC 達標的必要前置改動」，塔台應容忍。

**樣本**（session 28，5 樣本）：
- T0268：補 IPC type 同步、ProfileManager.update setter 擴 8、多寫 4 tests（**容忍**：邊緣補強）
- T0270：channel set 校正（fs:changed 字串非物件、workspace:* 排除）（**容忍**：codebase 對齊）
- T0271：移除 Windows claude.exe 改 wrapper（278→124 MB）（**容忍**：bundle 體積優化符合 spec 精神）
- T0272：secrets.ts/remote-server.ts/certificate.ts 三檔擴 plain-Node 相容（**容忍**：AC 達標的必要前置）

**邊界**：
- ✅ scope 邊緣補強（type 同步、setter 補齊、額外 test）
- ✅ codebase 校正（channel name、file path 對齊實際）
- ✅ AC 達標的必要前置（既有檔擴 compat 才能讓新檔跑起來）
- ✅ 符合 spec 精神的優化（bundle 體積、命名修正）
- ❌ scope 外新功能（spec 沒提的新 interface / 新檔案 / 新依賴）
- ❌ 重寫既有 class（即使 Worker 認為設計不好）

**塔台行動**：
- 收到「主動超出範圍項」回報時，先比對是否落在容忍邊界內
- 若符合 → 收下不問
- 若超出 → 在 _learnings 記錄並考慮補開後續工單評估
- 預期所有 PLAN-007 後續工單都會有「主動補強」項，視為常態

**儲存目標**：candidate global（5 樣本一致，觀察跨 PLAN 後晉升 GP）

**證據**：T0268-T0272（2026-04-26 session 28）

---

### L-cand-100: Phase 收尾觸發 *evolve 是天然檢查點（candidate: global）

**情境**：本 session 連續派 5 張 impl 工單後，Phase 1 自然完成。塔台在 Phase 1 → Phase 2 邊界自主暫停，提示「[A] 繼續 / [B] *evolve / [C] 收工」三選項。

**觀察**：
- Phase 邊界 = 5 張工單累積學習已達批次萃取門檻
- 比起每張 *evolve（成本高）或 session 結束才 *evolve（候選散）
- 比起時間切（如「每 90 min 跑一次 *evolve」）
- Phase 邊界是任務語意上的天然斷點，候選量適中、相關度高

**塔台行動**：
- 大型 PLAN 拆 Phase 時，Phase 完成 = 自動觸發 *evolve 提示
- Phase 內每張完成 = YOLO 自動派下一張，不打擾
- Phase 收尾 = 強制詢問 [A]/[B]/[C]

**儲存目標**：candidate global（首次驗證，觀察 3-5 個 PLAN 收尾後晉升）

**證據**：PLAN-007 Phase 1 收尾（2026-04-26 session 28）

**相關**：GP100（YOLO 鏈式派發）— 本 L 是 YOLO 模式的暫停時機補充

---

### L101: BAT remote 改 plain-Node 相容性的 3 個既有檔（project-only）

**情境**：T0272 為了讓 bat-server.mjs 在 plain Node（非 Electron）環境跑起來，對既有 PLAN-018 落地的 3 個檔做 lazy-detect / fallback 擴充。

**修改檔**：
- `electron/remote/secrets.ts`：lazy-detect secret strategy（避免 headless 直接 import `electron` 失敗）
- `electron/remote/remote-server.ts`：補 token rotation / cert renewal / custom certificate provider / plain Node version fallback
- `electron/remote/certificate.ts`：補 `FileCertificateProvider`

**對後續 PLAN-007 工單的影響**：
- 觸碰這三檔的工單預期已有 plain-Node path，不需重新處理
- 觸碰其他 `electron/remote/` 檔案時要注意是否仍有 `electron` hard import

**儲存目標**：project-only（本專案 fact，非 generalizable pattern）

**證據**：T0272 worktree commit `1fbb0bd`（2026-04-26）

---

### L102: PLAN-007 Phase 1 Bundle layout B（project-only）

**決策**：T0272 拍板採 layout B：
- `scripts/bat-server.mjs` 是 CLI entry（含 parseArgs / signal handler / factory call）
- `electron/remote/server-entry.ts` 是薄殼 re-export factory + helper
- `build-server-bundle.mjs` 把 `bat-server.mjs` 放 `staging/bin/` + `server-entry.js`/`headless-entry.js`/`lockfile.js`/`dataDir.js` 放 `staging/electron/remote/`

**對後續 Phase 2/3/4 工單的影響**：
- WSL/Docker/SSH 設定 wizard 透過遠端 spawn `node bin/bat-server.mjs` 啟動 server
- bat-server.mjs 的 flag 介面（`--data-dir` / `--port` / `--bind-interface` / `--token`）是 wizard 與 server 的契約
- 不要改 layout（B 已凍結）

**儲存目標**：project-only

**證據**：T0272 工單 Bundle layout 策略選擇 [x] B（2026-04-26）

---

## L103 - 2026-04-26 — BAT 內部終端 yolo 派發 shell preference 第二張起 fallback bug 模式

**情境**:BAT Settings 指定 shell=git bash + agent=codex cli。塔台用 `bat-terminal.mjs --notify-id ... --workspace ... --mode yolo --no-interactive --agent default --prompt "/ct-exec T####"` 鏈式派發。**第一張正確**(git bash + codex),**第二張起錯誤**(PowerShell + codex)。

**根因**(T0281 確認 H4):`terminal_create` IPC handler 從沒 resolve / pass persisted shell preference,PTY fallback 到 Windows process platform 預設(pwsh)。

**修復**:抽 `electron/shell-path-resolver.ts` 共用模組,`electron/main.ts` 改呼叫此 resolver 統一處理 shell 解析路徑。

**為什麼是 BAT 專屬模式**:
- BAT 的 yolo 派發走「外部 process spawn → 內部 IPC → PTY」鏈
- 第一次 cold start 時某條件成立讓 Settings 路徑被觸發(待後續調查)
- 後續派發走 PTY fallback,bypass Settings 路徑 → 命中 platform 預設

**塔台行動**:
1. **後續若遇「第一次正確、第二次起錯」類症狀**,優先檢查 shell preference / agent resolution / IPC payload 的 fallback path
2. **BAT 內部終端派發工單 AC 必須驗 shell preference**:第一次派發後立刻派第二張驗 shell 正確
3. **Phase 4 派發作為 live regression**:6 連發若全部 git bash → BUG-060 CLOSED

**反例**(不是此模式):
- 一致性錯誤(每次都錯):走「sample 1 vs platform default」路徑
- 偶發錯誤(時對時錯):race condition / timing

**儲存目標**:project-only(BAT 專屬,因為依賴 BAT terminal 架構)

**證據**:
- session 30 T0277(正確)→ T0278/T0279/T0280/T0281 連續 4 張錯誤
- T0281 commit body 標 H4 命中

**相關**:BUG-060 / T0281 / L090(preload + electron.d.ts 同步)

---

## L104 - 2026-04-26 — Bugfix 工單 commit body 必須明列「根因:H<#> + 一句話」

**情境**:T0281 commit body:
```
fix(yolo): BUG-060 apply persisted shell setting to remote worker terminals

工單:T0281
BUG:BUG-060
根因:H4 remote terminal creation never resolved/passed the persisted
shell preference, so PTY fallback defaulted to PowerShell on Windows.
```
後續看 git log 即可一眼追溯,**不需要回看工單檔**。

**塔台行動**:
1. **Bugfix 工單模板新增 AC**:「commit body 含『根因:<證據編號> + 一句話說明』」
2. **多假設工單**(像 T0281 列了 H1-H4):commit body 明列哪個假設命中,prevent 後續 regression 重新驗證所有假設
3. **塔台分析 bug 時假設應編號**(H1/H2/H3...),Worker 修復時 commit body 直接引用編號

**反例**(不適用):
- 純 typo / 格式修復:commit body 不需要 deep root cause 說明
- 自描述強的 commit(`fix: typo in README`):無需額外 root cause

**為何成立**:
- 後續 regression 的 root cause 比對是 git log scan,不是工單檔搜尋
- 工單檔可能被歸檔到冷區,git log 永久保留
- LLM Worker 寫 commit body 邊際成本接近零,Y;高 ROI

**儲存目標**:project-only(可考慮升 Global 但需更多樣本)

**證據**:
- session 30 T0281(2026-04-26 13:20)
- 對比:T0277-T0280 commit body 簡潔(僅工單編號 + 依賴),非 bug-fix 場景

**相關**:GP098(工單 metadata commit gap)/ L101(YOLO 邊界判斷力)

---

## L105 - 2026-04-26 — 塔台 spec 拍板項應寫進第一個落地工單的 commit body

**情境**:PLAN-007 spec L680「image push 到 ghcr.io 或 BAT release(待塔台拍板)」是 RFC open decision。塔台拍板選 [A] 純本機 build 後,T0278 commit body 含:
```
spec § C-1 拍板:v1 本機 only,registry push 標 v2
```
後續 Phase 3 工單(T0279/T0280)看 git log 即可知道此決策已凍結,不重新爭議。

**塔台行動**:
1. **塔台拍板 RFC 後**,在第一個落地工單的 commit body 標「spec § X-Y 拍板:<決定> + 標 vN」
2. **拍板項影響多個後續工單**:在 PLAN 主文件(`PLAN-###-*.md`)同步更新「拍板紀錄」章節
3. **避免 spec 內 open decision 多次重啟**:使用者下次問同樣問題時塔台能引 git log + commit body 證據

**反例**(不適用):
- 微觀技術選擇(命名 / 路徑):commit body 不需要 spec 拍板註記
- 已凍結的 spec(L 而非 RFC):commit body 引 spec 段落即可

**為何成立**:
- spec 內 RFC 通常 100-200 字記錄,塔台拍板後 spec 不一定即時更新(因為要等實作驗證)
- commit body 是「可信時序紀錄」(git log 不可竄改),拍板時間 + 決定 + 標籤 vN 一起寫
- 後續工單看 git log 即可重建決策時序,不需翻 spec history

**儲存目標**:project-only(BAT/PLAN-007 適用,可考慮升 Global)

**證據**:
- session 30 T0278 commit body(2026-04-26 12:25)
- spec § C-1 RFC(L452-457) → T0278 拍板執行
- T0279 / T0280 commit body 引 T0278 為拍板源頭

**相關**:GP002(跨專案功能完成後做一致性 Review)的反面 — prevent 後續再次爭議


## L106 - 2026-04-26 — BAT YOLO 鏈式 21 工單同 session 完成（Phase 4-5 + 雙 release chain）

**情境**：Session 31（14:00-19:09，~5h）一氣呵成 21 工單派發：PLAN-007 Phase 4 (T0282-T0287, 6 張) + Phase 5 (T0288-T0291, 4 張) + v0.4.0 fix chain (T0294-T0298, 5 張) + v0.4.1 patch chain (T0299-T0302, 4 張) + 雙 review (T0292/T0293)。塔台採 `auto-session: yolo` + `--no-interactive` fire-and-forget；使用者全程只回報「T#### 完成」，無中段 abort、無 Renew、無真正 FAILED。

**Project-specific 條件**（為何 BAT 環境特別適合）：

1. **BAT 內部終端 worker session 機制**：透過 `bat-terminal.mjs --notify-id $BAT_TERMINAL_ID --workspace "$BAT_WORKSPACE_ID" --mode yolo --no-interactive --agent default` 派發，每張工單在獨立 BAT 內部終端跑 codex CLI，避免 shell preference 跨 session 污染（BUG-060 修復後第一條保證）
2. **BAT 內 codex agent 對 worktree-aware**：worker 預設知道 worktree path（`../bat-plan-007`），守則只需「禁止切回 main」即可
3. **塔台 auto_commit: on**：小變動（metadata update）塔台直接 commit + push 到 release branch，不需開單

**塔台行動**：

1. **Session 累積 21+ 工單派發前確認**：BAT 是否已重建（含最新 main 修復如 BUG-060）；否則 shell preference fallback 風險
2. **每張工單派發後檢查 git log**：確認 worktree 真有 commit（worker 的 fire-and-forget 完成訊息可能誤報）
3. **GP099 校準後預期 wall**：M sizing 5-15 min, L sizing 10-25 min；若超過 ×2 即考慮 abort 重派
4. **Session 中 baseline 維持**：BUG-061 family TS errors（CodexAgentPanel.tsx, ~36 errors）允許豁免 AC8 / AC10 baseline check；其他 component 不可漂移

**反例**（不適用）：

- 跨 BAT 重建週期：BAT 自身修復不能在 yolo 鏈中（self-modifying；session 31 BUG-060 fix 必須 release-然後重建-然後再派發）
- 需要 GUI runtime 驗證的工單：codex CLI 跑不了 BAT app 互動，必須降為人工驗證

**為何成立（BAT-specific）**：

- BAT 內部終端 + workspace 隔離 = 每 worker 獨立 cwd 不互相污染
- codex CLI fire-and-forget 模式對 spec-frozen 工單神速（GP103）
- 塔台 BAT_TOWER_TERMINAL_ID 雖未設仍可透過完成訊息回報，使用者代為轉達不阻塞

**證據**：
- session 31（2026-04-26）：21/21 工單成功完成，total wall ~235 min，平均 12 min/工單
- 對比 session 25 / session 22 等較短 session（~6-10 工單）：本 session 達 ×3 規模仍維持 0 中斷

**相關**：
- GP100（YOLO 鏈式跨 type 通用）：本 L 是其 BAT-specific 大規模驗證
- GP103（Worker 神速三要素）：項目 (3) Worktree 隔離在 BAT 落實為「BAT 內部終端 + workspace」
- L101（YOLO 邊界判斷力）：本 L 是 L101 的規模延伸

**來源**：better-agent-terminal session 31（2026-04-26 PLAN-007 + 雙 release chain）

---

## L107 - 2026-04-26 — BAT release branch + worktree merge + fix on branch pattern

**情境**：Session 31 完成 PLAN-007 全 23 工單後，使用者要求「由 main 分出 v0.4.0 分支，合併 worktree 後派 bmad 對抗式審查」。塔台採以下流程：(1) `git checkout -b release/v0.4.0 main`；(2) `git merge --no-ff feature/plan-007-remote-dev`（保留 merge commit 給 review diff 追蹤；113 files / +14569 / -334 auto-merge 無衝突）；(3) review + fix 都在 `release/v0.4.0` 上累積；(4) version bump + CHANGELOG 在 release branch 一次到位（`package.json: 0.3.1 → 0.4.1`，跳過 0.4.0 因內部 fix 一氣呵成）；(5) Worker 嚴禁 tag / push（留人工執行）。worktree 保留作為後續 follow-up workspace。

**Pattern 五要素**：

| 要素 | 說明 |
|------|------|
| **`--no-ff` merge** | 保留 merge commit，bmad review 看 `git diff main..release/v0.4.0` 整個 PLAN-007 範圍清楚 |
| **Fix on branch（不切新分支）** | review-fix-verify-bump 全在 release branch；避免「fix-branch / hotfix-branch」過多 |
| **Worktree 保留** | 修復用 release branch / main repo cwd；worktree 留作後續 phase（如 PLAN-013）workspace |
| **Version bump 一次到位** | 內部不發 0.4.0 prerelease（fix chain 在 internal release prep 完成），直接 bump 到 0.4.1 含 v0.4.0 + v0.4.1 兩階段內容 |
| **Tag/Push 人工** | Worker 守則嚴禁 tag/push；塔台 auto_commit 不含 push（與 global RULES.md 的 `Never Auto-Push` 對齊） |

**塔台行動**：

1. **派發 review/fix 工單時明示工作分支**：守則 1 必明寫 `release/v0.4.0`，避免 Worker 在 worktree 改 release-only 的東西
2. **Verification 工單守則 9 必含「不 tag / 不 push」**：留人工執行，避免 release 自動觸發 CI 而 e2e 未跑
3. **Version bump 在 verification 工單做**（如 T0302）：與 release readiness check 同 commit，避免 bump 後忘記 verify
4. **CHANGELOG 沿用 BAT 既有 conventions**：`## [0.4.1] - 2026-04-26 — <主題>` + Fixed/Internal/Known sections

**反例**（不適用）：

- **多人 review process repo**：fix on branch 應該是 PR-driven，每個 finding 一個 PR；本 pattern 是 fork / 單人 release
- **小型 hotfix**：直接在 main 改即可，不需 release branch
- **持續 deploy**：每 commit 自動 release，不需 explicit branch

**為何成立（BAT-specific）**：

- BAT 是 fork（gowerlin），單人控制 release cadence
- worktree 隔離已提供「不汙染 main」保證，release branch 是 review/fix 的工作空間
- bmad review skill 對 `git diff` 範圍敏感，merge commit 是清晰邊界
- 沒有外部 CI gate，version bump + CHANGELOG 一次到位最省工

**證據**：
- session 31（2026-04-26）：1 release branch + 11 fix-related commits + 0 push（人工保留）+ 1 GO verdict
- merge 自動成功（`Auto-merging electron/main.ts` 含 PLAN-007 期間 main 與 worktree 各自小改）

**相關**：
- GP104（bmad 5 階段 release）：本 L 是 stage 1-5 落地時的 git workflow
- L106（YOLO 21 工單）：本 L 是該 session 的 git stage management

**來源**：better-agent-terminal session 31（2026-04-26 v0.4.0+v0.4.1 release prep）

## L108 - 2026-04-27 — Tailwind responsive class 在無 tailwind 設定的專案是 dead code（BAT 專屬陷阱）

**規則**：本專案（BAT）**沒有裝 tailwindcss**（無 `tailwind.config.*`，`main.tsx` 沒 import tailwind utility CSS）。任何 Tailwind class（`grid grid-cols-1 md:grid-cols-[...]` / `flex` / `text-xs` / `uppercase` 等）寫進 JSX 都是 dead code，視覺上看不出 — 子元素直接 fallback 到 block 預設或 inline 預設。

**Why**：T0309 Worker 寫 `<div className="grid grid-cols-1 md:grid-cols-[minmax(220px,300px)_1fr]">` 期待 side-by-side layout，實際變 stacked 因為 className 全是 noop。tests 跑綠（檢查 className 存在）但實機 layout 全錯。T0311 修復時找到真因。

**How to apply**：
1. 寫 layout/styling JSX 前，**確認專案是否裝 tailwind**：`grep -E "tailwindcss" package.json` + `find . -name "tailwind.config.*"`
2. 若沒裝 → 用 inline style / 真實 CSS class（建立對應 `.css` 檔 + import 到 main.tsx）
3. 既有 component 看到 Tailwind class 別假設它生效 — 開 DevTools 確認 computed style
4. 工單派發時若涉及 layout，明示「本專案無 tailwind，請用真實 CSS class」

**反例**（有 tailwind 的專案）：直接寫 Tailwind class 是正解，本 L 不適用

**證據**：
- session 34 T0309 layout regression（commit `8381190`）→ T0311 fix（commit `71bf90c`）建立 `src/styles/setup-wizard.css` 真 grid CSS
- T0309 unit tests 全綠（16 cases），但 layout 視覺錯 → 印證 GP108（tests 全綠不等於真 DONE）

**長期解**：考慮加 ESLint rule 偵測 Tailwind class string（e.g. `grid-cols-` / `md:` 前綴）給警告；或乾脆引入 tailwindcss 統一 styling 體系（成本評估後 PLAN）

**相關**：
- GP108（dogfood 駕駛 BUG 發現）：本 L 是其證據之一
- GP109（共用元件 4-step PLAN）：T0309 該被視為 step 3 大宗，而 layout regression 暴露 step 1 (T0307) 和 step 2 (T0308) 沒驗到 layout 問題

**來源**：better-agent-terminal session 34 T0309 layout regression（2026-04-27）

---

## L109 - 2026-04-27 — Pure function helpers 抽到 `src/lib/{module}-helpers.ts`（BAT 專屬慣例）

**觸發條件**：在 BAT 寫新的 electron/ 模組，需要可測試的純函數
**規則**：
- ✅ 抽純函數到 `src/lib/{module}-helpers.ts`（如 `src/lib/server-bundle-helpers.ts`）
- ✅ electron/ 對應檔案以 re-export 維持公開 API
- ✅ 對應 vitest 測試放 `src/lib/{module}-helpers.test.ts`

**Why**：
1. 避免 composite tsconfig 衝突（electron/ 和 src/ 是不同 tsconfig 範圍）
2. vitest 跑 src/ 範圍方便（不需配置 electron 環境）
3. 跨 main/renderer 共用同一份邏輯（避免 duplication）

**How to apply**：
- 識別 electron/ 模組中可測試的純函數 → 抽到 src/lib/
- electron/ 保留 IPC handler / side effect 邏輯
- import 路徑：electron/ 用 `../src/lib/...`，renderer 用 `@/lib/...`

**證據**（PLAN-031）：
- T0317 sha256-manifest-validator
- T0318 runtime-download-module
- T0319 arch-detection-ipc
- T0320 server-bundle-distributor
- 4 工單 4 出現，已成本專案標準模式

**候選晉升**：候選 global（其他 vite + electron + composite tsconfig 專案可能適用）

---

## L110 - 2026-04-27 — draftProfile IPC pattern（BAT setup wizard 專屬）

**觸發條件**：在 BAT 寫 setup wizard step 並涉及 server bundle distribution / arch detection / 任何在 profile 寫入前需要 OS 元資料的操作
**規則**：Wizard step 在 writeProfile 之前必含 inline draftProfile（不可只接 profileId）

**Why**：
- writeProfile 是 wizard 最後一步
- 在那之前的 IPC（如 server-bundle-distribute / arch-detection）需要存取 profile 元資料
- 若只接 profileId，draft 階段的元資料還沒寫入 → IPC 拿不到資料
- 必須讓 IPC handler 接受 inline profile（draftProfile），由 wizard step 傳遞

**How to apply**：
- IPC handler 簽名：`{ profileId?: string, draftProfile?: ProfileEntry }`
- handler 內部優先用 draftProfile（draft 模式），fallback 到 profileId（已寫入後的修改模式）
- ProfileEntry interface 必須完整覆蓋 draft 階段需要的所有欄位（含 multi-OS 元資料）

**證據**：
- T0321 WSL setup wizard：原工單漏設計此抽象，Worker 主動補上（D100）
- ProfileEntry interface 同步擴充 multi-OS metadata
- T0322 SSH / T0323 Docker 後續工單沿用此 pattern

**候選晉升**：📂 Project（高度 BAT 專屬，依賴 wizard 架構）

---

## L111 - 2026-04-27 — sshServerArch wire-up 路徑必須在工單預先指明（BAT IPC 路徑 gotcha）

**觸發條件**：BAT setup wizard step 涉及多階段 state 傳遞（IPC verify-auth → wizard ctx state → draftProfile → ProfileEntry）
**規則**：塔台工單必須預列完整的 wire-up 路徑（IPC handler → state field → draftProfile attribute → ProfileEntry sentinel），否則 Worker 會卡在「資料從哪一層拿」的猜測

**Why**：BAT setup wizard 有 4-5 層 state 傳遞鏈，每層命名和資料形狀都不同；Worker 沒有完整路徑就會反覆 grep / 試錯

**How to apply**：
- 工單「修改範圍」段落明示完整 wire-up 路徑表格
- 表頭：`階段 | 檔案位置 | 欄位/變數名 | 資料形狀`
- 範例（T0322 SSH）：
  - IPC `verify-auth` response → `electron/ssh-bridge.ts` → `serverArch: string`
  - Wizard ctx state → `src/components/SetupWizard/...` → `state.sshServerArch`
  - draftProfile → `ProfileEntry.sshServerArch?: 'x64' | 'arm64'`

**證據**：
- T0322 SSH 成功因為塔台預列上述 4 階段路徑（Worker 直接照表填）
- 對比：T0321 WSL 因塔台漏 draftProfile 抽象，Worker 主動補（OOS expansion 但合理）

**候選晉升**：📂 Project（BAT 專屬 wizard 架構）


---

## L112 - 2026-04-27 — BUG-060 → BUG-075 同族再現史（BAT 內部終端 / mjs 派發鏈專屬）

**觸發條件**：BAT 內部終端透過 `bat-terminal.mjs` 派發 Worker session（YOLO / on / ask 任一模式），涉及 Git Bash + MSYS path 行為 + agent CLI prefix（claude `/` vs codex `$`）

**規則**：BAT 內部終端 + mjs 派發 + Git Bash 環境的「shell preference + MSYS rewrite + prefix mismatch」三重風險已連續 22h 內再現過一次（BUG-060 → BUG-075）。任何 mjs 派發鏈或 PTY env / shell resolver 修改後，必須跑：
1. T0342 unit + integration MSYS regression（最低門檻）
2. T0344 shell preference diagnostics + 3-shot integration（防症狀 A）
3. T0345 e2e（codex argv probe + 3-shot Git Bash + MSYS env）— 防第三次再現

**Why**：
- BUG-060 fix `fad2978` (T0281, 2026-04-26) 修了 shell preference fallback
- 22h 後 BUG-075（2026-04-27）同族再現：症狀 B（MSYS rewrite）+ 症狀 A（shell pref，未證實）+ prefix mismatch 三層
- 強訊號：原 fix 沒加 regression test → 修法無 guard 防止下次同族再現
- BAT mjs 派發鏈是 self-hosted 工具鏈，撞線時阻擋整個 PLAN 推進（GP116 graceful degrade 緩解但不解根因）

**How to apply**：
- 任何修改 `scripts/bat-terminal.mjs` / `electron/pty-manager.ts` / `electron/shell-path-resolver.ts` / `electron/terminal-command-handlers.ts` 的工單，必須含三層 regression test 對照表（哪一層覆蓋哪個症狀）
- `customEnv.MSYS_NO_PATHCONV='1'` 注入點不可移除（T0341 fix）
- agent prefix 規則（`/` for claude / `$` for codex）必須保留 + 工單明示傳遞路徑（T0343 fix）
- 工單模板新增「BUG-075 三層防線檢查表」段落（待塔台實作於 work-order-template.md）

**證據**：
- BUG-060 → BUG-075（22h，2026-04-26 → 2026-04-27）
- BUG-075 fix chain：T0341 MSYS env 注入 + T0343 prefix dual fix + T0342/T0344/T0345 三層 regression
- e2e 三 shot 全綠 → BUG-075 CLOSED（2026-04-27 16:40）

**候選晉升**：📂 Project（高度 BAT 專屬，但「self-hosted 工具鏈三層防線」概念已晉升 GP113）

---

## L113 - 2026-04-27 — Monorepo dev-main 直接 commit（不開 feature branch）的適用條件（BMad-Guide monorepo 專屬）

**觸發條件**：在 BMad-Guide monorepo（`D:/ForgejoGit/BMad-Guide`）的 dev-main 分支上跑跨子專案 sync 工單（例：control-tower skill upstream PR、跨子專案 spec 同步），且 working tree 已有合法 uncommitted M。

**規則**：BMad-Guide monorepo dev-main 是「整合線」而非「保護線」，跨子專案 sync 工單可直接 commit 在 dev-main，不必開 feature branch。前提條件全滿足：
1. 是 monorepo 整合線 dev-main，不是 production main
2. 工單範圍是純 sync / drift 修正，無功能新增
3. 兩個 commit 內可完成（基底對齊 + 規則 promote 各一）
4. 設 push gate（GP124）讓使用者驗收

**Why**：
- monorepo dev-main 已是中繼整合分支，再開 feature branch 多一層 noise
- 短鏈工單（≤2 commits）開 branch 的 overhead > 風險防護收益
- working tree 已有合法 M 的場景，feature branch 反而要先 stash 增加複雜度
- push gate（GP124）已提供回滾節點，feature branch 的隔離效益重複

**How to apply**：
1. 識別工單是「跨子專案 sync」類型（非新功能 / 重構）
2. 檢查 working tree 有無合法 M：有 → 直接 commit；無 → 看下一步是否需多步驟（>2 commits 仍建議開 branch）
3. Commit 必設 push gate（不 push，使用者驗收後手動 push）
4. Commit message 明確標注 sync 範圍，便於後續 cherry-pick / revert

**證據**：
- T0350：monorepo dev-main 直接 commit `e92bb01` + `794f0ea`，使用者驗收後 push 成功，無混亂
- 對照組（CT-T003，2026-04-18）：開 branch 反而引發 monorepo vs 獨立 repo 結構假設缺口（L065）

**不適用場景**：
- BMad-Guide 之外的單體 repo（main 是 production line）
- 多步驟 / 多人協作工單
- 需要長時間 review 的功能變更（feature branch 仍必要）

**候選晉升**：📂 Project（BMad-Guide monorepo 結構專屬；通用「短鏈 sync 工單可省 branch」概念若再有其他 repo 證據可考慮晉升）


---

## L114 - 2026-04-28 — Session drift 修法不偽造歷史（git log 為 SoT）

**觸發條件**：Session N 結束未寫收工快照（Tower context 中斷 / agent 異常 termination / 跨 session 接手），下個 session N+1 起手發現 `_tower-state.md` 與 git log drift

**反面教訓**：誘惑是「重建 session N quick recovery 快照」假裝它正常結束，但 session N+1 沒有 session N 的真實時序 / 對話 / 決策記憶 — 重建必然偽造

**修正規則**（最小入侵原則）：
1. **不**新增「本 Session 收工快照 (第 N session)」—— 假紀錄汙染未來歸檔索引
2. **更新 Quick Recovery（起手式）區段** —— 立即待辦 / 近期完成從 git log + workorder 回報區反向重建
3. **更新頂部「最後更新」標 drift 註記** —— 明示 git log 為 single source of truth，本檔 session N 段落可能缺
4. **編號起始修正** —— session N 用掉的工單號（如 T0330-T0337）必須反映在「編號起始」，否則 session N+1 開單撞號
5. session N+1 正常收工時自然 archive session N-1（hygiene 規則自動運作，不必特殊處理）

**Why**：
- GP121（state hygiene）規則延伸應用，明文涵蓋「session 沒收工」這個邊緣案例
- 偽造收工快照會讓 archive 索引帶假紀錄，未來 cross-session 追溯時遇到「明明 session N 寫了快照但對不上 git」的詭異狀況
- git log 是不會說謊的時序（commits 帶完整 timestamp + author + message），用它當 SoT 永遠安全

**證據**：本專案 session 41 起手發現 session 40 在 04-27 22:30 → 04-28 03:32 跑了 8 張工單（T0330-T0337）但沒寫收工。塔台採本規則：頂部加 drift 註記、Quick Recovery 立即待辦改寫為「smoke / push / Sprint 4-5 規劃」、編號起始 T0351 改為 T0338（session 39 快照預測錯）

**搭配規則**：
- GP121（state hygiene）：本規則是 GP121 的 edge case 補丁
- L113（monorepo dev-main 直接 commit）：適用 chore commit 直接落地

**候選晉升**：📂 Project（GP121 已是 Global，本規則是 BAT 專案 dogfood 案例；若多專案再現可考慮升 Global footnote）

---

## L115 - 2026-04-28 — Plugin hook ${CLAUDE_PLUGIN_ROOT} 在 BAT × Git Bash × Windows 三層疊加會 mangle

**觸發條件**：Claude Code plugin hook 在 BAT 內部終端的 Worker session 撞 `[Errno 2] No such file or directory` + 路徑前綴看起來是 `D:\c\Users\...`（不是 `C:\Users\...`）

**反面教訓**：以為是 plugin 本身爛掉（如 `unknown` 子資料夾名 → 假設 metadata 損毀），實際是路徑轉換 bug

**Root cause（三層疊加）**：
1. `${CLAUDE_PLUGIN_ROOT}` 展開為 POSIX 路徑（`<使用者資料夾>/.claude/plugins/cache/...`）
2. Git Bash (MSYS) 把該變數值傳給 Windows 原生 python3.exe 時，**不**做完整 cygpath 轉換
3. Windows python3 拿到 `/c/Users/...` 開頭的路徑 → 解釋為「相對於當前磁碟根」→ 因 cwd 在 D:\ 變成 `D:\c\Users\...`

**降級鏈**（依嚴重度）：
1. **治標**：`~/.claude/settings.json` 把該 plugin 改 `enabled: false`（影響範圍 = 整 plugin 停用，但通常該 hook 是輔助提醒非必需）
2. **治本**（Plugin 端）：上游修 hook command，python 路徑用 absolute Windows 形式或包 pwsh 轉路徑
3. **治本**（Claude Code 端）：環境變數展開時偵測 Windows + 自動轉 native 路徑
4. **使用者端 patch**：settings.json `env` 區塊強制覆寫 `CLAUDE_PLUGIN_ROOT` 為 Windows 絕對路徑

**規則**：
- BAT × Windows × Git Bash 三層棧出現 plugin hook 失敗時，**先驗證路徑前綴**而非懷疑 plugin metadata
- 維持 `enabled: false` 是合理短期對策，不必硬修
- macOS / Linux / 純 PowerShell 終端不會踩這雷

**證據**：本專案 session 41 派發 T0338 時 Worker 撞 `python3.exe: can't open file 'D:\<使用者資料夾>\.claude\plugins\cache\claude-plugins-official\security-guidance\unknown\hooks\security_reminder_hook.py'`。實際檔案存在於 `<使用者資料夾>\.claude\plugins\cache\...`，`unknown` 子資料夾名是 plugin 正常結構（無版號 fallback）

**搭配規則**：
- 全局 CLAUDE.md「Windows Git Bash 禁止 `TZ='Asia/Taipei'`」同類問題（MSYS 路徑 / 環境變數展開歧異）

**候選晉升**：📂 Project（BAT × Windows dev 環境特定；若 Anthropic 上游修了則 obsolete）

---

## L116 - 2026-04-28 — bat-terminal.mjs 派發成功與否的真實判定（stdout 不可靠）

**觸發條件**：用 `node scripts/bat-terminal.mjs --notify-id ... --skill ct-exec --workorder T####` 派工單，stdout 印 `✓ Terminal created: null`

**反面教訓**：「null」字面看似失敗信號，但 T0338-T0340 全程都印 null 卻 Worker 正常跑；T0341 第一次也印 null 但 Worker 沒跑 → stdout 與實際結果**沒有對應關係**

**規則**（真實判定）：
- ❌ **不要**只看 stdout 「`Terminal created: <id>` 或 `null`」
- ✅ 同時驗證以下兩條至少一條：
  1. **git working tree 變化**：`git status` 看是否在數秒內出現新 commit / 新 untracked 檔（worker 啟動會 update 工單檔狀態 IN_PROGRESS）
  2. **BAT UI 觀察**：肉眼確認新終端分頁有出現 + 正確 prompt 已貼入

**降級判定**：派發後 30 秒內 git working tree 完全沒動 → 視為派發失敗，立即走剪貼簿降級：

```bash
pwsh -Command "Set-Clipboard -Value '/ct-exec T####'"
# 然後請使用者手動開新終端 + 貼上
```

**Why**：bat-terminal.mjs 經 WS RemoteServer 建 PTY，回應的 terminal id 不一定來自最新建立的終端（可能是 race condition / connection blip）。前端唯一可靠的「派發成功」訊號是 Worker 在新終端確實啟動、讀到工單、開始改 IN_PROGRESS。

**證據**：本專案 session 41 連續 4 次派發（T0338/9/40/41）皆 stdout 印 `null`，前 3 次跑正常，第 4 次（T0341 首試）沒跑。事後檢查 git log 才確認，重試 + 剪貼簿降級才落地

**搭配規則**：
- L112（BUG-060 → BUG-075 同族再現史）：BAT 內部終端 / mjs 派發鏈專屬問題的延續觀察

**候選晉升**：📂 Project（BAT 工具鏈 specific；若 BAT 修了 RemoteServer response API 則 obsolete）

---

## L132

**報告類文件的命名越界會讓 `*archive` 的 F-24 排除規則失效**

`references/archive-system.md` F-24 以 **`_report-` 前綴**判定「長期參考文件，不納入歸檔生命週期」。
但本專案有 4 個報告檔掛的是**工單前綴**：

| 檔案 | 實質內容 |
|------|---------|
| `T0292-review-report.md` | bmad adversarial-general review on PLAN-007 |
| `T0293-review-report.md` | bmad edge-case-hunter review on PLAN-007 |
| `T0298-verification-report.md` | v0.4.0 release readiness report |
| `T0302-verification-report.md` | v0.4.1 verification + release readiness report |

它們**無 frontmatter、無 `status`**，`*archive` 因此既無法判定為最終態（掃不到 → 不會歸檔），
也不在 F-24 排除清單內（前綴不符）—— **落在規則的縫隙裡**，長期佔住熱區但沒有任何規則管得到。

**Why 這是問題**：熱區檔案數是 `*sync` 的掃描成本基準。四個永不歸檔、也永不被判定的檔案
會持續計入 `T:` 計數，讓熱區統計失真（本次 `*archive` 前熱區 T:14，其中 4 張根本不是工單）。

**決策（2026-09-02，使用者選 A）**：**維持現狀不改名**。理由是改名會動到 `_cross-references.md`
與各處引用，收益（熱區 -4）不抵風險；且這四份是 PLAN-007 / v0.4.x 的驗收史料，留在熱區可見反而合理。

**How to apply**：
- 日後新增報告類文件（review / verification / readiness / research）一律用 **`_report-` 前綴**，
  不要沿用工單編號當檔名前綴 —— 見 `_local-rules.md` 既有的研究/Spec 文件命名慣例
- 讀熱區 `T:` 計數時記得扣掉這 4 張（實際工單數 = T 計數 − 4）
- 若日後 F-24 改為「無 frontmatter 即視為參考文件」，本條可 obsolete

**更新（2026-10-16T02:22:04+0800，第六十六 session）**：BAT CT 面板把這 4 份無 frontmatter 的報告顯示為 Pending，使用者改選「搬入歸檔」→ 已 `git mv` 到 `_archive/workorders/`（與母工單同處）。熱區 `T:` 計數不再需要扣 4。

**候選晉升**：📂 Project（本專案歷史遺留；但「排除規則靠檔名前綴，遇到越界命名即失效」是通例，
可考慮回饋上游改為 frontmatter 判定）

---

## L133

**來源**：第四十九 session（2026-10-04），T0363 Worker 回報「遭遇問題 1」→ 塔台複驗

**現象**：第四十八 session 塔台 `*archive`（commit `7243ce2`）以 `git mv` 移走 7 張單據，其中
`T0335/T0336/T0337/BUG-081` 是 `src/types/__tests__/parser-parity.test.ts` 寫死的**真實檔案樣本**。
歸檔後 unit test 由 550 綠變 546/4 failed，且 `7243ce2` 已 push —— **`origin/main` 紅了一個月沒人發現**，
直到下一張無關工單（T0363）跑全套測試才浮現。

**根因**：`*archive` 把 `_ct-workorders/` 當成「純塔台私有文件區」，但本專案的產品測試
**讀取該目錄的真實檔案**（parser 要對真實 CT 文件做 parity）。歸檔判定只看狀態 / 天數 / 引用欄位，
不看程式碼引用。塔台收工時也沒有在 `*archive` 後跑測試 —— 「只搬 md 檔」被默認為零風險。

**Why 重要**：塔台的 meta 操作（歸檔、改名、`*sync` 重建索引）在本專案**不是**與產品隔離的 ——
BAT 本身就是 CT 文件的 parser / viewer，測試會吃這些檔。這違反了 CLAUDE.md「No Regressions Policy」，
而且是塔台自己破的。

**How to apply**：
- `*archive` 執行前，對候選檔名做一次 `grep -rln "<filename>" src electron scripts`；有命中即視同「被引用」，
  不歸檔或先開工單處理引用端
- 塔台 commit 若搬動 `_ct-workorders/` 下檔案，commit 前跑 `npm run test:unit`（本專案特有，約 15 秒）
- 測試端治本見 T0364：parser-parity 改為同時搜尋 `_archive/<kind>s/`，歸檔不再打破測試

**候選晉升**：📂 Project（「產品測試讀取塔台文件」是 BAT 這種 dogfood 專案特有）；
但「meta 操作前檢查程式碼引用」可回饋上游 `archive-system.md` 作為可選 hook

---

## L134

**來源**：第四十九 session（2026-10-04），BUG-083（T0366）+ BUG-084（T0368）兩份研究

**現象**：BAT 內嵌的兩支第三方 CLI 都停在 2026-04 的版本，半年後**同一天**被發現壞掉，而且壞法相同：

| CLI | 內嵌版 | 上游 | 服務端回應 |
|-----|-------|------|-----------|
| Codex | 0.124.0 | 0.160.0 | `The 'gpt-5.6-terra' model requires a newer version of Codex` |
| Claude Code | 2.1.113 | 2.1.289 | `400 claude_code_version_too_old`（Opus 5.5 需 ≥ 2.1.280） |

Codex 那張是外部測試者回報才發現；Claude 那張是使用者隨口問「SDK 是不是最新」才發現——**沒有任何機制會主動告訴我們**。

**根因**：把「內嵌 CLI 落後」當成「少了新功能」，以為舊版仍能穩定運作。實際上兩家廠商都在**服務端以 CLI 版本逐模型設門檻**，落後就是功能故障，而且故障面隨廠商推新模型而擴大（今天 Sonnet 5.5 還能用，明天可能也被擋）。

**Why 重要**：預設 runtime 是內嵌版的使用者完全沒有退路（Claude 有 PLAN-027 system runtime 可切，Codex 在 T0373 前沒有），而錯誤訊息只叫使用者「run claude update」——在 BAT 內嵌情境下做不到。

**How to apply**：
- 每次發預覽版前跑 `npm view @anthropic-ai/claude-code version`、`npm view @anthropic-ai/claude-agent-sdk version`、`npm view @openai/codex-sdk version`，落後超過一個月或上游有新預設模型就開升級單
- 升級前先查**目錄結構**有沒有變（Codex 0.160 改了 `vendor/<triple>/bin/`，寫死路徑會整個找不到內嵌 binary）
- 錯誤分類要能辨識「版本過舊」並給出 BAT 情境下可行的指示（升級 BAT / 切 runtime），不要原樣轉述廠商的 `claude update`

**候選晉升**：🌐 Global（任何內嵌第三方 CLI 的產品都適用）

---

## L135

**來源**：第四十九 session（2026-10-04）收工

**現象**：塔台在 YOLO 連續派工期間，YOLO 歷程與 state 記錄的時間戳大多是「依前一筆遞推」手打的。收工時以 `date` 取得系統時間 16:57，卻發現記錄裡已經有 **16:58、16:58、17:00** —— 比系統時間還晚。其餘十多筆在 ±2 分鐘內，同樣是估的。

**根因**：全域 R-G001 已明文禁止，但在「每張工單收尾 → 寫紀錄 → 派下一張」的高頻循環裡，塔台把「上一筆 + 幾分鐘」當成取時間。正是 R-G001 原始案例（專案A，誤差累積到 +3h57m）的同一機制，只是這次在 5 分鐘內就被抓到。

**How to apply**：
- 寫 YOLO 歷程 / state 的時間前，在同一個 tool call 內先 `date "+%Y-%m-%d %H:%M"`，或在 python 內用 `datetime.now()` 產生
- 事後校正以 **git commit 時間**（`git log --date=format:%H:%M`）為準——塔台每個動作都有對應 commit，是可靠的機器時鐘
- 收工檢查：grep 當日時間戳，任何晚於收工 `date` 的值都是手打的

**候選晉升**：🌐 Global（補強 R-G001：高頻循環是手打時間的高風險情境）

---

## L136

**來源**：第五十 session（2026-10-04），使用者本地打包失敗

**現象**：`release.ps1` 第二次打包時 electron-builder 報 `remove ...\release\win-unpacked\resources\app.asar: The process cannot access the file because it is being used by another process`（`EnsureEmptyDir`）。沒有任何程序從 `release\` 執行。

**根因**：以 Windows Restart Manager（`RmGetList`）查出持有者為 **VS Code Insiders**（主程序 + 子程序）。VS Code 本身是 Electron，碰過 `.asar` 後會保持 handle；上一次打包產出的 `app.asar` 被 IDE 開著，下一次打包就清不掉。

**How to apply**：
- 「檔案被占用」先查持有者再處置：Restart Manager（`rstrtmgr.dll` `RmGetList`，PowerShell `Add-Type` 可呼叫；腳本放 scratchpad 檔案執行，inline here-string 曾被 hook 誤判）或 Sysinternals `handle.exe`
- 專案 `.vscode/settings.json` 對 build 輸出目錄設 `files.watcherExclude` / `search.exclude`（本專案 `d44b185`）
- 打包前關閉 IDE 或在非 Electron 終端執行；不要強制結束使用者的 IDE 程序

**候選晉升**：🌐 Global（任何 Electron 產品在 VS Code 內打包都適用）

---

## L137

**來源**：第五十 session（2026-10-04），BUG-085 / T0375

**現象**：Codex CLI 0.160 在提權 Windows 拒絕啟動 daemon，官方錯誤訊息建議加 `--no-daemon`。但 BAT 的終端 preset 是把指令打進 shell，**實際執行哪一版 codex 由 shell PATH 決定**（本機同時有 0.160 官方 installer 與 0.133 npm 版），舊版遇到 `--no-daemon` 直接 `unexpected argument` exit 2。

**根因**：新版 CLI 新增的 argv flag 對舊版是未知參數，clap 類解析器一律拒絕；而 `-c key=value` 這類 config override 對未知鍵預設容忍。

**How to apply**：
- 對「版本不由我方控制」的第三方 CLI 注入行為開關時，優先用 config-override 形式（Codex `-c features.<name>=false`），其次才是新 flag；兩者都要在**新舊兩版**實測
- 照抄錯誤訊息建議的修法前，先確認它在所有可能被解析到的版本上都成立
- 注意例外：使用者若開 `--strict-config`，舊版對未知鍵也會拒絕（T0375 實測）

**候選晉升**：📁 Project（BAT agent preset 注入），可泛化為 Global

---

## L138

**來源**：第五十三 session（2026-10-04），T0386 回報「偏差 / 風險」；reflog `5ebf5a9 HEAD@{23:46:10}: reset: moving to HEAD`（另見 `cc3cc92 HEAD@{23:02:51}`）

**現象**：T0386 Worker 23:36 寫入工單的 `status: IN_PROGRESS` / `started_at` 在 23:46 前後被還原回 HEAD 內容。reflog 在 23:46:10 有 `reset: moving to HEAD`（`git stash` 的特徵），當時塔台未執行 git；同時段平行執行的只有 T0387 Worker。stash 已不在 list（推定已 pop / drop），T0387 自身改動仍在，未造成永久遺失（T0386 收尾時重寫）。

**根因（已確認，T0387 回報區「過程事故」自述 23:47–23:51 執行未限定範圍的 `git stash`，指令卡住約 5 分鐘後 `stash pop`）**：Worker 為比對 baseline（tsc / test）使用 `git stash`，在**多 Worker 共用同一工作樹**時，stash 會把其他 session 未提交的修改一併收走；pop 前若其他 session 又寫了同檔或 pop 衝突，修改就可能遺失。

**How to apply**：
- 平行派發的工單一律在 `memory_overrides` 寫入：禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；比對 baseline 用 `git show HEAD:<path>` 或 `git worktree add` 到 scratchpad
- 塔台收到「工單被外部還原」類回報時，先查 `git reflog` 的 `reset: moving to HEAD`
- 已套用：T0388-T0392

**候選晉升**：🌐 Global（ct-exec Worker skill：平行 Worker 禁用 stash 類操作）

---

## L139

**來源**：第五十四 session（2026-10-05），T0407 研究 vs T0411 / T0414 實機

**現象**：T0407 從 Windows 經 `wsl.exe` 唯讀實測，login PATH 有 57 個 `/mnt/*`，`codex` 解析到 Windows 版，於是設計了 `interop-only` 狀態。但 T0411 部署後 S10（由 bat-server 執行 probe）與 T0414 實裝都顯示：BAT 視角的 codex 是 `missing`，PATH 中 `/mnt/*` 為 0 項。

**根因**：WSL 只對經 `wsl.exe` 啟動的程序附加 Windows PATH；systemd user service（bat-server）及其 spawn 的 PTY 不會繼承 interop PATH。研究時的觀測位置（wsl.exe）≠ 產品實際執行位置（systemd 服務）。

**How to apply**：
- 研究遠端環境時，**必須在產品實際執行的程序上下文觀測**（例如讀 service MainPID 的 `/proc/<pid>/environ`，或經 headless PTY 執行），不能只用 `wsl.exe` / ssh 互動 shell
- 研究單的「已知資訊」若來自不同執行上下文，要標明上下文並列為待實機確認

**候選晉升**：📁 Project（遠端 / WSL 偵測），可泛化為 Global（「觀測上下文 = 執行上下文」）

---

## L140

**來源**：第五十四 session（2026-10-05），T0405 回報 → BUG-105 → T0416

**現象**：PLAN-036 把 `claude:*`、`github:*`、`git-scaffold:*`、`worktree:*` 搬上 headless 時，WSL smoke 全綠（直接用 server 路徑），但遠端視窗的工作區是本機對話框選出的 client 形式路徑（`\wsl.localhost\…` / `C:\…`），新上線的 channel 都沒登錄 path-aware ⇒ 原樣送到 Linux server。

**根因**：路徑轉換是「白名單登錄制」，未登錄即靜默不轉；channel parity 守門只檢查「有沒有 handler」，不檢查「參數需不需要轉換」。smoke 的測試輸入與真實使用者輸入形式不同，測不到。

**How to apply**：
- 任何「靜默 fallback」的白名單（不登錄 = 不處理）都要配一個**全分類守門**：每個成員必須明確落在某一類，新增未分類即 CI 紅（T0416 / T0406 已對 `PROXIED_CHANNELS` / `PROXIED_EVENTS` 建立）
- 遠端 smoke 的輸入應包含真實 client 形式（UNC / 磁碟代號），而非只用 server 形式

**候選晉升**：🌐 Global（守門設計原則）

---

## L141

**來源**：第五十四 session（2026-10-05），T0410 ∥ T0411、T0412 ∥ T0413、T0398 ∥ T0399

**現象**：同工作樹平行 Worker 時：T0410 的 i18n 一一對應測試依賴 T0411 尚未 commit 的 errorCode，單看 T0410 commit 會紅；T0399 跑 vite build 時打包進 T0398 未完成的 `pty-manager.ts`；兩個 Worker 同時 `vite build` 會互相覆寫 `dist*`。

**How to apply**：
- 平行派發時，指定**只有一張**跑 `vite build` / e2e，其他張寫明「不跑 build，由塔台複驗」
- 共用型別 / 常數的單應讓「擁有者」先 commit 型別（T0408 先 commit `src/types/remote-tools.ts` 的做法有效）
- 塔台對平行單做**聯合複驗**：兩張都 commit 後在 HEAD 跑全套，單張只做目標測試

**候選晉升**：🌐 Global（ct 平行派發規則）

---

## L142

**來源**：第五十五 session（2026-10-05），塔台聯合複驗（乾淨 worktree）→ T0454（`4dab93f`）

**現象**：scratchpad 乾淨 worktree 下 `scripts/__tests__` 有 3 檔載入即 `SyntaxError: Invalid or unexpected token`、1 檔原始碼 regex 斷言失敗；主工作區全綠。PLAN-036 備註早已記為「worktree 環境異常、未深追」。

**根因**：系統 gitconfig `core.autocrlf=true` + repo **無 `.gitattributes`** → 任何新 checkout（新 clone / worktree）為 CRLF，主工作區恰為 LF。Vite 7.3.2 SSR 轉譯以 `/^#!.*\n/` 偵測 shebang，`.` 不匹配 `\r` ⇒ CRLF shebang 漏判，hoist 碼插到 `#!` 之前 ⇒ 語法錯誤。測試的原始碼 regex 寫死 `\n` 亦不容 CRLF。

**How to apply**：
- 「只在某環境壞」不要以「環境異常」結案——先比對該環境與主環境的差異（換行、路徑長度、權限），找到可重現的根因再判
- Windows 專案應有 `.gitattributes` 固定換行（T0454 已給建議，待決定是否套用）；測試讀原始碼的 regex 一律 `\r?\n`
- 以 Python 文字模式寫檔會產生 CRLF（T0434 實證），寫產品檔改用二進位模式或 Write 工具

**候選晉升**：🌐 Global（Windows 換行 / 「環境異常」不結案原則）

---

## L143

**來源**：第五十五 session（2026-10-05），T0436 / T0452 / T0457；BUG-114；使用者修正「30 秒太快」

**現象**：約 46 次 BAT 派發中 3 次 Worker 沒做完卻無任何訊號：T0452、T0457 分頁已建立（`terminal-created result=ok`、exit 0）但 `/ct-exec` 從未執行；T0436 寫完回報區後停在 commit 前。塔台原本只信 exit code，直到使用者問「是否誤關」才發現。塔台提議「派發 30 秒後檢查」被使用者否決——實測啟動延遲 17-39 s。

**How to apply**：
- `bat-terminal` exit 0 只證明「分頁存在」，不證明 Worker 已啟動；塔台在處理其他回報時順手檢查進行中工單的 `started_at` / 檔案活動
- 疑似未啟動門檻 **≥ 3 分鐘**；重派前先確認原 Worker 無活動，並請使用者關閉舊分頁（避免同單雙 Worker）
- Worker 寫完回報卻無 commit：用 `/ct-done T####` 補救，工單加「塔台補充」寫明精準 stage 步驟
- 根因追查見 BUG-114

**候選晉升**：🌐 Global（ct 派發健康檢查）

---

## L144

**來源**：第五十五 session（2026-10-05），T0419 / T0431 / T0436 / T0442 / T0443 / T0446 等同時改 `electron/main.ts` / `preload.ts` / `electron.d.ts`

**現象**：同工作樹最多 5 個 Worker 平行，多張單同時改同一熱點檔。`git commit --only <file>` 提交的是**整個檔案**，會夾帶他單未完成的 hunk；工單初版只寫「commit --only」，T0422 / T0423 前塔台才發現並補「共用檔 hunk 隔離」條款。Worker 實際做法：`git diff <file>` 擷取本單 hunk → `git apply --cached` 精準 stage（或暫存 `GIT_INDEX_FILE` + `update-index --cacheinfo`），全程未用 stash / reset。

**How to apply**：
- 派發會碰共用檔的平行工單，工單必寫：commit 前 `git diff <shared file>` 確認只含本單 hunk；混有他人 hunk 時用 `git apply --cached` 精準 stage，不得整檔提交
- 聯合複驗改在 scratchpad 乾淨 worktree 對 HEAD 跑（不受他單 dirty 檔影響）；e2e 才在主工作區跑
- 取紅燈證據不得以 `git show HEAD:… >` 覆寫工作檔（T0449 灰區），改「先寫測試看紅」
- 大範圍改熱點檔的單（如 T0463）執行期間不派其他改同檔的單

**候選晉升**：🌐 Global（同工作樹平行 Worker 的 commit 規則；補強 L138 / L141）

---

## L145

**來源**：第五十五 session（2026-10-05），T0426 → BUG-111、T0430 / T0442 → BUG-110、T0443 → BUG-112、T0457 → T0458、T0460 → T0461

**現象**：本 session 6 個 high 級安全 / 資料遺失問題中，有 5 個最初出現在 Worker 回報區的「遭遇問題 / 範圍外 / 殘留風險」低調段落，Worker 自評常為「既有、範圍外、建議評估」。塔台逐條複核才發現實際嚴重度：例如「detached 視窗無 will-navigate（既有行為差異）」實為外部頁面取得 `window.electronAPI`（T0458 e2e 證實可觸發）；「rollback 會 docker rm -f」實為刪除使用者容器。

**How to apply**：
- 驗收每張單時，「遭遇問題 / 範圍外」段落與主要產出同等重要；對其中每一條問「最壞情況是什麼」，涉及本機執行、權限邊界、使用者資料者立即開單（不等收工）
- 安全相關實作單完成後安排獨立對抗式 review 單（T0445 找到 1 critical + 2 high，含實作者未察覺者）
- 修安全邊界時先寫「越權嘗試」負向測試（紅→綠），並加分類守門讓新增成員未分類即紅（L140 延伸）

**候選晉升**：🌐 Global（塔台驗收原則）

---

## L146

**來源**：第五十六 session（2026-10-05），T0463 / T0464（PLAN-039）

**現象**：工單驗收 gate 寫「`npx tsc --noEmit` ≤ 36」，但 `tsconfig.json` 的 `include` 只有 `src/`——`electron/main.ts`、`preload.ts`、`electron/remote/**` 的型別錯誤**完全不在 gate 內**。vite build（esbuild）只轉譯不做型別檢查，vitest 亦同。T0463 Worker 自行發現，以 scratchpad tsconfig（extends `tsconfig.node.json`、`typeRoots` 指向 repo `node_modules/@types`）補檢，electron 端既有約 76 個錯誤，本單觸及檔案 0 新錯。

**How to apply**：
- 改 `electron/**` 的工單，驗收條件加「electron 型別補檢：本單觸及檔案 0 個新錯誤」，並寫明補檢方式（scratchpad tsconfig，不留檔於 repo）
- 回報 tsc 數字時註明涵蓋範圍（`src/` only），避免把 `tsc 36` 讀成全專案型別健康
- backlog 候選：新增 `typecheck:electron` script 與 electron baseline 數字，讓 gate 可機械化

**候選晉升**：📁 Project（本專案 tsconfig 結構）；「確認 gate 實際涵蓋範圍」可泛化為 Global

---

## L147

**來源**：第五十八 session（2026-10-13），T0490（BUG-114 研究）

**現象**：`bat-terminal.mjs` 等回應時取「下一個任意 frame」，本機全權 token 連線會收到所有 `pty:output` 廣播；廣播搶先抵達時 helper 印 `✓ Terminal created`、exit 0，並在伺服器讀到 invoke 前退出 → 派發遺失（2026-09-25 起 471 次中 8 次，T0452 / T0457 即此）。塔台「只信 exit code」的規則在此缺陷下失效，L143 的 3 分鐘門檻只能事後發現。

**How to apply**：
- T0497（pre.5）裝上前：每次 `bat-terminal` exit 0 後，立即在主程序 mirror `bat-scripts.log`（T0480 前安裝版：`%APPDATA%\better-agent-terminal\Logs\`；T0480 起：`%APPDATA%\BetterAgentTerminal\Logs\`）找 `"script":"remote-server","event":"terminal-created"` 且 `terminalId` = 剛印出的 id；找不到即判定遺失、立即重派，不必等 3 分鐘
- 多 Worker 並行、剛建的新分頁在啟動時誤判機率最高；成對派發之間留幾秒
- 撰寫任何 WS helper：等待回應一律以 frame id 比對（範本 `bat-notify.mjs` `waitForMessageById`）

**候選晉升**：📁 Project（BAT helper 協定）；「成功訊號要與請求關聯」可泛化為 Global

## L148

**來源**：第五十九 session（2026-10-14），T0510（pre.5 自動化實機驗收）→ BUG-120 / BUG-121

**現象**：SSH 精靈的「上傳 bundle」與「啟動 server」自 `v0.4.1`（T0285 / T0286）起就有缺陷——解壓多一層 `staging/`、unit 傳錯 port 設定名稱、verify 用永遠比對不到的 `pgrep -x bat-server`——任何發佈版都無法在 Linux 目標完成。期間多張單（BUG-098-100、T0505 / T0506）都以單元測試驗收（測試斷言的就是錯誤的指令字串），pre.5 release notes 甚至宣稱 alias 可完整走完。T0510 用 WSL Docker 起 systemd + sshd 容器跑真精靈，一次抓出。

**How to apply**：
- 遠端安裝 / 啟動類流程（SSH / WSL / Docker 精靈）的修正單，驗收條件至少要有一次「對真目標（容器即可）跑完整流程」；只有單元測試時，回報與 release notes 要寫明「未經真流程驗證」，不得寫成可用
- 重跑真流程：`node e2e/real-remote/t0510-ssh-alias-env.mjs up` → `BAT_E2E_PRE5_SSH=1 npx playwright test e2e/pre5-ssh-alias.spec.ts` → `down`（會暫改 `~/.ssh/config`，有備份與雜湊還原）
- 單元測試斷言「產生的指令字串」時，至少另有一處斷言消費端（例：`bat-server.mjs` 實際讀的參數名）與之一致

**候選晉升**：📁 Project（遠端精靈驗收規則）；「單元測試對字串、未對消費端」可泛化為 Global


## L149

**來源**：第六十 session（2026-10-14），T0516（pre.6 建置產物驗收，B1 BUG-115）

**現象**：在 Claude Code scratchpad（`%TEMP%\claude\<專案長名>\<session uuid>\scratchpad\…`）下建 worktree 跑 `release.ps1 -Snapshot`，NSIS（32-bit `makensis.exe`）`!include` 的 `node_modules\app-builder-lib\templates\nsis\include\allowOnlyOneInstallerInstance.nsh` 完整路徑 264 字元 > MAX_PATH 260 → `could not open file`、打包失敗。檔案存在；與產品無關。

**How to apply**：
- Windows 上的隔離打包（worktree + electron-builder NSIS）把 worktree 放在短路徑（如 `%TEMP%\t####-wt`，根路徑 ≤ 約 100 字元），不要放在 scratchpad
- 工單若建議 scratchpad 當打包 worktree，派發前改寫路徑建議
- 看到 NSIS `could not open file` 但檔案存在時，先量完整路徑長度

**候選晉升**：📁 Project（Windows 打包環境）

## L150

**來源**：第六十一 session（2026-10-14），`v0.6.0-pre.8`（run `38520403729`）

**現象**：`pre-release.yml` 建立的 GitHub Release 內文只有自動產生的一行 `**Full Changelog**`，而且比對起點是最近的 tag `server-bundle-v0.6.0-pre.7`（server-bundle 線，不是 desktop 前一版）。塔台發版後沒補發布說明，使用者在 Release Page 才發現。

**How to apply**：
- 發版流程完成（run success + assets 核對）後，**同一步**用 `gh release edit v<版號> -R gowerlin/better-agent-terminal --notes-file <檔>` 寫入發布說明（格式比照前一版：重點 / 修正 / 已知事項 / 平台說明），內容只寫已驗證的事實，未實機驗證的平台明講
- Full Changelog 連結手動改成 `v<前一 desktop 版>...v<本版>`
- 收工 / 回報「已發佈」前，`gh release view` 確認 body 不只一行

**候選晉升**：📁 Project（Release 流程）→ ✅ 已晉升（2026-10-15，`_local-rules.md`「Release 流程實況 › 更版重點（Release notes）必寫」；`v0.6.1-pre.2` 再次漏寫後使用者指示）

---

## L151

**來源**：第六十六 session（2026-10-16），T0549 開單、BUG-141 / T0554 開單時各失敗一次

**現象**：塔台用 `git commit --only <檔>` 只提交自己的檔案（避開 Worker 進行中的變更與 `src/styles/settings.css`），但新建的單據檔是**未追蹤檔**，`--only` 會回 `pathspec ... did not match any file(s) known to git`，該次 commit 整個沒做。T0549 那次 Worker 已經在跑，若 Worker 先改檔，第一個 commit 就會混進 Worker 的內容。

**How to apply**：
- 新建單據後先 `git add <新檔>`，再 `git commit --only <新檔> <其他已追蹤檔>`
- 派發前確認開單 commit 已成功（`git log -1`），再派 Worker
- 同一回合的 commit 指令後面接 `git status --short` 檢查是否還有自己的檔案未提交

**候選晉升**：📁 Project（塔台 commit 慣例）


---

## L152

**來源**：第六十七 session（2026-10-16），T0562 / T0563、T0563 / T0565、T0565 / T0567 並行

**現象**：多張工單在同一個工作目錄並行時，`git commit --only <檔>` 會把另一個 Worker 對同一檔案尚未 commit 的修改一起帶進去。T0562 與 T0563 都要改 `src/App.tsx` / `WorkspaceView.tsx`，只能排隊；T0565 與 T0567 則以目錄切分後並行成功。

**How to apply**：
- 派發前比對 `affects_files`；重疊時排隊，不重疊才並行
- 並行時在 memory_overrides 寫死各自不得修改的目錄（例：一張只改 `electron/` + `scripts/`、另一張只改 `src/`），共同檔（`CLAUDE.md`）只給一張；另一張把要補的文字寫在回報區「CLAUDE.md 待補」，由後續工單併入
- 收單時先只跑本單相關的測試；全套 unit 與兩個 typecheck 等兩張都 commit 後做聯合複驗

**候選晉升**：📁 Project（塔台派工慣例）

---

## L153

**來源**：第六十七 session（2026-10-16），CT-T013

**現象**：跨專案受派單（CT-T###）原本只寫規格檔，再請使用者到 BMad-Guide 塔台手動貼提示詞。BMad-Guide 塔台開著時，可用 Claude Code 的跨 session 訊息（`ListAgents` → `SendMessage`，`notify_when_idle: true`）直接轉交；對方受理與結案各回覆一次（工單號、版本、commit、驗收範圍），且不寫本 repo。

**How to apply**：
- 先 `ListAgents` 確認 `bmad-guide-*` session 存在；訊息第一行寫清楚來源與單號，內容附規格檔絕對路徑與重點，並要求對方完成後回覆版號 / commit / 狀態
- 轉交、受理、結案都記在 CT-T 單的「轉交紀錄」；對方回報的 DONE 要分清 source / release / install 與 runtime lane
- 對方 session 權限模式不同時，訊息可能要使用者在該分頁核准

**候選晉升**：📁 Project（跨專案協調）

## L154

**來源**：第六十八 session（2026-10-16），T0570

**現象**：`_local-rules.md`「更版重點必寫」的 commit 來源寫 `git log --oneline v<上一版>..HEAD | grep -v "(ct)"`。它會連同 scope 為 `ct` 的真正修正（例 `fix(ct): …`，T0359 / T0360 / T0361、PLAN-034）一起濾掉；T0570 Worker 補齊舊版時發現並改用只排除結尾 `(ct)` 的記帳 commit。

**How to apply**：
- 篩掉塔台記帳 commit 用 `grep -v "(ct)$"`（記帳 commit 的 `(ct)` 在標題結尾），不要用 `grep -v "(ct)"`
- 已同步修正 `_local-rules.md` 的來源指令

**候選晉升**：📁 Project（已直接寫入 `_local-rules.md`）

## L155

**來源**：第七十二 session（2026-10-17），T0574

**現象**：研究單禁止在主 repo 建 worktree，要求先 `git clone --local` 到 repo 外。Windows 上 scratchpad（C:）與 repo（D:）跨磁碟，`clone --local` 硬連結失敗（`Improper link`）；腳本沒有 `set -e`、cwd 停在主 repo，後續 `git worktree add … -b ct/T9999` 因此在**主 repo** 上執行。Worker 約 2.5 分鐘後發現並自行移除、揭露。另：scratchpad 基底路徑 169 字元，clone 需 `core.longpaths=true`。

**How to apply**：
- 工單要求「在 clone 上做 git 實驗」時，memory_overrides 一併寫：腳本 `set -e`；每次 git 寫入前斷言 `git rev-parse --git-common-dir` 不在主 repo；跨磁碟用 `git clone --no-hardlinks`；Windows 加 `-c core.longpaths=true`
- 收單時以 `git worktree list`、`git branch --list 'ct/*'`、`git reflog` 核對主 repo 沒有被動到

**候選晉升**：📁 Project（工單撰寫慣例）


## L156

**來源**：第七十三 session（2026-10-17），T0582 / T0583 / T0584 / T0585 並行

**現象**：兩張並行工單共用同一個工作樹與 index。T0583 已以 `hash-object` + `update-index --cacheinfo` 寫入 index 的 5 個共用檔，在它 commit 前被重設回 HEAD（T0582 以暫存 index + `update-ref` compare-and-swap 建 commit，未執行 reset / restore，推定為 stage 互相覆蓋）。T0583 重建後補 commit；T0585 遇到相鄰 hunk 被 `git apply --cached` 帶入、位置偏移，改以「HEAD + 本單」組 blob 寫入 index。四張最終 commit 塔台核對皆無夾帶。

**How to apply**：
- 並行工單改到同一檔時，memory_overrides 寫明各自負責的區塊，並要求 commit 前 `git diff --cached` 只含自己的 hunk；收單時以 `git show <sha> | grep` 核對對方特有字串未出現
- 共用 index 本身不安全：W1（`--isolation worktree`，BAT 0.7.0-pre.2 / CT v5.3.0）上線後，會改同檔的並行工單優先用隔離派工
- 並行單各自的驗證都是「混合工作樹」結果；塔台在兩張都落地後做一次完整複驗

**候選晉升**：📁 Project（並行派工慣例）

## L157

**來源**：第七十四 session（2026-10-18），T0588

**現象**：塔台寫合併工單 T0588 時，`base_main_sha` 只有短 SHA `67e41306` 可用，卻自行補成 40 字元（`67e41306dc8e…`），該 SHA 不存在。Worker 以 `git cat-file -t` 發現，改用前綴唯一對應的實際 SHA，合併未受影響；塔台收單時更正工單。

**How to apply**：
- 工單、報告、決策日誌裡的 40 字元 SHA 一律以 `git rev-parse <ref>` 取得後貼上，不得由短 SHA 推寫（與 R-G001「時間戳不得編造」同類）
- 合併工單的 `base_main_sha` / `head_sha` 在寫入前以 `git rev-parse` 取值；Worker 開工前 `git cat-file -t` 驗證存在

**候選晉升**：🌐 Global（同 R-G001 精神，擴及所有機器產生的識別值）

## L158

**來源**：第七十四 session（2026-10-18），T0586 / T0587 / T0588

**現象**：隔離工單 T0587 完成時，五條直接合併判準全部成立，塔台已在整合 worktree 做好 merge commit；尚未 ff 前，並行的**非隔離**工單 T0586 把產品檔 commit 進 `main`，判準第 1 條不再成立，依 `merge-workorder.md` 改派模式 ② 合併工單（T0588，需在整合 worktree 首次 `npm ci` + 完整驗收）。結果正確，多花約 4 分鐘與一張單。

**How to apply**：
- 隔離工單與非隔離工單並行時，隔離單的模式 ① 隨時可能因對方 commit 失效；想走模式 ① 就在對方 commit 前完成 ff，或並行單也用隔離派工
- 放棄的模式 ① 合併分支不要佔用 `ct-merge/T####` 名稱（已改名保留），否則合併工單會因「分支已存在」停下
- 整合 worktree 第一次合併時才安裝依賴，之後保留重用

**候選晉升**：📁 Project（並行派工慣例，補 L156）

## L159

**來源**：第七十五 session（2026-10-18），T0592 / BUG-149

**現象**：codex 派工的單元測試與既有 e2e（node 腳本模擬 CLI）都通過，但「真 BAT + 真 codex、`settings.json` 沒有 `shell` 鍵」的組合下，派工引號以 posix 組、分頁是 pwsh，Worker 啟動即失敗（claude 派工同樣受影響）。D153 A 層 e2e（假 codex shim 記錄分頁 shell 實際解析的 argv，再交給內嵌 codex `app-server`，不呼叫模型）第一次跑就抓到。

**How to apply**：
- 外部 CLI 整合（codex / claude）的驗收至少要有一層「真 binary 啟動、參數經真分頁 shell 解析」的測試，只驗字串組裝不夠（BUG-148 同類）
- e2e 隔離實例的初始設定要涵蓋「從未存過設定」的狀態（缺鍵），不要只測 `shell: 'auto'`

**候選晉升**：📁 Project（外部 CLI 整合測試慣例，補 D153）

## L160

**來源**：第七十五 session（2026-10-18），T0590 / T0591

**現象**：塔台寫 T0590 `affects_files` 時用「`src/components/SettingsPanel.tsx 與 src/locales/*.json`」這類合寫、且漏列新模組與注入點的連帶檔，BAT `--worktree-status` 的 `affects_files` 解析只取第一個 token，結果 `outOfScopeFiles` 有 12 筆，直接合併判準第 3 條不成立，只能由塔台逐檔判斷接受。

**How to apply**：
- `affects_files` 每項一個路徑（或 glob）；多個路徑用「、」分隔（解析器支援），不要用「與 / 和」
- 功能工單預先列入：新模組所在目錄 glob（例 `electron/*.ts` 不夠時寫具體新檔名）、preload / 型別宣告 / renderer 呼叫點、bundle 清單、三語 locale
- 收單看到 `outOfScopeFiles` 時先比對 Worker 回報的理由，再決定接受或要求拆出

**候選晉升**：📁 Project（工單撰寫慣例）

## L161

**來源**：第七十六 session（2026-10-18），T0594 → BUG-150 / T0596

**現象**：T0594 為 AskUserQuestion 加的清除 hook，單元 / headless / e2e 測試全綠，但實機永不生效：測試以 driver 只送 `ask-user-question` → `ask-user-question-done`，真實 claude 在兩者之間另送 `PermissionRequest`（AskUserQuestion 是 requiresUserInteraction 工具），把 reason 改成 `permission`。

**How to apply**：
- 依賴外部 CLI 事件序列的功能，測試的事件順序要取自實機日誌或 CLI 二進位查證，不能只照 docs 推想
- 工單驗收加一條「以真實 CLI 跑一次並附日誌行」或明寫「事件序列未實機查證」，塔台收單時把後者列為實機驗收重點

**候選晉升**：📁 Project（外部 CLI 整合的測試慣例）

## L162

**來源**：第七十六 session（2026-10-18），BUG-151 / T0598

**現象**：BMad-Guide 回報「Git Bash 分頁收到 PowerShell 形式指令」，雙方塔台都先推測是 BUG-149 修正的引號回歸；Worker 對照兩次派工日誌後發現引號完全相同，根因是派工分頁搶焦點、使用者 500 ms 內的鍵盤輸入接在指令前。

**How to apply**：
- 「同設定下這邊正常、那邊壞」時，工單第一步寫成「對照兩次的日誌找差異」，不要在工單標題預設根因
- 開 BUG 單時把推測標為「初步線索（未分析）」，根因確定後改標題（BUG-151 已改）

**候選晉升**：📁 Project（BUG 開單慣例）

## L163

**來源**：第七十七 session（2026-10-18），`_tower-state.md` 編號更新

**現象**：塔台用 Python `str.replace` 把「下次編號」的 `**CT-T019**` 改成 `**CT-T020**`，同一字串也出現在前一 session 快照的「編號起始」行，歷史紀錄被一起改掉（`6ff3d610` 還原）。

**How to apply**：
- 改 `_tower-state.md` 的編號、版號等會在多個 session 段落重複出現的字串時，用整行（含前後文）比對並先 `assert` 只出現一次，或先限定在目標段落內替換
- 改完 `git diff` 確認只動到目標段落

**候選晉升**：📁 Project（塔台狀態檔維護）

## L164

**來源**：第八十 session（2026-10-18），PLAN-049 網站預覽

**現象**：塔台以背景 Bash 執行 `npm run build && npx vitepress preview --port 4173` 給使用者預覽，之後用 TaskStop 結束該背景任務；Windows 上只結束了外層 shell，`vitepress preview` 的 node 程序（及 esbuild 子程序）殘留，占住 4173、鎖住 `site/node_modules/@esbuild/win32-x64/esbuild.exe`。下一張 Worker（T0634）的 `npm ci` 因 `EPERM unlink` 失敗，Worker 改用 `npm install --no-save` 繞過。

**How to apply**：
- 預覽改用零依賴靜態伺服器服務 `dist` 的複本（`e2e-results/site-preview/serve.mjs`；複本放 `e2e-results/site-preview/better-agent-terminal/`，兩者都在 `.gitignore` 內），不碰 `site/node_modules`，可與 Worker 並行
- 結束時以埠查 PID（`Get-NetTCPConnection -LocalPort <p> -State Listen`），連同子程序一起 `Stop-Process`，再確認埠沒有 listener；不要只靠 TaskStop
- 網站工單寫明「預覽伺服器用完就結束（含 esbuild 子程序），回報寫明」（T0635 / T0636 已照做，沒有殘留）

**候選晉升**：📁 Project（網站預覽 / Windows 背景程序）

## L165

**來源**：第八十 session（2026-10-18），T0629 codex 探針（CT v5.7.x 驗收 F-2）

**現象**：codex Worker 在工單題目寫的「提問時間」比 commit 時間晚約 4.5 分鐘（`ef131c1b` 13:22:36 commit，題目寫 13:27:00）；收尾自檢時又把已送出的題目改成 13:22:00（`26d3003a`）。兩個值都不是取自系統，且改動發生在塔台答覆之後。同一輪 claude Worker 的時間戳都與 commit / BAT `createdAt` 對得上。

**How to apply**：
- 收 codex Worker 回報時，抽查題目與回報中的時間戳是否與 `git log` / BAT 回傳的時間一致；不一致記為偏差
- 派給 codex 的工單在 `memory_overrides` 寫明「時間一律用 `date` / `Get-Date` 取得；已送出的題目不得修改，發現問題只在 `### 遭遇問題` 記錄」
- 已回報 CT（F-2，BMad-Guide D061 列 v5.8.1 候選）

**候選晉升**：🌐 Global 候選（跨專案：codex Worker 時間戳可靠性）

## L166

**來源**：第八十一 session（2026-10-18），CT-T020 第 2 項（使用者手動觸發 codex 核准提示）

**現象**：塔台給使用者的步驟寫 `codex -a untrusted`，codex `0.163.0` 回 `error: invalid value 'untrusted' for '--ask-for-approval'`（只剩 `on-request` / `never`）；改成 `codex -a on-request -s read-only` + 要求寫檔才觸發核准提示。另外 codex-cli 的自訂參數是 `--yolo`，BAT 派出的 codex Worker 回合中不會出現核准提示，「Worker 分頁觸發 `blocked` / `input`」在本機設定下做不到。

**How to apply**：
- 要使用者在終端執行的 CLI 指令，塔台先以 `<cli> --help` 或版本說明確認旗標值域再給；外部 CLI 的旗標隨版本變動，不能憑記憶
- codex 的 `blocked` / `input` 實機驗收：用一般 shell 分頁跑 `codex -a on-request -s read-only` 並要求寫檔；塔台以 `bat_list_terminals scope=workspace` 觀察（非自己 Worker 的分頁不能 `bat_get_state`）

**候選晉升**：🌐 Global 候選（codex 實機驗收方法）

## L167

**來源**：第八十一 session（2026-10-18），T0642 / T0644 並行（PLAN-050 B / D）

**現象**：兩張工單 `affects_files` 的產品檔不重疊，但 T0641 留下的 source guard 測試（`electron/__tests__/claude-session-name-launch.test.ts`）逐字鎖住 `WorkspaceView` 的一行；T0644 改了那一行 → guard 失敗，而該測試檔在 T0642 的範圍、T0642 也正在改。T0644 以結構化提問問塔台，答覆「等 T0642 commit 該檔後只加一行斷言」；結果 T0642 先自行修好 tab 分支、T0644 再補 tower 分支，順利收斂。

**How to apply**：
- 並行工單做 overlap 檢查時，除了產品檔，也要看「會鎖住另一張工單產品檔的 source guard 測試」在誰的範圍；派工前在兩張單的 `memory_overrides` 寫明該測試檔歸誰、另一張需要改時怎麼等
- 共用檔案的等待條件寫成可檢查的形式（`git log -1 -- <file>` 是對方 commit 且 `git diff --quiet -- <file>`），附輪詢間隔與上限

**候選晉升**：📁 Project（並行派工的 overlap 檢查補充）

## L168

**來源**：第八十三 session（2026-10-18），T0649 / T0651 並行

**現象**：兩張非隔離工單都改 `electron/main.ts`（各加自己的 hunk）。T0649 用 `git commit --only electron/main.ts …` 時，`--only` 收的是**整個檔案的工作樹內容**，把 T0651 還沒 commit 的 import 與 dep 一起帶進 T0649 的 commit，HEAD 會引用尚未 commit 的函式。T0649 自行以 `git update-index --cacheinfo` 只放自己的 hunk 再 amend 修正（塔台以 `git show <sha>:electron/main.ts` 確認不含 T0651 字樣）。

**How to apply**：
- 並行工單的 overlap 檢查要看「同一個檔案」而不只是「同一段程式」：兩張單都要改的共用檔（`main.ts`、`headless-entry.ts`、locale 檔等）不要並行，或在 `memory_overrides` 明寫「該檔有另一張單未 commit 的 hunk 時，commit 前確認 diff 只含自己的 hunk」
- 收單時對共用檔抽查 `git show <sha>:<file>` 是否混入另一張單的符號

**候選晉升**：📁 Project（並行派工 overlap 規則補充，與 L167 同類）

## L169

**來源**：第八十三 session（2026-10-18），T0652 / T0656

**現象**：`playwright.config.ts` 的 `outputDir` 是 `e2e-results`，Playwright **每次執行都會清空它**。T0652 跑 e2e 時把 T0646 留下的截圖目錄與 `e2e-results/site-preview/serve.mjs`（網站預覽工具，L164）一併刪掉。T0656 改把素材輸出到 gitignored 的 `e2e-media/`。

**How to apply**：
- 要保留的截圖、預覽工具、素材一律放在 `outputDir` 以外（`e2e-media/` 或 scratchpad）；工單引用 `e2e-results/...` 下的工具時註明「可能被清空，不存在就重建」
- 多張工單可能同時跑 Playwright 時，在 `memory_overrides` 指定誰可以跑、跑之前確認沒有其他 Playwright 程序

**候選晉升**：📁 Project

## L170

**來源**：第八十三 session（2026-10-18），BUG-162 / T0657（使用者截圖：Worker 沒在等卻顯示 ⚠️）

**現象**：yolo Worker（`--dangerously-skip-permissions`）要 `rm` 磁碟根層目錄（`D:\demo`），claude 2.1.302 內建「危險 rm」安全檢查**在 bypass 下仍顯示權限對話框**（先執行 `PermissionRequest` hook），無人回答時 120 s 逾時自動拒絕，回合繼續。BAT 因此標 `blocked` / `permission` 直到 `Stop`。修正：async `PostToolBatch` hook 清除（T0657）。另外塔台自己用 PowerShell `Remove-Item D:\demo` 也被 harness 擋下（磁碟根層路徑受保護），最後請使用者手動刪。

**How to apply**：
- 工單要求 Worker 建立暫存目錄時，指定放在 temp / scratchpad 或 repo 內的 gitignored 目錄，**不要放磁碟根層**（刪不掉，還會觸發安全對話框與 ⚠️）
- 斷點 D 看到 `blockedReason: permission` 但 Worker 仍在輸出時，先查 BAT 日誌 `[blocked] … tool=<name>` 再判斷，不急著告訴使用者「Worker 在等你」

**候選晉升**：🌐 Global 候選（claude bypass 下仍會跳的安全檢查）

## L171

**來源**：第八十七 session（2026-10-20），EXP-WFMINE-001 / T0673（全讀 Workflow 試點）

**現象**：
1. 塔台依「bytes ÷ 3.5 + CJK 字 × 1.1」估 718 張工單約 3.1M tokens。Worker 試跑 1 批實測約 1.9 bytes/token，內容約 4.6M，總用量 7.35M，超過使用者放寬後的 7.0M。Workflow 執行中無法讀取 token 用量（`budget.spent()` 只算輸出），所以超支要等 run 結束才知道。
2. Worker 16:51 以 `bat-notify --ask` 送出 Q-1（預算超支，阻塞）。當時塔台正在處理 BMad-Guide 塔台的跨 session HANDOVER 與規模衝突，沒有處理 Q-1。使用者改到 Worker 分頁直接答覆。

**How to apply**：
- 估中文為主的工單語料時，用 **約 1.9 bytes/token**，每個 reader agent 再加約 31k 固定開銷；全讀前先讓 Worker 試跑 1 批再定上限（本單的試跑就是 Q-1 的證據來源）
- 有 Worker 在跑時，塔台處理跨 session 訊息後要立刻查一次 `bat_list_questions`（`status: all`）或該 Worker 的 `bat_get_state`（`blockedReason: tower`），不能只靠通知

**候選晉升**：🌐 Global 候選（Workflow 成本估算、塔台多工時漏看提問）

## L172

**來源**：第八十八 session（2026-10-21），T0675（NotebookLM 製作第二季 Podcast，瀏覽器自動化，`--mode on`）

**現象**：
1. 個人方案的 NotebookLM（Worker 回報 2026-07-16 已改名 Gemini Notebook）沒有可用 API；企業版 API 要授權與 Cloud 專案，且只有語音摘要，沒有影片與簡報 API。瀏覽器路線用 `chrome-live` 可行：連到使用者自己的 Chrome，已登入，不必處理帳號。
2. `chrome-live` 的 `upload_file` 只接受 MCP 設定的 workspace roots 內的路徑，repo 外的素材被拒；Worker 改把來源檔複製到自己的暫存資料夾再上傳。
3. 使用者的 Chrome 設定「下載前詢問儲存位置」，按下載會跳系統另存對話框，自動下載與改名做不到；使用者改成自己下載。
4. PRO 方案一集三項（語音、影片、簡報）約用掉短週期用量 30%，第三集後到上限；上限時對話框只剩「稍後生成」，排程正常。各欄位上限 5,000 字，語音長度只有短／預設。

**How to apply**：
- 下次要 Worker 用瀏覽器操作網頁服務並上傳檔案時，工單直接寫「先把要上傳的檔案複製到 Worker 暫存資料夾」，或把素材放在 workspace roots 內
- 需要下載成品時，先問使用者 Chrome 是否開了「下載前詢問儲存位置」；有開就把下載留給使用者，工單不要把「下載並改名」列成驗收條件
- 估 NotebookLM 產量：PRO 方案一天約 3 集 × 3 項；超過就用「稍後生成」排程，工單預期 PARTIAL 並列出剩下的項目
- 帳號、筆記本網址只寫本機紀錄，不寫進公開 repo 的工單（T0675 照做，回報乾淨）

**候選晉升**：🌐 Global 候選（瀏覽器自動化上傳路徑限制、下載對話框、NotebookLM 用量規劃）

## L173

**來源**：第八十八 session（2026-10-21），`v0.7.1-pre.5` 發版前小批（D179）

**現象**：使用者問能不能發 pre.5，塔台開了三張小單（T0687–T0689）並行。三張都完成、跑聯合驗證時，才依 CLAUDE.md「每次預覽版發布前追版」查 `npm view @anthropic-ai/claude-code version`，發現內嵌 2.1.300 落後 latest 2.1.306。只好再開 T0690 排在後面，完成後又跑一輪聯合驗證，發版多花約 15 分鐘。

**How to apply**：
- 規劃發版小批時，第一步先跑 CLAUDE.md 規定的發版前檢查（內嵌 claude CLI 版本等），需要追版就和其他小單一起並行派工
- 追版工單照 T0541 / T0690 的範本：lock 只動 claude-code 系列；核對模型清單、effort、計價、服務端門檻、update guard、BAT 整合點（`--mcp-config=` / `--settings=` hooks / `--name`）與 `usage-limit.ts` 句型
- 發版小批的安裝檔相關改動（例如 T0689 的 `build:dir`）會清掉並重建 `dist-electron`，同批其他工單不要同時 build，整包測試留給塔台聯合驗證

**候選晉升**：專案內（可寫進 `_local-rules.md`「Release 流程實況」的發版前檢查）


## L174

**來源**：第八十九 session（2026-10-22），`v0.7.1-pre.6` 發版規劃（D181）

**現象**：塔台列發版內容時，把 BUG-166（pre.4 起已修）、BUG-156 / 159（pre.2 起已修）與 BUG-165（只有研究、無修正）一起寫成「還沒解決、但不能放進這批」。使用者更正：「應該是不 close 但是要包入 prerelease 發版吧，不然測試者怎麼更新測試」。實際上前三者的修正早已在版本內；BUG-165 則因此決定本批就修（T0698）。

**How to apply**：
- FIXED 待實機驗收的 BUG：修正隨每版發出、維持 FIXED 不結案；發版規劃與更版重點要有「待驗收」清單（每項寫測試者看得懂的步驟），讓測試者更新到新版就知道要測什麼
- OPEN 但修法已明確、只是在等測試者回覆的 BUG：規劃發版時主動問使用者要不要本批就修，讓測試者一次更新就能驗
- 對使用者描述時區分「已在版本內、等驗收」與「還沒有修正」，不要用「不能放進這批」混稱

**候選晉升**：專案內（可寫進 `_local-rules.md`「Release 流程實況」的更版重點格式）


## L175

**來源**：第九十 session（2026-10-23），T0699 收單後 push 前的去識別化掃描

**現象**：T0699 Worker 回報區列了 10 個截圖完整路徑（scratchpad 位於使用者家目錄底下），push 前跑 `.private/` 檢查樣式命中家目錄 10 行。commit 尚未 push，塔台把路徑改成 `<scratchpad>\…`、以 fixup 併回原 commit（hash 改變，回覆稿引用的 SHA 跟著改），家目錄沒有進到公開歷史。

**How to apply**：
- 會產生截圖或暫存檔的工單（網站、e2e、UI 驗證），在 memory_overrides 寫明「回報區的 scratchpad 路徑寫成 `<scratchpad>\<相對路徑>`，不寫完整路徑」
- 掃描要對「每個要推的 commit」（`git log -p origin/main..HEAD`），不能只看最終 diff：中間 commit 加了又刪的內容仍在歷史裡
- 未 push 的 commit 可用 fixup + `--autosquash` 併回；已 push 的依 D176 不改寫歷史，只在新 commit 修正

**候選晉升**：專案內（可寫進 `_local-rules.md` 去識別化一節的「寫工單時」）

## L176

**來源**：第九十二 session（2026-10-25），T0701 收單

**現象**：塔台開 T0700 / T0701 時 frontmatter 寫 `status: TODO`（沿用 T0699 的寫法），CT 範本與狀態列舉是 `PENDING`。T0701 實作的總覽把不認得的狀態標成 ⚠️ Invalid，塔台自己開的單就在面板上顯示成無效（D185 / T0702 改成 `TODO` 當 `PENDING` 的別名，只為相容舊單）。

**How to apply**：
- 新工單 frontmatter 一律 `status: PENDING`（CT `work-order-template.md`），不要抄前一張工單的值
- 前一張工單是範本時，只抄結構與 memory_overrides，狀態、時間、編號都依規格重填

## L177

**來源**：第九十四 session（2026-10-25），T0704 / T0705 收單

**現象**：工單 `project: BUG-171` 的兩張修正單，Worker 都把工單 `status` 寫成 `FIXED`（BUG 單的狀態）。CT `worker_auto_close` 只在工單 `status == DONE` 時回收分頁，照規則會跳過回收；塔台收單時手動改成 `DONE` 才回收。前例 T0691 / T0692 也寫 `FIXED`。

**How to apply**：
- 修 BUG 的工單在 memory_overrides 寫明「工單完成狀態寫 `DONE`，`FIXED` 只用在 BUG 單」（T0706 起已加）
- 收單時先看工單 `status`；是 `FIXED` 就改成 `DONE` 並在回報區記一筆，再執行 `worker_auto_close`

**候選晉升**：CT（ct-exec 收尾時，`project` 是 BUG 的實作單也應寫 `DONE`）

## L178

**來源**：第一百零四 session（2026-11-02），T0778 收單

**現象**：BUG-128 / 130（mac）等外部 Mac 使用者實機驗收等了 19 天。改用 GitHub Actions `macos-15` 標準 runner（公開 repo 免費）後，一張探路單、2 次 run 就拿到交付版 dmg 的實測證據：runner 有 Aqua 工作階段，叫 Finder 複製檔案（Apple Events）、System Events 送 Command+V、`screencapture` 都沒被 TCC 擋（runner 映像本身的授權，沒有改任何權限）。

**How to apply**：
- mac 的 BUG 不要預設「只能等真人」；先看能不能用 `macos-acceptance.yml` 對交付版跑（`gh workflow run macos-acceptance.yml -R gowerlin/better-agent-terminal -f version=<版號>`）
- 結案理由寫 run 編號，並列出 runner 驗不到的項目（實體鍵盤與輸入法、其他 macOS 版本、剪貼簿工具）
- JXA 一次寫多個 NSURL 到剪貼簿可能只留 1 個 item：寫入後要獨立讀回確認（T0778 run #1 的誤判）

## L179

**來源**：第一百零五 session（2026-11-02），開 BUG-195 時塔台自己改 `_bug-tracker.md`

**現象**：塔台用 `sed 's/^| _（無）_ | | | | |$/<BUG-195 列>/'` 把新 BUG 放進 Open 區段，結果 tracker 裡 VERIFY、WONTFIX 等每個空區段的佔位列長得一模一樣，三個區段都被換成 BUG-195，而且已經 push（`c04931ab`）。之後補記 BUG-195 時 grep 才發現同一列出現 3 次。

**How to apply**：
- 改 `_bug-tracker.md` / `_backlog.md` 這類「多個區段有相同佔位列」的索引：用 Edit 並把區段標題一起放進 old_string，或用行號定位；不要用全檔 `sed s/…/…/`
- 改完照例跑 `grep -n "^| BUG-" _bug-tracker.md | awk -F'|' '{print $2}' | sort | uniq -d`（應為空）與 `npx vitest run src/types/__tests__`（parser 測試）
- 寫給 Worker 的 tracker 更新指示也寫明「只動該列，不要全檔替換」（T0786 照此執行，沒有出錯）

## L180

**來源**：第一百零六 session（2026-11-02），T0788 / T0789 兩張單並行，同一個 checkout

**現象**：T0789 在 WSL 下 `cd /tmp/ct-T0789` 失敗（WSL 閒置後 `/tmp` 被清空），指令沒有中止，就在 repo 目錄以 WSL 的 node 跑了整套 `npx playwright test`，約 4 分鐘後才發現。追蹤檔沒被改，但 Playwright 開跑會清空共用的 `e2e-results/`，當時 T0788 正在用這個目錄跑 t0787 的 e2e。T0788 最後一次 e2e 在這之後重跑，證據仍有效。

**How to apply**：
- 並行 Worker 的工單在 `memory_overrides` 寫明「e2e 一律帶自己的 `--output` 暫存目錄，不清共用的 `e2e-results/`」（T0790 起已寫進工單）
- Worker 腳本中切目錄一律寫成 `cd <dir> || exit 1`，不要讓後面的指令在錯的目錄執行
- 塔台收單時，若並行的另一張單回報誤跑，核對這張單的 e2e 證據時間是不是在誤跑之後

## L181

**來源**：第一百零七 session（2026-11-02），T0791

**現象**：塔台照 T0790 的 frontmatter 改寫 T0791，`status` 寫成 `TODO`。CT 模板（`work-order-template.md`）與 ct-exec 預期的初始值是 `PENDING`；Worker 回報「`TODO` 視同未開始」並照常執行，沒有造成問題，但 BAT 指揮塔面板與 `*sync` 的狀態分類可能把 `TODO` 當成未知狀態。

**How to apply**：
- 新工單 frontmatter 一律 `status: PENDING`；從舊工單複製 frontmatter 時，`status` / `started_at` / `completed_at` / `session_ids` / `renew_count` 都改回初始值
- 派工前快速看一眼 frontmatter 的 `status` 是否為 `PENDING`

## L182

**來源**：第一百零八 session（2026-11-02 / 03），T0793 / T0794（BUG-200）

**現象**：T0790 / T0791 的「兩個真實 hook 程序」測試以牆鐘時間差製造亂序（第一個程序 stdin 不關、等 300 ms 才回報，30 ms 後第二個程序立即回報）。單一 `test:unit` 一直綠，但兩套並行或 CPU 負載下，第二個 node 程序啟動＋回報超過約 270 ms，順序沒顛倒、甚至程序啟動時間反過來，斷言失敗（96 執行緒負載 10 次 7 次失敗）。拉長 timeout 解決不了。T0794 改成測試攔住先啟動程序的回報、等它到達後才 spawn 第二個、第二個處理完才放行，10 / 10 通過，突變檢查仍抓得到原 BUG。

**How to apply**：
- 測試要製造「先後」時，用事件 / 攔截層控制順序，不用 `setTimeout` 時間差；寫好後在 CPU 負載下（例：N 個 `worker_threads` 忙迴圈，或兩套 `test:unit` 並行）連跑幾次再交
- 真子程序測試的逾時先量測再設 per-describe timeout（30 s 起），註解寫量測值；共用固定輸出目錄的測試改用 `mkdtemp`（BUG-201）
- 塔台開修正單時，驗收加「兩套 `test:unit` 同時跑」：同一 checkout 常並行兩個 Worker

## L183

**來源**：第一百零九 session（2026-11-03），T0797 / T0798 / T0799（BUG-202）

**現象**：Linux AppImage 驗收 workflow 首跑就踩到三個「看起來過了 / 看起來壞了」的陷阱：① Playwright `_electron.launch` 在 Linux 預設加 `--no-sandbox`（`chromiumSandbox` 預設 false），T0797 本機第一次在沒開 sandbox 下「通過」，正好掩蓋 24.04 的 sandbox 崩潰；② GitHub Actions `run` 預設 shell 是 `bash -e`，加上步驟內 `pipefail`，管線裡 while 迴圈的 `v=$(f)` 回非 0 就結束子 shell，資訊性的靜態檢查讓整個 job 失敗、清單截斷（本機以一般 `bash` 跑沒事）；③ Chromium 在 Electron main JS 之前決定 sandbox，`app.commandLine.appendSwitch('no-sandbox')` 來不及（崩潰時連第一行 debug log 都沒有）。

**How to apply**：
- 用 Playwright 驗 Electron 的 sandbox / 安全旗標時，明確傳 `chromiumSandbox: true`，並以程序實際狀態（renderer `NSpid`、命令列）佐證，不只看「開得起來」
- 只記錄用的 workflow 步驟開頭 `set +e +o pipefail`、迴圈不放在管線子 shell（`mapfile < <(…)`），本機驗證用 `bash -e` 跑同一段
- 要改 Chromium 啟動期行為（sandbox、GPU 等）先確認是否早於 main JS；來不及就在啟動前包裝（afterPack 啟動器）
- 「待回報」沒有指定回報人就是沒人負責：能自動化就改成 CI 可重跑的驗收

## L184

**來源**：第一百一十 session（2026-11-03），`v0.7.4-pre.2` 更版重點

**現象**：第一版更版重點只寫了本版的新內容，漏了〈待驗收〉（BUG-159、Electron 45、本版 FIXED 待實機的 BUG-202 / 204），也沒有承接前一版仍成立的 5 則〈已知事項〉；發佈並 `gh release edit` 後拿上一版全文比對才發現，補寫後重新寫入。

**How to apply**：
- 起草更版重點前，先 `gh release view v<上一版> -R gowerlin/better-agent-terminal --json body` 取全文，以它為底稿：〈待驗收〉逐項判斷（已驗收的移除、本版新增 FIXED 待驗的加入），〈已知事項〉逐項判斷仍否成立再加上本版的
- 本版若有 BUG 已靠 CI 驗收結案，但只在 runner 上驗過，仍列進〈待驗收〉請真人桌面確認

## L185

**來源**：第一百一十二 session（2026-11-03），T0803（BUG-159 WSL 驗收）、T0804（`app.close()` 查證）

**現象**：① T0803 Worker 在未登入的 codex TUI 送 Enter，選中預設的「Sign in with ChatGPT」，經 WSL interop 在 Windows 瀏覽器自動完成授權（工單已寫「不得登入」仍發生）。② T0803 自寫 Playwright 腳本關 BAT，`app.close()` 不返回；T0804 查明是關閉確認預設保留 Terminal Server，crashpad 持有主行程 stdio，Playwright 的 `close` 事件等不到——不是缺陷，repo 的 `closeIsolated` 早已處理。

**How to apply**：
- 驗收 / 查證工單若會開 agent 分頁：寫明「不得在 agent TUI 送任何按鍵，除非先確認已登入」；WSL 的瀏覽器授權會落到 Windows 已登入的瀏覽器，等同自動同意
- 工單要 Worker 以 Playwright 驅動 BAT 時，寫明「關閉一律用 `closeIsolated`（`e2e/fixtures/electron-isolation.ts`），或關閉確認回答離開＋結束 Terminal Server」；要保留 server 時先等主行程 `exit` 再收 server（順序反了 watchdog 會重新 fork）

## L186

**來源**：第一百三十九 session（2026-11-27），D461 的塔台記帳 commit

**現象**：塔台把 `check-frontmatter.py` 與 `git commit` 用 `;` 串在同一個指令，檢查回 FAIL（`_tower-state.md` 一個 `todo` 字串多了一個未跳脫的 `"`，是 Edit 取代時把字串結尾的引號留在中間）仍照樣 commit；事後補一個修正 commit 才 push。

**How to apply**：
- 檢查與 commit 串接一律寫成 `check … | tail -1 | grep -q PASS && git commit …`，FAIL 就不 commit
- 用 Edit 改 frontmatter 的 `todo` 字串時，`old_string` / `new_string` 要包含整行（含開頭的 `- "` 與結尾的 `"`），避免只換中段而留下多餘引號

## L187

**來源**：第一百三十九 session（2026-11-27），BUG-233 / T0959 / T0961

**現象**：⏻ 後游標仍隱藏的 bug 在 Windows 上驗不到：WSL 分頁也經 ConPTY，新 ConPTY 一開始自己會送 `?9001h … ?25l … ?25h`，修正前（pre.1）游標也看得到。改在 `linux-acceptance`（GitHub Ubuntu runner，PTY 不經 ConPTY）加 spec，pre.1 B1 FAIL、pre.2 PASS，才同時證明原 bug 與修正。

**How to apply**：
- 終端模式 / 控制序列類的 bug（游標、滑鼠模式、bracketed paste、alt screen）在 Windows 驗收時，先確認 ConPTY 會不會自己補送那個序列；會的話改用 Linux CI（`linux-acceptance.yml --ref ct/T#### -f version=<版號>`，對修正前後兩版各跑一次）
- 交付版驗收一律附「修正前版本」對照組，證明驗收工具分得出修正前後（T0959 / T0961 的做法）

## L188

**來源**：第一百七十八 session（2026-12-25），T1178（worktree 隔離工單的執行中補充）

**現象**：塔台把〈塔台補充（執行中 #1）〉寫進 worktree 裡的工單副本（`.bat-worktrees/.../T1178/_ct-workorders/`）。Worker 收到「重讀工單」的通知後，在 `$CT_HOME`（主 checkout）的工單找不到該節，後來才在 worktree 副本讀到。收尾時 Worker 把該節逐字搬進 `$CT_HOME` 的工單，並用 `git checkout --` 還原副本；不還原的話 worktree 不乾淨，`--worktree remove` 不會刪。

**How to apply**：
- worktree 隔離工單的工單 SoT 在 `$CT_HOME`（主 checkout）的 `_ct-workorders/`，worktree 裡那份是唯讀副本：執行中補充、改 frontmatter 一律寫主 checkout 那份
- 寫完補充再傳訊息請 Worker 重讀
