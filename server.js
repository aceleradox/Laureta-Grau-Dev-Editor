const fs = require('fs');
const path = require('path');

function loadExpress() {
  try { return require('express'); } catch (e) {
    // Quando a dist é copiada sozinha, tenta usar node_modules do repo pai.
    const parent = path.join(__dirname, '..', 'node_modules');
    try { module.paths.push(parent); return require('express'); } catch {}
    console.error('Dependência "express" não encontrada.');
    console.error('Rode na raiz do repo: npm install');
    console.error('Ou rode o editor a partir da raiz: npm run editor');
    process.exit(1);
  }
}
const express = loadExpress();

const app = express();
const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const EXPORT_DIR = path.join(ROOT, 'export');

app.use(express.json({ limit: '5mb' }));

const FILES = {
  cities: 'cities.json',
  bikes: 'bikes.json',
  police: 'police.json',
  missions: 'missions.json',
  player: 'player.json',
  buildings: 'buildings.json',
  stores: 'stores.json'
};

function readPackageMeta() {
  const candidates = [
    path.join(ROOT, 'package.json'),
    path.join(ROOT, '..', 'package.json')
  ];
  for (const p of candidates) {
    try {
      if (!fs.existsSync(p)) continue;
      const pkg = readJsonFile(p);
      return { name: pkg.name || 'laureta-grau', version: pkg.version || '0.0.0', description: pkg.description || '' };
    } catch {}
  }
  return { name: 'laureta-grau', version: '1.1.28', description: '' };
}

function dataPath(name) {
  const file = FILES[name];
  if (!file) return null;
  return path.join(DATA, file);
}

function readJsonFile(p) {
  let raw = fs.readFileSync(p, 'utf8');
  if (raw && raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
  return JSON.parse(raw);
}

function readData(name) {
  const p = dataPath(name);
  if (!p) throw new Error('Coleção desconhecida: ' + name);
  if (!fs.existsSync(p)) return null;
  return readJsonFile(p);
}

function writeData(name, value) {
  const p = dataPath(name);
  if (!p) throw new Error('Coleção desconhecida: ' + name);
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(p, JSON.stringify(value, null, 2) + '\n', 'utf8');
  return value;
}

app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'Laureta Grau DEV Editor', version: '1.1.28' }));

