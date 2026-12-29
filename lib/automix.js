/* „Zuschauen“: Die App mischt eigene Songs selbst. Ein Übergang ist ein fester Plan aus Schritten und Kurven über den Beats
   (0 = der neue Song startet). Alle Regler folgen nur aus der Stelle im Plan, darum kann man anhalten, springen und wiederholen. */
import { E, A, clamp } from './engine';
import { leg, want, Co } from './coach';
import { stopLesson } from './ablauf';
import { G } from './gruende';
import { boot, training } from './schleife';
import { drops, merk, nah, passt, songs, voll } from './songs';
import { bereit } from './kiste';
import { nav, signal, store, toast } from './speicher';
import { AB, de, sg, wait } from './format';

export const sAuto = signal(null);
export const REGLER = [['vol', 'Fader'], ['low', 'LOW'], ['mid', 'MID'], ['hi', 'HIGH'], ['filt', 'FILTER']];

/* Ein Handgriff nach dem anderen: a(Regler, Deck, von Beat, bis Beat, was passiert, warum). M läuft, N ist der neue Song.
   mit: weitere Regler, die zur selben Zeit laufen. Das bleibt ein Handgriff mit einem Popup, an beiden Reglern sitzt ein Ring.
   Jeder Schritt wird bis zu 16 Beats vorher angekündigt, aber erst wenn der Handgriff davor fertig ist. */
const a = (k, wer, b, bis, titel, warum, mit = []) => ({ k, wer, b, bis, titel, warum, mit });
const s = (kurz, t, ...h) => ({ kurz, t, a: h, b: h[0].b, bis: h.at(-1).bis });
const sTempo = b => s('Tempo angleichen', p => `Deck ${p.n}: Tempo angleichen`, a('tempo', 'N', b, b + 8, G.tempo[0], p => Math.abs(p.tempo) < .05 ? 'Beide Songs sind schon gleich schnell. Der Fader kann auf 0 stehen bleiben.' : `Der neue Song hat ${de(p.N.track.bpm, 0)} BPM, der laufende ${de(p.M.eff, 0)}. Ungleich schnell stolpern die Kicks übereinander.`));
const sZu = b => s('Bass zu', p => `Deck ${p.n}: LOW ganz raus`, a('low', 'N', b, b + 8, ...G.zu));
const sStart = s('PLAY auf die Eins', p => `Deck ${p.n} startet`, a('play', 'N', 0, 1, G.start[0], p => p.n0 ? `Los geht es bei Takt ${p.n0 / 4 + 1}, erst dort läuft die Kick durch. Am Pult setzt du dafür vorher den Cue-Punkt.` : G.start[1]));
const sHoch = (b, e) => s('Fader hoch', p => `Kanalfader ${p.n} langsam hoch`, a('vol', 'N', b, e, ...G.hoch));
const tempoR = { 8: 'Zügig', 16: 'Ruhig', 32: 'Langsam' };
const sRunter = r => s('Alter Fader runter', p => `Kanalfader ${p.m} runter, ${r.l / 4} Takte`, a('vol', 'M', r.e - r.l, r.e, `${tempoR[r.l]} runter, ${r.l / 4} Takte`, r.warum));
// Fader und ein zweiter Regler vom alten Deck zusammen
const sRunterMit = (r, k, name, was) => s('Alten Song ausblenden', p => `Fader ${p.m} und ${name} ${p.m} zusammen, ${r.l / 4} Takte`, a('vol', 'M', r.e - r.l, r.e, `${tempoR[r.l]} raus, ${r.l / 4} Takte`, `${was} ${r.warum}`, [[k, 'M']]));
// Basstausch: bei viel Platz mit kurzer Lücke, sonst beide Regler zugleich, die Mitte der Bewegung liegt genau auf der Eins
const bassM = r => r.luftig ? [[60, 0], [63, -1]] : [[63, 0], [65, -1]], bassN = r => r.luftig ? [[64, -1], [65, 0]] : [[63, -1], [65, 0]];
const sBass = r => r.luftig ? s('Bass tauschen', p => `Basstausch: erst ${p.m} raus, dann ${p.n} rein`, a('low', 'M', 60, 63, 'Bass raus', 'Hier ist viel Platz. Ein Takt ganz ohne Bass baut darum Spannung auf.'), a('low', 'N', 64, 65, 'Bass rein', 'Genau auf der Eins. Nach der kurzen Lücke schlägt der neue Bass richtig ein.'))
  : s('Bass tauschen', p => `Basstausch: ${p.m} raus und ${p.n} rein, gleichzeitig`, a('low', 'M', 63, 65, p => `${p.m} raus, ${p.n} rein`, 'Genau auf der Eins. So reißt der Druck nicht ab, und es dröhnen nie zwei Bässe. Am Pult verbindet ⇅ die beiden.', [['low', 'N']]));
