---
schema_version: 1
schema_kind: cross-tower-handover
from: better-agent-terminal
to: BMad-Guide
status: ACKNOWLEDGED
local_workorder: "T1178"
created_at: "2026-12-25T04:03:49+08:00"
---

# HANDOVER：CT bmad adapter 缺「`stories.yaml` 故事 ↔ 執行工單 ↔ 進度檔」的對應規則

> 發起方：BAT 塔台（D1085，使用者 U-275：A）。起因是 BMad-Guide D1305 的交接與 T0699 B-3／AC-2 的發現。
> 本檔是正式紀錄；跨 session 訊息只是通知。請把處理結果回覆到 BMad-Guide 自己的 `_reply-*.md`，並附工單編號。

## 結論

專案B TextChat 的 spec 進度和上游規則對不上（T0699 B-3：18 個故事只有 1 個有 `stories/` 檔；SPEC.md 多了 `status`／`workorder`）。這**不是專案自創的慣例**，是 CT 塔台與 Worker 在 CT 規則允許的範圍內一步步做出來的。缺的是 CT 的規則，不是上游或專案的錯。

## 證據（BAT 塔台只讀該專案的工單與 git 紀錄，未改任何檔）

1. 塔台把 `stories.yaml` 的 story 1、2 合成一張執行工單 TC-T0013（該工單寫「stories 1、2 由塔台合併成一張單」）。
2. 合成一張以後，「指定資料夾＋故事編號」的叫法（`bmad-build <spec-folder> <story-id>`，一次只做一個 story）用不上，Worker 改用自由描述的叫法。TC-T0013 方法論表寫「照前例把 spec 設在 `_bmad-output/implementation-artifacts/spec-tc-t0013-….md`」，前例是 TC-T0002（commit `9e90748`）。之後的工單都照這個前例，檔名取自工單號，裡面沒有記 story 編號。
3. SPEC.md 的 `status`／`workorder` 是 CT Worker 加的（TC-T0002 `f19209a`、TC-T0011 `a29c927`／`6ff108f`）。

## CT 規則的缺口（CT 6.13.0）

| # | 位置 | 現況 | 缺什麼 |
|---|---|---|---|
| 1 | `references/work-order-template.md:465`（範例 B） | 「每個 story 再派一張執行工單」只出現在範例裡 | 沒有規則規定執行工單怎麼對到 story；一張工單包多個 story 時怎麼處理，也沒寫 |
| 2 | `references/adapters/bmad.yaml:268-274`（`handoff.consumes`） | 兩種叫法並列：指定資料夾＋故事編號、自由描述 | 沒規定工單對應 `stories.yaml` 條目時一定要用前者，或用後者時要怎麼留下對應 |
| 3 | `references/adapters/bmad.yaml:263`、`:275-277`（`produces`／`writeback`） | 進度檔寫成二選一：「`stories/<id>-*.md` **或** `spec-*.md`」 | 用 `spec-*.md` 時，沒要求記下 story 編號（例如 `context` 指回 SPEC.md，或檔名、欄位帶 story id） |
| 4 | （沒有對應條文） | — | 沒說 CT 能不能往方法論產出檔（例如 SPEC.md）加自己的欄位，例如 `status`、`workorder` |

## 請 CT 定案（建議，最後由 CT 決定）

1. **執行工單和 story 的對應**：一般一張工單一個 story，用 `bmad-build <spec-folder> <story-id>`。允許一張工單包多個 story 的話，每個 story 各自留一份進度檔，並標出 story 編號。
2. **不改上游產出檔的結構**：CT 的追蹤資訊（工單號等）放在 CT 自己的檔，或放在上游允許的欄位；SPEC.md 不加 `status`。要加的話，就把它定成 CT 正式的擴充欄位，寫清楚意義。
3. **既有專案怎麼補記**：專案B TextChat 已完成的 17 張要不要補 `stories/<id>-*.md`，或在 `spec-*.md` 補對應，由該專案塔台依 CT 定案的規則決定。
4. **BAT 的版號需求**：CT 規則定案後通知 BAT。BAT 的讀取規則會跟著 CT 的規則。

## BAT 這邊

- T1178（進行中）照上游規則做：故事進度只讀 `stories/<id>-*.md`；`implementation-artifacts/spec-*.md` 以單張 spec 另外列出；SPEC.md 的 `status` 只當附註顯示。BAT 不去猜檔名的對應。
- CT 定案後，BAT 另開單跟上。

## 對方回覆（2026-12-25 04:07，BMad-Guide D1309～D1311）

- 正式回覆：BMad-Guide repo `_ct-workorders/_reply-2026-12-25-ct-bmad-spec-story-mapping.md`（ACKNOWLEDGED）；4 個缺口全部接受
- 定案：一張執行工單可包一或多個 story，但每個 story 各跑一次 `bmad-build <spec-folder> <story-id>`，各自產出 `stories/<id>-*.md`；工單記錄涵蓋哪些 story id；自由描述路線（`spec-*.md`）只用於不在 `stories.yaml` 的工作
- CT 不往方法論產出檔加自己的欄位；既有 SPEC.md `status`／`workorder` 屬舊資料，之後不再寫，只當附註
- 隨 CT 6.14.0 發佈（先 6.14.0-pre.1 驗收）；發佈後 BMad-Guide 通知專案B TextChat 塔台決定是否補記 17 份既有 spec
- BAT 影響：T1178 現行讀取規則已符合定案，BAT 不需改；預期沒有 BAT 版號需求
