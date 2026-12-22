# Copies the live AeroChat data from the server to this PC.
#   latest\        always the newest copy (refreshed every run)
#   YYYY-MM-DD\    one snapshot per day, kept 30 days
#   pics\          chat pictures, only new ones are copied (they never change); not inside the daily snapshots
# Run by the "AeroChat Backup" scheduled task: once a day at 4 AM (or at the next start if the PC was off), no window (conhost --headless).
$ErrorActionPreference = 'Stop'
$root   = "$env:USERPROFILE\AeroChat-Backups"
$log    = "$root\backup.log"
New-Item -ItemType Directory -Force $root | Out-Null

# A file ssh just wrote can stay locked for a moment: try a few times before giving up
function Remove-Folder($p) {
  for ($i = 1; Test-Path $p; $i++) {
    try { Remove-Item $p -Recurse -Force -ErrorAction Stop } catch { if ($i -ge 10) { throw }; Start-Sleep -Milliseconds 500 }
  }
}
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
  Remove-Folder $tmp
  New-Item -ItemType Directory $tmp | Out-Null
  $tgz = Join-Path $tmp 'data.tgz'
  # tar on the server, streamed to a file here
  $p = Start-Process ssh -ArgumentList @('-i', $key, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=4', $server, "tar -czf - --exclude=./pics -C $($cfg.root)/data .") `
       -RedirectStandardOutput $tgz -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0 -or (Get-Item $tgz).Length -lt 100) { throw "ssh/tar failed (exit $($p.ExitCode))" }
  $out = Join-Path $tmp 'data'; New-Item -ItemType Directory $out | Out-Null
  & "$env:SystemRoot\System32\tar.exe" -xzf $tgz -C $out
  if ($LASTEXITCODE -ne 0) { throw 'could not unpack' }
  if (-not (Test-Path "$out\accounts.json")) { throw 'accounts.json missing from server copy' }
  # Out There Shared Wrecks lives on the same server: keep its wrecks in the same backup (sharedwrecks\wrecks.json).
  # Optional: a failure here is logged but doesn't stop the AeroChat backup.
  $sw = Join-Path $out 'sharedwrecks'; New-Item -ItemType Directory $sw | Out-Null
  $p2 = Start-Process ssh -ArgumentList @('-i', $key, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=4', $server, "cat $($cfg.wrecks)") `
        -RedirectStandardOutput "$sw\wrecks.json" -NoNewWindow -Wait -PassThru
  if ($p2.ExitCode -ne 0) { Write-Log "sharedwrecks copy failed (exit $($p2.ExitCode))"; Remove-Folder $sw }

  $latest = Join-Path $root 'latest'
  Remove-Folder $latest
  Move-Item $out $latest
  $day = Join-Path $root (Get-Date -Format 'yyyy-MM-dd')
  if (-not (Test-Path $day)) { Copy-Item $latest $day -Recurse }   # first copy of the day stays as that day's snapshot
  # keep 30 days of daily snapshots
  Get-ChildItem $root -Directory | Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}$' -and $_.LastWriteTime -lt (Get-Date).AddDays(-30) } |
    Remove-Item -Recurse -Force
  # pictures: ask the server for its list, fetch the ones that aren't here yet
  $picDir = Join-Path $root 'pics'; New-Item -ItemType Directory -Force $picDir | Out-Null
  $sshArgs = @('-i', $key, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', $server)
  $names = & ssh @sshArgs "ls -1 $($cfg.root)/data/pics 2>/dev/null; true"
  $new = @($names | Where-Object { $_ -match '^[0-9a-zA-Z]+$' -and -not (Test-Path (Join-Path $picDir $_)) })
  for ($i = 0; $i -lt $new.Count; $i += 100) {
    $some = $new[$i..([Math]::Min($i + 99, $new.Count - 1))]
    $pt = Join-Path $tmp 'pics.tar'
    $p3 = Start-Process ssh -ArgumentList ($sshArgs + "tar -cf - -C $($cfg.root)/data/pics $($some -join ' ')") -RedirectStandardOutput $pt -NoNewWindow -Wait -PassThru
    if ($p3.ExitCode -ne 0) { Write-Log "pictures: copy failed (exit $($p3.ExitCode)), next run tries again"; break }
    & "$env:SystemRoot\System32\tar.exe" -xf $pt -C $picDir
  }
  Write-Log "ok ($((Get-ChildItem $latest -Recurse -File | Measure-Object Length -Sum).Sum) bytes)"
} catch {
  Write-Log "FAILED: $_"
} finally {
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
