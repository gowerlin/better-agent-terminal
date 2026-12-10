---
schema_version: 1
schema_kind: workorder
id: T0123
title: "範例：WBS 盤點與方案研究"
type: research
status: DONE
repo: example-repo
project: example-project
created_at: "2026-12-10T09:00:00+0800"
started_at: "2026-12-10T09:05:00+0800"
completed_at: "2026-12-10T10:30:00+0800"
affects_files:
  - _ct-workorders/T0123-example-wbs-inventory.md
  - _ct-workorders/research/T0123-example-report.md
  - docs/wbs/
  - scripts/wbs/
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
renew_count: 0
session_ids:
  - "00000000-0000-4000-8000-000000000000"
deliverables:
  - path: "docs/wbs/WBS-盤點-2026-12-10.xlsx"
    summary: "整體進度與驗證結果"
    categories:
      - "WBS 盤點"
    series: "wbs-inventory"
    version: "12-10"
  - path: "_ct-workorders/research/T0123-example-report.md"
    summary: "研究報告：方案比較與建議"
    categories:
      - "研究報告"
---

# 工單 T0123-example-wbs-inventory

> CT 6.10.0 範例工單（給 BAT 對照 `deliverables` 的讀法；所有值都是範例）。欄位規則的權威是
> `control-tower/references/work-order-template.md` § `deliverables`。原文標記QZX

## 元資料
- **工單編號**：T0123
- **狀態**：DONE

## 任務指令

### 預期產出
- `scripts/wbs/` 的盤點腳本修正
- docs/wbs/WBS-盤點-<日期>.xlsx（給人看；series: wbs-inventory；分類：WBS 盤點；版次：<月-日>）
- _ct-workorders/research/T0123-example-report.md（給人看；分類：研究報告）

---

## 回報區

### 完成狀態
DONE
- **session_id**：00000000-0000-4000-8000-000000000000

### 產出摘要
- `scripts/wbs/inventory.py`：修正分組（程式碼，不列入 `deliverables`）
- `docs/wbs/WBS-盤點-2026-12-10.xlsx`：本次盤點結果（列入 `deliverables`，series `wbs-inventory`）
- `_ct-workorders/research/T0123-example-report.md`：研究報告（列入 `deliverables`）
