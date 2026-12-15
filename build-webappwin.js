// Gera dist-webappwin dentro da pasta DEV-editor.
// Uso: node build-webappwin.js
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
function readJson(p) {
  let s = fs.readFileSync(p, 'utf8');
  if (s && s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
  return JSON.parse(s);
}

const pkgPath = fs.existsSync(path.join(ROOT, 'package.json'))
  ? path.join(ROOT, 'package.json')
  : path.join(ROOT, '..', 'package.json');
const pkg = readJson(pkgPath);
const version = pkg.version || '1.1.28';
const OUT = path.join(ROOT, 'dist-webappwin', `Laureta Grau ${version}`);

const EXCLUDE = new Set([
  'node_modules', 'dist-webappwin', 'export', '.git',
  'server.js', 'editor.html', 'editor.css', 'editor.js',
  'IA-MCP.js', 'ia-bughunt.js', 'prompts.js', 'IAcontext.json', 'IAcontext.sub15',
  'start editor.bat', 'start game.bat', 'start editor.ps1', 'start game.ps1',
  'Compiller.bat', 'build-webappwin.js', 'package.json', 'package-lock.json', '.gitignore', 'README.md'
]);

function copyFiltered(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (EXCLUDE.has(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyFiltered(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
copyFiltered(ROOT, OUT);

// Garante game.sub15 na dist (se existir)
const gameSub = path.join(ROOT, 'game.sub15');
if (fs.existsSync(gameSub)) fs.copyFileSync(gameSub, path.join(OUT, 'game.sub15'));

// Ajusta config webappwin
const configPath = path.join(OUT, 'laureta.sub15');
if (fs.existsSync(configPath)) {
  try {
    const cfg = readJson(configPath);
    cfg.christmas = { available: false, default: 'off' };
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2));
  } catch {}
}

const ps1 = `# Laureta Grau ${version} - modo janela (Edge/Chrome --app) sem CORS
# Abre um servidor local simples (PowerShell HttpListener) e inicia o jogo em janela de app.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here

$port = 4180
$prefix = "http://localhost:$port/"
$root = (Resolve-Path $here).Path

function Get-ContentType([string]$path) {
  switch ([IO.Path]::GetExtension($path).ToLower()) {
    '.html' { 'text/html; charset=utf-8' }
    '.js'   { 'text/javascript; charset=utf-8' }
    '.mjs'  { 'text/javascript; charset=utf-8' }
    '.css'  { 'text/css; charset=utf-8' }
    '.json' { 'application/json; charset=utf-8' }
    '.sub15'{ 'application/json; charset=utf-8' }
    '.png'  { 'image/png' }
    '.jpg'  { 'image/jpeg' }
    '.jpeg' { 'image/jpeg' }
    '.svg'  { 'image/svg+xml' }
    '.webmanifest' { 'application/manifest+json; charset=utf-8' }
    '.mp3'  { 'audio/mpeg' }
    '.wav'  { 'audio/wav' }
    '.ogg'  { 'audio/ogg' }
    '.glb'  { 'model/gltf-binary' }
    '.gltf' { 'model/gltf+json' }
    default { 'application/octet-stream' }
  }
}

function Open-AppWindow([string]$target) {
  $edge = @(
    "$env:ProgramFiles(x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe"
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($edge) { Start-Process $edge "--app=$target --user-data-dir=\`"$env:TEMP\\laureta-grau-webapp\`""; return }
  $chrome = @(
    "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",
    "$env:ProgramFiles(x86)\\Google\\Chrome\\Application\\chrome.exe",
    "$env:LocalAppData\\Google\\Chrome\\Application\\chrome.exe"
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($chrome) { Start-Process $chrome "--app=$target --user-data-dir=\`"$env:TEMP\\laureta-grau-webapp\`""; return }
  Start-Process $target
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add($prefix)
try {
  $listener.Start()
} catch {
  Write-Host "Nao foi possivel iniciar servidor local em $prefix"
  Write-Host $_
  Read-Host "Pressione Enter para sair"
  exit 1
}

Write-Host "Laureta Grau ${version} rodando em $prefix"
Write-Host "Feche esta janela para encerrar o servidor."
Open-AppWindow ($prefix + 'index.html')

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $reqPath = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ([string]::IsNullOrWhiteSpace($reqPath)) { $reqPath = 'index.html' }
    $full = Join-Path $root $reqPath
    $full = [IO.Path]::GetFullPath($full)
    if (-not $full.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $full -PathType Leaf)) {
      $ctx.Response.StatusCode = 404
      $bytes = [Text.Encoding]::UTF8.GetBytes('Not found')
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      $ctx.Response.Close()
      continue
    }
    $bytes = [IO.File]::ReadAllBytes($full)
    $ctx.Response.ContentType = Get-ContentType $full
    $ctx.Response.ContentLength64 = $bytes.Length
    $ctx.Response.AddHeader('Cache-Control', 'no-store')
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.Close()
  }
} finally {
  if ($listener.IsListening) { $listener.Stop() }
  $listener.Close()
}
`;
fs.writeFileSync(path.join(OUT, 'Jogar (janela).ps1'), ps1, 'utf8');

const bat = `@echo off\r\ncd /d "%~dp0"\r\necho Iniciando Laureta Grau ${version} (modo janela, sem CORS)...\r\npowershell -ExecutionPolicy Bypass -File "%~dp0Jogar (janela).ps1"\r\n`;
fs.writeFileSync(path.join(OUT, 'Laureta Grau.bat'), bat);

const readme = `LAURETA GRAU ${version} (WEBAPPWIN)\r
\r
Como jogar (recomendado - sem CORS, modo janela):\r
1. Extraia esta pasta.\r
2. De dois cliques em "Laureta Grau.bat" (ou clique direito > Executar com PowerShell em "Jogar (janela).ps1").\r
\r
Isso abre o jogo em janela de app (Edge/Chrome) usando servidor local, evitando erro de CORS do file://.\r
\r
Obs: Não abra o index.html direto com duplo clique (file:// bloqueia módulos/fetch por CORS).\r
\r
Inclui game.sub15 (dados exportados pelo DEV Editor) quando presente.\r
`;
fs.writeFileSync(path.join(OUT, 'LEIA-ME.txt'), readme);

console.log('[compiler] Dist WEBAPPWIN criada em: ' + path.relative(ROOT, OUT));
console.log('[compiler] Arquivos de jogo copiados (editor/servidor ignorados).');