const LEER = { M: { vol: [[0, 1]] }, N: {} };

// bau(r) macht aus dem Ausblenden r = { l: Länge, e: Ende, warum } den ganzen Plan. voll: wie viel vom alten Song nach dem Basstausch noch übrig ist
export const TECHNIK = {
  bass: {
    n: 'Basstausch', d: 'Der Klassiker: erst ohne Bass einblenden, dann den Bass tauschen.', max: 130, voll: 1,
    bau: r => { // r.eng: schon beim Einblenden zu voll, also Mitten sofort mit zurück. Sonst erst nach dem Basstausch, und bei viel Platz gar nicht
      const [f, z] = [r.e - r.l, r.e], paar = r.l === 16 && !r.eng, mitHi = r.l === 16 && r.eng;
      return {
        M: { low: bassM(r), ...(r.eng ? { mid: [[16, 0], [40, -.5]] } : paar && { mid: [[76, 0], [86, -.5]] }), ...(r.l > 8 && { hi: mitHi ? [[f, 0], [z, -.8]] : paar ? [[76, 0], [86, -.5]] : [[76, 0], [82, -.5]] }), vol: [[f, 1], [z, 0]] },
        N: { low: [[-28, 0], [-20, -1], ...bassN(r)], vol: [[16, 0], [40, 1]] },
        s: [sTempo(-52), sZu(-28), sStart,
          r.eng ? s('Fader hoch, MID zurück', p => `Fader ${p.n} hoch und MID ${p.m} zurück, gleichzeitig`, a('vol', 'N', 16, 40, p => `${p.n} kommt, ${p.m} macht Platz`, 'Beide Songs sind in den Mitten voll. Darum geht der alte genau so schnell zurück, wie der neue kommt.', [['mid', 'M']])) : sHoch(16, 40), sBass(r),
          ...(paar ? [s('MID und HIGH zurück', p => `MID ${p.m} und HIGH ${p.m} zusammen zurück`, a('mid', 'M', 76, 86, 'Beide etwas zurück', 'Jetzt führt der neue Song. Der alte macht in den Mitten und Höhen zugleich Platz, sonst kippt der Klang.', [['hi', 'M']]))] : []),
          ...(r.l === 32 ? [s('HIGH zurück', p => `HIGH ${p.m} etwas zurück`, a('hi', 'M', 76, 82, 'Höhen etwas zurück', 'Zwei Hi-Hats übereinander zischen. Jetzt soll man die neue hören.'))] : []),
          mitHi ? sRunterMit(r, 'hi', 'HIGH', 'Die Höhen gehen gleich mit, sonst zischt der alte Song bis zum Schluss.') : sRunter(r)]
      };
    }
  },
  kick: {
    n: 'Kick-Tausch', d: 'Für harte Kicks: LOW und MID tauschen, weil verzerrte Kicks auch in den Mitten sitzen.', max: 130, voll: .85,
    bau: r => {
      const [b, e] = r.l === 8 ? [76, 80] : [76, 86];
      return {
        M: { low: bassM(r), mid: [[b, 0], [e, -.7]], vol: [[r.e - r.l, 1], [r.e, 0]] },
        N: { low: [[-28, 0], [-20, -1], ...bassN(r)], mid: [[-28, 0], [-20, -.6], [b, -.6], [e, 0]], vol: [[16, 0], [40, 1]] },
        s: [sTempo(-52), s('LOW und MID zu', p => `Deck ${p.n}: LOW ganz raus, MID etwas zurück`, a('low', 'N', -28, -20, 'LOW raus, MID zurück', 'Verzerrte Kicks sitzen auch in den Mitten. Nur LOW würde sie nicht leise machen.', [['mid', 'N']])), sStart, sHoch(16, 40), sBass(r),
          s('Mitten überblenden', p => `Mitten: ${p.m} runter und ${p.n} hoch, gleichzeitig`, a('mid', 'M', b, e, p => `${p.m} runter, ${p.n} hoch`, `${r.l === 8 ? 'In einem Takt, weil der alte Song gleich raus muss.' : 'Langsam, dann hört man keinen Sprung.'} Einzeln hättest du kurz ein Loch oder doppelte Mitten. Am Pult hilft ⇅.`, [['mid', 'N']])), sRunter(r)]
      };
    }
  },
  filter: {
    n: 'Filter-Übergang', d: 'Der alte Song wird immer dünner, bis nur noch ein Zischen bleibt.', max: 130, voll: .8,
    bau: r => ({
      M: { filt: [[48, 0], [68, .6], [r.e - r.l, .6], [r.e, .95]], vol: [[r.e - r.l, 1], [r.e, 0]] },
      N: { low: [[-28, 0], [-20, -1], [80, -1], [81, 0]], vol: [[16, 0], [32, 1]] },
      s: [sTempo(-52), sZu(-28), sStart, sHoch(16, 32),
        s('Filter auf', p => `FILTER ${p.m} langsam nach rechts`, a('filt', 'M', 48, 68, 'Langsam nach rechts', 'Der alte Song wird von unten her dünner. Zuerst verschwindet sein Bass.')),
        s('Neuer Bass rein', p => `LOW ${p.n} auf die Mitte`, a('low', 'N', 80, 81, 'Bass rein', 'Der Filter hat den alten Bass schon entfernt. Der Platz ist frei, und der neue schlägt richtig ein.')),
        sRunterMit(r, 'filt', 'FILTER', 'Der Filter dreht dabei weiter auf, so wird der Rest immer dünner.')]
    })
  },
  echo: {
    n: 'Echo-Schnitt', d: 'Mit Absicht schnell: Echo an, und auf der Eins knallt der Drop des neuen Songs rein.', max: 36, voll: 1,
    bau: () => ({
      ende: 36, M: { vol: [[0, 1], [.5, 0]], echo: [[-8, 1], [24, 0]] },
      N: { vol: [[-36, 0], [-28, 1]] },
      s: [sTempo(-60), s('Fader schon hoch', p => `Deck ${p.n}: Kanalfader schon mal hoch`, a('vol', 'N', -36, -28, 'Schon mal hoch', 'Das Deck steht noch, man hört also nichts. So ist der Drop gleich sofort voll da.')),
        s('Echo und Schnitt', p => `Echo an, dann auf der Eins wechseln`, a('echo', 'M', -8, -6, 'Echo an', 'Es füllt gleich die Lücke, wenn der alte Song plötzlich weg ist.'), a('play', 'N', 0, 2, p => `PLAY ${p.n}, Fader ${p.m} zu`, 'Beides genau auf der Eins. Der Drop knallt rein, und vom alten Song klingt nur noch das Echo nach.', [['vol', 'M']])),
        s('Echo aus', p => `ECHO ${p.m} wieder aus`, a('echo', 'M', 24, 26, 'Echo aus', 'Sonst hallt es beim nächsten Song auf diesem Deck gleich wieder mit.'))]
    })
  }
};

