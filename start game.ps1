# Laureta Grau 1.1.28 - Jogo (modo janela / preview local)
# Requer Node.js para rodar o servidor local (recomendado). Sem Node, tenta abrir o index.html direto.

$ErrorActionPreference = 'SilentlyContinue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here

$port = if ($env:PORT) { $env:PORT } else { '4173' }
$url = "http://localhost:$port/index.html"

function Open-AppWindow([string]$target) {
  $edge = @(
    "$env:ProgramFiles(x86)\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($edge) { Start-Process $edge "--app=$target --user-data-dir=`"$env:TEMP\laureta-grau-webwinapp`""; return $true }

  $chrome = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "$env:ProgramFiles(x86)\Google\Chrome\Application\chrome.exe",
    "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($chrome) { Start-Process $chrome "--app=$target --user-data-dir=`"$env:TEMP\laureta-grau-webwinapp`""; return $true }

  Start-Process $target
  return $false
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host "[AVISO] Node.js nao encontrado."
  Write-Host "O editor/API precisa de Node. O jogo pode abrir direto, mas algumas funcoes podem falhar sem servidor."
  Write-Host "Abrindo index.html direto (modo janela)..."
  Open-AppWindow (Join-Path $here 'index.html') | Out-Null
  exit 0
}

# Se o servidor ja estiver rodando, so abre a janela.
try {
  $health = Invoke-RestMethod -Uri "http://localhost:$port/api/health" -TimeoutSec 1
  if ($health.ok) {
    Open-AppWindow $url | Out-Null
    Write-Host "Servidor ja estava rodando. Jogo aberto."
    exit 0
  }
} catch {}

Write-Host "Iniciando servidor local em http://localhost:$port/ ..."
$server = Start-Process -FilePath $node.Source -ArgumentList 'server.js' -WorkingDirectory $here -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 2
Open-AppWindow $url | Out-Null
Write-Host "Jogo aberto em modo janela."
Write-Host "Servidor rodando (PID $($server.Id)). Feche esta janela para encerrar o servidor."
try {
  Wait-Process -Id $server.Id
} finally {
  if ($server -and -not $server.HasExited) { Stop-Process -Id $server.Id -Force }
}
