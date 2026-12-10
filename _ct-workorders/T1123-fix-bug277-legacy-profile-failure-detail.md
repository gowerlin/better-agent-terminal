---
schema_version: 1
schema_kind: workorder
id: T1123
title: "修正 BUG-277：沒有釘選指紋的舊式遠端 profile 失敗時，對話框說明寫出真正原因（沒有連線、需重新配對）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T02:30:26+08:00"
started_at: "2026-12-11T02:31:55+08:00"
updated_at: "2026-12-11T02:31:55+08:00"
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
worker_question_timeout: 30
tower_question: open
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
