// cardapio.js — cardápio do NPC vendedor (bebidas e comidas).
// Abre com a tecla G ao chegar perto do vendedor de uma adega,
// distribuidora, lanchonete, jantinha, bar ou restaurante.
// O módulo só desenha a interface; compras são repassadas ao onBuy do main.js.

const ITENS = [
  { id: 'refrigerante', nome: 'Refrigerante gelado', preco: 15, categoria: 'Bebidas', icone: '🥤', desc: 'Lata 350ml' },
  { id: 'cerveja', nome: 'Cerveja gelada', preco: 25, categoria: 'Bebidas', icone: '🍺', desc: 'Long neck' },
  { id: 'suco', nome: 'Suco natural', preco: 20, categoria: 'Bebidas', icone: '🍊', desc: 'Copo 300ml' },
  { id: 'energetico', nome: 'Energético', preco: 35, categoria: 'Bebidas', icone: '⚡', desc: 'Lata 250ml' },
  { id: 'pastel', nome: 'Pastel de carne', preco: 30, categoria: 'Comidas', icone: '🥟', desc: 'Feito na hora' },
  { id: 'salgado', nome: 'Salgado da casa', preco: 25, categoria: 'Comidas', icone: '🥪', desc: 'Pão, queijo e presunto' },
  { id: 'jantinha', nome: 'Jantinha caseira', preco: 55, categoria: 'Comidas', icone: '🍲', desc: 'Prato do dia' }
];

let overlay = null;
let store = null;
let ctx = {};
let opened = false;
let keyHandlerInstalled = false;

function ensureOverlay() {
  if (overlay) return overlay;
  overlay = document.createElement('div');
  overlay.id = 'cardapio-overlay';
  overlay.className = 'hidden';
  overlay.innerHTML = `
    <div class="cardapio-panel" role="dialog" aria-label="Cardápio">
      <div class="cardapio-top">
        <div>
          <div class="cardapio-kicker">Vendedor</div>
          <h2 id="cardapio-title">Cardápio</h2>
          <div id="cardapio-subtitle" class="cardapio-subtitle"></div>
        </div>
        <button id="cardapio-close" class="cardapio-close" type="button" aria-label="Fechar">✕</button>
      </div>
      <div id="cardapio-status" class="cardapio-status"></div>
      <div id="cardapio-itens" class="cardapio-itens"></div>
      <div class="cardapio-footer">
        <span>Bounty: <b id="cardapio-bounty">0</b></span>
        <span>G/Esc: fechar</span>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeCardapio();
  });
  const btn = overlay.querySelector('#cardapio-close');
  if (btn) btn.addEventListener('click', () => closeCardapio());
  return overlay;
}

function installKeyHandler() {
  if (keyHandlerInstalled || typeof window === 'undefined') return;
  keyHandlerInstalled = true;
  window.addEventListener('keydown', (e) => {
    if (!opened) return;
    if (e.code !== 'Escape' && e.code !== 'KeyG' && e.code !== 'KeyE') return;
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
    closeCardapio();
  }, true);
}

function status(text, kind = '') {
  const el = overlay?.querySelector('#cardapio-status');
  if (!el) return;
  el.textContent = text || '';
  el.className = `cardapio-status${kind ? ` ${kind}` : ''}`;
}

function render() {
  if (!overlay || !opened) return;
  const list = overlay.querySelector('#cardapio-itens');
  const bountyEl = overlay.querySelector('#cardapio-bounty');
  if (!list) return;
  list.innerHTML = '';
  let group = null;
  let groupBox = null;
  for (const item of ITENS) {
    if (item.categoria !== group) {
      group = item.categoria;
      const section = document.createElement('div');
      section.className = 'cardapio-grupo';
      const heading = document.createElement('h3');
      heading.textContent = group;
      const row = document.createElement('div');
      row.className = 'cardapio-row';
      section.appendChild(heading);
      section.appendChild(row);
      list.appendChild(section);
      groupBox = row;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cardapio-item';
    btn.innerHTML = `
      <span class="cardapio-icone">${item.icone}</span>
      <span class="cardapio-nome"><b>${item.nome}</b><small>${item.desc}</small></span>
      <span class="cardapio-preco">$${item.preco}</span>
    `;
    btn.addEventListener('click', () => buy(item));
    groupBox?.appendChild(btn);
  }
  if (bountyEl) bountyEl.textContent = String(typeof ctx.getBounty === 'function' ? ctx.getBounty() : 0);
}

function buy(item) {
  if (!opened || !item) return;
  const bounty = typeof ctx.getBounty === 'function' ? ctx.getBounty() : 0;
  if (bounty < item.preco) {
    status(`Bounty insuficiente: faltam $${item.preco - bounty}.`, 'erro');
    return;
  }
  const result = typeof ctx.onBuy === 'function' ? ctx.onBuy(item, store) : true;
  if (result === false) {
    status('Não foi possível servir agora.', 'erro');
    return;
  }
  const detalhe = result && typeof result === 'object' ? (result.detalhe || '') : '';
  status(`${item.icone} ${item.nome} servido! ${detalhe}`.trim(), 'ok');
  render();
}

export function openCardapio(estabelecimento, context = {}) {
  ensureOverlay();
  installKeyHandler();
  store = estabelecimento || null;
  ctx = context || {};
  opened = true;
  const title = overlay.querySelector('#cardapio-title');
  const subtitle = overlay.querySelector('#cardapio-subtitle');
  if (title) title.textContent = store?.name || 'Cardápio';
  if (subtitle) {
    subtitle.textContent = store?.npc?.name
      ? `${store.npc.name} • ${store.type || 'estabelecimento'}`
      : (store?.type ? `Vendedor • ${store.type}` : 'Vendedor');
  }
  status('Escolha um item. Bebidas são salvas no seu hábito.', '');
  overlay.classList.remove('hidden');
  render();
  const closeBtn = overlay.querySelector('#cardapio-close');
  if (closeBtn) closeBtn.focus?.();
  return true;
}

export function closeCardapio() {
  if (!opened) return false;
  opened = false;
  overlay?.classList.add('hidden');
  const onClose = ctx?.onClose;
  store = null;
  ctx = {};
  if (typeof onClose === 'function') onClose();
  return true;
}

export function isCardapioOpen() {
  return opened;
}

export const cardapio = { open: openCardapio, close: closeCardapio, isOpen: isCardapioOpen };
export default cardapio;
