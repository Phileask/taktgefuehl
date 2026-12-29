/* Tempo über den ganzen Song. Manche Remixe wechseln mittendrin das Tempo, etwa von 150 auf 130 BPM. Ein festes Raster passt dann nur
   auf einen Teil, und genau dieser Teil wird hier gesucht. Wie in halftime.js zählt, wie scharf übereinandergelegte Takte aussehen:
   Nur beim richtigen Tempo stehen einzelne Schläge deutlich heraus. */
const HOP = 220, Q = 64, BAND = [120, 400, 1500, 5000], FENSTER = 20, VON = 100, BIS = 182, SCHRITT = .25, FREMD = .57;

function anstieg(d, sr) { // plötzliche Anstiege in fünf Frequenzbändern
  const n = d.length / HOP | 0, W = 4, k = BAND.map(f => 1 - Math.exp(-2 * Math.PI * f / sr)), a = new Float64Array(4), b = new Float64Array(4), E = Array.from({ length: 5 }, () => new Float32Array(n));
  for (let i = 0; i < n * HOP; i++) { const x = d[i], j = i / HOP | 0; let u = 0; for (let q = 0; q < 4; q++) { a[q] += k[q] * (x - a[q]); b[q] += k[q] * (a[q] - b[q]); const v = b[q] - u; E[q][j] += v * v; u = b[q]; } E[4][j] += (x - u) ** 2; }
  return { n, rate: sr / HOP, F: E.map(e => { const l = e.map(v => Math.log(1e-4 + v)), o = new Float32Array(n); for (let j = W; j + W < n; j++) { let v = 0; for (let i = 0; i < W; i++) v += l[j + i] - l[j - 1 - i]; o[j] = Math.max(0, v / W); } return o; }) };
}
function schaerfe(x, t, von, bis) {
  const s = Q * t / 240 / x.rate; let sum = 0;
  for (const e of x.F) { const h = new Float32Array(Q), c = new Uint16Array(Q); for (let j = von; j < bis; j++) { const q = (j * s) % Q | 0; h[q] += e[j]; c[q]++; } let m = 0, v = 0; for (let q = 0; q < Q; q++) { h[q] /= c[q] || 1; m += h[q] / Q; } if (m > .01) for (const y of h) v += (y / m - 1) ** 2 / Q; sum += Math.min(v, 6); }
  return sum;
}

/* bpm ist die erste Schätzung aus detectBpm. Gibt das beste Tempo zurück und den längsten Teil in Sekunden, auf den es passt.
   teil ist nur dann gesetzt, wenn der Song das Tempo wirklich wechselt */
export function tempo(d, sr, bpm) {
  const x = anstieg(d, sr), w = FENSTER * x.rate | 0, Z = []; for (let z = 0; z + w <= x.n; z += w) Z.push(z); if (Z.length < 2) return { bpm };
  const T = Array.from({ length: (BIS - VON) / SCHRITT + 1 | 0 }, (_, i) => VON + i * SCHRITT), S = Z.map(z => T.map(t => schaerfe(x, t, z, z + w)));
  const sum = T.map((_, i) => S.reduce((s, l) => s + l[i], 0)), top = sum.indexOf(Math.max(...sum)), bei = (l, t) => Math.max(0, ...l.filter((_, i) => Math.abs(T[i] - t) <= SCHRITT * 1.5));
  const innen = bpm >= VON && bpm <= BIS; if (!innen) return { bpm }; // langsamer Hip-Hop liegt außerhalb
  const glatt = [4 / 3, 3 / 2, 5 / 4, 3 / 4, 2 / 3, 4 / 5].some(v => Math.abs(T[top] / bpm / v - 1) < .01); // Triolen und Fünfer sehen fast genauso scharf aus. Da ist detectBpm verlässlicher
  if (!glatt && Math.abs(T[top] / bpm - 1) > .01 && sum[top] > bei(sum, bpm) * 1.12) bpm = T[top];
  // Schon ein halber BPM daneben verschmiert über den ganzen Song. Darum am Schluss noch mal fein suchen, über die ganze Länge auf einmal
  const ganz = t => schaerfe(x, t, 0, x.n); let fein = [bpm, ganz(bpm) * 1.15]; for (let t = bpm - .7; t <= bpm + .7; t += .02) { const v = ganz(t); if (v > fein[1]) fein = [t, v]; }
  if (fein[0] !== bpm) { const r = Math.round(fein[0]); bpm = Math.abs(fein[0] - r) < .06 && ganz(r) > fein[1] * .6 ? r : Math.round(fein[0] * 100) / 100; }
  const passt = S.map(l => Math.max(bei(l, bpm), glatt ? bei(l, T[top]) : 0) >= FREMD * Math.max(...l)); if (passt.every(Boolean)) return { bpm };
  let best = [0, 0]; for (let i = 0; i < Z.length; i++) if (passt[i]) { let e = i; while (e < Z.length && passt[e]) e++; if (e - i > best[1] - best[0]) best = [i, e]; i = e; }
  if (best[1] - best[0] < 2) return { bpm }; // nirgends lange genug gleich, dann war es wohl kein echter Wechsel
  // Der Wechsel liegt irgendwo im Randfenster. Viertel für Viertel nachsehen, welches Tempo dort läuft
  const v = w / 4 | 0, fremd = i => T[S[i].indexOf(Math.max(...S[i]))], drin = (z, i) => schaerfe(x, bpm, z, z + v) >= schaerfe(x, fremd(i), z, z + v);
  let a = Z[best[0]], b = Z[best[1] - 1] + w; if (best[0]) while (a < b - w && !drin(a, best[0] - 1)) a += v; if (best[1] < Z.length) while (b > a + w && !drin(b - v, best[1])) b -= v; else b = x.n;
  return { bpm, teil: [Math.ceil(a / x.rate * 4) / 4, Math.floor(b / x.rate * 4) / 4] };
}
