---
schema_version: 1
schema_kind: workorder
id: T1122
title: "驗收 spec 的安裝版版號斷言改成讀安裝版 `resources/package.json`，不再寫死版號"
type: test
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-11T02:30:26+08:00"
updated_at: "2026-12-11T02:30:26+08:00"
depends_on: []
related:
  - "U-207：A、B（D889）；T1121 回報區〈遭遇問題〉1：`e2e/t1116-acceptance-pre2-b.spec.ts:286` 寫死 `0.8.3-pre.2`，以 pre.3 安裝版跑一定紅字"
  - "塔台 todo 觀察（T1076）：`e2e/v071-pre2-acceptance.spec.ts` 版本寫死 `0.7.1-pre.2`"
affects_files:
  - e2e/t1116-acceptance-pre2-b.spec.ts
  - e2e/v071-pre2-acceptance.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1122-acceptance-spec-version-from-installed-build.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只改 e2e 測試（`e2e/**`），不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。"
  - "🔴 只改版號斷言的期望值來源：其他斷言、案例、截圖路徑都不動。版號斷言仍要存在（確認受測的是安裝版），只是期望值改成從安裝版讀出來，或由環境變數指定。"
  - "🔴 不碰使用者正在用的 BAT 與設定；e2e 一律隔離實例。不 push、不觸發 GitHub workflow。yolo：問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1122 — 驗收 spec 的版號斷言改讀安裝版

## 背景

T1121 用 `v0.8.3-pre.3` 安裝版跑 `e2e/t1116-acceptance-pre2-b.spec.ts` 時，所有案例都通過，只有一行紅字：

```
expect.soft(results.version, 'installed build is 0.8.3-pre.2').toBe('0.8.3-pre.2')
```

這個斷言原本是要確認受測的真的是安裝版，但寫死版號，換一版就失敗。之前 `e2e/v071-pre2-acceptance.spec.ts` 也有同樣情形（寫死 `0.7.1-pre.2`）。

## 任務

1. 盤點 `e2e/` 中以字串寫死安裝版版號的斷言（至少上面兩處；`grep` 範例：`toBe('0\.`、`installed build is`）。
2. 改成：期望值優先取環境變數（例 `BAT_E2E_EXPECT_VERSION`，有設才用），否則讀 `BAT_E2E_EXECUTABLE` 同目錄 `resources/package.json` 的 `version`；兩者都拿不到時照實記錄並跳過該斷言（不要讓它變成永遠通過的空斷言）。共用的讀法若放進 `e2e/fixtures/`，只能新增，不改既有 export 的行為。
3. 以目前安裝的 `0.8.3-pre.3` 跑 `e2e/t1116-acceptance-pre2-b.spec.ts`（`BAT_E2E_EXECUTABLE=C:/Program Files/BetterAgentTerminal/BetterAgentTerminal.exe`）：版號斷言通過，其餘結果與 T1121 相同。`v071-pre2` 這支只要型別檢查通過、不必實跑（其他案例綁 0.7.1 的行為）。再設 `BAT_E2E_EXPECT_VERSION=0.0.0` 跑一次 t1116，確認版號斷言會失敗（證明沒有變成空斷言），然後回報。
4. commit 到 `ct/T1122`。

## 驗收

- 改了哪些檔、哪幾行；t1116 以安裝版 pass（版號斷言 PASS）、`BAT_E2E_EXPECT_VERSION=0.0.0` 時版號斷言 FAIL 的證據。
- spec 型別檢查（`tsc --noEmit` 單檔或專案設定）0 錯誤。
- 沒有改產品程式；其他斷言沒有改。
- 回報區列 `base_sha` / `validated_sha` / `head_sha`。

---

## 回報區

（Worker 填寫）
