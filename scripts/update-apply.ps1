param(
  [Parameter(Mandatory=$true)][string]$Dst,
  [Parameter(Mandatory=$true)][string]$Src,
  [int]$ServerPid = 0,
  [int]$WaitMs = 1200,
  [switch]$NoRelaunch,
  [switch]$NoKill,
  [switch]$QuietLog
)

$ErrorActionPreference = 'Stop'
$Dst = [IO.Path]::GetFullPath($Dst).TrimEnd('\')
$Src = [IO.Path]::GetFullPath($Src).TrimEnd('\')
$logDir = Join-Path $Dst 'data\logs'
$logFile = Join-Path $logDir 'update-apply.log'
try { if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null } } catch {}

function Write-Log([string]$msg) {
  if ($QuietLog) { return }
  $line = ('[{0:yyyy-MM-dd HH:mm:ss}] {1}' -f (Get-Date), $msg)
  try { [IO.File]::AppendAllText($logFile, $line + "`r`n", (New-Object Text.UTF8Encoding($false))) } catch { try { Write-Output $line } catch {} }
}

function Get-DstProcesses {
  $prefix = $Dst + '\'
  Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ExecutablePath -and $_.ExecutablePath.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase) -and
    ($_.Name -ieq 'XI MOD.exe' -or $_.Name -ieq 'node.exe' -or $_.Name -ieq 'aria2c.exe')
  }
}

function Stop-DstProcesses {
  if ($NoKill) { return }
  # Stop any stale cmd/batch updater left over from old versions before touching files.
  try {
    $updPrefix = $Dst + '\data\updates'
    $stale = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
      $_.ProcessId -ne $PID -and $_.CommandLine -and
      $_.CommandLine.IndexOf($updPrefix, [StringComparison]::OrdinalIgnoreCase) -ge 0 -and
      ($_.Name -imatch '^(cmd|powershell|pwsh|xcopy|robocopy)\.exe$')
    })
    foreach ($sp in $stale) {
      try {
        Stop-Process -Id $sp.ProcessId -Force -ErrorAction SilentlyContinue
        Write-Log ("stopped stale updater {0} pid={1}" -f $sp.Name, $sp.ProcessId)
      } catch {}
    }
  } catch {}
  for ($round = 0; $round -lt 3; $round++) {
    $procs = @(Get-DstProcesses)
    if ($procs.Count -eq 0) { break }
    foreach ($p in $procs) {
      try {
        Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
        Write-Log ("stopped {0} pid={1}" -f $p.Name, $p.ProcessId)
      } catch {}
    }
    Start-Sleep -Milliseconds 500
  }
  for ($i = 0; $i -lt 30; $i++) {
    $left = @(Get-DstProcesses | Where-Object { $_.Name -ieq 'XI MOD.exe' -or $_.Name -ieq 'node.exe' })
    if ($left.Count -eq 0) { break }
    Start-Sleep -Milliseconds 300
  }
}

function Same-File([string]$a, [string]$b) {
  try {
    if (-not (Test-Path -LiteralPath $a)) { return $false }
    if (-not (Test-Path -LiteralPath $b)) { return $false }
    $fa = Get-Item -LiteralPath $a -Force
    $fb = Get-Item -LiteralPath $b -Force
    if ($fa.Length -ne $fb.Length) { return $false }
    return ((Get-FileHash -LiteralPath $a -Algorithm SHA256).Hash -eq (Get-FileHash -LiteralPath $b -Algorithm SHA256).Hash)
  } catch { return $false }
}

function Copy-One([string]$from, [string]$to) {
  if (Same-File $from $to) { return $true }
  $dir = Split-Path -Parent $to
  try { if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null } } catch {}
  for ($attempt = 1; $attempt -le 24; $attempt++) {
    try {
      Copy-Item -LiteralPath $from -Destination $to -Force -ErrorAction Stop
      return $true
    } catch {
      $msg = $_.Exception.Message
      if ($attempt -eq 1 -or $attempt -eq 12 -or $attempt -eq 24) {
        Write-Log ("copy attempt {0} failed: {1} -> {2} : {3}" -f $attempt, $from, $to, $msg)
      }
      if ($attempt -eq 4 -and (Test-Path -LiteralPath $to)) {
        try {
          $bak = $to + '.old-' + [Guid]::NewGuid().ToString('N').Substring(0, 6)
          Move-Item -LiteralPath $to -Destination $bak -Force -ErrorAction Stop
          Write-Log ("renamed locked target: {0}" -f $to)
        } catch {}
      }
      Start-Sleep -Milliseconds 350
    }
  }
  return $false
}

$started = Get-Date
Write-Log ("update start src={0} dst={1} pid={2}" -f $Src, $Dst, $ServerPid)
if ($WaitMs -gt 0) { Start-Sleep -Milliseconds $WaitMs }
Stop-DstProcesses

$dirs = @('lib', 'public', 'catalog', 'runtime', 'scripts', 'launcher')
$failed = New-Object System.Collections.ArrayList
$copied = 0
foreach ($d in $dirs) {
  $sd = Join-Path $Src $d
  if (-not (Test-Path -LiteralPath $sd)) { continue }
  $files = @(Get-ChildItem -LiteralPath $sd -Recurse -File -Force -ErrorAction SilentlyContinue)
  foreach ($f in $files) {
    $rel = $f.FullName.Substring($sd.Length).TrimStart('\')
    $target = Join-Path (Join-Path $Dst $d) $rel
    if (Copy-One $f.FullName $target) { $copied++ } else { [void]$failed.Add(($d + '\' + $rel)) }
  }
}

$topFiles = @(Get-ChildItem -LiteralPath $Src -File -Force -ErrorAction SilentlyContinue | Where-Object {
  $_.Name -notmatch '^(apply-update|auto-apply-update)' -and $_.Extension -notmatch '^\.(zip|sha256)$'
})
foreach ($f in $topFiles) {
  $target = Join-Path $Dst $f.Name
  if (Copy-One $f.FullName $target) { $copied++ } else { [void]$failed.Add($f.Name) }
}

if ($failed.Count -gt 0) {
  Write-Log ("update FAILED, {0} file(s): {1}" -f $failed.Count, ($failed -join ', '))
  if (-not $NoRelaunch) {
    $exe = Join-Path $Dst 'XI MOD.exe'
    if (Test-Path -LiteralPath $exe) {
      try { Start-Process -FilePath $exe -WorkingDirectory $Dst } catch {}
    }
  }
  exit 1
}

# Clean up renamed old files left by locked-file fallback.
try {
  Get-ChildItem -LiteralPath $Dst -Recurse -File -Force -Filter '*.old-*' -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -lt $started } | Remove-Item -Force -ErrorAction SilentlyContinue
} catch {}

Write-Log ("update complete, copied/checked {0} file(s), elapsed {1:n1}s" -f $copied, ((Get-Date) - $started).TotalSeconds)
if (-not $NoRelaunch) {
  $exe = Join-Path $Dst 'XI MOD.exe'
  if (Test-Path -LiteralPath $exe) {
    try {
      Start-Process -FilePath $exe -WorkingDirectory $Dst
      Write-Log "relaunched XI MOD.exe"
    } catch {
      Write-Log ("relaunch failed: " + $_.Exception.Message)
      exit 1
    }
  }
}
exit 0
