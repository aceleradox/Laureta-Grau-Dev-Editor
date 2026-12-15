@echo off
setlocal
cd /d "%~dp0"
echo ==========================================
echo  Laureta Grau 1.1.28 - Jogo (Preview)
echo ==========================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado.
  echo Instale o Node.js e tente novamente.
  pause
  exit /b 1
)

if not exist "node_modules\express" (
  echo Dependencia "express" nao encontrada nesta pasta.
  echo Tentando usar node_modules do repo pai...
  echo Se falhar, rode: npm install
  echo.
)

echo Iniciando servidor local em http://localhost:4173/
echo O navegador vai abrir o jogo.
start "" "http://localhost:4173/index.html"
node server.js
echo.
echo Servidor encerrado.
pause
