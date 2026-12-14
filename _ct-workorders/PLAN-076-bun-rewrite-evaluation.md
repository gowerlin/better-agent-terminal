---
schema_version: 1
schema_kind: plan
id: PLAN-076
title: "評估 BAT 哪些功能模組適合改用 Bun（執行環境 / 打包 / 工具鏈）：優缺點與風險"
status: DONE
priority: high
created_at: "2026-12-14T15:53:25+0800"
plan_type:
  - architecture
links:
  source: "使用者 2026-12-14 第一百六十九 session `*plan`；D935"
  related: [T1136, PLAN-066, T0885, T0886]
---

# PLAN-076 — 評估 BAT 哪些模組適合改用 Bun

## 元資料

- **標題**：評估 BAT 哪些功能模組適合改用 Bun
- **狀態**：DONE（研究 T1136 結論：維持 Node，D938）
- **優先級**：🔴 High（U-224：C，D937）
- **類型**：架構調整（評估）
- **建立時間**：2026-12-14 15:53 (UTC+8)

## 動機

使用者想知道 BAT 的哪些模組可以改用 Bun 執行或打包、有什麼優缺點與風險，再決定要不要做、做哪一部分。PLAN-066（Rust 改寫評估，D306～D308）的結論可以參考：記憶體大頭在 shell 與 Chromium，換語言動不到；唯一明顯收益在 PTY 持有，最後用 Node 端共用 conout Worker（T0887）就解決了，不需要換語言。

## 塔台初評（未實測；依 CLAUDE.md 架構記載與 Bun 公開資訊，待研究工單查證）

> 標 ❓ 的是塔台不確定、要 Worker 查證的事。

### 各模組適合度

| 模組 | 現況 | 改用 Bun | 適合度 |
|---|---|---|---|
| Electron 主行程、renderer | Electron 45 自帶 Node 24 / V8 | Bun 不能取代 Electron 內建的 Node；要換就是換掉 Electron 整個框架（例：Electrobun 用系統 WebView），等於 PLAN-066 已經否決的 Tauri 路線 | ❌ 不適合 |
| Terminal Server／PTY holder（Windows） | Node＋`@lydell/node-pty` 1.1.0（精確釘版）、共用 conout Worker 替換 node-pty 內部類別（T0887）、`--max-semi-space-size=1`（V8 旗標）、`win-stdio-inherit` N-API addon；holder 的升級／解除安裝行為「版本 N 發佈後就改不了」 | Bun 是 JavaScriptCore，V8 旗標無效；node-pty 在 Bun 上能不能用、Windows ConPTY 與 worker 行為是否一致 ❓；替換 node-pty 內部類別的作法要重寫；holder 換執行環境要再跑 W6 真實升級驗收 | ❌ 不適合（風險最高、收益已由 T0887 拿走） |
| Linux 子程序 fd 防護 | 攔 `process.binding('process_wrap')` / `spawn_sync`（T0806 / T0807） | Bun 沒有這些 Node 內部 binding ❓，整套要改寫或失效 | ❌ 不適合（只要牽涉 bat-server 就是阻礙） |
| helper 腳本（`bat-terminal.mjs` / `bat-notify.mjs` / `bat-hook.mjs` / `bat-mcp.mjs`） | 零依賴 `.mjs`，以 `"${BAT_HELPER_NODE:-node}"` 執行；遠端由 bundle 提供 `bin/node`（`electron/remote/headless-entry.ts:330`），本機用 PATH 上的 node ❓（hook 命令的 `<node>` 怎麼決定要查） | 優點：啟動較快（`bat-hook.mjs` 每個 claude hook 事件都起一次，總時限 1.8 s）；`bun build --compile` 可做成單一執行檔，不必依賴使用者的 node。缺點：呼叫方式是 CT 契約（`"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-terminal.mjs" …`），改成執行檔要 CT 一起改；每個編譯檔約數十 MB ❓；wss 自簽憑證指紋驗證（TOFU）在 Bun 的 TLS 是否一樣 ❓ | 🟡 可評估（先量測：Node 啟動時間現在是不是問題） |
| headless bat-server（遠端 Linux / WSL / Docker） | server bundle（node_modules＋`bin/node`），含 PtyManager（node-pty）、fd 防護、Claude Agent SDK、RemoteServer | 單一執行檔可縮小 bundle、簡化 SSH / Docker 安裝；但 node-pty、`process.binding` 防護、Agent SDK 都要在 Bun 上驗證 ❓，而且要同時維護 Node 與 Bun 兩套執行環境 | 🟡 長期實驗（EXP），不建議近期 |
| 開發工具鏈（套件安裝、腳本、測試） | npm 12＋`allowScripts` 政策、`package-lock.json`、vitest＋jsdom、electron-builder 依 lock 收集 production 依賴（`asar-runtime-deps.test.mjs`） | `bun install` 較快，但換 lock 格式會影響 electron-builder 收集依賴、安裝檔白名單、npm `allowScripts` 政策與 CI（`npm ci`）；`bun test` 與 vitest＋jsdom 設定不相容 ❓ | 🟢 收益小，不建議（頂多個別腳本用 `bun run` 試跑） |
| 前端打包（Vite 7） | `vite-plugin-electron` 生態 | 以 Bun bundler 取代 Vite 沒有對應的 Electron 外掛，收益不明 | ❌ 不適合 |

