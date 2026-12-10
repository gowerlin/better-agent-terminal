---
schema_version: 1
schema_kind: workorder
id: T1092
title: "觀察：BAT 程序記憶體每小時唯讀取樣一週（到 2026-12-17），結果交下次週清查判讀"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P3
sizing: XS
created_at: "2026-12-10T19:53:54+08:00"
updated_at: "2026-12-10T19:59:47+08:00"
started_at: "2026-12-10T19:56:44+08:00"
completed_at: "2026-12-10T19:59:47+08:00"
session_ids:
  - "784f760b-df45-4bf8-9274-21f2a9704641"
depends_on: []
related:
  - "T1087〈改善計畫〉再觀察：主行程最後兩點 Private 138～139 MB（T1042 為 114～117 MB），取樣時間太短算不出斜率；T0892 / T1042 也建議定時取樣；U-175：D（D808）"
  - "PLAN-067（下次清查 2026-12-17 讀本單產出的 CSV）"
affects_files:
  - _ct-workorders/T1092-observe-bat-memory-hourly-sampling.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 repo 只寫本工單檔（`git commit --only _ct-workorders/T1092-observe-bat-memory-hourly-sampling.md`）。取樣腳本與 CSV 放 `%LOCALAPPDATA%\\BAT-mem-sampling\\`（不在 repo、不在 BAT 的 userData）。不切分支、不 push。"
  - "🔴 唯讀取樣：只用 `Get-Process` / `Get-CimInstance Win32_Process` 讀程序名、pid、父 pid、啟動時間、WorkingSet、PrivateMemorySize、執行緒數、handle 數，以及程序類型（主行程 / renderer / GPU / utility / crashpad / holder / holder 子程序 bash・pwsh・conhost 計數），**不記命令列全文、不記 env、不記視窗標題**；不結束、不附加任何程序。"
  - "🔴 排程：以**目前使用者**的 Windows 工作排程器建立一個工作 `BAT-mem-sampling`（不需系統管理員、不以 SYSTEM 執行），每小時一次、登入後才跑、錯過就略過、結束時間 2026-12-17 23:59（+08:00）後自動停用；用 `powershell.exe -NoProfile -WindowStyle Hidden -File <腳本>` 執行（不跳視窗）。建好後手動觸發一次確認 CSV 有寫入。回報區寫明完整的移除指令（`Unregister-ScheduledTask` 與刪除目錄），由塔台在 12-17 清查後轉給使用者或在清查單內移除。"
  - "🔴 隱私（公開 repo，D176）：回報區不貼家目錄（寫 `<使用者資料夾>`）、不貼命令列與 env。"
  - "🔴 yolo：不得問使用者；問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1092 — 觀察：BAT 程序記憶體每小時取樣

## 目標

週清查只能在 Worker 執行的幾分鐘內取樣，算不出記憶體是否隨時間成長。本單建立一個每小時的唯讀取樣，跑到 2026-12-17，下次週清查（PLAN-067）讀 CSV 判讀。

## 任務

1. 寫取樣腳本（PowerShell，放 `%LOCALAPPDATA%\BAT-mem-sampling\sample.ps1`）：每次追加一列到 `samples.csv`（時間 +08:00、BAT 版本可由 `BetterAgentTerminal.exe` 檔案版本取得、各程序類型的 WS / Private / 執行緒 / handle、holder 下的 shell 與 conhost 數、主行程啟動時間）；BAT 沒在跑時寫一列「not-running」。腳本出錯只寫一列錯誤代碼，不跳視窗。
2. 依 `memory_overrides` 第 3 點建立排程工作並手動觸發一次，確認 CSV 第一列內容合理。
3. 回報區：腳本內容（去識別）、CSV 欄位說明、第一列樣本、排程設定、移除指令、給 12-17 清查的判讀建議（例：以主行程啟動時間分段、算每段 Private 的斜率）。

---

## 回報區

### 完成狀態

