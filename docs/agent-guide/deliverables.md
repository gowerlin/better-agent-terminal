# 產出文件（工單 `deliverables`）讀取端（PLAN-075 / T1113）

> 對應 CLAUDE.md「產出文件讀取端（PLAN-075 / T1113）」節。參考外部 PR #41（④⑤⑥），由維護端依 CT 條文重寫並修正評估（T1106）與 CT（T0660）找到的問題。

## 用途

Worker 產出、要給人閱讀或對外交付的文件（報告、規格、試算表……），由 CT 6.10.0 起寫在工單 frontmatter 的選用鍵 `deliverables`。BAT 只讀，提供兩個畫面：

- 待辦分頁「📦 產出文件」精簡區（方案 A）：熱區工單的產出文件，只在版本判定相符時出現。
- 指揮塔「📦 產出」頁籤（方案 B）：熱區＋（勾選後）歸檔工單，可搜尋、分類、分頁、看版本歷史。工作區沒有塔台分頁也能用。

兩個畫面共用同一套資料層與已閱紀錄。

## 契約摘要（權威：CT `work-order-template.md` § `deliverables`，CT 6.10.0）

```yaml
deliverables:
  - path: "docs/wbs/WBS-盤點-2026-12-10.xlsx"   # 範例值
    summary: "整體進度與驗證結果"
    categories:
      - "WBS 盤點"
    series: "wbs-inventory"
    version: "12-10"
  - "_ct-workorders/research/T0123-example-report.md"   # 純字串簡寫 = { path }
```

| 鍵 | CT 規則 | BAT 讀法 |
|---|---|---|
| `path` | 必填，≤ 500 字，工作區相對、`/` 分隔；不以 `/` 開頭、不含磁碟代號 / 反斜線；以 `/` 切開的路徑段不得是 `..`、第一段不得以 `~` 開頭（只擋路徑段，`a..b.md` 這類檔名可以）；不得在 `_ct-workorders/` 之下（`_ct-workorders/research/` 除外） | 同左全部拒絕（另拒控制字元與 URL），再經既有 `resolveRefPath` 限工作區內；`_ct-workorders/` 判斷不分大小寫。超過 500 字 → 整筆略過 |
| `summary` | ≤ 300 字 | 超長**截斷**成 300 字（末字 `…`），不丟 |
| `categories` | 字串清單，每項 ≤ 60 字（也接受單一字串） | 同左；每項超長截斷；去重 |
| `series` | `^[a-z0-9][a-z0-9-]{0,79}$`；只給跨工單、檔名會變的系列；**同一路徑在不同工單要一致**（都寫同一個 `series`，或都不寫） | 接受英數字與 `-`、≤ 80 字，**不分大小寫**（轉小寫比對）；格式不符只丟這個欄位，項目保留。分組以有沒有 `series` 為準，同一路徑前後寫法不一致會分成兩張卡（見〈收合規則〉） |
| `version` | ≤ 40 字 | 超長截斷；數字或未加引號的 YAML 日期也讀成文字 |

- 每張工單最多讀 20 筆，第 21 筆起計入「略過」。
- 單筆不是 mapping / 非空字串、mapping 缺 `path`、`path` 不合規則 → 略過並計數。不認得的鍵忽略；**不收 `category`（單數）別名**。
- `deliverables: []` 或空值 = 沒有項目（不計略過）；值不是清單 → 計 1 筆略過。
- 時間：工單 `completed_at`，沒有時用 `created_at`。
- 誰寫：塔台在〈預期產出〉標「（給人看）」並給 `series` / 分類 / 版次；Worker 收尾照抄，不自己加 `series`、分類或版次，每筆寫一句 `summary`（BAT 只讀，不依賴這點）。
- 🔴 看到鍵就讀，不看 `inbox_features`（比照 `waiting_user`）。

🔴 **不讀**：`_tower-state.md` 的 `deliverables`、`inbox_features: deliverables`、`_tower-config.yaml` 的 `deliverable_categories`、`user_actions` / `reminders` 的 `deliverable` / `file`（CT 延後或不採納；PR #41 讀這些，本實作全部移除）。不寫任何 CT 檔，不新增 IPC / channel。

## 唯一實作

