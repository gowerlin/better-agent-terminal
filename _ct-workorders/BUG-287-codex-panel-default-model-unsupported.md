---
schema_version: 1
schema_kind: bug
id: BUG-287
title: "Codex 面板預設模型 `gpt-6.3-astra` 在 ChatGPT 登入的帳號不能用：Settings「Codex 預設模型」留空時新對話第一則就失敗（`v0.8.5-pre.2`，T1174）"
status: CLOSED
severity: high
reproducibility: "每次：ChatGPT 登入、帳號模型目錄（`models_cache.json`）不含 `gpt-6.3-astra`、Settings「Codex 預設模型」留空，開 Codex 面板新對話送出（T1175 D）"
created_at: "2026-12-22T12:45:15+08:00"
updated_at: "2026-12-22T15:11:27+08:00"
impact:
  - codex-panel
closed_reason: "verified: v0.8.5-pre.3 installed-build acceptance T1177 PASS (D1082)"
links:
  discovered_in: "T1175 自動化驗收（`v0.8.5-pre.2`，D1077）"
  related: [T1173, T1174, T1175, T1060, T1061, T0370]
---
# BUG-287 — Codex 面板預設模型在 ChatGPT 帳號不能用

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🔴 high（預覽版已發佈；Settings 留空的使用者，Codex 面板新對話第一則就失敗。可在 Settings 填其他模型繞過） |
| 可重現 | 每次：ChatGPT 登入、帳號目錄不含 `gpt-6.3-astra`、Settings「Codex 預設模型」留空 |
| **狀態** | 🚫 CLOSED（T1176 修正隨 `0.8.5-pre.3` 發佈；安裝版自動化驗收 T1177 PASS，D1082） |
| 回報者 | T1175（自動化驗收） |

## 現象

- 預期：Settings「Codex 預設模型」留空時，Codex 面板新對話用一個這個帳號能用的模型，送出後有回覆。
- 實際（T1175 D，`v0.8.5-pre.2`）：按鈕顯示 `gpt-6.3-astra`，送「只回 OK」→ codex 回 `The 'gpt-6.3-astra' model is not supported when using Codex with a ChatGPT account.`（另有 `Model metadata for gpt-6.3-astra not found. Defaulting to fallback metadata…`），回合以 `error` 結束、0 token。
- 同時（T1175 C2）：模型清單來自使用者 codex home 的 `models_cache.json`（codex 0.179.0 依帳號從伺服器抓的目錄），`visibility: list` 只有 `gpt-6-luna`、`gpt-5.6-luna`；清單中沒有任何項目標為目前選中（按鈕卻是 `gpt-6.3-astra`）。

## 原因（已知部分）

- T1174 把 `BAT_DEFAULT_CODEX_MODEL` 改成 `gpt-6.3-astra`，依據是 codex 0.179.0 **內建**目錄（`codex debug models --bundled`）把它排第一、標 `supported_in_api: true`；但實際可用的模型依帳號 / 方案而定，以伺服器回的帳號目錄為準。T1174 已註明「只看目錄標示、沒有實測」，T1175 是第一次實測。
- 改之前的 `gpt-5.5` 也不在這個帳號的目錄裡（T1175 C2），所以 `v0.8.5-pre.1` 以前在這個帳號上很可能也有同樣問題（未實測）。

## 修正方向（U-274：A，D1078 → T1176）

- 預設模型依帳號目錄決定：有 `models_cache.json` 時取第一個 `visibility: list` 的模型，沒有 cache 才用 BAT 內建預設；目前模型不在清單時面板給提示。
- 修正後重跑 `e2e/t1175-acceptance-pre2-models.spec.ts`（分支 `ct/T1175` `72a13844`，C2 / D 的斷言依修法調整）。

## 驗收

- 修正版安裝後，ChatGPT 登入、Settings 留空，Codex 面板新對話送出有回覆（T1175 spec D PASS）。

## 修正紀錄（T1176，D1079）

- 面板新對話：分頁 `model` → Settings → 帳號目錄（主行程 `defaultModelForNewSession`，沿用 Codex manager 的 `getSupportedModels` cache 解析）→ 內建 `gpt-6.3-astra`。
- 目前模型不在帳號清單時面板顯示一行提示；清單標出「✓ 已選」。CLI 分頁 / 派工 / 續接不變。
- 開發版驗收：T1175 spec 以 T1176 打包版跑，真模型 D 以 `gpt-6-luna` 回覆 OK。

## 驗收紀錄（T1177，D1082）

- 2026-12-22 15:11：已安裝的 `0.8.5-pre.3` 上跑 `e2e/t1175-acceptance-pre2-models.spec.ts` 兩次，都 3 passed（11 個 case 全 PASS）。
- C1 / C2：Settings 留空、帳號目錄只有 `gpt-6-luna` / `gpt-5.6-luna` → 新對話預設 `gpt-6-luna`，清單中唯一選中、沒有提示。
- D（真模型）：`gpt-6-luna` 一回合回覆 OK、沒有「not supported when using Codex with a ChatGPT account」。C4：分頁存的 `gpt-6.3-astra` 不在目錄時顯示一行提示。
- → CLOSED。
