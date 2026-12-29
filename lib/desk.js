/* Verbindung zwischen React-Oberfläche und Audio: Regler, Teller, Wellenformen, Tastatur.
   Alles, was 60-mal pro Sekunde passiert, schreibt direkt ins DOM und nicht über React-State. */
import { E, A, B, clamp } from './engine';
import { LV, level, store, toast } from './speicher';
import { AB, de, sg, mmss } from './format';

export const $ = id => document.getElementById(id);
export let mounted = false;
const CT = {}; // Reglerverzeichnis: id -> {get,set,min,max,def,paint}
// Verbundene Regler: Dreht man an einem, läuft der andere gegenläufig mit, damit der Tausch mit einer Maus klappt.
// Es zählt nur der Weg unterhalb der Mitte, und der Partner stoppt spätestens dort. So wird nie versehentlich etwas angehoben.
export const koppel = { hi: false, mid: false, low: false, vol: false };
const KOP = { hi: 'HIGH', mid: 'MID', low: 'LOW' };
export function toggleKoppel(k) {
  const an = koppel[k] = !koppel[k]; store.set('koppel', koppel);
  if (k === 'vol') toast(an ? `Fader und Bass sind verbunden: Ziehst du einen Kanalfader hoch, geht beim anderen Deck der Bass raus.${koppel.low ? '' : ' Mit der Taste bei LOW kommt der eigene Bass gleich mit rein.'}` : 'Fader und Bass sind wieder getrennt.');
  else toast(an ? `${KOP[k]} A und B sind verbunden: Dreh einen runter, und der andere geht hoch.` : `${KOP[k]} A und B sind wieder getrennt.`);
}
const stell = (id, y) => { const p = CT[id]; cancelAnimationFrame(p.af); clearTimeout(p.tm); p.set(y); p.paint(); };
function mitdrehen(id, vor, nach) {
  const k = id.slice(0, -1), pid = k + (1 - id.slice(-1));
  if (k === 'vol') { // Fader hoch: Bass des anderen Decks raus, anteilig zum Restweg. Fader ganz oben heißt Bass ganz raus, ganz unten heißt Bass wieder da
    const low = 'low' + (1 - id.slice(-1)), x = CT[low]?.get(); if (!koppel.vol || x == null || nach === vor || (nach < vor && x >= 0)) return;
    const y = nach > vor ? x + (-1 - x) * (nach - vor) / (1 - vor) : x - x * (vor - nach) / vor; stell(low, y); return mitdrehen(low, x, y);
  }
  const p = koppel[k] && CT[pid], weg = Math.min(vor, 0) - Math.min(nach, 0); if (!p || !weg) return;
  const x = p.get(); if (x > 0 && weg > 0) return; let y = clamp(Math.min(x, 0) + weg, p.min, 0); if (weg > 0 && y > -.04) y = 0;
  stell(pid, y);
}
let ac = null, lessonCls = () => [];
const on = (el, ev, f, o) => el.addEventListener(ev, f, { ...o, signal: ac.signal });
export const setLessonClasses = f => { lessonCls = f; };
export function applyLevel() { const s = new Set([...LV[level].cls, ...lessonCls()]); ['noSync', 'noPhase', 'noWave', 'noBpm'].forEach(c => document.body.classList.toggle(c, s.has(c))); }