| 位置 | 內容 |
|---|---|
| `src/lib/ct-deliverables.ts` | 純函式：`parseDeliverables`、`deliverableRelPath`、`collectDeliverables`、`deliverableStatTargets`、`buildDeliverableGroups`、常數 `DELIVERABLES_PER_ORDER_MAX` = 20 / `DELIVERABLES_STAT_MAX` = 80 / `DELIVERABLE_LIMITS` |
| `src/types/control-tower.ts` | `parseWorkOrder` 把 frontmatter `deliverables` 讀進 `WorkOrder.deliverables` / `deliverablesSkipped` |
| `src/hooks/useDeliverables.ts` | 收集 → `fs:stat`（上限、最新優先）→ 分組 → 已閱；`enabled` / `refresh` |
| `src/stores/deliverables-seen-store.ts` | 已閱紀錄（`localStorage`） |
| `src/components/inbox/InboxDeliverablesSection.tsx` | 待辦分頁精簡區（`InboxPanel` 只在版本判定通過後 render） |
| `src/components/ControlTowerDeliverablesView.tsx` | 指揮塔「📦 產出」頁籤（`ControlTowerPanel` 只在該頁籤顯示時掛載） |
| `src/components/inbox/DeliverableVersions.tsx` | 共用：開檔、開工單、開舊版、版本抽屜 |
| `src/state/fileTreeRevealBus.ts` / `openFileInFilesTab.ts`、`src/components/FileTree.tsx` | 舊版橫幅（`OldVersionNotice`、`OldVersionBanner`） |
| `src/stores/inbox-store.ts` | `InboxFiles.deliverableOrders`、`requestControlTowerTab('deliverables', { category })`、`takeDeliverablesCategoryRequest` |

資料來源沿用既有載入：待辦分頁是 `InboxDataSource` 的 `loadInboxFiles`（已在讀每張熱區工單，只多 parse，不多讀檔）；指揮塔是既有 `loadWorkOrders` 與「含歸檔」的 `loadArchivedOrders`（兩個「含歸檔」勾選任一開著就讀歸檔）。`_ct-workorders/` 的監看沿用 `acquireDirWatch` / 指揮塔既有 watcher。

## 收合規則（分組）

- 有 `series` → 同一 `series`（不分大小寫）跨工單收成一組＝**版本軸**（多個檔名，`multi-file`）。
- 沒有 `series` → 同一正規化路徑（`toPathKey`）收成一組＝**原地更新**（`in-place`；一個檔被多張工單列出）。
- 組內依工單時間新到舊；最新那筆是 `latest`。同一張工單重複列同一路徑只算一次。
- 分類只用工單 `categories`（最新那筆有就用它，沒有才用整組的聯集）；分類清單依字母排序（不讀 `deliverable_categories`）。

## 存在檢查與上限

- 每一份只在 `fs:stat` 找到東西後才顯示；檔案不存在（被刪、改名、Worker 收尾後才移走）不顯示。
- 每次最多檢查 `DELIVERABLES_STAT_MAX` = 80 個不同路徑，**依工單時間由新到舊**挑。超過的不檢查、🔴 **也不當成存在**（不顯示），畫面以一行「另有 N 份較舊的文件未檢查」說明。
- 重新檢查時機：資料重新載入時（`_ct-workorders/` 任何變更、↻），所以原地覆寫的檔會拿到新的 `mtimeMs`（待辦區與指揮塔都一樣）。重新檢查期間沿用上一輪結果，沒檢查過的路徑不顯示。
- 待辦區：🔴 只有通過版本判定（`inboxVerdict` 適用且相符，`InboxPanel` 的 gate 之後才 render）才檢查；不符 / 未偵測 / 沒有資料時零次 `fs:stat`。
- 指揮塔：頁籤只在顯示時掛載，切到別的頁籤不檢查。

## 畫面

### 待辦分頁「📦 產出文件」（方案 A）

- 位置：「👷 Worker 等你」之後、「💬 塔台訊息」之前。沒有可顯示的文件時不 render 整個區塊（固定區塊順序不變）；只有格式錯誤時只留一行灰字。
- 標題：「📦 產出文件 N 未閱」或「(N)」；折疊狀態存 `localStorage` `bat-inbox-deliverables-folded`（不併入 `INBOX_SECTIONS`）。
- 🔴 未閱數只顯示在本區，**不計入**待辦分頁標題數字（`inboxTabBadge` 不變）。
- 標題列：「僅未閱」、「全部標為已閱」、「全部（N）→」（跳指揮塔「📦 產出」頁籤）。
- 卡片兩行：未閱圓點、檔案類型標籤、檔名（點了＝標為已閱＋在「檔案」頁籤開啟）、版次、✓ / ↺；第二行：工單（開工單檔）、第一個分類（點了＝跳指揮塔頁籤並篩這個分類）、摘要、🕒N（版本抽屜）。
- 分頁：每頁 3 / 5 份（存 `bat-inbox-deliverables-page-size`）。