/* Wie schnell muss der alte Song raus? Das hängt vom Songpaar ab: Wie voll sind beide nach dem Basstausch in den Mitten,
   beißen sich die Tonarten, und kommt bald ein Break? Der Fader ist immer am Ende einer 4-Takt-Gruppe unten. */
export function dichte(t, von, bis) { // Mitten zwischen den Kicks, da sitzen Melodie, Stimme und Flächen. 0…1
  const B = t.bins, bs = 60 / t.bpm, l = []; if (!B) return .38;
  for (let k = von; k < bis; k++) for (let i = (t.off + (k + .45) * bs) * B.rate | 0, e = (t.off + (k + .9) * bs) * B.rate; i < e && i < B.n; i++) l.push(B.mi[i]);
  return l.sort((a, b) => a - b)[l.length >> 1] || 0;
}
const pause1 = (t, ab) => Math.min(...t.sections.filter(x => x.name === 'Break' && x.start - ab >= 64).map(x => x.start - ab)); // nächster Break, in Beats ab Stelle ab
export function ausblenden(key, M, N, x, n0) {
  const d = dichte(M, x + 64, x + 96) * TECHNIK[key].voll + dichte(N, n0 + 64, n0 + 96), beisst = !!M.cam && !!N.cam && !passt(M, N), bN = pause1(N, n0), bM = pause1(M, x);
  let k = d > VOLL ? 0 : d > LUFT ? 1 : 2, warum = ['Beide Songs sind hier in den Mitten sehr voll. Zusammen wird das schnell Matsch, also zügig raus.', 'Beide Songs haben hier noch etwas Platz füreinander. Ein ruhiges Ausblenden passt, zu lange wäre zu voll.', 'Hier ist viel Platz in den Mitten. Die beiden stören sich nicht und dürfen länger zusammen laufen.'][k];
  if (beisst && k) { k--; warum = 'Die Tonarten beißen sich. Darum lässt du den alten Song nicht so lange mitlaufen.'; }
  const grenze = Math.min(bN, bM), E = [96, 112, 128], wunsch = E[k]; while (k && E[k] > grenze) k--;
  if (E[k] < wunsch) warum = bN <= bM ? 'Im neuen Song kommt gleich der Break. Der wirkt nur, wenn der alte Song bis dahin weg ist.' : 'Im alten Song kommt gleich der Break. Der würde den neuen stören, also muss er vorher raus.';
  const vorn = dichte(M, x + 16, x + 56) + dichte(N, n0 + 16, n0 + 56);
  return { l: [8, 16, 32][k], e: E[k], warum, d, vorn, eng: vorn > ENG, luftig: d <= LUFT };
}
const VOLL = .88, LUFT = .7, ENG = .84; // an den eigenen Songs eingestellt
const REIHE = ['bass', 'filter', 'kick', 'echo'];

