// Feedback visual quando captura está próxima
export default {
  name: 'captureAssist',
  init() { this.last = 0; },
  update(game) {
    const arrest = window.__GAME__ ? null : null;
    // Usa DOM capture bar se existir
    const bar = document.getElementById('bar-capture');
    if (!bar) return;
    const pct = parseFloat(bar.style.width) || 0;
    document.body.classList.toggle('capture-danger', pct > 50);
  }
};
