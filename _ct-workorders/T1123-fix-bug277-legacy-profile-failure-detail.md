---
schema_version: 1
schema_kind: workorder
id: T1123
title: "修正 BUG-277：沒有釘選指紋的舊式遠端 profile 失敗時，對話框說明寫出真正原因（沒有連線、需重新配對）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T02:30:26+08:00"
started_at: "2026-12-11T02:31:55+08:00"
updated_at: "2026-12-11T02:39:54+08:00"
completed_at: "2026-12-11T02:39:54+08:00"
depends_on: []
related:
  - "BUG-277；U-207：A、B（D889）；T1121 回報區〈遭遇問題〉2 與 E4 對話框原文"
  - "程式位置：`electron/main.ts` 約 2168 行（沒有 `remoteFingerprint` → `reason: 'trust'`、錯誤 `Profile has no pinned server fingerprint (legacy setup)`）；`electron/remote/remote-connect-plan.ts` `LEGACY_PROFILE_ERROR` / `errorCode: 'fingerprint-missing'`；`electron/remote/remote-profile-error.ts` `describeRemoteProfileFailure`、`getRemoteProfileFailureStrings`（三語字串，T0491）"
  - "語言規則：BUG-275 / T1119（`resolveUiLanguage`），CLAUDE.md「主行程對話框的語言」節"
affects_files:
  - electron/remote/remote-profile-error.ts
  - electron/main.ts
  - electron/remote/__tests__/remote-profile-error.test.ts
  - electron/__tests__/ui-language-dialogs.test.ts
  - e2e/t1121-acceptance-pre3.spec.ts
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - _ct-workorders/T1123-fix-bug277-legacy-profile-failure-detail.md
renew_count: 0
session_ids:
  - "9cc5728d-5bf8-4142-9d07-ab2e861f3970"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改舊式 profile（沒有釘選指紋）這一種情況的說明文字；`unreachable` / `trust`（真的指紋不符或權杖遭拒）/ `protocol` / `limit` 的文字、標題、按鈕與行為逐字不變；連線判斷、拒絕連線、`errorCode` 與 IPC 回傳形狀不變。"
  - "🔴 三種語言（zh-TW / zh-CN / en）都要有；語言一律經既有 `lang` 參數（BUG-275 規則），不另外判斷語系。錯誤原文照舊附在說明後面。"
  - "🔴 驗證：`npm run typecheck:electron` = 0、`npm run typecheck` = 0、相關單元測試（`remote-profile-error.test.ts`、`ui-language-dialogs.test.ts` 等）、`npx vite build` 成功。若 `e2e/t1121-acceptance-pre3.spec.ts` E4 斷言了 `trust` 說明文字，只調整為新文字，不放寬其他斷言；能跑就以 source build 跑該 spec 的 E4 一次。"
  - "🔴 不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台。發現 scope 外問題不修，回報區列出。"
---

# T1123 — 修正 BUG-277：舊式遠端 profile 失敗說明

## 背景

T1121 驗收 BUG-275 時建了一個沒有釘選指紋的遠端 profile（指向已關閉的埠）。開啟時主行程在連線前就拒絕（正確），但對話框沿用 `trust` 的說明：

- zh-TW：「可以連到位於 127.0.0.1:<port> 的遠端伺服器，但其憑證指紋或存取權杖遭拒。請重新配對此配置（釘選預期的指紋／更新權杖）後再試。」
- en：「The remote server at … is reachable, but its certificate fingerprint or access token was rejected. …」

實際上 BAT 根本沒有連線。使用者會以為伺服器有在跑、是權杖錯了。

## 任務