export const opt = { technik: '', halt: false, ganz: false, erst: '', dann: '' };
let kette = Promise.resolve();
const lege = (i, id) => kette = kette.catch(() => { }).then(() => leg(i, id)); // nacheinander, damit immer der zuletzt gewünschte Song liegen bleibt
const Z = { an: false, nr: 0, pid: 0, plan: null, solo: null, pause: false, gehalten: -1, zahl: 0, iv: 0, laedt: false };
export const plan = () => Z.plan || Z.solo;
export const stelle = () => { const p = plan(); return p ? (Z.pause ? Z.t : p.M.playing ? p.M.beat() - p.x : p.ende) : 0; };

// Kurvenwert an Stelle t, weich zwischen den Punkten. Schalter (Echo) springen.
export function wert(pts, t, hart) {
  if (hart) { let v = 0; for (const [b, x] of pts) if (t >= b) v = x; return v; }
  if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i], k = (t - a) / (b - a); return x === 1 && y === 0 && b - a >= 8 ? Math.cos(k * Math.PI / 2) : x + (y - x) * k * k * (3 - 2 * k); } return pts.at(-1)[1];
}
export const kurve = (p, wer, k) => p.k[wer][k] || LEER[wer][k] || [[0, 0]];
export const spuren = p => [...REGLER, ['echo', 'ECHO']].filter(([k]) => k === 'vol' || p.k.M[k] || p.k.N[k]);

