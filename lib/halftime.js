/* Halftime erkennen, den Beat von Dubstep: Kick auf der 1, eine einzige Snare auf der 3. In echten Drops liegen Growls und Hi-Hats
   dicht darüber, und manche Songs wechseln zwischendurch auf gerade Kick. Darum zählt nicht die Lautstärke, sondern der plötzliche
   Anstieg je Frequenzband, und zwar über mehrere Takte übereinandergelegt: Was jeden Takt an derselben Stelle kommt, bleibt stehen,
   der Rest mittelt sich weg. Dasselbe Bild verrät auch das Tempo, denn nur beim richtigen ist es scharf. */
const HOP = 128, Q = 64, BAND = [120, 400, 1500, 5000]; // Q Felder pro Takt, Bänder: Sub, Tiefmitten, Mitten (Snare), Hochmitten, Höhen
const VON = 132, BIS = 162;

function anstieg(d, sr) {
  const n = d.length / HOP | 0, k = BAND.map(f => 1 - Math.exp(-2 * Math.PI * f / sr)), a = new Float64Array(4), b = new Float64Array(4), E = Array.from({ length: 5 }, () => new Float32Array(n)), W = 6;
  for (let i = 0; i < n * HOP; i++) {
    const x = d[i], j = i / HOP | 0; let u = 0; for (let q = 0; q < 4; q++) { a[q] += k[q] * (x - a[q]); b[q] += k[q] * (a[q] - b[q]); const v = b[q] - u; E[q][j] += v * v; u = b[q]; } E[4][j] += (x - u) ** 2;
  }
  const F = E.map(e => { const l = e.map(v => Math.log(1e-4 + v)), o = new Float32Array(n); let v = 0, w = 0; for (let i = 0; i < 2 * W && i < n; i++) i < W ? w += l[i] : v += l[i]; for (let i = W; i + W < n; i++) { o[i] = Math.max(0, (v - w) / W); v += l[i + W] - l[i]; w += l[i] - l[i - W]; } return o; });
  // derselbe Anstieg ohne Logarithmus: sagt, wie laut ein Schlag ist. Damit lassen sich Kick (Sub) und Snare (Höhen) unterscheiden
  const stoss = k => { const l = k.reduce((s, q) => s.map((v, i) => v + E[q][i]), new Float32Array(n)).map(Math.sqrt), o = new Float32Array(n); for (let i = W; i + W < n; i++) { let v = 0; for (let j = 0; j < W; j++) v += l[i + j] - l[i - 1 - j]; o[i] = Math.max(0, v); } return o; };
  return { F, sub: E[0], tief: stoss([0]), hoch: stoss([3, 4]), n, rate: sr / HOP };
}
function falte(x, e, a, P, takte) { // legt Takte ab Stelle a übereinander
  const h = new Float32Array(Q), c = new Uint16Array(Q); for (let i = Math.max(0, Math.ceil(a)), z = Math.min(x.n, a + takte * P); i < z; i++) { const q = ((i - a) / P % 1) * Q | 0; h[q] += e[i]; c[q]++; } for (let q = 0; q < Q; q++) h[q] /= c[q] || 1; return h;
}
function schaerfe(x, t, takte) { // wie deutlich stehen beim Tempo t einzelne Schläge heraus?
  const P = 240 / t * x.rate; let s = 0, n = 0;
  for (let a = 0; a + takte * P <= x.n; a += takte * P, n++) for (const e of x.F) { const h = falte(x, e, a, P, takte); let m = 0, v = 0; for (const y of h) m += y / Q; if (m > .01) for (const y of h) v += (y / m - 1) ** 2 / Q; s += Math.min(v, 6); }
  return s / (n || 1);
}
function suche(x, von, bis, schritt, takte) { let b = [0, von]; for (let t = von; t <= bis + 1e-6; t += schritt) { const s = schaerfe(x, t, takte); if (s > b[0]) b = [s, t]; } return b[1]; }

/* Sucht das Tempo zwischen 132 und 162 und prüft dort den Beat. bpm ist die erste Schätzung aus detectBpm,
   dub sagt, ob der Song als Dubstep hochgeladen wurde: Dann reicht ein weniger klares Bild.
   Gibt zurück: bpm, halb (Kick und Snare stehen allein, die Schläge dazwischen sind leer) und eins (Sekunde, auf der ein Takt mit der Kick beginnt) */
