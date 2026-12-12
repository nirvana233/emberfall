@echo off
setlocal
cd /d "%~dp0"
title Emberfall
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.12 or later from https://nodejs.org/
  pause
  exit /b 1
)
node party.cjs
if errorlevel 1 pause