// Welcher Schritt ist angesagt, und welcher Handgriff darin ist gerade dran?
const schritt = (p, t) => p.s.findLastIndex(x => x.an <= t);
export function popups(p, t) {
  const x = p.s[schritt(p, t)]; if (!x) return [];
  return x.a.map((h, n) => ({ id: h.k + p[h.wer].i, mit: h.mit.map(([k, wer]) => k + p[wer].i), titel: typeof h.titel === 'function' ? h.titel(p) : h.titel, warum: typeof h.warum === 'function' ? h.warum(p) : h.warum, stand: t >= h.bis ? 'fertig' : t >= h.b - .35 ? 'jetzt' : 'gleich', rest: Math.max(1, Math.ceil(h.b - t - .02)), nr: x.a.length > 1 ? n + 1 : 0, von: n ? Math.max(x.an, x.a[n - 1].bis) : x.an, b: h.b, bis: h.bis }));
}

function regler(p, t) {
  const h = p.s[0].a[0], x = p.tempo * wert([[h.b, 0], [h.bis, 1]], t); if (p.N.v.tempo !== x && !p.N.playing) p.N.set('tempo', x);
  for (const [wer, d] of [['M', p.M], ['N', p.N]]) {
    for (const [k] of REGLER) { const v = wert(kurve(p, wer, k), t); if (Math.abs(d.v[k] - v) > .0005) d.set(k, v); }
    const e = !!wert(p.k[wer].echo || [[0, 0]], t, true); if (d.echo !== e) d.setEcho(e);
  }
}

// Welcher Song passt als Nächster, und mit welcher Technik?
// Ausstieg: Danach laufen noch 34 Takte, so viel braucht das längste Ausblenden. Am liebsten ohne Break in dieser Zeit
function aus(t, ab = 96) {
  for (const [min, frei, vor] of [[.6, 128, 16], [.6, 0, 16], [.5, 128, 16], [.5, 0, 16], [.4, 0, 16], [.3, 0, 16], [.5, 0, 0]]) for (let x = Math.floor((t.beats - 136) / 32) * 32; x >= Math.max(ab, frei && t.beats / 2); x -= 32) if (pause1(t, x) >= frei && voll(t, x - vor, x + 64, min)) return x;
  return null;
}
// Einstiege: Abschnitte, ab denen die Kick durchläuft und so bald kein Break kommt. Das muss nicht der Anfang vom Song sein, viele Intros haben noch keine Kick
const einstiege = t => t.sections.map(x => x.start).filter(b => voll(t, b, b + 64, .55) && !t.sections.some(x => x.name === 'Break' && x.start >= b && x.start < b + 96));
// Für den Echo-Schnitt: erst die erkannten Drops, dann jede Stelle, an der die Kick nach mindestens 8 Takten Pause voll zurückkommt
const einschlaege = t => [...drops(t).map(x => x.d), ...Array.from({ length: t.beats / 16 | 0 }, (_, i) => i * 16).filter(b => b >= 32 && voll(t, b, b + 48) && !voll(t, b - 32, b - 16, .5) && !voll(t, b - 16, b, .5))];
const VORLAUF = 76; // so viele Beats vor dem Start kann die Vorbereitung beginnen
export const taugt = t => !!t.own && !!t.druck?.length && t.sections.length > 2 && aus(t) != null;
function waehle(M) {
  const key = opt.technik || REIHE[Z.zahl % REIHE.length], keys = [key, ...REIHE.filter(r => r !== key)];
  const passtTempo = t => Math.abs(M.eff / t.bpm - 1) * 100 <= (t.id === opt.dann ? 12 : 8), /* Wunschsongs dürfen weiter weg liegen, Key Lock hält die Tonhöhe */ weit = (t, n0, k) => aus(t, n0 + TECHNIK[k].max + 16 + VORLAUF) != null;
  const n0 = (t, k) => (k === 'echo' ? einschlaege(t) : einstiege(t)).find(b => weit(t, b, k));
  const fern = t => Math.abs(M.eff / t.bpm - 1) > .04, geht = k => songs(t => t !== M.track && passtTempo(t) && n0(t, k) != null).sort((a, b) => fern(a) - fern(b)), // ähnliches Tempo zuerst
    nimm = (t, k) => ({ t, key: k, n0: n0(t, k) });
  if (opt.dann && opt.dann !== M.track.id) {
    for (const k of keys) { const t = geht(k).find(t => t.id === opt.dann); if (t) { if (opt.technik && k !== opt.technik) toast(`${t.name} geht hier nur mit „${TECHNIK[k].n}“.`); return nimm(t, k); } }
    toast(`${E.get(opt.dann)?.name || 'Dein Wunschsong'} lässt sich hier nicht einmischen, das Tempo liegt zu weit weg. Ich nehme einen anderen.`); opt.dann = '';
  }
  for (const k of keys) { const l = geht(k); if (l.length) return nimm(l.slice(0, 4).find(t => passt(t, M.track)) || l[0], k); }
  return null;
}
function planen(M, w) {
  const N = M.o, T = TECHNIK[w.key], tempo = want(N), von = w.key === 'echo' ? -72 : -64, x = (M.playing && aus(M.track, M.beat() - von + 2)) || aus(M.track), r = ausblenden(w.key, M.track, N.track, x, w.n0), k = T.bau(r);
  k.s.forEach((x, i) => { x.an = Math.max(x.b - 16, i ? k.s[i - 1].bis + 2 : -1e9); }); // ab hier ist der Schritt angekündigt
  return { M, N, m: AB[M.i], n: AB[N.i], von, x, n0: w.n0, key: w.key, k, r, ende: k.ende || r.e + 2, s: k.s, tempo, mTempo: M.v.tempo, mt: M.track, nt: N.track, nr: Z.zahl + 1, id: ++Z.pid };
}

