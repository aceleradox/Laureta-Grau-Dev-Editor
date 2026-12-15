// Efeitos sonoros procedurais melhorados (Web Audio API), sem arquivos externos.
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.engine = null;
    this.siren = null;
    this.wind = null;
    this.skid = null;
    this.footTimer = 0;
  }

  ensure() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.45;
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -24;
      this.comp.knee.value = 20;
      this.comp.ratio.value = 6;
      this.master.connect(this.comp).connect(this.ctx.destination);

      this.engine = this._createEngine();
      this.siren = this._createSiren();
      this.wind = this._createWind();
      this.skid = this._createSkid();
      this.enabled = true;
    } catch (e) {
      console.warn('GameAudio ensure failed', e);
      this.enabled = false;
    }
  }

  _osc(type, freq, gain = 0) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = gain;
    o.connect(g);
    o.start();
    return { o, g };
  }

  _createEngine() {
    const bus = this.ctx.createGain(); bus.gain.value = 0.0001;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.8;
    bus.connect(lp).connect(this.master);
    const a = this._osc('sawtooth', 80, 0.5); a.g.connect(bus);
    const b = this._osc('triangle', 160, 0.25); b.g.connect(bus);
    const c = this._osc('square', 40, 0.08); c.g.connect(bus);
    return { bus, lp, a, b, c };
  }

  _createSiren() {
    const bus = this.ctx.createGain(); bus.gain.value = 0.0001;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 900; lp.Q.value = 2;
    bus.connect(lp).connect(this.master);
    const a = this._osc('sawtooth', 600, 0.3); a.g.connect(bus);
    const b = this._osc('square', 1200, 0.08); b.g.connect(bus);
    return { bus, a, b };
  }

  _createNoiseBuffer() {
    const size = this.ctx.sampleRate * 1;
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i=0;i<size;i++) data[i] = Math.random()*2-1;
    return buffer;
  }

  _createWind() {
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer();
    src.loop = true;
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 600;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
    const g = this.ctx.createGain(); g.gain.value = 0.0001;
    src.connect(hp).connect(lp).connect(g).connect(this.master);
    src.start();
    return { src, g, lp };
  }

  _createSkid() {
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer();
    src.loop = true;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1200; bp.Q.value = 0.7;
    const g = this.ctx.createGain(); g.gain.value = 0.0001;
    src.connect(bp).connect(g).connect(this.master);
    src.start();
    return { src, g, bp };
  }

  async resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') await this.ctx.resume();
  }

  beep(freq = 440, dur = 0.12, type = 'sine', vol = 0.08) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.value = 0.0001;
    o.connect(g).connect(this.master);
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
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
          const rpm = 70 + sr * 260 + (opts.boost ? 40 : 0);
          this.engine.a.o.frequency.setTargetAtTime(rpm, t, 0.06);
          this.engine.b.o.frequency.setTargetAtTime(rpm * 2, t, 0.06);
          this.engine.c.o.frequency.setTargetAtTime(rpm * 0.5, t, 0.06);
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
          const sirenFreq = (Math.floor(t * 2.2) % 2 === 0) ? 560 : 760;
          this.siren.a.o.frequency.setTargetAtTime(sirenFreq, t, 0.04);
          this.siren.b.o.frequency.setTargetAtTime(sirenFreq * 2, t, 0.04);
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

      // Passos a pé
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
  }

  radar() { this.beep(1400, 0.06, 'square', 0.05); setTimeout(()=>this.beep(980,0.1,'square',0.04),60); }
  crash() { this.beep(110, 0.25, 'sawtooth', 0.09); this.beep(70, 0.3, 'triangle', 0.05); }
  unlock() { this.beep(660, 0.08, 'sine', 0.06); setTimeout(()=>this.beep(880,0.12,'sine',0.06),90); }
  impact() { this.beep(90, 0.18, 'square', 0.07); this.beep(160, 0.08, 'sawtooth', 0.04); }
}
