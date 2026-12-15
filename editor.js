(() => {
  const state = {
    data: { cities: [], bikes: [], police: [], missions: [], player: {}, buildings: [], stores: [] },
    sel: { cities: 0, bikes: 0, police: 0, missions: 0, buildings: 0, stores: 0 },
    tab: 'cities'
  };

  const $ = (id) => document.getElementById(id);
  const status = (msg, err) => {
    const el = $('status');
    el.textContent = msg;
    el.style.color = err ? '#ff8b8b' : '#cfe3ff';
  };

  async function api(path, opts = {}) {
    let res;
    try {
      res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
    } catch (e) {
      throw new Error('Sem conexão com o servidor local. Rode "start editor.bat" / "start editor.ps1" (Node) e abra pelo http://localhost:4173/editor.html');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) throw new Error(data.error || ('HTTP ' + res.status));
    return data;
  }

  function downloadJson(filename, value) {
    const blob = new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }

  function buildGameSub15Local() {
    return {
      format: 'laureta-game-sub15',
      name: 'grau-e-fuga',
      version: '1.1.28',
      generatedAt: new Date().toISOString(),
      data: clone(state.data)
    };
  }

  function uid(prefix) { return prefix + '-' + Math.random().toString(36).slice(2, 8); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function num(v, d = 0) { const n = Number(v); return Number.isFinite(n) ? n : d; }
  function bool(v) { return v === true || v === 'true' || v === '1' || v === 1 || v === 'on'; }
  function colorInput(v) { return /^#([0-9a-f]{6})$/i.test(v || '') ? v : '#888888'; }

  function setTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.nav').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + tab));
  }

  async function loadAll() {
    status('Carregando dados...');
    const res = await api('/api/data');
    state.data = Object.assign(state.data, res.data || {});
    for (const k of ['cities','bikes','police','missions','buildings','stores']) if (!Array.isArray(state.data[k])) state.data[k] = [];
    if (!state.data.player || typeof state.data.player !== 'object') state.data.player = {};
    renderAll();
    status('Dados carregados.');
  }

  async function saveCollection(name) {
    await api('/api/data/' + name, { method: 'PUT', body: JSON.stringify({ value: state.data[name] }) });
  }

  async function saveAll() {
    status('Salvando...');
    for (const name of ['cities','bikes','police','missions','player','buildings','stores']) await saveCollection(name);
    status('Tudo salvo em DEV-editor/data/.');
  }

  function listEl(name) { return $(name + 'List'); }
  function editorEl(name) {
    const map = { cities: 'cityEditor', buildings: 'buildingEditor', missions: 'missionEditor', bikes: 'bikeEditor', police: 'policeEditor', stores: 'storeEditor', player: 'playerEditor' };
    return $(map[name] || (name + 'Editor'));
  }

  function renderList(name, items, labelFn, metaFn) {
    const el = listEl(name);
    if (!el) return;
    el.innerHTML = '';
    if (!items.length) { el.innerHTML = '<div class="empty">Nenhum item. Clique em “+ Novo”.</div>'; return; }
    items.forEach((item, i) => {
      const div = document.createElement('div');
      div.className = 'list-item' + (state.sel[name] === i ? ' active' : '');
      div.innerHTML = `<div class="title">${esc(labelFn(item, i))}</div><div class="meta">${esc(metaFn(item, i))}</div>`;
      div.onclick = () => { state.sel[name] = i; renderAll(); };
      el.appendChild(div);
    });
  }

  function field(label, name, value, type = 'text', extra = '') {
    const val = value ?? '';
    if (type === 'textarea') {
      return `<div class="field full"><label>${esc(label)}</label><textarea name="${esc(name)}" ${extra}>${esc(typeof val === 'string' ? val : JSON.stringify(val, null, 2))}</textarea></div>`;
    }
    if (type === 'select') {
      return `<div class="field"><label>${esc(label)}</label><select name="${esc(name)}">${extra}</select></div>`;
    }
    if (type === 'checkbox') {
      return `<div class="field"><label>${esc(label)}</label><select name="${esc(name)}"><option value="true" ${val ? 'selected':''}>true</option><option value="false" ${!val ? 'selected':''}>false</option></select></div>`;
    }
    return `<div class="field"><label>${esc(label)}</label><input type="${esc(type)}" name="${esc(name)}" value="${esc(val)}" ${extra} /></div>`;
  }

  function options(arr, cur) { return arr.map(v => `<option value="${esc(v)}" ${String(cur)===String(v)?'selected':''}>${esc(v)}</option>`).join(''); }

  function bindForm(container, onChange) {
    container.querySelectorAll('input,select,textarea').forEach(el => {
      el.addEventListener('change', () => onChange(el.name, el.type === 'checkbox' ? el.checked : el.value));
      if (el.tagName !== 'SELECT') el.addEventListener('input', () => onChange(el.name, el.value));
    });
  }

  function actionBar(name, idx, extra = '') {
    return `<div class="row">
      <button class="btn small" data-act="save" data-name="${name}">Salvar ${name}</button>
      <button class="btn small ghost" data-act="dup" data-name="${name}" data-idx="${idx}">Duplicar</button>
      <button class="btn small danger" data-act="del" data-name="${name}" data-idx="${idx}">Remover</button>
      ${extra}
    </div>`;
  }

  function wireActions(container) {
    container.querySelectorAll('[data-act]').forEach(btn => {
      btn.onclick = async () => {
        const act = btn.dataset.act, name = btn.dataset.name, idx = Number(btn.dataset.idx);
        try {
          if (act === 'save') { await saveCollection(name); status(name + ' salvo.'); }
          if (act === 'dup') { const arr = state.data[name]; arr.splice(idx + 1, 0, clone(arr[idx])); state.sel[name] = idx + 1; renderAll(); status('Item duplicado.'); }
          if (act === 'del') { const arr = state.data[name]; arr.splice(idx, 1); state.sel[name] = Math.max(0, idx - 1); renderAll(); status('Item removido (salve para persistir).'); }
          if (act === 'export-missions') { await api('/api/export/missions', { method:'POST', body: JSON.stringify({ value: state.data.missions }) }); status('Missões exportadas para DEV-editor/objectives/.'); }
        } catch (e) { status(e.message, true); }
      };
    });
  }

  // ---- CITIES ----
  function defaultCity() {
    return { id: uid('city'), name: 'Nova Cidade', seed: Math.floor(Math.random()*200)+1, grid: 36, tile: 20, roadEvery: 4,
      buildingDensity: 0.5, treeDensity: 0.4, rampDensity: 1.0, cameraDensity: 0.2,
      sky: '#87CEEB', fog: '#87CEEB', accent: '#4caf50', groundColor: '#4f7a43', roadColor: '#2e3238',
      feature: 'park', cerrado: true, river: false, downtown: 0.4, vegetation: 1.0, establishments: 12,
      specialty: ['Mercado'], job: { id: uid('job'), name: 'Novo Emprego', place: 'Local', kind: 'serve', target: 3, pay: 300, desc: 'Descrição do emprego.' },
      story: { title: 'Nova História', intro: 'Intro.', stages: ['1/3: ...','2/3: ...','3/3: ...'] }
    };
  }
  function renderCities() {
    const items = state.data.cities;
    renderList('cities', items, c => c.name || c.id, c => `${c.id} • grid ${c.grid} • ${c.feature || ''}`);
    const c = items[state.sel.cities]; const el = editorEl('cities'); if(!el) return;
    if (!c) { el.innerHTML = '<div class="empty">Selecione uma cidade.</div>'; return; }
    el.innerHTML = `<div class="grid">
      ${field('ID','id',c.id)} ${field('Nome','name',c.name)}
      ${field('Seed','seed',c.seed,'number')} ${field('Grid','grid',c.grid,'number')}
      ${field('Tile','tile',c.tile,'number')} ${field('Road Every','roadEvery',c.roadEvery,'number')}
      ${field('Building Density','buildingDensity',c.buildingDensity,'number','step="0.01"')} ${field('Tree Density','treeDensity',c.treeDensity,'number','step="0.01"')}
      ${field('Ramp Density','rampDensity',c.rampDensity,'number','step="0.01"')} ${field('Camera Density','cameraDensity',c.cameraDensity,'number','step="0.01"')}
      ${field('Sky (hex)','sky',toHex(c.sky),'text')} ${field('Fog (hex)','fog',toHex(c.fog),'text')}
      ${field('Accent (hex)','accent',toHex(c.accent),'text')} ${field('Ground (hex)','groundColor',toHex(c.groundColor),'text')}
      ${field('Road (hex)','roadColor',toHex(c.roadColor),'text')} ${field('Feature','feature',c.feature)}
      ${field('Cerrado','cerrado',c.cerrado,'checkbox')} ${field('River','river',c.river,'checkbox')}
      ${field('Downtown','downtown',c.downtown,'number','step="0.01"')} ${field('Vegetation','vegetation',c.vegetation,'number','step="0.01"')}
      ${field('Establishments','establishments',c.establishments,'number')} ${field('Locked','locked',!!c.locked,'checkbox')}
      ${field('Unlock Level','unlockLevel',c.unlockLevel ?? 0,'number')} ${field('National Capital','nationalCapital',!!c.nationalCapital,'checkbox')}
      ${field('Specialty (JSON array)','specialty',c.specialty||[],'textarea')}
      ${field('Job (JSON)','job',c.job||{},'textarea')}
      ${field('Story (JSON)','story',c.story||{},'textarea')}
    </div>${actionBar('cities', state.sel.cities)}`;
    bindForm(el, (k,v) => {
      if (['seed','grid','tile','roadEvery','establishments','unlockLevel'].includes(k)) c[k]=Math.round(num(v,c[k]||0));
      else if (['buildingDensity','treeDensity','rampDensity','cameraDensity','downtown','vegetation'].includes(k)) c[k]=num(v,c[k]||0);
      else if (['cerrado','river','locked','nationalCapital'].includes(k)) c[k]=bool(v);
      else if (['specialty','job','story'].includes(k)) { try { c[k]=JSON.parse(v); } catch {} }
      else if (['sky','fog','accent','groundColor','roadColor'].includes(k)) c[k]=parseHex(v,c[k]);
      else c[k]=v;
      renderList('cities', items, x=>x.name||x.id, x=>`${x.id} • grid ${x.grid} • ${x.feature||''}`);
    });
    wireActions(el);
  }

  function toHex(v){ if (typeof v==='string' && v.startsWith('#')) return v; if (typeof v==='number') return '#'+v.toString(16).padStart(6,'0'); return v||'#888888'; }
  function parseHex(v, old){ if (typeof v!=='string') return old; const s=v.trim(); if (/^#?[0-9a-f]{6}$/i.test(s)) return '#'+s.replace('#','').toLowerCase(); const n=Number(s); if(Number.isFinite(n)) return n; return old; }

  // ---- BUILDINGS ----
  function defaultBuilding() { return { id: uid('bld'), name:'Novo Prédio', type:'building', x:0, z:0, w:12, d:10, h:16, color:'#607d8b', roofColor:'#455a64', wantedLevel:0 }; }
  function renderBuildings() {
    const items = state.data.buildings;
    renderList('buildings', items, b=>b.name||b.id, b=>`${b.type} • x:${b.x} z:${b.z} • wanted ${b.wantedLevel||0}`);
    const b = items[state.sel.buildings]; const el = editorEl('buildings'); if(!el) return;
    if (!b) { el.innerHTML='<div class="empty">Selecione um prédio.</div>'; return; }
    el.innerHTML = `<div class="grid">
      ${field('ID','id',b.id)} ${field('Nome','name',b.name)}
      ${field('Tipo','type',b.type,'select',options(['building','tower','warehouse','store','police','house','landmark'], b.type||'building'))}
      ${field('X','x',b.x,'number','step="1"')} ${field('Z','z',b.z,'number','step="1"')}
      ${field('Largura (w)','w',b.w,'number','step="1"')} ${field('Profundidade (d)','d',b.d,'number','step="1"')}
      ${field('Altura (h)','h',b.h,'number','step="1"')} ${field('Nível de procurado (área)','wantedLevel',b.wantedLevel ?? 0,'number','step="1"')}
      ${field('Cor','color',colorInput(b.color),'color')} ${field('Cor do telhado','roofColor',colorInput(b.roofColor),'color')}
    </div>${actionBar('buildings', state.sel.buildings)}`;
    bindForm(el, (k,v) => {
      if (['x','z','w','d','h','wantedLevel'].includes(k)) b[k]=num(v,b[k]||0);
      else b[k]=v;
      renderList('buildings', items, x=>x.name||x.id, x=>`${x.type} • x:${x.x} z:${x.z} • wanted ${x.wantedLevel||0}`);
    });
    wireActions(el);
  }

  // ---- MISSIONS ----
  function defaultMission() {
    const nextId = Math.max(0, ...state.data.missions.map(m=>Number(m.id)||0)) + 1;
    return { id: nextId, name:'Nova Missão', type:'Custom', kind:'distance', mode:'normal', desc:'Descreva o objetivo.', hint:'Dica para o jogador.', target:500, timeLimit:120, reward:250, wanted:0 };
  }
  function renderMissions() {
    const items = state.data.missions;
    renderList('missions', items, m=>`${m.id}. ${m.name||'Missão'}`, m=>`${m.kind||''} • ${m.mode||''} • recompensa ${m.reward||0}`);
    const m = items[state.sel.missions]; const el = editorEl('missions'); if(!el) return;
    if (!m) { el.innerHTML='<div class="empty">Selecione uma missão.</div>'; return; }
    const kindOpts = ['speed','distance','wheelie','drift','air','jump','wanted','survive','nearmiss','wrongWay','scares','bait','story','turbo','combo','escape','assalto','cityEscape','legend','checkpoints','clean','wheelieDistance','longAir','levelup','job'];
    const modeOpts = ['normal','parkour-moto','parkour-pe','garupa','corrida','assalto','fuga-cidade','entrega','fuga-impossivel','maniac','satanic','copbait','historia','levelup','career'];
    el.innerHTML = `<div class="grid">
      ${field('ID','id',m.id,'number')} ${field('Nome','name',m.name)}
      ${field('Tipo (label)','type',m.type)} ${field('Kind (objetivo)','kind',m.kind,'select',options(kindOpts,m.kind||'distance'))}
      ${field('Modo','mode',m.mode,'select',options(modeOpts,m.mode||'normal'))} ${field('Recompensa','reward',m.reward ?? 0,'number')}
      ${field('Wanted','wanted',m.wanted ?? 0,'number')} ${field('Tempo limite (s)','timeLimit',m.timeLimit ?? 120,'number')}
      ${field('Target','target',m.target ?? '', 'number')} ${field('Checkpoints','checkpoints',m.checkpoints ?? '', 'number')}
      ${field('Hold (s)','hold',m.hold ?? '', 'number')} ${field('Turbo Target','turboTarget',m.turboTarget ?? '', 'number')}
      ${field('Wheelie Target','wheelieTarget',m.wheelieTarget ?? '', 'number')} ${field('Drift Target','driftTarget',m.driftTarget ?? '', 'number')}
      ${field('Min Speed','minSpeed',m.minSpeed ?? '', 'number')} ${field('Foot (a pé)','foot',!!m.foot,'checkbox')}
      ${field('Descrição','desc',m.desc,'textarea')} ${field('Dica','hint',m.hint,'textarea')}
    </div>${actionBar('missions', state.sel.missions, `<button class="btn small ghost" data-act="export-missions" data-name="missions">Exportar objectives/</button>`) }
    <p class="muted">Dica: duplique uma missão existente para criar variações rápido. Campos vazios são removidos ao salvar.</p>`;
    bindForm(el, (k,v) => {
      if (['id','reward','wanted','timeLimit','target','checkpoints','hold','turboTarget','wheelieTarget','driftTarget','minSpeed'].includes(k)) {
        if (v === '' || v === null) delete m[k]; else m[k]=num(v,0);
      } else if (k==='foot') m[k]=bool(v);
      else m[k]=v;
      renderList('missions', items, x=>`${x.id}. ${x.name||'Missão'}`, x=>`${x.kind||''} • ${x.mode||''} • recompensa ${x.reward||0}`);
    });
    wireActions(el);
  }

  // ---- BIKES ----
  function defaultBike() { return { id: uid('bike'), name:'Nova Moto', unlocked:false, cost:1000, maxSpeed:200, accel:40, brake:35, turn:1.8, color:'#ff6600', style:0, tag:'Custom' }; }
  function renderBikes() {
    const items = state.data.bikes;
    renderList('bikes', items, b=>b.name||b.id, b=>`${b.tag||''} • ${b.maxSpeed} km/h • $${b.cost}`);
    const b = items[state.sel.bikes]; const el = editorEl('bikes'); if(!el) return;
    if (!b) { el.innerHTML='<div class="empty">Selecione uma moto.</div>'; return; }
    el.innerHTML = `<div class="grid">
      ${field('ID','id',b.id)} ${field('Nome','name',b.name)}
      ${field('Tag','tag',b.tag||'Custom')} ${field('Estilo (0-7)','style',b.style ?? 0,'number')}
      ${field('Desbloqueada','unlocked',!!b.unlocked,'checkbox')} ${field('Custo (bounty)','cost',b.cost ?? 0,'number')}
      ${field('Vel. Máx (km/h)','maxSpeed',b.maxSpeed ?? 100,'number')} ${field('Aceleração','accel',b.accel ?? 30,'number')}
      ${field('Freio','brake',b.brake ?? 30,'number')} ${field('Curva (turn)','turn',b.turn ?? 1.8,'number','step="0.01"')}
      ${field('Cor','color',colorInput(b.color),'color')}
    </div>${actionBar('bikes', state.sel.bikes)}
    <p class="muted">Base: <code>src/game/constants.js</code> (BIKE_DATA). Exporte o bundle para gerar snippet.</p>`;
    bindForm(el,(k,v)=>{
      if (['cost','maxSpeed','accel','brake','style'].includes(k)) b[k]=Math.round(num(v,b[k]||0));
      else if (k==='turn') b[k]=num(v,b[k]||1.8);
      else if (k==='unlocked') b[k]=bool(v);
      else b[k]=v;
      renderList('bikes', items, x=>x.name||x.id, x=>`${x.tag||''} • ${x.maxSpeed} km/h • $${x.cost}`);
    });
    wireActions(el);
  }

  // ---- POLICE ----
  function defaultPolice() { return { id: uid('police'), name:'Nova Viatura', kind:'car', minWanted:1, color:'#263238', top:'#eceff1', maxKmh:180, accel:22, brake:24, hp:2, siren:'#ff0000' }; }
  function renderPolice() {
    const items = state.data.police;
    renderList('police', items, p=>p.name||p.id, p=>`${p.kind} • minWanted ${p.minWanted||1} • ${p.maxKmh} km/h`);
    const p = items[state.sel.police]; const el = editorEl('police'); if(!el) return;
    if (!p) { el.innerHTML='<div class="empty">Selecione uma viatura.</div>'; return; }
    el.innerHTML = `<div class="grid">
      ${field('ID','id',p.id)} ${field('Nome','name',p.name)}
      ${field('Tipo','kind',p.kind,'select',options(['car','bike'],p.kind||'car'))} ${field('Min Wanted','minWanted',p.minWanted ?? 1,'number')}
      ${field('Vel. Máx (km/h)','maxKmh',p.maxKmh ?? 160,'number')} ${field('Aceleração','accel',p.accel ?? 20,'number')}
      ${field('Freio','brake',p.brake ?? 24,'number')} ${field('HP','hp',p.hp ?? 1,'number')}
      ${field('Cor corpo','color',colorInput(p.color),'color')} ${field('Cor topo','top',colorInput(p.top),'color')}
      ${field('Cor sirene','siren',colorInput(p.siren),'color')}
    </div>${actionBar('police', state.sel.police)}
    <p class="muted">Base: <code>src/game/police.js</code> (POLICE_TYPES). "bike" = moto policial (sem desembarque).</p>`;
    bindForm(el,(k,v)=>{
      if (['minWanted','maxKmh','accel','brake','hp'].includes(k)) p[k]=Math.round(num(v,p[k]||0));
      else p[k]=v;
      renderList('police', items, x=>x.name||x.id, x=>`${x.kind} • minWanted ${x.minWanted||1} • ${x.maxKmh} km/h`);
    });
    wireActions(el);
  }

  // ---- PLAYER ----
  function defaultPlayer() {
    return { name:'Piloto Laureta', skin:'#d8a47f', shirt:'#222222', pants:'#2b3b55', shoe:'#111111', helmet:'#ffffff', hair:'#27140c', glove:'#242424', visor:'#222222',
      passenger:{ name:'Garupa', skin:'#f0b58e', dress:'#e91e63', hair:'#3e2723', shoe:'#212121' } };
  }
  function renderPlayer() {
    const p = state.data.player || (state.data.player = defaultPlayer());
    p.passenger = p.passenger || defaultPlayer().passenger;
    const el = editorEl('player');
    el.innerHTML = `<div class="grid">
      ${field('Nome','name',p.name)}
      ${field('Pele (skin)','skin',colorInput(p.skin),'color')}
      ${field('Camisa / Jaqueta','shirt',colorInput(p.shirt),'color')}
      ${field('Calça','pants',colorInput(p.pants),'color')}
      ${field('Sapato','shoe',colorInput(p.shoe),'color')}
      ${field('Capacete','helmet',colorInput(p.helmet),'color')}
      ${field('Cabelo','hair',colorInput(p.hair),'color')}
      ${field('Luva','glove',colorInput(p.glove),'color')}
      ${field('Visor','visor',colorInput(p.visor),'color')}
    </div>
    <hr class="sep" />
    <h3 style="margin:0 0 10px">Garupa</h3>
    <div class="grid">
      ${field('Nome garupa','passenger.name',p.passenger.name)}
      ${field('Pele garupa','passenger.skin',colorInput(p.passenger.skin),'color')}
      ${field('Roupa/vestido','passenger.dress',colorInput(p.passenger.dress),'color')}
      ${field('Cabelo garupa','passenger.hair',colorInput(p.passenger.hair),'color')}
      ${field('Sapato garupa','passenger.shoe',colorInput(p.passenger.shoe),'color')}
    </div>
    <div class="row">
      <button class="btn small" id="savePlayer">Salvar personagem</button>
      <span class="muted">Base: <code>src/game/player.js</code>. O export gera JSON para aplicar as cores no código.</span>
    </div>`;
    bindForm(el,(k,v)=>{
      if (k.startsWith('passenger.')) { const pk=k.split('.')[1]; p.passenger[pk]=v; }
      else p[k]=v;
    });
    $('savePlayer').onclick = async () => { try { await saveCollection('player'); status('Personagem salvo.'); } catch(e){ status(e.message,true);} };
  }

  // ---- STORES ----
  function defaultStore() { return { id: uid('store'), name:'Nova Loja', type:'Loja', color:'#455a64', accent:'#ffd54f', work:true, drink:false, specialty:false }; }
  function renderStores() {
    const items = state.data.stores;
    renderList('stores', items, s=>s.name||s.id, s=>`${s.type||''} • work:${!!s.work} drink:${!!s.drink}`);
    const s = items[state.sel.stores]; const el = editorEl('stores'); if (!el) return;
    if (!s) { el.innerHTML='<div class="empty">Selecione uma loja.</div>'; return; }
    el.innerHTML = `<div class="grid">
      ${field('ID','id',s.id)} ${field('Nome','name',s.name)}
      ${field('Tipo','type',s.type)} ${field('Especial da cidade','specialty',!!s.specialty,'checkbox')}
      ${field('Trabalho (work)','work',!!s.work,'checkbox')} ${field('Bebida (drink)','drink',!!s.drink,'checkbox')}
      ${field('Cor','color',colorInput(s.color),'color')} ${field('Cor destaque','accent',colorInput(s.accent),'color')}
    </div>${actionBar('stores', state.sel.stores)}`;
    bindForm(el,(k,v)=>{
      if (['work','drink','specialty'].includes(k)) s[k]=bool(v); else s[k]=v;
      renderList('stores', items, x=>x.name||x.id, x=>`${x.type||''} • work:${!!x.work} drink:${!!x.drink}`);
    });
    wireActions(el);
  }

  function renderAll() {
    renderCities(); renderBuildings(); renderMissions(); renderBikes(); renderPolice(); renderPlayer(); renderStores();
  }

  // Nav / buttons
  document.querySelectorAll('.nav').forEach(btn => btn.onclick = () => setTab(btn.dataset.tab));
  $('btnReload').onclick = () => loadAll().catch(e => status(e.message, true));
  $('btnSaveAll').onclick = () => saveAll().catch(e => status(e.message, true));
  $('btnExportMissions').onclick = () => api('/api/export/missions', { method:'POST', body: JSON.stringify({ value: state.data.missions }) }).then(r=>status(`Missões exportadas (${r.count}).`)).catch(e=>status(e.message,true));
  $('btnExportBundle').onclick = () => api('/api/export/bundle', { method:'POST', body:'{}' }).then(r=>status(`Bundle exportado em ${r.outDir}.`)).catch(e=>status(e.message,true));
  $('btnExportSub15').onclick = async () => {
    try {
      const r = await api('/api/export/game-sub15', { method:'POST', body: JSON.stringify({ value: buildGameSub15Local() }) });
      status(`game.sub15 exportado (${r.file}${r.rootFile ? ' + ' + r.rootFile : ''}). O Compiller.bat vai incluir esse arquivo na build.`);
    } catch (e) {
      // fallback: baixa localmente
      downloadJson('game.sub15', buildGameSub15Local());
      status('Servidor indisponível: baixei game.sub15 localmente. Coloque o arquivo na pasta DEV-editor (ou na raiz do repo) para o Compiller.bat reconhecer.', true);
    }
  };

  const playLink = document.querySelector('a.play');
  if (playLink) playLink.addEventListener('click', (e) => {
    if (location.protocol === 'file:') {
      e.preventDefault();
      status('Preview precisa do servidor local. Rode start editor.bat / start editor.ps1 e abra pelo http://localhost:4173/editor.html', true);
    }
  });

  $('addCity').onclick = () => { state.data.cities.push(defaultCity()); state.sel.cities = state.data.cities.length-1; renderAll(); };
  $('addBuilding').onclick = () => { state.data.buildings.push(defaultBuilding()); state.sel.buildings = state.data.buildings.length-1; renderAll(); };
  $('addMission').onclick = () => { state.data.missions.push(defaultMission()); state.sel.missions = state.data.missions.length-1; renderAll(); };
  $('addBike').onclick = () => { state.data.bikes.push(defaultBike()); state.sel.bikes = state.data.bikes.length-1; renderAll(); };
  $('addPolice').onclick = () => { state.data.police.push(defaultPolice()); state.sel.police = state.data.police.length-1; renderAll(); };
  $('addStore').onclick = () => { state.data.stores.push(defaultStore()); state.sel.stores = state.data.stores.length-1; renderAll(); };
  $('resetPlayer').onclick = () => { state.data.player = defaultPlayer(); renderAll(); status('Personagem resetado (salve para persistir).'); };

  loadAll().catch(e => {
    status('Erro ao carregar API: ' + e.message + ' (rode node server.js)', true);
    // Render local defaults so UI still opens
    renderAll();
  });
})();