// An eine Stelle des Plans springen. Beide Decks starten zur selben Uhrzeit und liegen darum genau übereinander.
function setze(t, spiel = true) {
  const p = Z.plan; p.M.halt(); p.N.halt(); p.M.synced = p.N.synced = false;
  p.M.p0 = p.M.posOf(p.x + t); p.N.p0 = p.N.posOf(p.n0 + Math.max(0, t)); regler(p, t); Z.t = t; Z.pause = !spiel; if (!spiel) return;
  const at = E.ctx.currentTime + .08; p.M.play(at); if (t >= 0) p.N.play(at);
}
const griffe = p => p.s.flatMap(x => x.a);
export function springe(t) { Z.weiter = null; if (!Z.an) return; if (!Z.plan) { if (!Z.solo) return; zurueck(t); return; } Z.gehalten = griffe(Z.plan).findLastIndex(h => h.b <= t + .01); setze(clamp(t, Z.plan.von, Z.plan.ende - 1)); melde(); }
export function pause() { if (!Z.an || Z.laedt) return; if (Z.pause) { Z.solo ? soloWeiter() : setze(Z.weiter ?? Z.t); Z.weiter = null; } else if (Z.plan) { setze(stelle(), false); } else if (Z.solo) { Z.pause = true; Z.solo.N.halt(); } melde(); }
const soloWeiter = () => { Z.pause = false; Z.solo.N.play(); };
async function zurueck(t) { // letzten Übergang wiederholen, auch wenn das alte Deck schon neu belegt ist
  const p = Z.solo, id = ++Z.nr; Z.laedt = true; Z.solo = null; p.N.halt(); p.M.halt();
  if (p.M.track !== p.mt && !await lege(p.M.i, p.mt.id)) return stopp(); if (id !== Z.nr) return;
  p.M.set('tempo', p.mTempo); Z.zahl--; Z.laedt = false; Z.plan = p; Z.pause = false; springe(t);
}
export const nochmal = () => springe(plan()?.von);
export function weiter() { // laufenden Übergang abkürzen oder zum nächsten vorspulen
  if (!Z.an || Z.laedt) return; if (!Z.plan) { Z.vor = true; return; } const t = stelle(); if (t < Z.plan.s[0].b) return setze(Z.plan.s[0].b - 1); setze(Z.plan.ende - .5); Z.vor = true;
}