### 指揮塔「📦 產出」頁籤（方案 B）

- 「工單」之後的頁籤。搜尋（檔名、路徑、摘要、分類、`series`、工單、版次）、依時間 / 依分類（📁 分組，多分類的文件出現在每一組）、「含歸檔」（本頁籤自己的勾選）、「僅未閱」、「全部標為已閱」、分類篩選（含「未分類」，有未閱的分類前有圓點）。
- 每頁 20 / 50 / 100（存 `bat-ct-deliverables-page-size`）；依分類時每組各自分頁。
- 卡片：開啟（檔案頁籤）、以系統程式開啟 / 開啟所在資料夾（見〈開檔〉）、🕒 版本、▸ 詳細（路徑、摘要、工單、全部分類、大小、時間）。歸檔工單的卡片沿用 `ct-archived-item` 樣式。
- 從待辦分頁的分類點進來會套用該分類並切到依時間。

### 開檔

- 🔴 點卡片一律 `openFileInFilesTab`（切到「檔案」頁籤並在 FileTree 選取）；預覽不了的類型由 T1109 的卡片接手（「以系統程式開啟」白名單、「開啟所在資料夾」）。
- 指揮塔卡片另有「以系統程式開啟」（只在 T1109 白名單 `canOpenWithSystemApp` 的類型）與「開啟所在資料夾」：都走既有 `shell:open-path`，執行檔 / 巨集 Office 由主行程確認對話框把關（安全界線在主行程，renderer 白名單只決定按鈕要不要出現）。🔴 只在**確定是本機視窗**時顯示（`useIsKnownLocalWindow`，偵測結果出來前不顯示）；遠端視窗不顯示。待辦區精簡卡片不放外部開啟按鈕。
- 絕對路徑（BUG-276 / T1120）：`absPath` 由 `joinRoot`（`src/lib/inbox-file-refs.ts`）組成；Windows 磁碟根目錄以 `\` 書寫時相對段也換成 `\`（送給 `shell:open-path` 與確認對話框的路徑只有一種分隔符），POSIX / 遠端、`D:/…`、UNC 根目錄照舊用 `/`。已閱 key 用相對路徑（`pathKey`），不受影響。
- 舊版：版本抽屜裡多檔名系列的較舊檔案有「開啟此版」→ `openFileInFilesTab(path, { oldVersion })`；FileTree 在預覽上方顯示「目前檢視的是 <版次或工單>，最新版：<檔名>」與「切換到最新版」。使用者自己點別的檔就消失。只是顯示用資料，事件仍是既有 `file-tree-reveal`。

## 已閱

- 存在本機 renderer 的 `localStorage`：`bat:deliverables-seen:v1:<工作區路徑 key>`，每個工作區最多 `DELIVERABLES_SEEN_MAX` = 300 筆（超過時丟最舊的已閱紀錄）。
- 綁「最新檔的路徑 key＋`mtimeMs`」：同一 `series` 出現新檔、或同一檔被覆寫（`mtimeMs` 變大）→ 自動回到未閱。
- 與待辦分頁「已送出」紀錄（T0942 / T1102）的差別：那個**只在記憶體**、重開就清；已閱要跨重開保存（昨天看過的報告今天不該又亮），所以用 `localStorage`。兩者都不寫任何工作區或 CT 檔。
- 不同視窗（含 detached / 遠端 profile 視窗）各自的 renderer 有各自的 `localStorage`，已閱不同步。

## 與 CT 條文的差異（記錄）

CT 6.10.0 正式版已把讀者端的實際行為寫進條文（T1117 核對），目前**沒有**未定的差異：

- 超長欄位：CT 6.10.0 已採 BAT 讀法（`summary` / `version` / `categories` 截斷、末字 `…`；`path` 超長整筆略過並計數）。6.10.0-pre.1 曾寫「丟掉該欄、不是截斷」，已改。
- `series`：CT 只寫小寫、自檢會擋大寫；讀者端不分大小寫、不符格式只丟 `series`（CT 6.10.0 條文同此）。
- `..` / `~`：只擋路徑段（整段是 `..`、第一段以 `~` 開頭），檔名含 `..` 可以（CT 6.10.0 條文與範例 `workorder-deliverables-dotname.md`）。BAT 自 T1113 起即如此。

## 與 PR #41 的差異

| 項目 | PR #41 | 本實作 |
|---|---|---|
| 資料來源 | 工單＋`_tower-state.md` `deliverables`（`inbox_features: deliverables`）＋`deliverable_categories`（glob 自動分類）＋`user_actions` / `reminders` 的 `deliverable` / `file` 關聯與設定開關 | 只讀工單 `deliverables`（熱區＋歸檔）；其餘全部不讀，也沒有關聯設定 |
| 狀態檔讀取（T1106 #21） | 方案 B 把整份文字傳給 `parseTowerInboxLists`，永遠讀不到 | 不讀狀態檔，無此路徑 |
| 版本不符時 stat（T1106 #14） | `useDeliverables` 在 gate 之前執行 | 區塊在 gate 之後才 render，不符零次 stat |
| 超過 stat 上限（T1106 #17a） | 沒檢查的當成存在顯示 | 不顯示，另列「未檢查 N 份」；檢查順序最新優先 |
| 原地覆寫（T1106 #17b） | 方案 A 不重新 stat，覆寫後不會復亮 | 每次資料重新載入都重新 stat，兩個畫面都復亮 |
| 方案 B 重新 stat 的負擔 | 每次 `reloadAll` 全部重新 stat（頁籤沒顯示也會） | 頁籤只在顯示時掛載 |
| 超長欄位（T0660） | `summary` 等超長整欄丟掉 | 截斷（`path` 例外） |
| `category` 別名（T0660） | 接受 | 不收 |
| 連結欄位不看旗標（T0660） | 讀 `user_actions` / `reminders` 的連結欄位 | 不做（⑦ 不在本單） |
| `_ct-workorders/research/` | 排除整個 `_ct-workorders/` | 依 CT 放行 `research/**` |
| `..` / `~` / 磁碟 / UNC / 開頭 `/` / 反斜線 | 只經 `resolveRefPath`（接受工作區內的絕對路徑） | 依 CT 一律拒絕，再經 `resolveRefPath` |
| 每單筆數 | 不限 | 20 筆，其餘計入略過 |
| 系統開啟 | 自己的白名單（`deliverable-open.ts`），待辦區點卡片直接外部開 | 點卡片一律開「檔案」頁籤；外部開啟沿用 T1109 白名單＋`shell:open-path`，只在確定本機時顯示 |
| 未閱數 | 指揮塔頁籤徽章 | 只在待辦區塊與指揮塔頁籤內顯示，頁籤標題不加徽章、待辦分頁標題不計 |
| FileTree | 改寫非文字檔預覽 | 保留 T1109 卡片，只在預覽上方加舊版橫幅 |

## 已知限制

- `fs:stat` 不分檔案與資料夾：`path` 指到一個資料夾時會當成存在顯示（點了在檔案頁籤展開該資料夾）。CT 只寫檔案路徑。
- 符號連結與 `resolveRefPath` 一樣是字面檢查，工作區內指向外部的連結可讓路徑落在外部（T0930 起就如此）。
- 超過 80 個不同路徑時，較舊的文件不顯示；勾「含歸檔」後更容易超過（本 repo 目前沒有任何工單有 `deliverables`）。
- 待辦區只看熱區工單；工單歸檔後要到指揮塔勾「含歸檔」才看得到。
- 已閱只存在該視窗 renderer 的 `localStorage`，換機或清除瀏覽資料就重來。
- 工作區外（非 `_ct-workorders/`）的文件被覆寫但工單目錄沒有任何變更時，要等下一次 `_ct-workorders/` 變更或按 ↻ 才會重新檢查。

## 驗證

- 單元：`src/lib/__tests__/ct-deliverables.test.ts`（CT 四個範例工單 fixture：mapping 與簡寫讀出相同路徑、兩份範例的試算表經同一 `series` 收成一組、空清單、檔名含 `..` 可讀；`research/` 放行、其他 `_ct-workorders/` 拒絕；`..` / `~` / 磁碟 / UNC / 開頭 `/` / 反斜線；20 筆上限；截斷；`series` 大小寫；時間欄位；分組；stat 上限與不顯示）、`src/stores/__tests__/deliverables-seen-store.test.ts`（已閱、覆寫復亮、系列新檔復亮、持久化、上限）。
- 元件：`src/components/__tests__/deliverables-t1113.test.tsx`（待辦區：只顯示存在的檔、版本不符時零次 stat、沒資料不佔版面、開檔標已閱、覆寫後重新載入復亮、舊版通知、分類跳指揮塔、只有格式錯誤時一行；指揮塔：搜尋 / 分類 / 詳細、從待辦帶分類、含歸檔、系統開啟只在本機；FileTree 舊版橫幅與切換；`ControlTowerPanel` 頁籤、請求、讀歸檔）。
- fixture：`src/types/__tests__/fixtures/ct-deliverables-v6100/`（CT 原檔逐位元複製，見該目錄 README）。

### 給 CT P3 聯合驗收的 BAT 端步驟

1. 新 CT（6.10.0 以上）工單：在一個有契約 2 塔台的工作區，讓 Worker 收尾寫入 `deliverables`（例：一份 `docs/…` 文件＋一份 `_ct-workorders/research/…` 報告）。
   - 待辦分頁：「📦 產出文件」區出現兩張卡、標題「2 未閱」、待辦分頁標題數字不變；點檔名開到「檔案」頁籤，該卡變已閱。
   - 指揮塔「📦 產出」頁籤：兩張卡；搜尋、分類篩選、▸ 詳細（路徑、摘要、工單、大小、時間）；本機視窗有「以系統程式開啟」（xlsx 等）與「開啟所在資料夾」。
   - 覆寫其中一份文件，再讓 `_ct-workorders/` 有任何變更（或按 ↻）→ 該卡回到未閱。
   - 同 `series` 再開一張工單產出新檔名 → 收成一組、🕒2；「開啟此版」開舊檔，預覽上方有舊版橫幅，「切換到最新版」開新檔。
   - 歸檔該工單後：待辦區消失；指揮塔勾「含歸檔」後仍在（灰階）。
2. 舊 CT 工單（沒有 `deliverables` 鍵）：待辦分頁沒有「📦 產出文件」區、區塊順序與以前相同；指揮塔頁籤顯示「還沒有產出文件」；其他畫面不變。
3. 版本不符（例：狀態檔沒有 `bat_contract: 2`）：待辦分頁只有 P-1 / P-2 / P-3 提示，不出現產出文件，也不檢查那些檔（可在 debug 時以 `fs:stat` 次數確認）；指揮塔頁籤照常可用。
4. 格式錯誤（`../x.md`、`_ct-workorders/T….md`、21 筆）：待辦區只有一行「格式不符或路徑不允許，已略過」，指揮塔頁籤底部同一行。

## CLAUDE.md 原文（T1151 移出）

T1151（2026-12-20）把 CLAUDE.md 對應小節瘦身到摘要。下列是瘦身前 CLAUDE.md 該節被改寫或移出的行，逐字保留（含 🔴 必守規則的完整原文）；CLAUDE.md 仍留每條 🔴 規則句、唯一實作位置與本檔連結。本檔上文與下列原文不一致時，以較新的上文為準，並在改功能時一起更新。

### 產出文件讀取端（PLAN-075 / T1113）

- 用途：讀 CT 6.10.0 工單 frontmatter 的選用 `deliverables`（Worker 產出、給人看的文件），顯示在待辦分頁「📦 產出文件」精簡區（熱區工單）與指揮塔「📦 產出」頁籤（＋含歸檔）；參考 PR #41，契約權威是 CT `work-order-template.md` § `deliverables`。
- 🔴 只顯示 `fs:stat` 找到的檔；每次最多 `DELIVERABLES_STAT_MAX` = 80 個路徑（最新優先），超過的不當成存在；待辦區在版本判定 gate 之後才 render（不符零次 stat），指揮塔頁籤只在顯示時掛載；每次資料重新載入都重新 stat（覆寫復亮）。未閱不計入待辦分頁標題數字。
- 已閱存本機 `localStorage`（`bat:deliverables-seen:v1:<工作區>`，每工作區 ≤ 300 筆，綁最新檔 `(path, mtimeMs)`），與「已送出」只在記憶體不同。開檔一律 `openFileInFilesTab`；外部開啟沿用 T1109 白名單＋`shell:open-path`，只在確定本機視窗時顯示；舊版經 `openFileInFilesTab(path, { oldVersion })` → FileTree 橫幅。
