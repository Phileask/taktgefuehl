/* Tonart für eigene Musik. Harte Kicks und verzerrte Bässe täuschen oft Töne vor, darum stimmen acht Auswertungen ab.
   Nur wenn sie sich fast einig sind, gilt die Tonart als sicher. Sonst bleibt es bei einer Vermutung. */
const NAME = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], MOLL = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const N = 8192, H = 4096, SEG = 43; // FFT-Länge, Schritt, Fenster pro Songteil (rund 16 Sekunden)
export const TON = 2; // hochzählen, wenn sich die Erkennung ändert: gemerkte Songs werden dann neu ausgewertet

const norm = v => { const m = v.reduce((a, b) => a + b) / 12, z = v.map(x => x - m), l = Math.hypot(...z) || 1; return z.map(x => x / l); };
const profil = (dur, moll) => [dur, moll].flatMap(p => NAME.map((_, r) => norm(NAME.map((_, i) => p[(i - r + 12) % 12]))));
const PROFILE = [ // wie stark jeder Ton in Dur und Moll vorkommt, zwei Muster aus elektronischer Musik
  profil([1, .29, .5, .4, .6, .56, .32, .8, .31, .45, .42, .39], [1, .31, .44, .58, .33, .49, .29, .78, .43, .29, .53, .32]),
  profil([1, 0, .42, 0, .53, .37, 0, .77, 0, .38, .21, .3], [1, 0, .36, .39, 0, .38, 0, .74, .27, 0, .42, .23])];
const beste = (p, v) => { const z = norm(v); let k = 0, w = -2; p.forEach((q, i) => { let s = 0; for (let j = 0; j < 12; j++) s += q[j] * z[j]; if (s > w) { w = s; k = i; } }); return [k, w]; };
const nenne = k => { const moll = k > 11, r = k % 12; return { key: moll ? MOLL[r] + 'm' : NAME[r], cam: ((moll ? r + 3 : r) * 7 + 7) % 12 + 1 + (moll ? 'A' : 'B') }; };

function spitzen(d, sr) { // herausragende Töne pro Fenster: [Frequenz, Gewicht, Pegel]
  const D = Math.max(1, Math.round(sr / 11025)), fs = sr / D, T = D * 8, h = new Float64Array(T + 1); let hs = 0;
  for (let i = 0; i <= T; i++) { const x = (i - T / 2) / D * .8 * Math.PI; hs += h[i] = (x ? Math.sin(x) / x : 1) * (.5 + .5 * Math.cos(2 * Math.PI * (i - T / 2) / T)); }
  const n = (d.length - T) / D | 0, x = new Float32Array(n); for (let j = 0; j < n; j++) { let s = 0; const o = j * D; for (let i = 0; i <= T; i++) s += h[i] * d[o + i]; x[j] = s / hs; }
  const w = new Float64Array(N), rev = new Uint16Array(N), cs = new Float64Array(N / 2), sn = new Float64Array(N / 2), re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) { w[i] = .42 - .5 * Math.cos(2 * Math.PI * i / N) + .08 * Math.cos(4 * Math.PI * i / N); rev[i] = rev[i >> 1] >> 1 | (i & 1 ? N / 2 : 0); if (i < N / 2) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); } }
  const df = fs / N, kmax = 2100 / df | 0, M = new Float64Array(kmax + 200), S = new Float64Array(kmax + 201), out = [];
  for (let f = 0; (f * H + N) <= n; f++) {
    for (let i = 0; i < N; i++) { re[rev[i]] = x[f * H + i] * w[i]; im[i] = 0; }
    for (let m = 2; m <= N; m <<= 1) { const s = N / m, g = m >> 1; for (let k = 0; k < N; k += m) for (let j = 0; j < g; j++) { const c = cs[j * s], q = sn[j * s], a = k + j, b = a + g, tr = re[b] * c + im[b] * q, ti = im[b] * c - re[b] * q; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; } }
    for (let k = 0; k < M.length; k++) { M[k] = Math.log(1e-9 + re[k] ** 2 + im[k] ** 2) / 2; S[k + 1] = S[k] + M[k]; }
    const p = []; for (let k = 25; k < kmax; k++) if (M[k] > M[k - 1] && M[k] >= M[k + 1]) {
      const r = Math.max(6, k * .06 | 0), a = Math.max(3, k - r), e = k + r + 1, v = M[k] - (S[e] - S[a]) / (e - a); if (v < 1) continue;
      p.push([(k + .5 * (M[k - 1] - M[k + 1]) / (M[k - 1] - 2 * M[k] + M[k + 1])) * df, Math.min(v, 4) - 1, M[k]]);
    }
    out.push(p);
  }
  return out;
}
const oberton = (p, i) => { const [f, , m] = p[i]; for (let j = 0; j < i; j++) { if (p[j][2] <= m) continue; const v = f / p[j][0], h = Math.round(v); if (h > 2 && h < 11 && h !== 4 && h !== 8 && Math.abs(v / h - 1) < .015) return true; } return false; };