function fertig() {
  const p = Z.plan; Z.plan = null; Z.solo = p; Z.zahl++; Z.weiter = null; p.M.halt(); p.M.setEcho(false); regler(p, p.ende); for (const [k] of REGLER) p.M.set(k, 0); Z.ab = p.N.beat(); if (opt.dann === p.nt.id) opt.dann = ''; naechster(p.N);
}
const wunsch = () => opt.technik + '|' + opt.dann;
async function naechster(M, sofort) {
  const id = ++Z.nr; if (!sofort) { while (M.beat() - Z.ab < 16 && !Z.vor) { await wait(100); if (id !== Z.nr) return; } }
  Z.vor = false; const w = waehle(M), ws = wunsch(); if (!w) { toast('Zu diesem Tempo passt gerade kein anderer Song von dir.'); return stopp(); }
  Z.laedt = !Z.solo; melde(); if (!await lege(1 - M.i, w.t.id)) return stopp(); if (id !== Z.nr) return; if (ws !== wunsch()) { Z.vor = true; return naechster(M, sofort); } merk([w.t.id]); // Auswahl hat sich beim Laden geändert
  const N = M.o; for (const [k] of REGLER) N.set(k, 0); N.setLock(true); const p = planen(M, w); N.p0 = N.cuePt = N.posOf(p.n0);
  while (Z.pause && !sofort) { await wait(100); if (id !== Z.nr) return; if (ws !== wunsch()) { Z.vor = true; return naechster(M); } }
  if (!opt.ganz && !sofort) { const k = Math.floor((p.x + p.von - M.beat()) / 32) * 32; if (k > 0) M.jump(k); } // Phrase bleibt Phrase, darum fällt der Sprung kaum auf
  Z.laedt = false; Z.solo = null; Z.gehalten = -1; Z.plan = p; if (sofort) setze(opt.ganz ? -p.x : p.von); melde();
}
export async function los() {
  boot(); stopLesson(true); clearInterval(Z.iv); const id = ++Z.nr; Object.assign(Z, { an: true, plan: null, solo: null, pause: false, zahl: 0, laedt: true, vor: false, weiter: null }); melde();
  while (!A?.track) await wait(30); E.ctx.resume(); await Promise.race([bereit, wait(3000)]); if (id !== Z.nr) return; training.on = true;
  E.decks.forEach(d => { d.reset(); d.setLock(true); }); E.setXf(0); E.setSplit(false);
  const l = songs(t => aus(t) != null), w = opt.dann && E.get(opt.dann), a = l.find(t => t.id === opt.erst) || l.find(t => t !== w && (w ? nah(t, w) : l.some(u => u !== t && nah(t, u)))) || l.find(t => t !== w); if (!a || l.length < 2) { toast('Dafür brauche ich mindestens zwei eigene Songs mit durchlaufender Kick.'); return stopp(); }
  if (!await lege(0, a.id)) return stopp(); if (id !== Z.nr) return; merk([a.id]); Z.iv = setInterval(tick, 20); naechster(E.decks[0], true);
}
export function stopp(behalten) {
  clearInterval(Z.iv); Z.nr++; const war = Z.an; Object.assign(Z, { an: false, plan: null, solo: null, pause: false, laedt: false }); training.on = false; if (!war || !E) return sAuto.set(null);
  E.decks.forEach(d => d.reset()); const s = store.get('lock', []); E.decks.forEach((d, i) => d.setLock(!!s[i])); if (!behalten) A.set('vol', 1); sAuto.set(null);
}
export function selbst() { // dieselben zwei Songs am Pult, kurz vor dem Übergang
  const p = plan(); if (!p || Z.laedt || p.M.track !== p.mt) return; const { M, N, x, mTempo } = p; stopp(true);
  M.set('tempo', mTempo); N.set('tempo', 0); M.set('vol', 1); M.p0 = M.cuePt = M.posOf(Math.max(0, x - 48)); N.p0 = N.cuePt = N.track.off; M.fresh = N.fresh = true; Co.lead = M.i; Co.rec = Co.rep = null; Co.played = [M.track.id]; nav('/'); toast('Du bist dran: dieselben zwei Songs, kurz vor dem Übergang.');
}
export function neuWaehlen() { const p = Z.plan; if (!Z.an) return; melde(); if (p && !Z.laedt && stelle() >= p.s[0].b - 1) toast('Gilt ab dem nächsten Übergang.'); else if (p && !Z.laedt) { const t = stelle(); Z.plan = null; Z.laedt = true; umlegen(p.M, t); } } // Auswahl geändert, bevor der Übergang beginnt
async function umlegen(M, t) { const id = ++Z.nr, w = waehle(M), ws = wunsch(); if (!w || !await lege(1 - M.i, w.t.id)) return stopp(); if (id !== Z.nr) return; if (ws !== wunsch()) return umlegen(M, t); const N = M.o; for (const [k] of REGLER) N.set(k, 0); N.setLock(true); const p = planen(M, w); N.p0 = N.posOf(p.n0); Z.plan = p; Z.gehalten = -1; Z.laedt = false; if (!M.playing || M.beat() - p.x > p.von) setze(p.von); melde(); }

