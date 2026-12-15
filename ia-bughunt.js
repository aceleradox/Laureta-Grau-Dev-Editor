/**
 * ia-bughunt.js - bug hunt rápido para o DEV Editor / Laureta Grau.
 * Uso (Node): node ia-bughunt.js
 * Uso (Node import): const hunt = require('./ia-bughunt.js'); hunt.runAll();
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');

function readJson(file) {
  let raw = fs.readFileSync(file, 'utf8');
  if (raw && raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
  return JSON.parse(raw);
}

function exists(file) { return fs.existsSync(file); }

function checkFile(name, problems) {
  const p = path.join(DATA, name);
  if (!exists(p)) { problems.push({ level: 'error', where: name, msg: 'arquivo ausente em data/' }); return null; }
  try {
    const v = readJson(p);
    if (Array.isArray(v) && v.length === 0) problems.push({ level: 'warn', where: name, msg: 'coleção vazia (0 itens)' });
    return v;
  } catch (e) {
    problems.push({ level: 'error', where: name, msg: 'JSON inválido: ' + e.message });
    return null;
  }
}

function hasId(arr) {
  const seen = new Set();
  const issues = [];
  for (const it of arr || []) {
    const id = it && (it.id ?? it.name);
    if (id == null || id === '') issues.push('item sem id/name');
    else if (seen.has(String(id))) issues.push('id duplicado: ' + id);
    else seen.add(String(id));
  }
  return issues;
}

function runAll() {
  const problems = [];

  const required = ['cities.json','bikes.json','police.json','missions.json','player.json','buildings.json','stores.json'];
  const data = {};
  for (const f of required) data[f] = checkFile(f, problems);

  // game.sub15
  const subPath = path.join(ROOT, 'game.sub15');
  if (!exists(subPath)) problems.push({ level: 'warn', where: 'game.sub15', msg: 'game.sub15 não exportado (exporte no editor para preview/compiler)' });
  else {
    try {
      const sub = readJson(subPath);
      if (sub.format !== 'laureta-game-sub15') problems.push({ level: 'warn', where: 'game.sub15', msg: 'format inesperado: ' + sub.format });
      if (!sub.data) problems.push({ level: 'error', where: 'game.sub15', msg: 'sem campo data' });
      for (const k of ['cities','bikes','police','missions','player','buildings','stores']) {
        if (!sub.data || sub.data[k] == null) problems.push({ level: 'warn', where: 'game.sub15', msg: 'faltando coleção: ' + k });
      }
    } catch (e) { problems.push({ level: 'error', where: 'game.sub15', msg: 'JSON inválido: ' + e.message }); }
  }

  // IDs duplicados
  for (const name of ['cities.json','bikes.json','police.json','missions.json','buildings.json','stores.json']) {
    const v = data[name];
    if (Array.isArray(v)) for (const msg of hasId(v)) problems.push({ level: 'warn', where: name, msg });
  }

  // Checks específicos
  const bikes = data['bikes.json'];
  if (Array.isArray(bikes)) {
    bikes.forEach((b, i) => {
      if (!b.name) problems.push({ level: 'warn', where: 'bikes.json['+i+']', msg: 'moto sem name' });
      if (b.maxSpeed == null) problems.push({ level: 'warn', where: 'bikes.json['+i+']', msg: 'moto sem maxSpeed' });
    });
  }
  const police = data['police.json'];
  if (Array.isArray(police)) {
    police.forEach((p, i) => {
      if (!p.kind || !['car','bike'].includes(p.kind)) problems.push({ level: 'warn', where: 'police.json['+i+']', msg: 'kind inválido (use car|bike)' });
      if (p.minWanted == null) problems.push({ level: 'warn', where: 'police.json['+i+']', msg: 'minWanted ausente' });
    });
  }
  const missions = data['missions.json'];
  if (Array.isArray(missions)) {
    missions.forEach((m, i) => {
      if (m.id == null) problems.push({ level: 'warn', where: 'missions.json['+i+']', msg: 'missão sem id' });
      if (!m.name) problems.push({ level: 'warn', where: 'missions.json['+i+']', msg: 'missão sem name' });
      if (!m.kind) problems.push({ level: 'warn', where: 'missions.json['+i+']', msg: 'missão sem kind' });
    });
  }
  const cities = data['cities.json'];
  if (Array.isArray(cities)) {
    cities.forEach((c, i) => {
      if (!c.id) problems.push({ level: 'warn', where: 'cities.json['+i+']', msg: 'cidade sem id' });
      if (!c.name) problems.push({ level: 'warn', where: 'cities.json['+i+']', msg: 'cidade sem name' });
    });
  }

  // server/editor files
  for (const f of ['server.js','editor.html','editor.js','IA-MCP.js','prompts.js','IAcontext.json','IAcontext.sub15','start editor.bat','start game.bat','start editor.ps1','start game.ps1','README.md']) {
    if (!exists(path.join(ROOT, f))) problems.push({ level: 'warn', where: f, msg: 'arquivo ausente' });
  }

  const summary = {
    ok: problems.filter(p => p.level === 'error').length === 0,
    errors: problems.filter(p => p.level === 'error').length,
    warnings: problems.filter(p => p.level === 'warn').length,
    problems
  };
  return summary;
}

if (require.main === module) {
  const r = runAll();
  console.log(JSON.stringify(r, null, 2));
  if (!r.ok) process.exit(1);
}

module.exports = { runAll };