- **狀態**：DONE（任務 1～3 完成；排程已建立並手動觸發一次，CSV 第一列內容合理）
- **完成時間**：2026-12-10T19:59:47+08:00
- **session_id**：784f760b-df45-4bf8-9274-21f2a9704641

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 只有本工單（`_ct-workorders/` 不測）→ not applicable
- C-2：工單沒有 `branch` 欄位；目前 `main`
- `CT_HOME` 未設定（非 worktree）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- 模式：`CT_MODE=yolo`

### 產出位置（不在 repo）

- 腳本：`<使用者資料夾>\AppData\Local\BAT-mem-sampling\sample.ps1`
- CSV：`<使用者資料夾>\AppData\Local\BAT-mem-sampling\samples.csv`（UTF-8 無 BOM、CRLF；第一次寫入時自動加標頭列）
- repo 只改本工單檔。

### 取樣方式（唯讀）

- 一次 `Get-CimInstance Win32_Process` 讀：程序名、pid、父 pid、執行檔路徑（只用來找同目錄的 `resources\package.json` 取版號）、啟動時間、WorkingSet、PrivatePageCount（= `Get-Process` 的 PrivateMemorySize64）、執行緒數、handle 數。
- 程序類型：`BetterAgentTerminal.exe` 的命令列**只在記憶體中**取出 Chromium 的 `--type=` 值（`renderer` / `gpu-process` / `utility` / `crashpad-handler`）來分類，命令列本身不寫入 CSV、不輸出；不讀 env、不讀視窗標題。沒有 `--type` 且父程序不是 BAT 的 = 主行程；沒有 `--type` 但父程序是 BAT（例：沒有 holder 時 fork 的 Terminal Server）或不認得的 type = `other`。holder = `bat-pty-holder.exe`。
- holder 樹：holder 的直接子程序分成 conhost 與其他（shell）；再往下走整棵子孫樹（子程序啟動時間早於父程序者略過，避免 pid 重用誤算），彙總成 `holderdesc_*`，並數其中 `claude.exe` / `codex.exe` / `agy.exe` 的個數。
- 不結束、不附加任何程序。實測一次約 0.4 s（Windows PowerShell 5.1）。
- 版號：優先讀安裝目錄 `resources\package.json` 的 `version`（打包時寫入，只有 name / version，預覽版會含 `-pre.N`），讀不到才用 `BetterAgentTerminal.exe` 的檔案版本（只有 `X.Y.Z`）。
- 例外處理：BAT 與 holder 都不在 → 寫一列 `status=not-running`、exit 0；任何錯誤 → 寫一列 `status=error`、`error_code=<例外型別名>`（只有英數字，不含訊息文字與路徑）、exit 1。兩條路徑都以修改過程序名 / 類別名的暫存複本測過（`not-running` 與 `error,CimException` 各一列，測完刪除暫存目錄）。

### 腳本內容（去識別：腳本本身不含使用者路徑，以 `$MyInvocation` 取目錄）

