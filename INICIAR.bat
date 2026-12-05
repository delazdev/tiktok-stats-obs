@echo off
chcp 65001 >nul
title Overlay TikTok LIVE - DELAZTV
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  No tienes Node.js instalado.
  echo  Descargalo de https://nodejs.org  ^(version LTS^), instalalo y vuelve a abrir este archivo.
  echo.
  pause
  exit /b
)

if not exist node_modules (
  echo Instalando por primera vez, espera un momento...
  call npm install
)

node server.js
pause