function regCtl(id, o) {
  const el = $(id); CT[id] = o; o.el = el; o.min ??= -1; o.max ??= 1; o.def ??= 0; const span = o.max - o.min;
  el.setAttribute('aria-valuemin', o.min); el.setAttribute('aria-valuemax', o.max);
  const put = x => { x = clamp(x, o.min, o.max); if (o.det && Math.abs(x - o.def) < o.det) x = o.def; const vor = o.get(); o.set(x); mitdrehen(id, vor, x); E.emit('touch', id); o.paint(); };
  o.put = put;
  let last = null, raw = 0;
  const flat = () => o.kind === 'h' || (o.kind === 'v' && el.offsetWidth > el.offsetHeight);
  on(el, 'pointerdown', e => {
    if (e.button) return; e.preventDefault(); el.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); last = [e.clientX, e.clientY]; raw = o.get(); cancelAnimationFrame(o.af); clearTimeout(o.tm);
    if (o.abs) { const r = el.getBoundingClientRect(), k = flat() ? (e.clientX - r.left) / r.width : 1 - (e.clientY - r.top) / r.height; if (Math.abs(k - (raw - o.min) / span) > .1) { raw = o.min + clamp(k, 0, 1) * span; put(raw); } }
  });
  on(el, 'pointermove', e => {
    if (!last) return; const dx = e.clientX - last[0], dy = last[1] - e.clientY; last = [e.clientX, e.clientY];
    const len = o.kind ? (flat() ? el.offsetWidth : el.offsetHeight) : 150, mv = o.kind ? (flat() ? dx : dy * (o.inv ? -1 : 1)) : dx + dy;
    raw = clamp(raw + mv / len * span * (e.shiftKey ? .15 : 1), o.min, o.max); put(raw);
  });
  const up = () => { last = null; }; on(el, 'pointerup', up); on(el, 'pointercancel', up);
  on(el, 'dblclick', () => put(o.def));
  on(el, 'wheel', e => { e.preventDefault(); put(o.get() - Math.sign(e.deltaY) * (o.step || span / 40)); }, { passive: false });
  on(el, 'keydown', e => {
    const s = (o.step || span / 40), k = { ArrowUp: o.inv ? -s : s, ArrowRight: s, ArrowDown: o.inv ? s : -s, ArrowLeft: -s, PageUp: s * 8, PageDown: -s * 8 }[e.key];
    if (k) { const d = o.det; o.det = 0; put(o.get() + k); o.det = d; } else if (e.key === 'Home') put(o.min); else if (e.key === 'End') put(o.max); else return; e.preventDefault(); e.stopPropagation();
  });
  o.paint = () => {
    const x = o.get(), k = (x - o.min) / span; if (x === o.was && !o.force) return; o.was = x; el.setAttribute('aria-valuenow', x.toFixed(2)); if (o.txt) el.setAttribute('aria-valuetext', o.txt(x));
    if (o.kind) { const c = el.firstElementChild; if (flat()) { c.style.left = k * 100 + '%'; c.style.top = ''; } else { c.style.top = (o.inv ? k : 1 - k) * 100 + '%'; c.style.left = ''; } }
    else { el.style.transform = `rotate(${(k - .5) * 280}deg)`; el.classList.toggle('killed', x <= -.6 && id.startsWith('low')); }
  };
  o.paint();
}
// Regler sichtbar bewegen (für „Zeig's mir“)
export function glide(id, to, ms = 700) {
  const o = CT[id]; if (!o) return; cancelAnimationFrame(o.af); const from = o.get(), t0 = performance.now(); clearTimeout(o.tm);
  const f = t => { const k = clamp((t - t0) / ms, 0, 1); o.set(from + (to - from) * (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k))); if (k < 1) o.af = requestAnimationFrame(f); else o.done = true; };
  o.af = requestAnimationFrame(f); o.tm = setTimeout(() => { cancelAnimationFrame(o.af); o.set(to); }, ms + 80);
}