```powershell
# BAT memory sampling (T1092). Read-only: Win32_Process fields only.
# Appends one row per run to samples.csv next to this script.
# Never records command lines, environment variables or window titles;
# the command line is read in memory only to extract the Chromium "--type=" token.
# Never stops or attaches to any process. ASCII-only on purpose (Windows PowerShell 5.1).

$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$csv = Join-Path $dir 'samples.csv'

$groups = @('main', 'renderer', 'gpu', 'utility', 'crashpad', 'other', 'holder', 'holderdesc')
$cols = @('time', 'status', 'error_code', 'bat_version', 'main_pid', 'main_start', 'holder_pid', 'holder_start',
          'holder_shells', 'holder_conhost', 'holder_agents')
foreach ($g in $groups) { $cols += @("${g}_n", "${g}_ws_mb", "${g}_priv_mb", "${g}_threads", "${g}_handles") }
$cols += @('bat_total_priv_mb')

function New-Row {
    $r = [ordered]@{}
    foreach ($c in $cols) { $r[$c] = '' }
    $r['time'] = (Get-Date).ToString('yyyy-MM-ddTHH:mm:sszzz')
    return $r
}

function Write-Row($r) {
    $enc = New-Object System.Text.UTF8Encoding($false)
    if (-not (Test-Path -LiteralPath $csv)) {
        [System.IO.File]::AppendAllText($csv, (($cols -join ',') + "`r`n"), $enc)
    }
    $vals = foreach ($c in $cols) { [string]$r[$c] }
    [System.IO.File]::AppendAllText($csv, (($vals -join ',') + "`r`n"), $enc)
}

function Mb($bytes) { return [math]::Round(([double]$bytes) / 1MB, 1) }

function Iso($dt) {
    if ($null -eq $dt) { return '' }
    return ([datetime]$dt).ToString('yyyy-MM-ddTHH:mm:sszzz')
}

function Add-Group($r, $g, $procs) {
    $list = @($procs)
    $r["${g}_n"] = $list.Count
    $ws = 0.0; $pv = 0.0; $th = 0; $hd = 0
    foreach ($p in $list) {
        $ws += [double]$p.WorkingSetSize
        $pv += [double]$p.PrivatePageCount
        $th += [int]$p.ThreadCount
        $hd += [int]$p.HandleCount
    }
    $r["${g}_ws_mb"] = Mb $ws
    $r["${g}_priv_mb"] = Mb $pv
    $r["${g}_threads"] = $th
    $r["${g}_handles"] = $hd
    return $pv
}

$row = New-Row
try {
    $all = @(Get-CimInstance -ClassName Win32_Process -Property ProcessId, ParentProcessId, Name, ExecutablePath, CommandLine, CreationDate, WorkingSetSize, PrivatePageCount, ThreadCount, HandleCount)
    $bat = @($all | Where-Object { $_.Name -eq 'BetterAgentTerminal.exe' })
    $holders = @($all | Where-Object { $_.Name -eq 'bat-pty-holder.exe' })

    if ($bat.Count -eq 0 -and $holders.Count -eq 0) {
        $row['status'] = 'not-running'
        Write-Row $row
        exit 0
    }

    $batPids = @{}
    foreach ($p in $bat) { $batPids[[int]$p.ProcessId] = $true }

    $typed = foreach ($p in $bat) {
        $t = ''
        if ($p.CommandLine -and ($p.CommandLine -match '--type=([A-Za-z-]+)')) { $t = $Matches[1] }
        [pscustomobject]@{ P = $p; T = $t }
    }
    # main = BAT exe without --type whose parent is not a BAT exe
    $main = @($typed | Where-Object { $_.T -eq '' -and -not $batPids.ContainsKey([int]$_.P.ParentProcessId) } | ForEach-Object { $_.P })
    $renderer = @($typed | Where-Object { $_.T -eq 'renderer' } | ForEach-Object { $_.P })
    $gpu = @($typed | Where-Object { $_.T -eq 'gpu-process' } | ForEach-Object { $_.P })
    $utility = @($typed | Where-Object { $_.T -eq 'utility' } | ForEach-Object { $_.P })
    $crashpad = @($typed | Where-Object { $_.T -eq 'crashpad-handler' } | ForEach-Object { $_.P })
    $known = @('renderer', 'gpu-process', 'utility', 'crashpad-handler')
    # other = BAT exe children without a known type (e.g. a forked Terminal Server without holder)
    $other = @($typed | Where-Object { ($_.T -eq '' -and $batPids.ContainsKey([int]$_.P.ParentProcessId)) -or ($_.T -ne '' -and $known -notcontains $_.T) } | ForEach-Object { $_.P })

    $total = 0.0
    $total += Add-Group $row 'main' $main
    $total += Add-Group $row 'renderer' $renderer
    $total += Add-Group $row 'gpu' $gpu
    $total += Add-Group $row 'utility' $utility
    $total += Add-Group $row 'crashpad' $crashpad
    $total += Add-Group $row 'other' $other
    $total += Add-Group $row 'holder' $holders
    $row['bat_total_priv_mb'] = Mb $total

    if ($main.Count -gt 0) {
        $m = $main | Sort-Object CreationDate | Select-Object -First 1
        $row['main_pid'] = $m.ProcessId
        $row['main_start'] = Iso $m.CreationDate
    }

    # holder tree: direct children (shells, conhost) and all descendants
    $byParent = @{}
    $created = @{}
    foreach ($p in $all) {
        if ($p.CreationDate) { $created[[int]$p.ProcessId] = $p.CreationDate }
        $k = [int]$p.ParentProcessId
        if (-not $byParent.ContainsKey($k)) { $byParent[$k] = New-Object System.Collections.ArrayList }
        [void]$byParent[$k].Add($p)
    }
    $shells = 0; $conhost = 0
    $desc = New-Object System.Collections.ArrayList
    $seen = @{}
    foreach ($h in $holders) {
        $hp = [int]$h.ProcessId
        if ($byParent.ContainsKey($hp)) {
            foreach ($c in $byParent[$hp]) {
                if ($c.Name -eq 'conhost.exe') { $conhost++ } else { $shells++ }
            }
        }
        $queue = New-Object System.Collections.Queue
        $queue.Enqueue($hp)
        while ($queue.Count -gt 0) {
            $cur = $queue.Dequeue()
            if (-not $byParent.ContainsKey($cur)) { continue }
            foreach ($c in $byParent[$cur]) {
                $cp = [int]$c.ProcessId
                # skip loops, and children older than the parent (parent pid was reused)
                if ($seen.ContainsKey($cp) -or $cp -eq $cur) { continue }
                if ($created.ContainsKey($cur) -and $c.CreationDate -and $c.CreationDate -lt $created[$cur]) { continue }
                $seen[$cp] = $true
                [void]$desc.Add($c)
                $queue.Enqueue($cp)
            }
        }
    }
    if ($holders.Count -gt 0) {
        $h0 = $holders | Sort-Object CreationDate | Select-Object -First 1
        $row['holder_pid'] = $h0.ProcessId
        $row['holder_start'] = Iso $h0.CreationDate
        $row['holder_shells'] = $shells
        $row['holder_conhost'] = $conhost
        $row['holder_agents'] = @($desc | Where-Object { @('claude.exe', 'codex.exe', 'agy.exe') -contains $_.Name }).Count
        [void](Add-Group $row 'holderdesc' $desc)
    }

    # version: resources\package.json written at pack time (name/version only), fallback file version
    $ver = ''
    try {
        $exe = Join-Path $env:ProgramFiles 'BetterAgentTerminal\BetterAgentTerminal.exe'
        if ($main.Count -gt 0 -and $main[0].ExecutablePath) { $exe = [string]$main[0].ExecutablePath }
        $manifest = Join-Path (Split-Path -Parent $exe) 'resources\package.json'
        if (Test-Path -LiteralPath $manifest) {
            $ver = [string]((Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json).version)
        }
        if (-not $ver -and (Test-Path -LiteralPath $exe)) { $ver = [string](Get-Item -LiteralPath $exe).VersionInfo.FileVersion }
    } catch { $ver = 'unknown' }
    $row['bat_version'] = $ver
    $row['status'] = 'ok'
    Write-Row $row
} catch {
    try {
        $err = New-Row
        $err['status'] = 'error'
        $err['error_code'] = ($_.Exception.GetType().Name -replace '[^A-Za-z0-9_.]', '')
        Write-Row $err
    } catch { }
    exit 1
}
```

