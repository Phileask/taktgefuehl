import { TRACKS, renderTrack } from './tracks';
import { KeyLock } from './keylock';
/* Zwei Decks, Mixer, Vorhören, Echo. Die Position wird aus der Audio-Uhr berechnet. */
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const frac = x => x - Math.floor(x);
export const wrap = x => x - Math.round(x); // auf ±0,5 Beats

class Deck {
  constructor(E, i) {
    this.E = E; this.i = i; const c = E.ctx, g = () => c.createGain(), bq = (type, f, q) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; return n; };
    this.v = { gain: 0, hi: 0, mid: 0, low: 0, filt: 0, vol: 0, tempo: 0 };
    this.track = null; this.playing = false; this.p0 = 0; this.t0 = 0; this.r = 1; this.bend = 0; this.loop = null; this.cuePt = 0; this.hot = [null, null, null, null];
    this.synced = false; this.pfl = false; this.echo = false; this.fresh = false; this.src = null; this.start = null; this.lock = false; this.leise = 1;
    this.trim = g(); this.lowN = bq('lowshelf', 190); this.midN = bq('peaking', 1000, .55); this.hiN = bq('highshelf', 4200);
    this.hp = bq('highpass', 10, .8); this.lp = bq('lowpass', 20000, .8);
    this.fader = g(); this.fader.gain.value = 0; this.xg = g(); this.cueSend = g(); this.cueSend.gain.value = 0; this.an = c.createAnalyser(); this.an.fftSize = 1024;
    this.trim.connect(this.lowN).connect(this.midN).connect(this.hiN).connect(this.hp).connect(this.lp);
    this.lp.connect(this.an); this.lp.connect(this.cueSend).connect(E.cueBus); this.lp.connect(this.fader).connect(this.xg).connect(E.master);
    this.eSend = g(); this.eSend.gain.value = 0; this.del = c.createDelay(2); this.fb = g(); this.fb.gain.value = .62; this.eHp = bq('highpass', 260);
    this.xg.connect(this.eSend).connect(this.del).connect(this.eHp); this.eHp.connect(this.fb).connect(this.del); this.eHp.connect(E.master);
    this.buf = new Float32Array(1024);
  }
  get now() { return this.E.ctx.currentTime; }
  get o() { return this.E.decks[1 - this.i]; }
  get bl() { return 60 / this.track.bpm; }               // Beatlänge in Track-Sekunden
  get eff() { return this.track ? this.track.bpm * (1 + this.v.tempo / 100) : 0; }
  get rate() { return (1 + this.v.tempo / 100) * (1 + this.bend); }
  get pitch() { return this.lock ? 0 : this.v.tempo; } // Verschiebung der Tonhöhe in Prozent
  get dur() { return this.track ? this.track.buffer.duration : 0; }
  get level() { return this.playing && !this.waiting ? this.v.vol * this.v.vol * this.E.xGain(this.i) : 0; }
  get waiting() { return this.playing && this.now < this.t0 - .05; } // Start ist geplant, läuft aber noch nicht
  get audible() { return this.level > .03; }
  get bass() { return this.audible && this.v.low > -.45 && this.v.filt < .3; }
  get left() { return this.track ? this.track.beats - this.beat() : 0; } // Beats bis Ende

  pos(t = this.now) {
    if (!this.playing || this.scr) return this.p0;
    let p = this.p0 + Math.max(0, t - this.t0) * this.r; const l = this.loop;
    if (l && p >= l.b) p = l.a + (p - l.a) % (l.b - l.a);
    return Math.min(p, this.dur);
  }
  beat(t) { return this.track ? (this.pos(t) - this.track.off) / this.bl : 0; }
  posOf(beat) { return this.track.off + beat * this.bl; }
  section(b = this.beat()) { const s = this.track.sections; return s.find(x => b < x.start + x.beats) || s[s.length - 1]; }
  get outro() { const s = this.track.sections; return s[s.length - 1].start; }
  // Uhrzeit, zu der das Deck den nächsten Vielfachen-Beat erreicht
  timeOf(beat, t = this.now) { return t + (beat - this.beat(t)) * this.bl / this.r; }
  next(mult, min = 0) { return Math.ceil((this.beat() + min) / mult - 1e-6) * mult; }

  load(tr) {
    this.halt(); this.track = tr; this.loop = null; this.synced = false; this.fresh = true; this.start = null; this.cuePt = tr.off; this.p0 = tr.off; this.bend = 0;
    const s = tr.sections, br = s.find(x => x.name === 'Break') || s[0], gr = s.find(x => x.name === 'Groove' && x.start) || s[1] || s[0]; this.leise = 1;
    this.hot = tr.own && s.length < 3 ? [tr.off, null, null, null] : [0, gr.start, br.start, this.outroCue(tr)].map(b => tr.off + b * 60 / tr.bpm);
    this.set('gain', this.v.gain); this.applyRate(); this.E.emit('load', this);
  }
  outroCue(tr = this.track) { return Math.max(0, tr.sections[tr.sections.length - 1].start - 32); }

  _go(t, p) {
    const c = this.E.ctx, g = c.createGain(); this.sg = g; this.playing = true; this.p0 = p; this.t0 = t; this.r = this.rate;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .003); g.connect(this.trim);
    if (this.lock) { this.src = new KeyLock(this, g, t, clamp(p, 0, this.dur)); return; }
    const s = this.src = c.createBufferSource(); s.buffer = this.track.buffer; s.playbackRate.value = this.rate;
    if (this.loop) { s.loop = true; s.loopStart = this.loop.a; s.loopEnd = this.loop.b; }
    s.connect(g); s.start(t, clamp(p, 0, this.dur));
  }
  _cut(t = this.now) {
    if (!this.src) return; const { src, sg } = this; this.src = null;
    try { sg.gain.cancelScheduledValues(t); sg.gain.setValueAtTime(1, t); sg.gain.linearRampToValueAtTime(0, t + .005); src.stop(t + .008); } catch (e) { }
  }
  play(at) {
    if (!this.track || this.playing) return; if (this.pos() >= this.dur - .05) this.p0 = this.cuePt;
    let t = Math.max(at || 0, this.now + .012), p = this.p0; const o = this.o;
    if (this.synced && o.playing) {
      const d = wrap(o.beat(t) - (p - this.track.off) / this.bl); p += d * this.bl;
      if (p < 0) { t += -p / this.rate; p = 0; }
    }
    this._go(t, p);
    this.start = { mine: (p - this.track.off) / this.bl, other: o.playing ? o.beat(t) : null };
    this.E.emit('play', this);
  }
  halt() { if (this.playing) { this.p0 = this.pos(); this.playing = false; this._cut(); } this.preview = false; }
  toggle() { if (this.preview) { this.preview = false; return; } this.playing ? this.halt() : this.play(); }
  seek(p) { p = clamp(p, 0, this.dur - .05); if (this.playing) { const t = this.now + .008; this._cut(t); this._go(t, p); } else this.p0 = p; }
  // Laufenden Track verschieben, ohne ihn anzuhalten. In einem Loop bleibt er im Loop
  schieb(sec) {
    if (!this.track || !this.playing || this.scr || this.waiting || !sec) return; const t = this.now + .008, l = this.loop; let p = this.pos(t) + sec;
    if (l) { const n = l.b - l.a; p = l.a + ((p - l.a) % n + n) % n; } this._cut(t); this._go(t, clamp(p, 0, this.dur - .05));
  }
  // Sprung in Beats, ohne aus dem Takt zu fallen
  jump(beats) { const t = this.now + .008; let p = this.pos(t) + beats * this.bl; if (p < 0) p = frac((p - this.track.off) / this.bl) * this.bl + this.track.off; if (this.loop) this.loop = null; this.seek(p); }
  snap(p) { return this.E.quant ? Math.max(0, this.posOf(Math.round((p - this.track.off) / this.bl))) : p; }
  cueDown() {
    if (!this.track) return;
    if (this.playing) { this.halt(); this.p0 = this.cuePt; this.loop = null; }
    else if (Math.abs(this.p0 - this.cuePt) < .02) { this.p0 = this.cuePt; this.play(); this.preview = true; }
    else { this.cuePt = this.p0 = this.snap(this.p0); }
    this.E.emit('cue', this);
  }
  cueUp() { if (this.preview) { this.halt(); this.p0 = this.cuePt; } }
  hotCue(n, del) {
    if (!this.track) return; if (del) { this.hot[n] = null; return; }
    if (this.hot[n] == null) { this.hot[n] = this.snap(this.pos()); return; }
    this.loop = null;
    if (this.playing) { const t = this.now + .008; let p = this.hot[n]; if (this.E.quant) { let f = frac((this.pos(t) - this.track.off) / this.bl); if (f > .5 && p > this.bl) f -= 1; p += f * this.bl; } this.seek(p); }
    else { this.p0 = this.cuePt = this.hot[n]; }
    this.E.emit('hot', this);
  }
  setLoop(beats) {
    if (!this.track) return;
    if (this.loop && this.loop.n === beats) { this.p0 = this.pos(); this.t0 = this.now; this.loop = null; if (this.src) { if (this.lock) this.src.neu(); else this.src.loop = false; } return; }
    const t = this.now, p = this.pos(t); let b = (p - this.track.off) / this.bl; if (this.loop) b = (this.loop.a - this.track.off) / this.bl;
    const a = Math.max(0, this.posOf(this.E.quant ? Math.floor(b + .08) : b)), e = a + beats * this.bl; if (e > this.dur) return;
    this.p0 = p >= e ? a + (p - a) % (e - a) : p; this.t0 = t; const re = p >= e; this.loop = { a, b: e, n: beats };
    if (this.src) { if (re) { const q = this.p0; this._cut(t); this._go(t + .001, q); } else if (this.lock) this.src.neu(); else { this.src.loopStart = a; this.src.loopEnd = e; this.src.loop = true; } }
    this.E.emit('loop', this);
  }
  applyRate() {
    if (this.playing && !this.scr) { const t = this.now; if (t > this.t0) { this.p0 = this.pos(t); this.t0 = t; } this.r = this.rate; if (this.src) { if (this.lock) this.src.neu(); else this.src.playbackRate.setValueAtTime(this.rate, t); } }
    if (this.track) this.del.delayTime.setTargetAtTime(clamp(60 / this.eff * .75, .05, 1.9), this.now, .05);
  }
  setLock(on) { // wechselt ohne Lücke, auch mitten im Track
    if (on === this.lock) return; if (!this.playing || this.scr) { this.lock = on; return; }
    const t = Math.max(this.now + .008, this.t0), p = this.pos(t); this._cut(t); this.lock = on; this._go(t, p);
  }
  setBend(b) { if (b !== this.bend) { this.bend = b; this.applyRate(); } }
  // Zeitversatz sanft ausgleichen, wie ein kurzer Stups am Teller
  autoNudge(ms) { if (Math.abs(ms) < 3) return; const k = Math.abs(ms) > 90 ? .08 : .04, b = -k * Math.sign(ms); this.setBend(b); clearTimeout(this.nt); this.nt = setTimeout(() => this.setBend(0), Math.min(6000, Math.abs(ms) / k)); }
  sync() {
    const o = this.o; if (!this.track || !o.track) return false; if (this.synced) { this.synced = false; return true; }
    const want = (o.eff / this.track.bpm - 1) * 100; if (Math.abs(want) > 8) return false;
    o.synced = false; this.synced = true; this.v.tempo = want; this.applyRate(); this.E.emit('param', this);
    if (this.playing && o.playing) { const d = wrap(o.beat() - this.beat()); if (Math.abs(d) > .004) this.jump(d); }
    return true;
  }
  set(k, x) {
    this.v[k] = x; const t = this.now, s = (p, y) => p.setTargetAtTime(y, t, .012), eq = v => v < 0 ? v * 10 - v * v * 30 : v * 6;
    if (k === 'gain') s(this.trim.gain, 10 ** (x * 12 / 20) * (this.track?.pegel || 1) * this.leise);
    else if (k === 'low') s(this.lowN.gain, eq(x)); else if (k === 'mid') s(this.midN.gain, eq(x) * .8); else if (k === 'hi') s(this.hiN.gain, eq(x));
    else if (k === 'vol') s(this.fader.gain, x * x);
    else if (k === 'filt') { const d = Math.abs(x) < .04 ? 0 : x; s(this.lp.frequency, d < 0 ? 18000 * (90 / 18000) ** (-d) : 20000); s(this.hp.frequency, d > 0 ? 20 * (7000 / 20) ** d : 10); const q = d ? 3 : .8; s(this.lp.Q, d < 0 ? q : .8); s(this.hp.Q, d > 0 ? q : .8); }
    else if (k === 'tempo') { this.synced = false; this.applyRate(); if (this.o.synced && this.track) { const w = (this.eff / this.o.track.bpm - 1) * 100; if (Math.abs(w) <= 8) { this.o.v.tempo = w; this.o.applyRate(); } else this.o.synced = false; } }
  }
  setPfl(on) { this.pfl = on; this.cueSend.gain.setTargetAtTime(on ? 1 : 0, this.now, .01); }
  setEcho(on) { this.echo = on; this.eSend.gain.setTargetAtTime(on ? .75 : 0, this.now, .01); }

  // Scratchen: kurze, lückenlos aneinandergesetzte Stücke entlang der Handbewegung
  grab() { if (!this.track || this.scr) return; const was = this.playing; this.p0 = this.pos(); this._cut(); this.scr = { was, last: this.p0, t: this.now + .03, g: 0 }; this.scr.iv = setInterval(() => this._grain(), 25); }
  _grain() {
    const s = this.scr; if (!s) return; const c = this.E.ctx, sr = this.track.buffer.sampleRate; if (s.t < c.currentTime + .005) { s.t = c.currentTime + .02; s.last = this.p0; }
    while (s.t < c.currentTime + .05) {
      const n = Math.round(sr * .025), b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: sr }), o = b.getChannelData(0), d = this.track.buffer.getChannelData(0);
      const a = s.last * sr, z = this.p0 * sr, g1 = Math.min(1, Math.abs(z - a) / n * 3);
      for (let i = 0; i < n; i++) { const x = a + (z - a) * i / n, j = x | 0, f = x - j; o[i] = ((d[j] || 0) * (1 - f) + (d[j + 1] || 0) * f) * (s.g + (g1 - s.g) * i / n); }
      s.g = g1; s.last = this.p0; const q = c.createBufferSource(); q.buffer = b; q.connect(this.trim); q.start(s.t); s.t += n / sr;
    }
  }
  drag(sec) { this.p0 = clamp(this.p0 + sec, 0, this.dur - .05); }
  release() { const s = this.scr; if (!s) return; clearInterval(s.iv); this.scr = null; if (s.was) { this.playing = true; this._go(this.now + .012, this.p0); } }

  rms() { this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const x of this.buf) s += x * x; return Math.sqrt(s / this.buf.length); }
  reset() { this.halt(); this.synced = false; this.loop = null; this.setEcho(false); this.setPfl(false); this.setBend(0); for (const k of ['gain', 'hi', 'mid', 'low', 'filt', 'vol', 'tempo']) this.set(k, 0); }
}

