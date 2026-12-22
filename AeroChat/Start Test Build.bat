@echo off
rem Legacy test build: port 8791, signs the TestBuild account on automatically, Harrow 5 minutes after start.
cd /d "%~dp0"
set PORT=8791
rem The test login is private: name:password on one line in .aerochat-test-login.txt in your user folder.
if not defined AEROCHAT_TEST_AUTOLOGIN if exist "%USERPROFILE%\.aerochat-test-login.txt" set /p AEROCHAT_TEST_AUTOLOGIN=<"%USERPROFILE%\.aerochat-test-login.txt"
if "%AEROCHAT_HARROW_AT%"=="" set AEROCHAT_HARROW_AT=+5m
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start msedge http://127.0.0.1:8791/testlogin"
node server.js