function hold(id, down, up) {
  const el = $(id); let held = false; const u = () => { if (held) { held = false; up(); } };
  on(el, 'pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); held = true; down(); });
  on(el, 'pointerup', u); on(el, 'pointercancel', u); on(el, 'lostpointercapture', u);
  on(el, 'keydown', e => { if ((e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) { held = true; down(); } } }); on(el, 'keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); u(); } });
}
export function doSync(d) { if (!d.sync()) toast(`SYNC geht nicht: ${d.track.name} liegt mehr als 8 % neben dem anderen Tempo. Nimm einen Track mit ähnlicher BPM-Zahl.`); }
export function setSplit(on) { E.setSplit(on); }
export function toggleQuant() { E.quant = !E.quant; toast(E.quant ? 'Quantize an: Cues und Loops rasten auf dem Beat ein.' : 'Quantize aus: Cues und Loops sitzen genau da, wo du drückst.'); }
export function toggleLock(i) { const d = E.decks[i]; d.setLock(!d.lock); store.set('lock', E.decks.map(x => x.lock)); toast(d.lock ? `KEY LOCK an Deck ${'AB'[i]}: Die Tonhöhe bleibt gleich, egal wie du das Tempo änderst.` : `KEY LOCK aus an Deck ${'AB'[i]}: Die Tonhöhe geht mit dem Tempo mit, wie bei Vinyl.`); }
export function togglePfl(i) { const d = E.decks[i]; d.setPfl(!d.pfl); if (d.pfl && !E.splitOn) toast('Vorhören hörst du nur mit Kopfhörern: setz sie auf und schalte SPLIT ein. Links liegt dann das Vorhören, rechts der Master.'); }

function jog(i, d) {
  const el = $('jog' + i); let last = null, rim = false, idle;
  const ang = e => { const r = el.getBoundingClientRect(); return [Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2), Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / r.width * 2]; };
  on(el, 'pointerdown', e => { if (e.button || !d.track) return; e.preventDefault(); el.setPointerCapture(e.pointerId); const [a, r] = ang(e); last = a; rim = r > .76; el.classList.add('held'); if (!rim) d.grab(); });
  on(el, 'pointermove', e => {
    if (last == null) return; const [a] = ang(e); let da = a - last; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; last = a;
    if (!rim) d.drag(da / (2 * Math.PI) * 1.8); else if (d.playing) { d.setBend(clamp(da * .9, -.08, .08)); clearTimeout(idle); idle = setTimeout(() => d.setBend(0), 70); } else d.drag(da / (2 * Math.PI) * .6);
  });
  const up = () => { if (last == null) return; last = null; el.classList.remove('held'); if (!rim) d.release(); else d.setBend(0); };
  on(el, 'pointerup', up); on(el, 'pointercancel', up);
}

/* Spuren in der Wellenform mit der Maus schieben: oben Deck A, unten Deck B. Die Spur bleibt unter dem Zeiger.
   Steht das Deck, sucht man so eine Stelle (man hört sie wie am Teller). Läuft es, spielt es weiter und verschiebt sich gegen das andere */
const PPS = 95, zug = [0, 0]; // Pixel pro Sekunde. zug: schon gezogen, aber noch nicht hörbar
function spuren() {
  const el = $('wave'); let z = null, tm;
  const setz = () => { clearTimeout(tm); if (!z) return; const s = zug[z.d.i]; zug[z.d.i] = 0; z.t = performance.now(); if (z.d.playing) z.d.schieb(s); else z.d.drag(s); };
  on(el, 'pointerdown', e => {
    if (e.button || z) return; const r = el.getBoundingClientRect(), d = E.decks[e.clientY < r.top + r.height / 2 ? 0 : 1]; if (!d.track || d.scr) return;
    el.setPointerCapture(e.pointerId); z = { d, x: e.clientX, t: 0, lief: d.playing }; el.classList.add('held'); if (!d.playing) d.grab();
  });
  on(el, 'pointermove', e => {
    if (!z) return; const d = z.d, s = (z.x - e.clientX) / PPS * (1 + d.v.tempo / 100); z.x = e.clientX; if (!s) return; if (d.scr) return d.drag(s);
    zug[d.i] += s; if (performance.now() - z.t > 90) setz(); else { clearTimeout(tm); tm = setTimeout(setz, 90); } // jeder Neustart ist ein winziger Schnitt, darum nicht bei jedem Pixel
  });
  const up = () => {
    if (!z) return; setz(); const { d, lief } = z, o = d.o; z = null; el.classList.remove('held'); d.release();
    if (lief && d.playing && o.playing && (d.synced || o.synced)) { const t = d.now + .03, q = o.beat(t) - d.beat(t); d.schieb((q - Math.round(q)) * d.bl); } // mit SYNC rastet sie auf dem Beat ein
  };
  on(el, 'pointerup', up); on(el, 'pointercancel', up);
}

export function paintDeck(d) {
  const i = d.i, t = d.track; if (!mounted || !t || !$('name' + i)) return; $('name' + i).textContent = t.name; $('name' + i).title = t.name; $('info' + i).textContent = [t.genre, t.cam ? `${t.key} / ${t.cam}` : t.ton && 'Tonart unsicher'].filter(Boolean).join(', ');
  $('deck' + i).classList.toggle('isown', !!t.own); d.ov = null;
}
export function overview(d, cv) {
  const w = cv.clientWidth, h = cv.clientHeight, q = devicePixelRatio || 1; if (!w) return null;
  const o = document.createElement('canvas'); o.width = w * q; o.height = h * q; const g = o.getContext('2d'); g.scale(q, q); const b = d.track.bins;
  g.fillStyle = d.i ? '#4db0ff' : '#ff6a55';
  for (let x = 0; x < w; x += 2) { let l = 0, m = 0; const a = x / w * b.n | 0, z = (x + 2) / w * b.n | 0; for (let k = a; k < z; k += 3) { l = Math.max(l, b.lo[k]); m = Math.max(m, b.mi[k], b.hi[k]); } const y = Math.max(l, m * .7) * (h - 9); g.globalAlpha = l > .4 ? 1 : .45; g.fillRect(x, h - y, 1.4, y); }
  g.globalAlpha = 1; g.fillStyle = '#fff'; for (const s of d.track.sections) g.fillRect(d.posOf(s.start) / d.dur * w, 0, 1.5, 7);
  o.w = w; return o;
}

const COL = [['#ff6a55', '#ffb3a6'], ['#4db0ff', '#b0dcff']];
export function fit(cv) { const q = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * q) || cv.height !== Math.round(h * q)) { cv.width = Math.round(w * q); cv.height = Math.round(h * q); } const g = cv.getContext('2d'); g.setTransform(q, 0, 0, q, 0, 0); return [g, w, h]; }
export function drawWave(clock, showGrid) {
  const [g, w, h] = fit($('wave')), H = h / 2, cx = w * .4, pps = PPS; g.clearRect(0, 0, w, h); if (!w) return;
  E.decks.forEach((d, i) => {
    if (!d.track) return; const b = d.track.bins, r = 1 + d.v.tempo / 100, p = clamp(d.pos(clock) + zug[i], 0, d.dur), base = H, dir = i ? 1 : -1, top = i ? H : 0;
    const P = [new Path2D(), new Path2D(), new Path2D()], k = r / pps * b.rate;
    for (let x = 0; x < w; x++) {
      const j = (p + (x - cx) / pps * r) * b.rate; if (j < 0 || j >= b.n) continue; let l = 0, m = 0, t = 0;
      for (let y = j | 0, z = Math.max(y + 1, (j + k) | 0); y < z; y++) { l = Math.max(l, b.lo[y] || 0); m = Math.max(m, b.mi[y] || 0); t = Math.max(t, b.hi[y] || 0); }
      [l * (H - 16), m * (H - 22) * .8, t * (H - 30) * .6].forEach((v, n) => P[n].rect(x, dir < 0 ? base - v : base, 1, v));
    }
    g.globalAlpha = d.level > .03 || !d.playing ? 1 : .6; g.fillStyle = COL[i][0]; g.fill(P[0]); g.fillStyle = COL[i][1]; g.fill(P[1]); g.fillStyle = '#fff'; g.fill(P[2]); g.globalAlpha = 1;
    if (d.loop) { const x0 = cx + (d.loop.a - p) / r * pps, x1 = cx + (d.loop.b - p) / r * pps; g.fillStyle = '#5fd08c40'; g.fillRect(x0, top, x1 - x0, H); }
    const b0 = Math.ceil((p - cx / pps * r - d.track.off) / d.bl), b1 = (p + (w - cx) / pps * r - d.track.off) / d.bl; g.font = '600 14px "Barlow Condensed",sans-serif';
    for (let n = Math.max(0, b0); n <= b1 && n <= d.track.beats; n++) {
      const x = cx + (d.posOf(n) - p) / r * pps, one = n % 4 === 0, ph = n % 32 === 0; if (!showGrid && !ph) continue;
      g.fillStyle = ph ? '#ffd21f' : one ? '#ffffffcc' : '#ffffff55'; const len = ph ? H : one ? 14 : 8; g.fillRect(x, i ? h - len : 0, ph ? 2 : 1, len);
      const s = d.track.sections.find(s => s.start === n); if (s) { g.fillStyle = '#ffd21f'; g.fillText(s.name, x + 6, i ? h - 5 : 13); }
    }
    d.hot.forEach((c, n) => { if (c != null) { const x = cx + (c - p) / r * pps; if (x > 0 && x < w) { g.fillStyle = COL[i][0]; g.beginPath(); g.moveTo(x - 6, i ? h : 0); g.lineTo(x + 6, i ? h : 0); g.lineTo(x, i ? h - 9 : 9); g.fill(); } } });
  });
  g.fillStyle = '#17181a'; g.fillRect(0, H - 1, w, 2); g.fillStyle = '#fff'; g.fillRect(cx - 1, 0, 2, h);
}