### CSV 欄位說明

| 欄位 | 說明 |
|---|---|
| `time` | 取樣時間（本機時區，`yyyy-MM-ddTHH:mm:ss+08:00`） |
| `status` | `ok` / `not-running` / `error` |
| `error_code` | `status=error` 時的例外型別名（例 `CimException`），其他列空白 |
| `bat_version` | BAT 版號（`resources\package.json`，退回檔案版本；讀取失敗 `unknown`） |
| `main_pid` / `main_start` | 主行程 pid 與啟動時間（有多個主行程時取最早的；`main_n` > 1 代表當下有第二個實例） |
| `holder_pid` / `holder_start` | PTY holder（`bat-pty-holder.exe`）pid 與啟動時間 |
| `holder_shells` / `holder_conhost` | holder 直接子程序中的 shell 數（非 conhost）與 conhost 數 ≈ 分頁數 |
| `holder_agents` | holder 子孫中的 `claude.exe` / `codex.exe` / `agy.exe` 個數 |
| `<g>_n` / `<g>_ws_mb` / `<g>_priv_mb` / `<g>_threads` / `<g>_handles` | 各類型的程序數、WorkingSet 合計（MB）、Private 合計（MB）、執行緒合計、handle 合計 |
| `<g>` 類型 | `main` 主行程、`renderer`、`gpu`、`utility`、`crashpad`、`other`（BAT exe 的其他子程序）、`holder`（holder 本身）、`holderdesc`（holder 整棵子孫樹：shell、conhost、agent、node 等，**不屬 BAT 本身**） |
| `bat_total_priv_mb` | BAT 本身的 Private 合計 = main + renderer + gpu + utility + crashpad + other + holder（不含 `holderdesc`） |

