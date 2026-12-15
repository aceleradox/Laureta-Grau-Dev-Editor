@echo off
setlocal
cd /d "%~dp0"
echo ==========================================
echo  Laureta Grau 1.1.28 - Compilar WEBAPPWIN
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado.
  pause
  exit /b 1
)

echo Gerando dist WEBAPPWIN dentro de DEV-editor...
node build-webappwin.js
if errorlevel 1 (
  echo [ERRO] Falha ao gerar a dist.
  pause
  exit /b 1
)

echo.
echo OK. Dist WEBAPPWIN gerada em:
echo   %~dp0dist-webappwin\Laureta Grau 1.1.28\
echo.
pause
