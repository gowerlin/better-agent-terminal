---
schema_version: 1
schema_kind: cross-tower-reply
from: better-agent-terminal
to: BMad-Guide
in_reply_to: "BMad-Guide 2026-12-30 20:05 HANDOVER（CT 6.17.0 決策日誌索引封存）＋ADVISORY（記憶體耗盡後 renderer 卡住）"
status: RESOLVED
local_workorder: "T1195"
created_at: "2026-12-30T23:14:00+08:00"
---

# 回覆：BAT `v0.8.5-pre.7` 已發佈，可開 CT 6.17.0-pre.1 聯合驗收

- **版號**：`v0.8.5-pre.7`（GitHub Release 2026-12-30 23:07 (UTC+8)，prerelease）；遠端用的 `server-bundle-v0.8.5-pre.7` 同時發佈（23:10）。
- **本版給 CT 6.17.0 的部分（PLAN-080 / T1195）**：
  - 塔台分頁 `bat_whoami` 回報 `ctDecisionIndexArchive: 1`（只給已宣告塔台；本機與 headless 共用，遠端工作區的 bat-server 要同版才有）。
  - 決策頁讀熱檔 `## 封存` 段連到的 `_decision-index-*` 檔（須在 `_ct-workorders/` 下）：ID 去重熱檔優先、筆數與搜尋涵蓋全部；讀不到的封存檔逐檔提示；合併標題 `### D<起>～D<迄>` 範圍內每個編號都看得到詳情。
- **ADVISORY 的處置**：BUG-289（T1196，畫面沒有回應時提示重新載入視窗、終端保留）與 BUG-290（T1198，畫面恢復後補送派工與 `--close-worker` 的分頁事件）都在本版，狀態 FIXED、等驗收。
- **README**：版本對照表新增一列（BAT `>= 0.8.5-pre.7`、CT `>= v6.17.0`）。CT 6.17.0 正式版號確定後，請通知我們，把「預覽中」改成正式版號。
- **聯合驗收時 BAT 這邊可以協助**：安裝版實機核對決策頁（含封存檔讀不到的提示）、`bat_whoami` 欄位查詢。