1. 讓這種情況有自己的說明（建議：失敗物件帶一個可選的子原因，例如 `legacy: true` 或沿用 `errorCode: 'fingerprint-missing'`，`describeRemoteProfileFailure` 據此選字串；標題可沿用「遠端配置未受信任」）。說明內容：這個配置是舊版配對，沒有記錄伺服器指紋，BAT 為了安全沒有連線；請刪掉這個配置後重新配對。三語都要有。
2. 盤點所有會產生這種失敗的呼叫點（`main.ts` 約 2168 行，以及 `remote-connect-plan.ts` `fingerprint-missing` 被轉成對話框的路徑），都套用新說明。`electron/handlers/remote-tools.ts` 的 `invalid-profile` 錯誤字串不在對話框裡，照舊。
3. 單元測試：新增舊式 profile 三語各一個案例；既有 `trust` / `unreachable` / `protocol` / `limit` 案例不改且仍通過。
4. 照 `memory_overrides` 驗證，commit 到 `ct/T1123`。CLAUDE.md 不需要改（除非新增了必守規則；有改的話在回報區寫明）。

## 驗收

- 舊式 profile 失敗的對話框三語原文（回報區逐條寫出）；其他原因的文字沒有變（測試證據）。
- 兩個 typecheck = 0、相關單元測試通過、`npx vite build` 成功；E4 有跑的話附結果。
- 回報區列 `base_sha` / `validated_sha` / `head_sha`。

---

## 回報區

### 待塔台決策

#### Q-1：舊式 profile 的三語字串要不要同步進 `src/locales/{en,zh-TW,zh-CN}.json`（不在 `affects_files`）？
- **提問時間**：2026-12-11T02:32:39+08:00
- **背景**：`getRemoteProfileFailureStrings`（T0491）註解要求與 `src/locales/*.json` 的 `remoteProfileFailure.*` 同步，`remote-profile-error.test.ts` 以 `toEqual` 比對整個物件。renderer 沒有讀這些 key（`grep` 只在 locales 命中），locales 只是鏡像。
- **選項**：
  - A：在 `getRemoteProfileFailureStrings` 加 `legacy` 一組（title / message / detail），並在三個 locale 檔的 `remoteProfileFailure` 加同一組（各 +5 行、純鏡像，renderer 行為不變）。需要把三個 locale 檔加進 `affects_files`。
  - B：另寫 `getRemoteProfileLegacyStrings`，不放進 locales、不受同步測試約束；只改 `affects_files` 內的檔，但破壞 T0491「主行程字串都有 locale 鏡像」的慣例。
  - 其他
- **建議**：A。理由：維持既有慣例與同步測試的保護，改動只是三個 JSON 各加一組鏡像字串，不影響任何畫面。
- **影響**：只決定字串放在哪裡；對話框文字、行為、其他原因的文字兩案相同。
- **是否擋後續步驟**：擋單元測試與 commit（A 案不改 locales 會讓同步測試失敗）；程式其餘部分先照 A 實作。
- **通道**：BAT（`q-93545c3d…`，`answered`，塔台選 A；三個 locale 檔已由塔台加進 `affects_files`，commit `a67e907d`）

### 完成狀態

- **狀態**：DONE
- **session_id**：9cc5728d-5bf8-4142-9d07-ab2e861f3970
- **結果摘要**：沒有釘選指紋的舊式 profile 失敗時，失敗物件多帶 `legacy: true`，對話框改用新的 `legacy` 說明（三語）：BAT 沒有連線、這是舊版配對、請刪除後重新配對。標題沿用「遠端配置未受信任」，按鈕、`reason: 'trust'`、`errorCode`、IPC 回傳（`error: 'remote-unreachable'`）與連線判斷都不變；其他原因的文字逐字不變。