class Engine {
  constructor() {
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); this.on = {};
    this.master = c.createGain(); this.cueBus = c.createGain(); this.an = c.createAnalyser(); this.an.fftSize = 2048; this.buf = new Float32Array(2048);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -2; lim.ratio.value = 16; lim.attack.value = .002; lim.release.value = .12;
    this.main = c.createGain(); this.split = c.createGain(); this.split.gain.value = 0; this.master.connect(this.an); this.master.connect(lim);
    this.laut = c.createGain(); this.laut.connect(c.destination); // Lautstärke der App: sitzt hinter allem und hat mit dem Mix nichts zu tun
    lim.connect(this.main).connect(this.laut);
    const mono = () => { const g = c.createGain(); g.channelCount = 1; g.channelCountMode = 'explicit'; return g; }, m = c.createChannelMerger(2), a = mono(), b = mono();
    this.cueBus.connect(a); lim.connect(b); a.connect(m, 0, 0); b.connect(m, 0, 1); m.connect(this.split).connect(this.laut);
    this.quant = true; this.xf = 0; this.mv = .8; this.master.gain.value = 1; this.main.gain.value = .8; this.decks = []; this.decks.push(new Deck(this, 0), new Deck(this, 1)); this.cache = new Map(); this.own = [];
  }
  emit(n, d) { (this.on[n] || []).forEach(f => f(d)); }
  hook(n, f) { (this.on[n] ||= []).push(f); }
  xGain(i) { const x = i ? -this.xf : this.xf; return x <= 0 ? 1 : Math.cos(Math.min(1, x) * Math.PI / 2) ** 1.0; }
  setXf(x) { this.xf = clamp(x, -1, 1); this.decks.forEach((d, i) => d.xg.gain.setTargetAtTime(this.xGain(i) < .01 ? 0 : this.xGain(i), this.ctx.currentTime, .006)); }
  setMaster(v) { this.mv = v; this.route(); }
  setLaut(v) { this.laut.gain.setTargetAtTime(v * v, this.ctx.currentTime, .015); } // quadratisch, damit sich der Regler gleichmäßig anfühlt
  setSplit(on) { this.splitOn = on; this.route(); }
  route() { const t = this.ctx.currentTime; this.main.gain.setTargetAtTime(this.splitOn ? 0 : this.mv, t, .01); this.split.gain.setTargetAtTime(this.splitOn ? this.mv : 0, t, .01); }
  peak() { this.an.getFloatTimeDomainData(this.buf); let p = 0; for (const x of this.buf) p = Math.max(p, Math.abs(x)); return p; }
  get(id) {
    const own = this.own.find(t => t.id === id); if (own) return own;
    let t = this.cache.get(id); if (t) this.cache.delete(id); else t = renderTrack(TRACKS.find(x => x.id === id));
    this.cache.set(id, t); if (this.cache.size > 3) for (const k of this.cache.keys()) if (!this.decks.some(d => d.track && d.track.id === k) && k !== id) { this.cache.delete(k); break; }
    return t;
  }
  // Versatz in ms: positiv heißt, Deck d läuft zu früh
  err(d) {
    const o = d.o; let x = wrap(d.beat() - o.beat());
    if (Math.abs(x) > .36 && d.dir && Math.sign(x) !== d.dir) x += d.dir; else if (Math.abs(x) > .05) d.dir = Math.sign(x); // nahe am halben Beat nicht hin und her springen
    return x * 60000 / (o.eff || 120);
  }
  tempoGap(d) { return (d.eff / d.o.eff - 1) * 100; } // in Prozent
}

/* Eine Engine für die ganze App. Sie entsteht erst im Browser und überlebt Seitenwechsel,
   deshalb läuft die Musik weiter, während man im Lehrbuch liest. */
export let E = null, A = null, B = null;
export function createEngine() {
  if (E) return false;
  E = new Engine(); [A, B] = E.decks; return true;
}