### 第一列樣本（2026-12-10 19:58:30，排程手動觸發 `LastTaskResult = 0`）

| 項目 | 值 |
|---|---|
| status / 版號 | `ok` / `0.8.2` |
| 主行程 | pid 30288，啟動 2026-12-10T16:13:51+08:00；WS 189.2 MB、Private 119.7 MB、41 執行緒、1,269 handles |
| renderer ×1 | WS 325.6 / Private 265.5 MB，33 執行緒、448 handles |
| gpu ×1 | WS 144.1 / Private 497.2 MB |
| utility ×1 | WS 50.8 / Private 11.6 MB |
| crashpad ×1 | WS 42.1 / Private 9.0 MB |
| other | 0 |
| holder ×1 | pid 29472，啟動 16:13:52；WS 96.3 / Private 66.9 MB，21 執行緒、476 handles |
| holder 樹 | shell 11、conhost 11、agent 11；子孫 149 個，WS 6,055.9 / Private 7,843.6 MB |
| `bat_total_priv_mb` | 969.9 |

主行程 Private 119.7 MB 與 T1042（114～117 MB）同一量級，主行程已跑約 3h45m。

### 排程設定（`Get-ScheduledTask` 讀回確認）

| 項目 | 值 |
|---|---|
| 工作名稱 | `BAT-mem-sampling`（工作排程器根資料夾） |
| 執行身分 | 目前使用者、`LogonType Interactive`（只在登入時執行）、`RunLevel Limited`（不需系統管理員、不是 SYSTEM） |
| 動作 | `powershell.exe -NoProfile -WindowStyle Hidden -File "<使用者資料夾>\AppData\Local\BAT-mem-sampling\sample.ps1"`（本機執行原則 `LocalMachine RemoteSigned`，本機腳本可直接跑，未加 `-ExecutionPolicy`） |
| 觸發 | 一次性起點 2026-12-10T20:00:00+08:00，每 `PT1H` 重複，持續 `P7DT3H59M`；`EndBoundary` = 2026-12-17T23:59:00+08:00（之後不再觸發） |
| 錯過 | `StartWhenAvailable = False`（錯過就略過） |
| 其他 | `MultipleInstances IgnoreNew`、`ExecutionTimeLimit PT5M`、使用電池時也執行 |
| 手動觸發 | `Start-ScheduledTask` 一次 → `LastTaskResult = 0`，CSV 寫入標頭＋第一列；`NextRunTime` = 2026-12-10T20:00:00 |

### 移除指令（12-17 清查讀完 CSV 之後，在一般 PowerShell 執行，不需系統管理員）

```powershell
Unregister-ScheduledTask -TaskName 'BAT-mem-sampling' -Confirm:$false
Remove-Item -Recurse -Force "$env:LOCALAPPDATA\BAT-mem-sampling"
```