### 整體優點（Bun 一般宣稱，套用到 BAT 時要量測）

- 冷啟動較快（對每次都新起程序的 helper / hook 最有感）。
- 內建 TypeScript、bundler、單一執行檔（`--compile`），發佈時不必附 `node_modules`。
- 套件安裝快。

### 整體缺點與風險

1. **兩套執行環境**：Electron 一定是 Node / V8，改任何模組都變成 Node＋Bun 並存，測試矩陣與除錯成本加倍。
2. **相容性**：BAT 大量依賴 Node 內部行為（node-pty 內部類別、`process.binding`、V8 旗標、`ELECTRON_RUN_AS_NODE`、worker_threads），這些正是 Bun 相容層最弱的地方 ❓。
3. **Windows**：BAT 主力平台是 Windows（ConPTY、NSIS、holder），Bun 的 Windows 支援起步較晚 ❓。
4. **已發佈的凍結行為**：holder、解除安裝程式、quit 流程在版本 N 發佈後就改不了，換執行環境要走 W6 真實升級驗收。
5. **跨專案契約**：helper 的呼叫方式寫在 CT 規則裡，改執行檔要 CT 同步改版。
6. **發佈與安全**：多出來的執行檔要簽章（macOS 公證、Windows）；`bun --compile` 的執行檔被防毒誤判的情形 ❓；Bun 內含 JavaScriptCore（LGPL）等元件，授權與聲明要確認 ❓（比照 D299 elkjs 的處理）。
7. **收益可能很小**：PLAN-066 已量過，記憶體大頭不在 JS 執行環境；hook 的 1.8 s 時限目前是否吃緊沒有證據。

### 塔台初步建議

不做整體改寫。若要做，只值得研究「helper 腳本（尤其 `bat-hook.mjs`）的啟動時間與單一執行檔」一項，而且要先有量測證明 Node 啟動時間真的是問題；headless bat-server 列為長期 EXP。Electron、Terminal Server／PTY holder、Linux fd 防護不建議碰。

## 研究工單 T1136（U-223：A，D936）

- 唯讀盤點＋repo 外小型 PoC，不改產品程式碼、不改 CT 契約：
  1. 盤點各模組用到的 Node 專屬 API（`process.binding`、V8 旗標、node-pty 內部、worker_threads、`ELECTRON_RUN_AS_NODE`）。
  2. 量測現行 helper 啟動時間（Node 24）與 Bun 下同一支腳本的啟動時間（Windows / Linux）。
  3. 在 Bun 下試跑四支 helper（連 BAT RemoteServer 的 wss、權杖、frame id 比對）。
  4. node-pty 能否在 Bun 載入與開 PTY（Windows ConPTY、Linux）。
  5. `bun build --compile` 產物大小、啟動時間、防毒誤判、授權聲明。
- Bun 用免安裝的執行檔放在 repo 外的暫存目錄，不改 PATH、不全域安裝。
- 產出：工單回報區＋可分享的長文報告頁（比照 PLAN-066）。

## 狀態

- 2026-12-14 15:53（D935）建立，**IDEA**：使用者 `*plan` 開單；塔台初評如上；等 U-223（下一步）、U-224（優先級）。
- 2026-12-14 15:56（D936 / D937）**IN_PROGRESS**：U-223：A（研究工單：唯讀盤點＋repo 外小型 PoC）、U-224：C（🔴 High）。開研究單 **T1136**，比照 T0885 以 `--isolation worktree` 派工（分支 `ct/T1136`，PoC 在 `experiments/bun-eval/`）。
- 2026-12-14 17:05（D938）**DONE**：T1136 DONE（PoC commit `c036b549` 在分支 `ct/T1136`；報告頁 https://claude.ai/artifact/9NT2xPPmfFfXqbVdVXE489 ，私人）。結論：七個模組（Electron 主行程與畫面、Terminal Server／PTY holder、Linux fd 防護、helper 腳本、headless bat-server、開發工具鏈、前端打包）**都維持 Node**，不開實作工單。主要依據：hook 實際只用掉 1.8 s 時限約 3%（真實環境 92,502 次回報 p99 13 ms），Bun 只省 helper 啟動 12–13 ms；node-pty 在 Bun 下 Windows 可跑、Linux 不行（0/5）；`process.binding` 不存在使 fd 防護失效；`hrtime` 與 `console.error` 色碼差異會讓 BUG-197／198 保護與 CT 的 stderr 判讀靜默失效；單一執行檔每支約 110 MiB，附帶 Bun 會超過安裝檔上限（D196）。使用者裁決 Q-A：接受維持現狀、結案；Q-C：PoC 分支只保留、不合併；Q-B（LGPL 重新連結義務）因不附帶 Bun 而不需回答。再評估的觸發條件見 T1136〈建議下一步〉。