export function halftime(d, sr, bpm, dub) {
  const x = anstieg(d, sr); let t = suche(x, VON, BIS, .2, 4); t = suche(x, t - .3, t + .3, .04, 16); t = suche(x, t - .05, t + .05, .01, 32); 
  const P = 240 / t * x.rate, B = []; if (x.n < 16 * P) return { bpm: t, halb: false, eins: 0, gerade: () => 0 };
  for (let a = 0; a + 4 * P <= x.n; a += 4 * P) { let s = 0; for (let i = a | 0; i < a + 4 * P; i++) s += x.sub[i]; B.push({ a, sub: Math.sqrt(s / P), h: x.F.map(e => falte(x, e, a, P, 4)) }); }
  const voll = B.map(b => b.sub).sort((a, b) => b - a)[B.length >> 3], laut = B.filter(b => b.sub > voll * .55); // nur wo der Bass voll da ist
  const summe = (bl, w) => { const s = new Float32Array(Q); for (const b of bl) { const h = w(b), m = h.reduce((a, v) => a + v) / Q || 1; h.forEach((v, q) => { s[q] += v / m / bl.length; }); } return s; };
  const roh = (bl, e) => { const s = new Float32Array(Q); for (const b of bl) falte(x, e, b.a, P, 4).forEach((v, q) => { s[q] += v; }); return s; };
  const auf = (h, p) => { const g = [...h].sort((a, b) => a - b)[Q >> 1]; return [0, 1, 2, 3].map(c => { const q = p + c * 16; return Math.max(0, Math.max(h[(q + Q - 1) % Q], h[q % Q], h[(q + 1) % Q]) - g); }); }; // Anstieg auf den vier Schlägen
  const muster = (bl, p) => { const l = auf(summe(bl, b => b.h[1]), p), h = auf(summe(bl, b => b.h[2]), p), m = l.map((v, c) => v + h[c]), i = m[0] + m[2] > m[1] + m[3] ? 0 : 1; return { i, klar: 1 - Math.max(m[1 - i], m[3 - i]) / ((m[i] + m[i + 2]) / 2 || 1), beide: Math.min(m[i], m[i + 2]) / (Math.max(m[i], m[i + 2]) || 1) }; };
  const G = x.F.map((_, k) => summe(laut, b => b.h[k])), H = roh(laut, x.hoch), wucht = Array.from({ length: 16 }, (_, p) => G.reduce((s, h) => s + h[p] + h[p + 16] + h[p + 32] + h[p + 48], 0)), top = Math.max(...wucht);
  // Triolen im Bass stehen genauso deutlich da wie der Beat. Unter ähnlich starken Lagen gewinnt die mit der hellsten Snare
  const ph = wucht.map((w, p) => [w > top * .85 ? Math.max(...auf(H, p)) : -1, p]).sort((a, b) => b[0] - a[0])[0][1], { i, klar, beide } = muster(laut, ph);
  // Bei House oder Drum & Bass gibt es hier nur ein Scheintempo. Das echte ist dann schärfer
  const echt = (bpm > VON - 1 && bpm < BIS + 1) || schaerfe(x, t, 16) > schaerfe(x, bpm, 16);
  const rein = laut.filter(b => { const m = muster([b], ph); return m.i === i && m.klar > .3; }), wo = rein.length > 2 ? rein : laut, sn = auf(roh(wo, x.hoch), ph), ki = auf(roh(wo, x.tief), ph); // Stellen mit gerader Kick und Builds nicht mitzählen
  const kick = sn[i] * (ki[i + 2] + 1e-6) <= sn[i + 2] * (ki[i] + 1e-6) ? i : i + 2; // die Kick bringt Sub, die Snare Höhen
  // Tempo und Lage fein nachstellen: Kick und Snare müssen vom ersten bis zum letzten Drop auf ihrem Platz bleiben
  const e = x.F[1].map((v, j) => v + x.F[2][j] + x.F[3][j] * .5), mitte = x.n / 2;
  const lage = u => { let f = { s: -1 };
    const p = 240 / u * x.rate; for (let v = -14; v <= 14; v++) { const a0 = (ph + .5 + kick * 16) / Q * P, k0 = Math.round((mitte - a0) / P), a = a0 + k0 * P + v; let s = 0; for (const b of laut) for (let k = Math.ceil((b.a - a) / p), z = (b.a + 4 * P - a) / p; k < z; k++) s += (e[Math.round(a + k * p)] || 0) + (e[Math.round(a + (k + .5) * p)] || 0); if (s > f.s) f = { s, u, a, p }; }
    return f; };
  let f = { s: -1 }; for (let u = t - .08; u <= t + .08; u += .004) { const g = lage(u); if (g.s > f.s) f = g; }
  const g = lage(Math.round(f.u)); if (Math.abs(f.u - g.u) < .06 && g.s > f.s * .96) f = g; // fast alle Songs haben ein glattes Tempo
  return { bpm: Math.round(f.u * 1000) / 1000, halb: (echt || !!dub) && klar > (dub ? .1 : .3) && beide > (dub ? .2 : .33), eins: ((f.a % f.p) + f.p) % f.p / x.rate,
    // Läuft in den vier Takten ab Sekunde s eine gerade Kick? Dann stehen alle vier Schläge ähnlich stark da
    gerade: s => { const b = { h: x.F.map(e => falte(x, e, s * x.rate, f.p, 4)) }, l = auf(summe([b], b => b.h[1]), 0), h = auf(summe([b], b => b.h[2]), 0), v = l.map((w, c) => w + h[c]); return Math.min(...v) / (Math.max(...v) || 1); } };
}