app.get('/api/data/:name', (req, res) => {
  try {
    const value = readData(req.params.name);
    if (value == null) return res.status(404).json({ ok: false, error: 'Não encontrado' });
    res.json({ ok: true, name: req.params.name, value });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

app.put('/api/data/:name', (req, res) => {
  try {
    const value = req.body?.value ?? req.body;
    writeData(req.params.name, value);
    res.json({ ok: true, name: req.params.name });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

app.get('/api/data', (_req, res) => {
  const out = {};
  for (const name of Object.keys(FILES)) {
    try { out[name] = readData(name); } catch { out[name] = null; }
  }
  res.json({ ok: true, data: out });
});

// Exporta missions para o formato objectives/ do jogo (dentro do DEV-editor).
app.post('/api/export/missions', (req, res) => {
  try {
    const missions = Array.isArray(req.body?.value) ? req.body.value : readData('missions');
    if (!Array.isArray(missions)) throw new Error('missions inválidas');
    const outDir = path.join(ROOT, 'objectives');
    fs.mkdirSync(outDir, { recursive: true });
    const index = { version: 2, count: missions.length, game: 'Laureta Grau', objectives: missions };
    fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index, null, 2) + '\n', 'utf8');
    for (const m of missions) {
      if (!m || m.id == null) continue;
      fs.writeFileSync(path.join(outDir, `${m.id}.json`), JSON.stringify(m, null, 2) + '\n', 'utf8');
    }
    res.json({ ok: true, count: missions.length, outDir: 'DEV-editor/objectives' });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

// Exporta um arquivo único game.sub15 (baseado em package.json) para o compilador/dist.
function buildGameSub15() {
  const meta = readPackageMeta();
  const data = {};
  for (const name of Object.keys(FILES)) data[name] = readData(name);
  return {
    format: 'laureta-game-sub15',
    name: meta.name,
    version: meta.version,
    description: meta.description || 'Laureta Grau game data export',
    generatedAt: new Date().toISOString(),
    data
  };
}

app.get('/api/export/game-sub15', (_req, res) => {
  try {
    res.json({ ok: true, value: buildGameSub15() });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

app.post('/api/export/game-sub15', (req, res) => {
  try {
    let value;
    if (req.body && req.body.value && req.body.value.format) {
      value = req.body.value;
      // Se veio o payload completo do editor, também persiste as coleções em data/.
      if (value.data && typeof value.data === 'object') {
        for (const name of Object.keys(FILES)) {
          if (Object.prototype.hasOwnProperty.call(value.data, name) && value.data[name] != null) {
            writeData(name, value.data[name]);
          }
        }
      }
    } else {
      value = buildGameSub15();
    }
    const outPath = path.join(ROOT, 'game.sub15');
    fs.writeFileSync(outPath, JSON.stringify(value, null, 2) + '\n', 'utf8');
    // Também grava na raiz do repo (quando DEV-editor está dentro do repo) para o Compiller.bat/build reconhecer.
    const rootOut = path.join(ROOT, '..', 'game.sub15');
    let rootWritten = false;
    try {
      if (fs.existsSync(path.join(ROOT, '..', 'package.json'))) {
        fs.writeFileSync(rootOut, JSON.stringify(value, null, 2) + '\n', 'utf8');
        rootWritten = true;
      }
    } catch {}
    res.json({ ok: true, file: 'DEV-editor/game.sub15', rootFile: rootWritten ? 'game.sub15' : null, version: value.version || null, savedData: !!(value.data) });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

// Exporta um pacote JS/JSON pronto para copiar para src/game.
app.post('/api/export/bundle', (req, res) => {
  try {
    fs.mkdirSync(EXPORT_DIR, { recursive: true });
    const names = Object.keys(FILES);
    const bundle = {};
    for (const n of names) bundle[n] = readData(n);

    // cities.js
    const cities = bundle.cities || [];
    const citiesJs = `// Gerado pelo DEV-editor. Baseado em src/game/cities.js\nexport const CITIES = ${JSON.stringify(cities, null, 2)};\n\nexport function getCity(id) {\n  return CITIES.find(c => c.id === id) || CITIES[0];\n}\n`;
    fs.writeFileSync(path.join(EXPORT_DIR, 'cities.export.js'), citiesJs, 'utf8');

    // bikes snippet for constants.js
    const bikes = (bundle.bikes || []).map(b => ({
      ...b,
      color: typeof b.color === 'string' ? parseInt(b.color.replace('#',''), 16) : b.color
    }));
    const bikesJs = `// Gerado pelo DEV-editor. Cole em src/game/constants.js (BIKE_DATA)\nexport const BIKE_DATA = ${JSON.stringify(bikes, null, 2).replace(/"color":\s*(\d+)/g, (_,n)=>`"color": 0x${Number(n).toString(16).padStart(6,'0')}`)};\n`;
    // Fix color formatting to hex literal style in a simple way
    const bikesJs2 = `// Gerado pelo DEV-editor. Cole em src/game/constants.js (BIKE_DATA)\nexport const BIKE_DATA = ${JSON.stringify((bundle.bikes||[]), null, 2)};\n// Observação: converta color "#rrggbb" para 0xrrggbb no constants.js.\n`;
    fs.writeFileSync(path.join(EXPORT_DIR, 'bikes.export.js'), bikesJs2, 'utf8');

    // police snippet
    const policeJs = `// Gerado pelo DEV-editor. Cole em src/game/police.js (POLICE_TYPES)\nexport const POLICE_TYPES = ${JSON.stringify(bundle.police || [], null, 2)};\n// Observação: converta cores "#rrggbb" para 0xrrggbb no police.js.\n`;
    fs.writeFileSync(path.join(EXPORT_DIR, 'police.export.js'), policeJs, 'utf8');

    // player config
    fs.writeFileSync(path.join(EXPORT_DIR, 'player.export.json'), JSON.stringify(bundle.player || {}, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(EXPORT_DIR, 'buildings.export.json'), JSON.stringify(bundle.buildings || [], null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(EXPORT_DIR, 'stores.export.json'), JSON.stringify(bundle.stores || [], null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(EXPORT_DIR, 'bundle.json'), JSON.stringify(bundle, null, 2) + '\n', 'utf8');

    res.json({ ok: true, outDir: 'DEV-editor/export', files: fs.readdirSync(EXPORT_DIR) });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

// Static files (game + editor)
app.use(express.static(ROOT));

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ ok: false, error: 'Not found' });
  // default: editor
  res.sendFile(path.join(ROOT, 'editor.html'));
});

const PORT = Number(process.env.PORT || 4173);
const server = app.listen(PORT, () => {
  console.log(`Laureta Grau DEV Editor rodando em http://localhost:${PORT}/editor.html`);
  console.log(`Jogo (preview): http://localhost:${PORT}/index.html`);
});
server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`Porta ${PORT} já está em uso.`);
    console.error(`Se o servidor já estiver rodando, abra: http://localhost:${PORT}/editor.html`);
    console.error(`Ou feche o outro processo e tente de novo.`);
    process.exit(1);
  }
  console.error(err);
  process.exit(1);
});