let z = 0;
function tick() {
  if (++z % 5 === 0) melde(); const p = Z.plan; if (!p || Z.pause) return; const t = p.M.beat() - p.x;
  if (opt.halt) { const l = griffe(p), i = l.findIndex((h, i) => i > Z.gehalten && t >= h.b - .3); if (i >= 0) { const b = l[i].b; Z.gehalten = l.findLastIndex(h => h.b <= b); setze(b - .3, false); Z.weiter = b - 4; return melde(); } }
  if (!p.N.playing && t > -8 && t < 0 && p.M.now >= p.M.t0) p.N.play(p.M.timeOf(p.x)); // Start weit im Voraus planen, damit er auch bei Rucklern auf der Eins sitzt
  regler(p, t); if (t >= p.ende || !p.M.playing) fertig();
}

let alt = '';
function melde() {
  if (!Z.an) return; const p = plan(), T = p && TECHNIK[p.key], t = stelle(), da = p && !Z.laedt, i = !da ? -1 : Z.solo ? p.s.length : schritt(p, t), x = p?.s[i], nx = p?.s[i + 1];
  const pops = da && !Z.solo ? popups(p, t) : [], dran = pops.find(h => h.stand !== 'fertig') || pops.at(-1);
  const kopf = !da ? { meta: 'Zuschauen', t: 'Songs werden aufgelegt …' } : Z.solo ? { meta: `Übergang ${p.nr}, ${T.n}`, t: `Geschafft. ${p.nt.name} läuft jetzt allein.`, dann: 'Nächster Übergang' }
    : { meta: `Übergang ${p.nr}, ${T.n}${x ? `, Schritt ${i + 1} von ${p.s.length}` : ''}`, t: x ? x.t(p) : `${p.mt.name} läuft`, dann: nx ? nx.kurz : 'Neuer Song läuft allein' };
  const v = { kopf, dann: opt.dann, pause: Z.pause, laedt: Z.laedt, solo: !!Z.solo, id: p?.id, kann: !!da && p.M.track === p.mt, pops, fokus: dran?.id, i, key: p?.key, schritte: p?.s.map(s => ({ b: s.b, an: Math.max(s.an, p.von), k: s.kurz })) || [], decks: E.decks.map(d => ({ name: d.track?.own ? d.track.name : '', bpm: de(d.eff, 1), tempo: sg(d.v.tempo, 1), orig: de(d.track?.bpm || 0, 0), cam: d.track?.cam || '', an: d.playing && !d.waiting, echo: d.echo })) };
  const k = JSON.stringify(v); if (k !== alt || !sAuto.get()) { alt = k; sAuto.set(v); }
}
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') window.__auto = { ausblenden, Z, opt, TECHNIK, los, stopp, stelle, plan, springe, pause, weiter, nochmal, wert, kurve };