const mets = [0, 0, 0]; export let clip = 0;
function meter(id, n, v) { mets[n] = Math.max(v, mets[n] * .88); $(id).style.clipPath = `inset(${100 - clamp(mets[n], 0, 1) * 100}% 0 0 0)`; }
export function txt(id, s) { const e = $(id); if (e.textContent !== s) e.textContent = s; }
export function cls(id, c, on) { const l = $(id)?.classList; if (!l) return; if (l.contains(c) !== !!on) l.toggle(c, !!on); }
export function paintDesk(clock, L) {
  if (!$('plat1')) return; // Seite wird gerade gewechselt
  for (const k in CT) CT[k].paint();
  E.decks.forEach((d, i) => {
    if (!d.track) return; const b = d.beat(clock), p = d.pos(clock), play = d.playing;
    $('plat' + i).style.transform = `rotate(${p / 1.8 * 360 % 360}deg)`; txt('bpm' + i, de(d.eff, 1)); txt('tout' + i, sg(d.v.tempo, 2) + ' %'); txt('time' + i, '−' + mmss((d.dur - p) / d.rate));
    const q = Math.floor(b + 1e-6), bi = ((q % 4) + 4) % 4; [...$('beats' + i).children].forEach((e, n) => { if (n < 4) e.classList.toggle('on', b >= -.01 && n === bi && (play || n === 0)); });
    txt('phr' + i, `${d.section(b).name}, Takt ${(((Math.floor(q / 4)) % 8) + 8) % 8 + 1}/8`);
    cls('play' + i, 'on', play && !d.preview); cls('cue' + i, 'on', d.preview || (!play && Math.abs(p - d.cuePt) < .02)); cls('sync' + i, 'on', d.synced); cls('echo' + i, 'on', d.echo); cls('lock' + i, 'on', d.lock); cls('pfl' + i, 'on', d.pfl);
    d.hot.forEach((c, n) => { cls(`hc${i}${n}`, 'set', c != null); }); [4, 8, 16, 32].forEach(n => cls(`lp${i}${n}`, 'on', d.loop && d.loop.n === n));
    const cv = $('ov' + i); if (!d.ov || d.ov.w !== cv.clientWidth) d.ov = overview(d, cv);
    if (d.ov) { const [g, w, h] = fit(cv); g.clearRect(0, 0, w, h); g.drawImage(d.ov, 0, 0, w, h); g.fillStyle = '#17181a99'; g.fillRect(0, 8, p / d.dur * w, h); g.fillStyle = '#fff'; g.fillRect(p / d.dur * w - 1, 0, 2, h); }
    meter('met' + i, i, play ? Math.sqrt(d.rms()) * 1.25 : 0);
  });
  const pk = E.peak(); meter('metm', 2, pk * .8); clip = pk > 1.04 ? Math.min(60, clip + 6) : Math.max(0, clip - .4);
  cls('split', 'on', E.splitOn); cls('quant', 'on', E.quant); for (const k in koppel) cls('kop' + k, 'on', koppel[k]); drawWave(clock, L.grid);
  if (A.playing && B.playing && !A.waiting && !B.waiting) {
    const ms = E.err(B), gap = E.tempoGap(B), tol = L.tol; $('phasedot').style.left = clamp(50 + ms / 2.4, 2, 98) + '%'; $('phasezone').style.left = 50 - tol / 2.4 + '%'; $('phasezone').style.width = tol / 1.2 + '%';
    txt('phasetxt', Math.abs(ms) <= tol ? (Math.abs(gap) > .15 ? `Beats passen gerade, aber B ist ${de(Math.abs(gap), 2)} % ${gap > 0 ? 'schneller' : 'langsamer'} und driftet weg` : 'Beats liegen übereinander') : `B kommt ${Math.round(Math.abs(ms))} ms zu ${ms > 0 ? 'früh: abbremsen' : 'spät: anschieben'}`);
  } else { txt('phasetxt', 'Zieh an einer Spur, um sie zu verschieben. Laufen beide, siehst du hier, ob die Beats passen.'); $('phasedot').style.left = '50%'; }
}