### Landing check

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 都存在 → PASS
- C-2：工單沒有 `branch` 欄位（不適用）；目前分支 `ct/T1123`
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH` = `ct/T1123`；`BAT_WORKSPACE_ID`：已設定（僅記錄）
- `CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`

### 修改內容

| 檔案 | 變更 |
|---|---|
| `electron/remote/remote-profile-error.ts` | `RemoteProfileFailure` 加選用欄位 `legacy?: boolean`（只對 `trust` 有效）；`getRemoteProfileFailureStrings` 三語各加 `legacy` 一組；`describeRemoteProfileFailure` 在 `reason === 'trust' && legacy` 時選 `legacy`，其餘分支不變 |
| `electron/main.ts` | 呼叫點盤點（共 3 處）：① `loadProfileSnapshotDetailed` 沒有 `remoteFingerprint` 的提前拒絕 → `legacy: true`；② 同函式 `remoteConnections.connect` 回 `reject` 且 `errorCode === 'fingerprint-missing'`（`planRemoteConnect` 的 `LEGACY_PROFILE_ERROR`）→ `legacy: true`（`fingerprint-mismatch` / `binding-missing` 照舊不帶）；③ 啟動還原 `restoreFromSnapshot` 複製失敗物件時把 `legacy` 一起帶上（否則啟動時開舊式 profile 會掉回 trust 文字）。顯示點 `showRemoteProfileFailureDialog` 的三個呼叫端都經這些路徑 |
| `src/locales/en.json` / `zh-TW.json` / `zh-CN.json` | `remoteProfileFailure` 加 `legacy` 一組（純鏡像，Q-1 A；既有 key 與文字不改） |
| `electron/remote/__tests__/remote-profile-error.test.ts` | 新增 describe：舊式 profile 三語各一案（整個 title / message / detail / ok 逐字比對、錯誤原文在最後、不同於 trust 文字、標題 = trust 標題），以及 `legacy` 只影響 `trust`（unreachable / protocol / limit 帶旗標結果不變、`legacy: false` 等同 trust） |
| `electron/__tests__/ui-language-dialogs.test.ts` | 新增：沒有存語言時舊式 profile 對話框是 zh-TW（BUG-275 規則） |

- `remote-connect-plan.ts` 的 `fingerprint-missing` 另一個出口是 renderer `remote:connect` 的錯誤回傳（通知，不是這個對話框），照舊未動；`electron/handlers/remote-tools.ts` 的 `invalid-profile` 照舊。
- `e2e/t1121-acceptance-pre3.spec.ts`：E4 只斷言標題（舊式沿用 trust 標題，仍在 `remoteTitles` 內）、按鈕與 message 含 label，沒有斷言 trust 說明文字 → **未修改**（加 detail 斷言會讓它對已安裝的 pre.3 失敗）。
- CLAUDE.md 未改（沒有新增必守規則）。

### 舊式 profile 失敗對話框原文（三語）

`{{host}}:{{port}}`、`{{label}}` 依實際值代入；錯誤原文照舊附在說明後面（`\n\n` + 錯誤前綴）。

- **zh-TW**
  - 標題：遠端配置未受信任
  - 訊息：沒有連線到遠端配置「{{label}}」
  - 說明：此配置是舊版配對，沒有記錄位於 {{host}}:{{port}} 的遠端伺服器的憑證指紋，為了安全，BAT 沒有連線到該伺服器。請刪除此配置後重新配對。（＋「錯誤：Profile has no pinned server fingerprint (legacy setup)」）
- **zh-CN**
  - 標題：远程配置不受信任
  - 訊息：没有连接到远程配置“{{label}}”
  - 說明：此配置是旧版配对，没有记录位于 {{host}}:{{port}} 的远程服务器的证书指纹，为了安全，BAT 没有连接到该服务器。请删除此配置后重新配对。（＋「错误：…」）
- **en**
  - Title: Remote profile not trusted
  - Message: Did not connect to remote profile "{{label}}"
  - Detail: This profile was paired by an older version and has no pinned certificate fingerprint for the remote server at {{host}}:{{port}}, so BAT did not connect to it, for security. Delete this profile and pair it again. (+ "Error: …")
- 按鈕：確定 / 确定 / OK（不變）

### 驗證（皆在 `validated_sha` = `ec49173f` 上執行）

- source / docs：`unreachable` / `trust` / `protocol` / `limit` 的字串與既有測試案例未改（`git diff` 只新增 `legacy` 區塊）
- `npm run typecheck`（`tsc --noEmit -p .`）：exit 0 → **PASS**
- `npm run typecheck:electron`（`tsc --noEmit -p tsconfig.node.json --composite false --target ES2022`）：exit 0 → **PASS**
- `npx vite build`：exit 0 → **PASS**
- `npm run test:unit`：638 檔通過、2 略過；11397 通過、44 略過、0 失敗 → **PASS**（相關：`remote-profile-error.test.ts`、`ui-language-dialogs.test.ts`、`src/lib/__tests__/ui-language.test.ts` 共 50 案通過；既有 trust / unreachable / protocol / limit 與 locale 同步案例原封通過）
- e2e（source build，隔離實例）：`npx playwright test e2e/t1121-acceptance-pre3.spec.ts` → `1 passed`；E0 / E1 / E1-dialog-shot / E3 / **E4** / E2-save-en / E2 / E2-quit / **E2-remote** 全部 PASS。`t1121-dialogs.json` 記錄的實際對話框（埠 63354 已關閉、沒有指紋的 profile）：
  - E4（zh-TW）：title「遠端配置未受信任」、message「沒有連線到遠端配置「t1121-remote」」、detail「此配置是舊版配對，沒有記錄位於 127.0.0.1:63354 的遠端伺服器的憑證指紋，為了安全，BAT 沒有連線到該伺服器。請刪除此配置後重新配對。\n\n錯誤：Profile has no pinned server fingerprint (legacy setup)」、buttons `["確定"]`
  - E2-remote（en）：title "Remote profile not trusted"、message "Did not connect to remote profile "t1121-remote""、detail 為上列英文＋"Error: Profile has no pinned server fingerprint (legacy setup)"、buttons `["OK"]`
- 未做：已安裝版驗證（需發版後）。

### Commit

- `branch`：`ct/T1123`
- `base_sha`：`fb4fa948eba4b7b1eda892de284bf6dbadd40e22`
- `validated_sha`：`ec49173f660ac580df0cf3332c54c4b366787cd5`
- `head_sha`：`ec49173f660ac580df0cf3332c54c4b366787cd5`
- 產品 commit：`3924a7f5`（主要修正）、`ec49173f`（`reject` 的 return 改回單行，見遭遇問題 1）
- 未 push。

### 遭遇問題

1. 第一版把 `reject` 分支的 return 拆成多行，`electron/__tests__/remote-connect-plan.test.ts` 的 source guard（要求 `return { kind: 'remote-unreachable'` 在同一行）失敗；改回單行寫法（`ec49173f`），未動該測試（scope 外）。之後全部 gate 重跑通過。
2. worktree 沒有 `node_modules`，依 CLAUDE.md 跑 `npm ci` 與 `node node_modules/electron/install.js` 後驗證（`electron-winstaller` install script 被擋屬預期）。
3. 跑 e2e 覆寫了 `%TEMP%\bat-t1121-shots\t1121-dialogs.json` 與 `e1-executable-confirm-dialog-zh-TW.png`（原本是 T1121 以已安裝 pre.3 跑的證據；現在是 source build 0.8.2 的結果）。T1121 已結案，塔台若還需要原證據請以工單回報區為準。

### 後續建議

- BUG-277 改 FIXED，下一個預覽版的待驗收清單加「舊式 profile 對話框文字（E4 / E2-remote 的 detail）」。
- 可選：T1122 改 spec 時，若 spec 之後只對 ≥ 修正版的安裝檔跑，可在 E4 加 detail 斷言（本單刻意未加）。

### 互動紀錄

- [02:32] Q-1：locales 不在 `affects_files`，舊式字串要不要鏡像進 locales？→ A（塔台，BAT 通道）：選 A，三個 locale 檔加進 `affects_files`、只相加新 key → Action：照 A 實作，locales 只新增 `legacy` 區塊
