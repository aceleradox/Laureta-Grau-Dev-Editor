// Áudio procedural com Web Audio API: motor, sirene, rádio FM (efeito), taser e efeitos de rua.
// Não há música durante a gameplay: apenas efeitos sonoros gerados em tempo real.
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.comp = null;
    this.enabled = false;
    this.engine = null;
    this.siren = null;
    this.wind = null;
    this.skid = null;
    this.radio = null;
    this.footTimer = 0;
    try { this.soundOn = localStorage.getItem('gf_sound') !== 'off'; } catch { this.soundOn = true; }
    this.radioOn = false;
  }

  ensure() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.soundOn ? 0.45 : 0;
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -22;
      this.comp.knee.value = 22;
      this.comp.ratio.value = 6;
      this.comp.attack.value = 0.004;
      this.comp.release.value = 0.22;
      this.master.connect(this.comp).connect(this.ctx.destination);

      this.engine = this._createEngine();
      this.siren = this._createSiren();
      this.wind = this._createWind();
      this.skid = this._createSkid();
      this.radio = this._createRadio();
      this.enabled = true;
    } catch (e) {
      console.warn('GameAudio ensure failed', e);
      this.enabled = false;
    }
  }

  _osc(type, freq, gain = 0) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = gain;
    o.connect(g);
    o.start();
    return { o, g };
  }

  _createEngine() {
    const bus = this.ctx.createGain();
    bus.gain.value = 0.0001;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    lp.Q.value = 0.9;
    bus.connect(lp).connect(this.master);

    const a = this._osc('sawtooth', 80, 0.5);
    const b = this._osc('triangle', 160, 0.26);
    const c = this._osc('square', 40, 0.07);
    a.g.connect(bus); b.g.connect(bus); c.g.connect(bus);

    // Modulação de baixa frequência dá o "burburinho" característico da moto.
    const wobble = this._osc('sine', 7.5, 0);
    const wobbleGain = this.ctx.createGain();
    wobbleGain.gain.value = 11;
    wobble.o.connect(wobbleGain).connect(a.o.frequency);

    return { bus, lp, a, b, c, wobble };
  }

  _createSiren() {
    const bus = this.ctx.createGain();
    bus.gain.value = 0.0001;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 900;
    lp.Q.value = 1.8;
    bus.connect(lp).connect(this.master);

    const a = this._osc('sawtooth', 620, 0.26);
    const b = this._osc('square', 1240, 0.06);
    a.g.connect(bus); b.g.connect(bus);

    // FM lenta: a sirene "uiva" em vez de ser um bip eletrônico fixo.
    const fm = this._osc('sine', 2.1, 0);
    const fmGain = this.ctx.createGain();
    fmGain.gain.value = 150;
    fm.o.connect(fmGain).connect(a.o.frequency);

    return { bus, lp, a, b, fm };
  }

  _createNoiseBuffer(seconds = 1) {
    const size = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  _createWind() {
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer();
    src.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 600;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5000;
    const g = this.ctx.createGain();
    g.gain.value = 0.0001;
    src.connect(hp).connect(lp).connect(g).connect(this.master);
    src.start();
    return { src, g, lp };
  }

  _createSkid() {
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer();
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    bp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.value = 0.0001;
    src.connect(bp).connect(g).connect(this.master);
    src.start();
    return { src, g, bp };
  }

  // Rádio FM: tema local + uma camada sutil de estática para soar como rádio de rua.
  _createRadio() {
    const bus = this.ctx.createGain();
    bus.gain.value = 0.0001;
    bus.connect(this.master);
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer();
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.5;
    const staticGain = this.ctx.createGain();
    staticGain.gain.value = 0.0001;
    src.connect(bp).connect(staticGain).connect(bus);
    src.start();
    return { bus, staticGain, bp };
  }

  setSound(on) {
    this.soundOn = !!on;
    const t = this.ctx ? this.ctx.currentTime : 0;
    if (this.master) this.master.gain.setTargetAtTime(this.soundOn ? 0.45 : 0, t, 0.05);
    try { localStorage.setItem('gf_sound', this.soundOn ? 'on' : 'off'); } catch {}
  }

  setRadio(on) {
    // Rádio FM agora é só um efeito de estática; nenhum tema/música é reproduzido.
    this.radioOn = !!on;
    this.ensure();
    const t = this.ctx ? this.ctx.currentTime : 0;
    if (this.radio) {
      this.radio.bus.gain.setTargetAtTime(this.radioOn && this.soundOn ? 0.85 : 0.0001, t, 0.2);
      this.radio.staticGain.gain.setTargetAtTime(this.radioOn && this.soundOn ? 0.012 : 0.0001, t, 0.2);
    }
  }

  async resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') {
      try { await this.ctx.resume(); } catch {}
    }
  }

  beep(freq = 440, dur = 0.12, type = 'sine', vol = 0.08) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = 0.0001;
    o.connect(g).connect(this.master);
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur = 0.15, filter = 'bandpass', freq = 2000, vol = 0.06) {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer(Math.max(dur, 0.05));
    const bp = this.ctx.createBiquadFilter();
    bp.type = filter;
    bp.frequency.value = freq;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  update(speedRatio, wantedLevel, opts = {}) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime;
      const sr = Math.max(0, Math.min(1, speedRatio));
      const onFoot = !!opts.onFoot;
      const footMoving = !!opts.footMoving;
      const running = !!opts.running;

      if (this.engine) {
        if (onFoot) {
          this.engine.bus.gain.setTargetAtTime(0.0001, t, 0.08);
        } else {
          const rev = 70 + sr * 260 + (opts.boost ? 40 : 0) + Math.sin(t * 11) * (2 + sr * 5);
          this.engine.a.o.frequency.setTargetAtTime(rev, t, 0.05);
          this.engine.b.o.frequency.setTargetAtTime(rev * 2.01, t, 0.05);
          this.engine.c.o.frequency.setTargetAtTime(rev * 0.5, t, 0.05);
          this.engine.wobble.o.frequency.setTargetAtTime(6.5 + sr * 11, t, 0.1);
          this.engine.lp.frequency.setTargetAtTime(700 + sr * 2200, t, 0.08);
          this.engine.bus.gain.setTargetAtTime(0.015 + sr * 0.07, t, 0.08);
        }
      }
      if (this.wind) {
        const windVol = onFoot ? (footMoving ? 0.008 : 0.0001) : sr * 0.03;
        this.wind.g.gain.setTargetAtTime(windVol, t, 0.2);
        this.wind.lp.frequency.setTargetAtTime(onFoot ? 1800 : 2000 + sr * 5000, t, 0.2);
      }
      if (this.siren) {
        if (wantedLevel > 0) {
          this.siren.a.o.frequency.setTargetAtTime(560 + Math.sin(t * 3.1) * 170, t, 0.04);
          this.siren.b.o.frequency.setTargetAtTime(1120 + Math.sin(t * 3.1) * 340, t, 0.04);
          this.siren.lp.frequency.setTargetAtTime(750 + wantedLevel * 55, t, 0.1);
          this.siren.bus.gain.setTargetAtTime(0.012 + wantedLevel * 0.004, t, 0.06);
        } else {
          this.siren.bus.gain.setTargetAtTime(0.0001, t, 0.15);
        }
      }
      if (this.skid) {
        const skidOn = !onFoot && !!opts.skid;
        this.skid.g.gain.setTargetAtTime(skidOn ? 0.04 + sr * 0.03 : 0.0001, t, 0.05);
        this.skid.bp.frequency.setTargetAtTime(skidOn ? 900 + sr * 800 : 600, t, 0.08);
      }

      if (onFoot && footMoving) {
        this.footTimer -= (opts.dt || 0.016);
        if (this.footTimer <= 0) {
          this.footstep(running);
          this.footTimer = running ? 0.32 : 0.45;
        }
      } else {
        this.footTimer = 0;
      }
    } catch (e) {
      console.warn('GameAudio update failed', e);
      this.enabled = false;
    }
  }

  footstep(running = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(running ? 95 : 75, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.08);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(running ? 0.045 : 0.03, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.13);
    this.noise(0.05, 'lowpass', 700, running ? 0.02 : 0.014);
  }

  taser(dodged = false) {
    this.beep(dodged ? 1500 : 2300, 0.09, 'square', 0.045);
    this.noise(dodged ? 0.1 : 0.24, 'bandpass', dodged ? 4200 : 3000, dodged ? 0.04 : 0.085);
    setTimeout(() => this.beep(dodged ? 900 : 300, 0.14, 'sawtooth', 0.035), 70);
  }

  report() {
    this.beep(1480, 0.07, 'square', 0.04);
    setTimeout(() => this.beep(980, 0.12, 'square', 0.035), 90);
    this.noise(0.06, 'bandpass', 2600, 0.02);
  }

  pedStrike() {
    this.beep(430, 0.11, 'triangle', 0.05);
    setTimeout(() => this.beep(290, 0.16, 'triangle', 0.04), 100);
  }

  radar() {
    this.beep(1400, 0.06, 'square', 0.05);
    setTimeout(() => this.beep(980, 0.1, 'square', 0.04), 60);
  }

  crash() {
    this.beep(110, 0.25, 'sawtooth', 0.09);
    this.beep(70, 0.3, 'triangle', 0.05);
    this.noise(0.28, 'lowpass', 900, 0.07);
  }

  unlock() {
    this.beep(660, 0.08, 'sine', 0.06);
    setTimeout(() => this.beep(880, 0.12, 'sine', 0.06), 90);
  }

  impact() {
    this.beep(90, 0.18, 'square', 0.07);
    this.beep(160, 0.08, 'sawtooth', 0.04);
    this.noise(0.12, 'bandpass', 700, 0.05);
  }
}