function toene(P, daempf) { // Anteil der 12 Töne, getrennt nach Mitten und Bass
  const L = []; let a = 0, b = 0; P.forEach((p, f) => p.forEach((q, i) => { const w = q[1] * (daempf && daempf[f][i] ? .3 : 1), s = 12 * Math.log2(q[0] / 440) + 69; L.push([f, q[0], s, w]); if (q[0] > 150) { a += w * Math.cos(2 * Math.PI * s); b += w * Math.sin(2 * Math.PI * s); } }));
  const st = Math.atan2(b, a) / 2 / Math.PI, teil = Array.from({ length: Math.ceil(P.length / SEG) }, () => Array(12).fill(0)), mi = Array(12).fill(0), ba = Array(12).fill(0); // st: Verstimmung in Halbtönen
  for (const [f, hz, s, w] of L) { const v = s - st, r = Math.round(v), g = w * Math.max(0, 1 - Math.abs(v - r) * 2.5), t = (r + 120) % 12; if (hz < 40 || hz >= 2000) continue; if (hz < 180) ba[t] += g; else { mi[t] += g; teil[f / SEG | 0][t] += g; } }
  const eins = v => { const s = v.reduce((x, y) => x + y) || 1; return v.map(x => x / s); }; return { mi: eins(mi), ba: eins(ba), teil };
}

function messe(d, sr) {
  const P = spitzen(d, sr), roh = toene(P), rein = toene(P, P.map(p => p.map((_, i) => oberton(p, i)))), stimmen = [];
  for (const c of [roh, rein]) for (const p of PROFILE) for (const bass of [0, .35]) stimmen.push(beste(p, c.mi.map((v, i) => v + bass * c.ba[i]))[0]);
  const zahl = k => stimmen.filter(x => x === k).length, k = [...stimmen].sort((a, b) => zahl(b) - zahl(a) || stimmen.lastIndexOf(b) - stimmen.lastIndexOf(a))[0], einig = zahl(k);
  const r = k % 12, gross = rein.mi[(r + 4) % 12], klein = rein.mi[(r + 3) % 12], terz = k > 11 ? klein / (gross || 1e-6) : gross / (klein || 1e-6); // Dur oder Moll?
  const passt = PROFILE[1][k].reduce((s, v, i) => s + v * norm(roh.mi)[i], 0), voll = roh.teil.map(t => t.reduce((a, b) => a + b)), mitte = voll.reduce((a, b) => a + b, 0) / voll.length;
  const gut = roh.teil.filter((_, i) => voll[i] > mitte * .2), treu = gut.filter(t => beste(PROFILE[1], t)[0] === k).length / (gut.length || 1);
  return { ...nenne(k), sicher: einig >= 7 && terz >= 1.4 && (passt >= .7 || treu >= .75), einig };
}
// Zweimal messen, einmal beide Kanäle zusammen und einmal nur links: Eine knappe Entscheidung kippt dabei und gilt dann als unsicher
export function tonart(buffer) {
  const l = buffer.getChannelData(0), sr = buffer.sampleRate, a = messe(l, sr); if (buffer.numberOfChannels < 2) return { ...a, v: TON };
  const r = buffer.getChannelData(1), m = l.map((x, i) => (x + r[i]) / 2), b = messe(m, sr), gleich = a.key === b.key;
  return { ...b, sicher: gleich && a.sicher && b.sicher, einig: gleich ? Math.min(a.einig, b.einig) : 0, v: TON };
}
// Nur eine sichere Tonart zählt für Coach und Wertung. Eine Vermutung wird bloß angezeigt.
export function mitTon(t, ton) {
  t.ton = ton; t.key = ton?.sicher ? ton.key : '–'; t.cam = ton?.sicher ? ton.cam : ''; t.eher = ton && !ton.sicher && ton.einig > 4 ? `${ton.key} / ${ton.cam}` : ''; return t;
}
