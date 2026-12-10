---
schema_version: 1
schema_kind: workorder
id: T0124
title: "範例：產出文件的純字串簡寫"
type: research
status: DONE
repo: example-repo
created_at: "2026-12-10T09:00:00+0800"
completed_at: "2026-12-10T10:30:00+0800"
deliverables:
  - path: "docs/wbs/WBS-盤點-2026-12-10.xlsx"
    series: "wbs-inventory"
  - "_ct-workorders/research/T0123-example-report.md"
---

# 工單 T0124-example-shorthand

> CT 6.10.0 範例：與 `workorder-deliverables.md` 同兩份文件的簡寫。研究報告寫成純字串，讀者把它當成 `{ path: <字串> }`；
> 試算表在那張工單有 `series`，同一路徑在不同工單的 `series` 要一致，所以這裡只寫 `path` 與同一個 `series`。
> 讀出的路徑要和 mapping 寫法相同。CT 自己一律寫 mapping，純字串只是讀者要接受的簡寫。原文標記QZX
