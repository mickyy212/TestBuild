@echo off
title AeroChat Server
cd /d "%~dp0"
echo Starting AeroChat... close this window to shut the chat down.
node server.js
pause
