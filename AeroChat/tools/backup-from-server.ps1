# Copies the live AeroChat data from the server to this PC.
#   latest\        always the newest copy (refreshed every run)
#   YYYY-MM-DD\    one snapshot per day, kept 30 days
# Run by the "AeroChat Backup" scheduled task: at log on and every 15 minutes.
$ErrorActionPreference = 'Stop'
$root   = "$env:USERPROFILE\AeroChat-Backups"
$log    = "$root\backup.log"
New-Item -ItemType Directory -Force $root | Out-Null

function Write-Log($m) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $m" | Add-Content $log }

# Server details are private: they live in .aerochat-server.json in your user folder, never in this repo.
try {
  $cfg = Get-Content "$env:USERPROFILE\.aerochat-server.json" -Raw | ConvertFrom-Json
  if (-not ($cfg.host -and $cfg.key -and $cfg.root)) { throw 'host, key or root is missing' }
} catch { Write-Log "FAILED: .aerochat-server.json: $_"; exit 1 }
$key    = "$env:USERPROFILE\.ssh\$($cfg.key)"
$server = $cfg.host

$tmp = Join-Path $root '.incoming'
try {
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  New-Item -ItemType Directory $tmp | Out-Null
  $tgz = Join-Path $tmp 'data.tgz'
  # tar on the server, streamed to a file here
  $p = Start-Process ssh -ArgumentList @('-i', $key, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', $server, "tar -czf - -C $($cfg.root)/data .") `
       -RedirectStandardOutput $tgz -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0 -or (Get-Item $tgz).Length -lt 100) { throw "ssh/tar failed (exit $($p.ExitCode))" }
  $out = Join-Path $tmp 'data'; New-Item -ItemType Directory $out | Out-Null
  & tar.exe -xzf $tgz -C $out
  if ($LASTEXITCODE -ne 0) { throw 'could not unpack' }
  if (-not (Test-Path "$out\accounts.json")) { throw 'accounts.json missing from server copy' }
  # Out There Shared Wrecks lives on the same server: keep its wrecks in the same backup (sharedwrecks\wrecks.json).
  # Optional: a failure here is logged but doesn't stop the AeroChat backup.
  $sw = Join-Path $out 'sharedwrecks'; New-Item -ItemType Directory $sw | Out-Null
  $p2 = Start-Process ssh -ArgumentList @('-i', $key, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', $server, "cat $($cfg.wrecks)") `
        -RedirectStandardOutput "$sw\wrecks.json" -NoNewWindow -Wait -PassThru
  if ($p2.ExitCode -ne 0) { Write-Log "sharedwrecks copy failed (exit $($p2.ExitCode))"; Remove-Item $sw -Recurse -Force }

  $latest = Join-Path $root 'latest'
  if (Test-Path $latest) { Remove-Item $latest -Recurse -Force }
  Move-Item $out $latest
  $day = Join-Path $root (Get-Date -Format 'yyyy-MM-dd')
  if (-not (Test-Path $day)) { Copy-Item $latest $day -Recurse }   # first copy of the day stays as that day's snapshot
  # keep 30 days of daily snapshots
  Get-ChildItem $root -Directory | Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}$' -and $_.LastWriteTime -lt (Get-Date).AddDays(-30) } |
    Remove-Item -Recurse -Force
  Write-Log "ok ($((Get-ChildItem $latest -Recurse -File | Measure-Object Length -Sum).Sum) bytes)"
} catch {
  Write-Log "FAILED: $_"
} finally {
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