// Beim Öffnen des Pults: Regler anbinden. Die zurückgegebene Funktion räumt wieder auf.
export function mountDesk() {
  ac = new AbortController(); mounted = true; Object.assign(koppel, store.get('koppel', {})); const pct = x => Math.round(x * 100) + ' %';
  E.decks.forEach((d, i) => {
    for (const k of ['gain', 'hi', 'mid', 'low', 'filt']) regCtl(k + i, { get: () => d.v[k], set: x => d.set(k, x), det: .06, txt: pct });
    regCtl('vol' + i, { kind: 'v', abs: true, min: 0, get: () => d.v.vol, set: x => d.set('vol', x), txt: pct });
    regCtl('tempo' + i, { kind: 'v', inv: true, min: -8, max: 8, step: .05, get: () => d.v.tempo, set: x => d.set('tempo', x), txt: x => sg(x, 2) + ' %' });
    hold('cue' + i, () => d.cueDown(), () => d.cueUp());
    hold('nm' + i, () => d.setBend(-.04), () => d.setBend(0)); hold('np' + i, () => d.setBend(.04), () => d.setBend(0));
    jog(i, d); paintDeck(d);
  });
  regCtl('xf', { kind: 'h', abs: true, det: .06, get: () => E.xf, set: x => E.setXf(x), txt: pct });
  regCtl('master', { min: 0, def: .8, get: () => E.mv, set: x => E.setMaster(x), txt: pct });
  spuren(); keys(); applyLevel();
  return () => { mounted = false; ac.abort(); zug.fill(0); E.decks.forEach(d => { d.release(); d.setBend(0); d.cueUp(); }); };
}

function keys() {
  const nud = { a: [A, -.04], s: [A, .04], k: [B, -.04], l: [B, .04] }, off = e => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey;
  on(window, 'keydown', e => {
    if (off(e)) return; const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'arrowright') { E.setXf(E.xf + (k === 'arrowleft' ? -.08 : .08)); E.emit('touch', 'xf'); e.preventDefault(); return; }
    if (e.repeat) return;
    if (k === 'q') A.toggle(); else if (k === 'p') B.toggle(); else if (k === 'w') A.cueDown(); else if (k === 'o') B.cueDown(); else if (nud[k]) nud[k][0].setBend(nud[k][1]);
    else if ('1234'.includes(k)) A.hotCue(+k - 1); else if ('7890'.includes(k)) B.hotCue('7890'.indexOf(k)); else if (k === 't') E.emit('tap'); else if (k === 'e') toggleLock(0); else if (k === 'i') toggleLock(1);
  });
  on(window, 'keyup', e => { const k = e.key.toLowerCase(); if (k === 'w') A.cueUp(); else if (k === 'o') B.cueUp(); else if (nud[k]) nud[k][0].setBend(0); });
}
