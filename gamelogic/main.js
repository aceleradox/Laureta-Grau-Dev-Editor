import { startGame } from '../src/game/main.js';

startGame().catch((err) => {
  console.error('Falha ao iniciar Laureta Grau:', err);
  const msg = document.createElement('div');
  msg.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#111;color:#ff5555;font:16px monospace;padding:24px;z-index:9999';
  msg.textContent = 'Erro ao iniciar: ' + (err?.message || err);
  document.body.appendChild(msg);
});
