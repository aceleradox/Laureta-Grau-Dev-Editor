// Addon: reporta erros do jogo para o servidor IA agent.
export default {
  name: 'errorReporter',
  init(game) {
    this.lastSent = 0;
    this.handler = (eventOrMsg, src, line, col, err) => {
      const isEvent = eventOrMsg && typeof eventOrMsg === 'object' && 'message' in eventOrMsg && 'filename' in eventOrMsg;
      const msg = isEvent ? eventOrMsg.message : eventOrMsg;
      const file = isEvent ? eventOrMsg.filename : src;
      const ln = isEvent ? eventOrMsg.lineno : line;
      const cn = isEvent ? eventOrMsg.colno : col;
      const error = isEvent ? eventOrMsg.error : err;
      this.send('consolelog', `[window.onerror] ${msg} @ ${file}:${ln}:${cn} ${error?.stack || ''}`);
    };
    this.rejection = (e) => this.send('consolelog', `[unhandledrejection] ${e.reason?.stack || e.reason || e}`);
    window.addEventListener('error', this.handler);
    window.addEventListener('unhandledrejection', this.rejection);
    game._errorReporter = this;
  },
  send(type, message) {
    const now = Date.now();
    if (now - this.lastSent < 500) return;
    this.lastSent = now;
    fetch('/api/ia-agent/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, level: 'ERROR', file: 'browser', message })
    }).catch(() => {});
  },
  dispose() {
    window.removeEventListener('error', this.handler);
    window.removeEventListener('unhandledrejection', this.rejection);
  }
};
