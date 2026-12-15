// adscomplement.js - Bloco de anúncios complementar para a versão web/itch.io
(function () {
  const defaults = {
    enabled: true,
    slot: 'laureta-grau-web-bottom',
    showPlaceholderOnLocalhost: false
  };

  function isLocal() {
    return location.protocol === 'file:' || /localhost|127\.0\.0\.1/i.test(location.hostname || '');
  }

  function mount(cfg) {
    const conf = { ...defaults, ...(cfg || {}) };
    window.LAURETA_ADS_CONFIG = conf;
    if (!conf.enabled) return;
    if (isLocal() && !conf.showPlaceholderOnLocalhost) return;
    if (document.getElementById(conf.slot)) return;

    const el = document.createElement('div');
    el.id = conf.slot;
    el.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:15;' +
      'width:min(92vw,728px);height:90px;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(10,12,16,.72);border:1px solid rgba(255,255,255,.14);border-radius:8px;' +
      'color:rgba(255,255,255,.65);font:12px Arial,sans-serif;pointer-events:none;';
    el.textContent = 'Laureta Grau Web • Espaço publicitário';
    el.dataset.adSlot = conf.slot;
    document.body.appendChild(el);
  }

  function boot() {
    fetch('lauretaweb.sub15')
      .then(r => r.ok ? r.json() : null)
      .then(cfg => mount(cfg && cfg.web && cfg.web.ads))
      .catch(() => mount(defaults));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