（要保留 CSV 給清查單引用時，先把 `samples.csv` 複製到別處再刪目錄。）

### 給 2026-12-17 清查（PLAN-067）的判讀建議

1. **先過濾**：只取 `status=ok`；`not-running` / `error` 列只統計次數（`error` 多 → 看 `error_code`）。
2. **以 `main_start` 分段**：同一個 `main_start` 為一段（BAT 一次執行）；`holder_start` 改變代表 holder 也換了（升級或 recovery）。`bat_version` 改變的段落分開看。
3. **每段算斜率**：對 `main_priv_mb`、`renderer_priv_mb`、`gpu_priv_mb`、`holder_priv_mb`、`bat_total_priv_mb` 以時間（小時）做線性迴歸，報 MB/小時與 MB/天；段長 < 6 列的不算斜率。另看 `main_handles` / `holder_handles` / 執行緒是否單調上升（handle 洩漏常比記憶體先看出來）。
4. **對照分頁數**：用 `holder_shells` 與 `holder_agents` 當共變數——分頁增減會讓 renderer / main 跳動，斜率應在分頁數不變的區間算，或以「每分頁 MB」正規化。
5. **與 holder 樹分開**：`holderdesc_*` 是 shell 與 agent（claude / codex / node）的記憶體，不是 BAT 本身；只用來判斷「使用者負載」是否變化，不納入 BAT 洩漏判斷。
6. **門檻建議**：主行程某段 ≥ 24 小時且斜率 > 1 MB/小時、或 handle 每天 > +500 且不回落 → 開 BUG 追；GPU Private 大起大落屬正常（GPU 程序依畫面而變），看長期基線即可。
7. 讀 CSV 範例：`Import-Csv "$env:LOCALAPPDATA\BAT-mem-sampling\samples.csv" | Where-Object status -eq 'ok' | Group-Object main_start`。

### 已知限制

- 工作以 `Interactive` 執行 `powershell.exe`；`-WindowStyle Hidden` 在部分 Windows 11 設定（預設終端為 Windows Terminal）下仍可能閃一下視窗。若使用者覺得干擾，可改用 `conhost.exe --headless powershell.exe …` 當動作（本單照工單指定的命令建立，未改）。
- 電腦睡眠、未登入、關機時的整點會略過（照工單要求），CSV 在那段時間沒有列；以 `time` 間隔判斷缺口。
- 主行程分類依 `--type=`；Electron 日後若改 type 名稱，會落到 `other`（不會遺失，只是分類變了）。
- `holder_shells` 把 holder 直接子程序中非 conhost 的都算 shell。

### 檔案變更

- repo：`_ct-workorders/T1092-observe-bat-memory-hourly-sampling.md`（本工單）
- repo 外：`<使用者資料夾>\AppData\Local\BAT-mem-sampling\sample.ps1`、`samples.csv`；工作排程器工作 `BAT-mem-sampling`

### 驗證

- Windows PowerShell 5.1 乾跑（暫存複本）：exit 0、0.4 s、`ok` 列欄位齊全 → PASS
- `not-running` 路徑（改程序名的暫存複本）：寫一列 `not-running`、exit 0 → PASS
- 錯誤路徑（改 CIM 類別名的暫存複本）：寫一列 `error,CimException`、exit 1 → PASS；暫存目錄已刪除
- 排程讀回設定（上表）＋手動觸發 `LastTaskResult = 0`，正式 CSV 標頭＋第一列 → PASS

### Commit

- 本單只 commit 工單檔（`git commit --only`），commit hash 見 git log（工單檔 commit 是收尾最後一步，無產品 commit）。不 push。

### 遭遇問題

- 無。說明：程序類型需讀 `--type=`，所以腳本在記憶體中讀了 BAT 程序的命令列，只取出 type 值，命令列不寫入 CSV / 工單 / 輸出（工單禁止的是「記」命令列全文）。

### 互動紀錄

- 無（yolo，未提問）。
