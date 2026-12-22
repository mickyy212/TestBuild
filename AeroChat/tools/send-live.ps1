# Send a tested branch of Star Colonies live, from Joey's PC. Started by "Send Live.bat" (double-click), or:
#   powershell -ExecutionPolicy Bypass -File tools\send-live.ps1 -Branch claude/hybrid-port
# What it does, in order, and it stops at the first problem:
#   1. downloads the branch from GitHub (no git or login needed: the repo is public)
#   2. finds the game files that differ from C:\Users\Fekre\aero-chat, backs those up, then copies the new ones in
#   3. runs "node tools/sync.js" to show what would change on the live server
#   4. asks "Send to live? Y/N". Only a Y runs "node tools/sync.js server" (no data backup: sends, restarts for a few seconds)
# Undo after a send: node tools\sync.js rollback (in the game folder). Undo of step 2: copy the backup folder back.
param(
  [string]$Branch = 'claude/hybrid-port',          # the branch to send. Change it for later updates
  [string]$Repo = 'mickyy212/TestBuild',
  [string]$Game = 'C:\Users\Fekre\aero-chat'      # the folder tools/sync.js deploys from
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'          # Invoke-WebRequest is very slow with the progress bar on
function Say($text, $color = 'White') { Write-Host $text -ForegroundColor $color }
function Stop-Here($text) {
  Say ''
  Say "STOPPED: $text" 'Red'
  Say 'Nothing was sent to the live server.' 'Yellow'
  Say ''
  Read-Host 'Press Enter to close' | Out-Null
  exit 1
}

Say "Star Colonies: send branch '$Branch' live" 'Cyan'
Say ''

# ---------- 0. checks ----------
if (-not (Test-Path (Join-Path $Game 'tools\sync.js'))) { Stop-Here "I can't find the game folder $Game (or its tools\sync.js)." }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Stop-Here 'Node.js is not installed on this PC (the "node" command is missing).' }

# ---------- 1. download ----------
$stamp = Get-Date -Format 'yyyy-MM-dd-HH-mm'
$work = Join-Path $env:TEMP "aero-send-$stamp"
New-Item -ItemType Directory -Force -Path $work | Out-Null
$zip = Join-Path $work 'branch.zip'
$url = "https://github.com/$Repo/archive/refs/heads/$Branch.zip"
Say "1. Downloading $Branch from GitHub..."
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
} catch { Stop-Here "the download from GitHub failed. Is the internet on, and is the branch name right? ($($_.Exception.Message))" }
try { Expand-Archive -Path $zip -DestinationPath (Join-Path $work 'x') -Force } catch { Stop-Here "the download could not be unpacked. ($($_.Exception.Message))" }
$top = Get-ChildItem (Join-Path $work 'x') -Directory | Select-Object -First 1
$src = if ($top) { Join-Path $top.FullName 'AeroChat' } else { '' }
if (-not $src -or -not (Test-Path (Join-Path $src 'civ.js'))) { Stop-Here 'the download has no AeroChat\civ.js in it. Is this the right branch?' }
Say "   done." 'Green'

# ---------- 2. copy the files that differ ----------
Say '2. Comparing with the game folder...'
$parts = @('public', 'tools', 'tests')
$list = @(Get-ChildItem $src -File | Where-Object { $_.Extension -in '.js', '.md', '.html', '.css' })
foreach ($p in $parts) { if (Test-Path (Join-Path $src $p)) { $list += Get-ChildItem (Join-Path $src $p) -File -Recurse } }
$list = $list | Where-Object { $_.FullName -notmatch '\\(\.runlogs|testdata-[^\\]*|node_modules)\\' }
$changed = @()
foreach ($f in $list) {
  $rel = $f.FullName.Substring($src.Length + 1)
  $dest = Join-Path $Game $rel
  if (-not (Test-Path $dest) -or (Get-FileHash $f.FullName).Hash -ne (Get-FileHash $dest).Hash) { $changed += $rel }
}
if (-not $changed.Count) {
  Say '   the game folder already has every file of this branch.' 'Green'
} else {
  Say "   $($changed.Count) file(s) are new or different:"
  $changed | Select-Object -First 25 | ForEach-Object { Say "     $_" 'Gray' }
  if ($changed.Count -gt 25) { Say "     ...and $($changed.Count - 25) more" 'Gray' }
  $backup = "$Game-backup-before-send-$stamp"
  try {
    foreach ($rel in $changed) {
      $old = Join-Path $Game $rel
      if (Test-Path $old) { $to = Join-Path $backup $rel; New-Item -ItemType Directory -Force -Path (Split-Path $to) | Out-Null; Copy-Item $old $to -Force }
    }
    Say "   backed up the old copies to $backup" 'Green'
    foreach ($rel in $changed) {
      $to = Join-Path $Game $rel
      New-Item -ItemType Directory -Force -Path (Split-Path $to) | Out-Null
      Copy-Item (Join-Path $src $rel) $to -Force
    }
  } catch { Stop-Here "copying into the game folder failed. The old files are in $backup. ($($_.Exception.Message))" }
  Say '   copied the new files into the game folder.' 'Green'
}

# ---------- 3. preview ----------
Say ''
Say '3. What would change on the live server:'
Push-Location $Game
node tools/sync.js
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { Stop-Here 'the check against the live server failed (see the lines above). Is Tailscale on?' }

# ---------- 4. ask, then send ----------
Say ''
$answer = Read-Host 'Send to live? This restarts the chat for a few seconds. Type Y and press Enter to send, anything else to stop'
if ($answer -notmatch '^\s*[Yy]') {
  Say ''
  Say 'Not sent. The game folder on this PC has the new files; the live server is unchanged.' 'Yellow'
  Read-Host 'Press Enter to close' | Out-Null
  exit 0
}
Say ''
Say '4. Sending (no data backup is made)...'
Push-Location $Game
node tools/sync.js server
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) {
  Say ''
  Say 'STOPPED: sending failed (see the lines above). The server may have only part of it.' 'Red'
  Say "To put the old version back: open a window in $Game and run   node tools\sync.js rollback" 'Yellow'
  Read-Host 'Press Enter to close' | Out-Null
  exit 1
}
Say ''
Say "Done: $Branch is live. Check https://laptop-4cpp5lrv.tail93f07d.ts.net" 'Green'
Say "If something is wrong: open a window in $Game and run   node tools\sync.js rollback" 'Gray'
Read-Host 'Press Enter to close' | Out-Null
