@echo off
rem Sends Stage 37 live without Claude Code: pictures in chat rooms, DMs and groups,
rem and AeroChat as a phone app (Android and iPhone install it from the browser).
rem Star Colonies stage 36 and everything before it is already live (c83f52b).
rem Double-click it. It changes nothing on the server until you type YES.
rem Steps: check tools, download the branch, back up and update the deploy folder,
rem run the node tests, show what differs, ask, send, check the page.
rem It copies every file that changed since the live notes commit a1324da.
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
title Send Stage 37 (pictures and phone app) live

set "REPO_URL=https://github.com/mickyy212/TestBuild.git"
set "BRANCH=claude/stage-37-pictures-phone"
set "BASE=a1324da"
set "DEPLOY=C:\Users\Fekre\aero-chat"
set "SITE=https://laptop-4cpp5lrv.tail93f07d.ts.net"
set "FAILED="

echo.
echo ============================================================
echo   Send Stage 37 (pictures and phone app) live
echo ============================================================
echo.

rem ---- 1. Tools --------------------------------------------------------------
echo [1/7] Checking that git, node, ssh, tar and curl are installed...
for %%T in (git node ssh tar curl) do (
  where %%T >nul 2>&1
  if errorlevel 1 (
    echo.
    echo   STOPPED: %%T is not installed or not on PATH.
    echo   Install it, close this window and double-click the file again.
    goto :end
  )
)
if not exist "%DEPLOY%\tools\sync.js" (
  echo.
  echo   STOPPED: the deploy folder was not found: %DEPLOY%
  echo   This file must run on the PC that sends the game live.
  goto :end
)
echo   OK
echo.

rem ---- 2. Download the branch --------------------------------------------------
set "STAMP="
for /f "usebackq delims=" %%S in (`node -e "console.log(new Date().toISOString().slice(0,16).replace(/[:T]/g,'-'))"`) do set "STAMP=%%S"
if not defined STAMP (
  echo   STOPPED: could not make a date stamp with node.
  goto :end
)
set "WORK=%TEMP%\stage37-%STAMP%"
set "BACKUP=C:\Users\Fekre\aero-chat-backup-before-stage37-%STAMP%"

echo [2/7] Downloading %BRANCH% from GitHub...
if exist "%WORK%" rd /s /q "%WORK%"
git clone --quiet --depth 60 --branch "%BRANCH%" "%REPO_URL%" "%WORK%"
if errorlevel 1 (
  echo.
  echo   STOPPED: the download failed. Check the internet connection and that
  echo   this PC's git can open %REPO_URL%
  goto :end
)
git -C "%WORK%" merge-base --is-ancestor %BASE% HEAD >nul 2>&1
if errorlevel 1 (
  echo.
  echo   STOPPED: the branch is no longer built on the live build %BASE%.
  echo   Someone changed it. Ask Claude to check it before sending.
  goto :end
)
for /f "usebackq delims=" %%H in (`git -C "%WORK%" rev-parse --short HEAD`) do echo   OK, downloaded commit %%H
echo.

rem ---- 3. Back up and copy files ----------------------------------------------
echo [3/7] Backing up and updating %DEPLOY% ...
echo   Backup folder: %BACKUP%
mkdir "%BACKUP%" 2>nul
if not exist "%BACKUP%\" (
  echo   STOPPED: could not make the backup folder.
  goto :end
)
set "COUNT=0"
for /f "usebackq delims=" %%F in (`git -C "%WORK%" diff --name-only --diff-filter^=d %BASE% HEAD -- AeroChat`) do call :copyone "%%F"
if defined FAILED (
  echo.
  echo   STOPPED: some files could not be copied. Nothing was sent to the server.
  echo   To put the deploy folder back, copy the files from the backup folder
  echo   over %DEPLOY% and delete the files listed in new-files.txt there.
  goto :end
)
echo   Copied %COUNT% file^(s^). Files that were new are listed in new-files.txt in the backup folder.
echo.

rem ---- 4. Quick tests ------------------------------------------------------------
echo [4/7] Running the quick node tests, about 30 seconds...
pushd "%DEPLOY%"
node tests\run.js node
if errorlevel 1 (
  popd
  echo.
  echo   STOPPED: a node test failed. Nothing was sent to the server.
  echo   The deploy folder has the new files. The old ones are in %BACKUP%
  goto :end
)
popd
echo.

rem ---- 5. Dry run ----------------------------------------------------------------
echo [5/7] Comparing with the live server. Nothing is sent yet...
echo   Expect: server.js, whatsnew.js, public/index.html, phone.css, phone.js, sw.js and 4 app icons in public/art.
echo.
pushd "%DEPLOY%"
node tools\sync.js
if errorlevel 1 (
  popd
  echo.
  echo   STOPPED: could not reach the live server. Is Tailscale on?
  echo   Nothing was sent. The old deploy files are in %BACKUP%
  goto :end
)
popd
echo.

rem ---- 6. Ask --------------------------------------------------------------------
echo [6/7] Before you send:
echo   - Players get pictures and the phone app at once: the What's new note picphone-1 explains it.
echo   - Sending restarts the chat for everyone for a few seconds.
echo     The server's data is backed up first.
echo.
set "ANSWER="
set /p "ANSWER=Type YES and press Enter to send it live, or just press Enter to stop: "
set "GO="
setlocal EnableDelayedExpansion
if /i "!ANSWER!"=="YES" (endlocal & set "GO=1") else endlocal
if not defined GO (
  echo.
  echo   Stopped. Nothing was sent to the server.
  echo   The deploy folder has the new files. The old ones are in %BACKUP%
  goto :end
)

rem ---- 7. Send -------------------------------------------------------------------
echo.
echo [7/7] Sending it live...
pushd "%DEPLOY%"
node tools\sync.js server
if errorlevel 1 set "FAILED=1"
popd

set "CODE="
for /f "usebackq delims=" %%C in (`curl -s -o NUL -m 20 -w "%%{http_code}" "%SITE%/"`) do set "CODE=%%C"
echo.
if "%CODE%"=="200" (
  echo   The page answered: %SITE%  status 200
) else (
  echo   Note: %SITE% gave status %CODE% from this PC. The server's own check
  echo   above, the "page" line, is the one that counts. Open the game to be sure.
)

if not defined FAILED (
  echo.
  echo   DONE. Stage 37 is live. Send a picture in a room and in a DM, and open
  echo   /manifest.webmanifest on the site. Then try it on a phone.
  goto :cleanup
)

echo.
echo   Something went wrong. To put back the code from before, run this
echo   in %DEPLOY%:
echo       node tools\sync.js rollback
echo.
set "UNDO="
set /p "UNDO=Type UNDO and press Enter to run it now, or just press Enter to leave it: "
set "DOUNDO="
setlocal EnableDelayedExpansion
if /i "!UNDO!"=="UNDO" (endlocal & set "DOUNDO=1") else endlocal
if defined DOUNDO (
  pushd "%DEPLOY%"
  node tools\sync.js rollback
  popd
)
goto :end

:cleanup
rd /s /q "%WORK%" 2>nul
goto :end

rem ---- Copies one file from the branch into the deploy folder, backing up the old one.
:copyone
rem Skip .bat files: this file may be running from the deploy folder.
if /i "%~x1"==".bat" goto :eof
set "REL=%~1"
set "REL=%REL:AeroChat/=%"
set "REL=%REL:/=\%"
if exist "%DEPLOY%\%REL%" (
  for %%D in ("%BACKUP%\%REL%") do mkdir "%%~dpD" 2>nul
  copy /y "%DEPLOY%\%REL%" "%BACKUP%\%REL%" >nul
  if errorlevel 1 (
    echo   Could not back up %REL%
    set "FAILED=1"
    goto :eof
  )
) else (
  >>"%BACKUP%\new-files.txt" echo %REL%
)
for %%D in ("%DEPLOY%\%REL%") do mkdir "%%~dpD" 2>nul
copy /y "%WORK%\AeroChat\%REL%" "%DEPLOY%\%REL%" >nul
if errorlevel 1 (
  echo   Could not copy %REL%
  set "FAILED=1"
  goto :eof
)
set /a COUNT+=1
goto :eof

:end
echo.
pause
endlocal
