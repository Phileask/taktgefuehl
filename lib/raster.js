/* Taktraster für eigene Musik: findet den Kick-Anschlag, die Eins und den Phrasenbeginn.
   Bei hartem Techno ist der Bass zwischen den Kicks oft lauter als die Kick selbst. Darum zählt nicht der lauteste Bass,
   sondern der typische Anschlag: kurzer Klick in den Höhen, danach volle Mitten, und der Tiefbass setzt neu an. */
const HOP = 128, Q = 128;

function huell(d, sr) {
  const n = d.length / HOP | 0, lo = new Float32Array(n), mi = new Float32Array(n), hi = new Float32Array(n), k = f => 1 - Math.exp(-2 * Math.PI * f / sr), ka = k(130), kb = k(3500); let a = 0, a2 = 0, c = 0;
  for (let i = 0; i < n * HOP; i++) { const x = d[i], j = i / HOP | 0; a += ka * (x - a); a2 += ka * (a - a2); c += kb * (x - c); lo[j] += a2 * a2; mi[j] += (c - a2) ** 2; hi[j] += (x - c) ** 2; }
  return { lo, mi, hi, n, rate: sr / HOP };
}

function kick(x, bl) { // Lage der Kick im Beat, 0 bis 1
  const N = x.n / bl | 0, e = []; for (let b = 0; b < N; b++) { let s = 0; for (let i = b * bl | 0; i < (b + 1) * bl; i++) s += x.lo[i]; e.push(s); }
  const thr = [...e].sort((a, b) => a - b)[N * .45 | 0], F = {}; // nur Beats mit Druck, damit Breaks nicht stören
  for (const k of ['lo', 'mi', 'hi']) {
    const h = new Float32Array(Q), c = new Float32Array(Q), r = k === 'lo' ? 5 : 1;
    for (let i = 0; i < x.n; i++) { const p = i / bl, b = p | 0; if (!(e[b] >= thr)) continue; const u = (p - b) * Q, q = u | 0, f = u - q, v = Math.sqrt(x[k][i]); h[q] += v * (1 - f); c[q] += 1 - f; h[(q + 1) % Q] += v * f; c[(q + 1) % Q] += f; }
    const s = h.map((_, q) => { let t = 0; for (let j = -r; j <= r; j++) { const z = (q + j + Q) % Q; t += h[z] / (c[z] || 1); } return t; }), m = Math.min(...s), M = Math.max(...s); F[k] = s.map(v => (v - m) / (M - m || 1));
  }
  const av = (v, a, b) => { let s = 0; for (let i = a; i < b; i++) s += v[(i + 2 * Q) % Q]; return s / (b - a); }, S = [], H = [];
  for (let p = 0; p < Q; p++) { const l = av(F.lo, p, p + 14); H.push(av(F.hi, p, p + 5) - av(F.hi, p - 7, p - 1)); S.push(1.2 * H[p] + Math.max(1 - l, 1.3 * (av(F.lo, p + 3, p + 17) - av(F.lo, p - 14, p))) + .8 * (av(F.mi, p + 2, p + 26) - av(F.mi, p - 10, p))); }
  const m = S.indexOf(Math.max(...S)); let b = m; for (let i = m - 5; i <= m + 5; i++) { const q = (i + Q) % Q; if (H[q] > H[b % Q]) b = q; }
  let mx = b; for (let i = b; i < b + 8; i++) if (F.hi[i % Q] > F.hi[mx % Q]) mx = i;
  const half = (F.hi[(b - 4 + Q) % Q] + F.hi[mx % Q]) / 2; let u = b - 4; while (u < mx && F.hi[(u + Q) % Q] < half) u++;
  return ((u + Q) % Q) / Q;
}

function phrase(x, bl, s0) { // Beat (0 bis 31), auf dem die 8-Takt-Blöcke beginnen: dort ändert sich der Klang am stärksten
  const N = (x.n - s0) / bl | 0, B = []; if (N < 48) return 0;
  for (let b = 0; b < N; b++) { const z = (v, p, q) => { let s = 0, c = 0; for (let i = s0 + (b + p) * bl | 0; i < s0 + (b + q) * bl; i++) { s += v[i] || 0; c++; } return Math.sqrt(s / c); }; B.push([z(x.lo, 0, .5), z(x.lo, .5, 1), z(x.mi, 0, .12), z(x.mi, .12, .5), z(x.mi, .5, 1), z(x.hi, 0, .12), z(x.hi, .12, .45), z(x.hi, .45, .7), z(x.hi, .7, 1)]); }
  const D = B[0].length, md = B[0].map((_, c) => B.map(r => r[c]).sort((a, b) => a - b)[N * .8 | 0] || 1), L = B.map(r => r.map((v, c) => Math.min(1.5, v / md[c])));
  const nov = w => L.map((_, b) => { if (b < w || b > N - w) return 0; let t = 0; for (let c = 0; c < D; c++) { let s = 0; for (let i = 0; i < w; i++) s += L[b + i][c] - L[b - 1 - i][c]; t += (s / w) ** 2; } return Math.sqrt(t); });
  const n8 = nov(8), n2 = nov(2), g = n8.map((v, b) => v * (1 + n2[b])), s4 = Array(4).fill(0), s32 = Array(32).fill(0); let sum = 0;
  g.forEach((v, b) => { for (let i = -3; i <= 3; i++) if ((g[b + i] || 0) > v) return; s4[b % 4] += v * v; s32[b % 32] += v * v; sum += v * v; });
  const m4 = s4.indexOf(Math.max(...s4)); let best = m4, bv = -1; for (let k = m4; k < 32; k += 4) { const v = s32[k] / (sum || 1) + (k === m4 ? .2 : 0); if (v > bv) { bv = v; best = k; } } // im Zweifel ab dem Anfang der Datei
  return best;
}

export function raster(d, sr, bpm) {
  if (Math.abs(bpm - Math.round(bpm)) < .01) bpm = Math.round(bpm);
  const x = huell(d, sr), bl = 60 / bpm * x.rate, s0 = kick(x, bl) * bl;
  // grobes Druckprofil, 4 Werte pro Sekunde: daraus entstehen Break, Drop und Outro
  const st = x.rate / 4, druck = Array.from({ length: x.n / st | 0 }, (_, i) => { let s = 0; for (let j = i * st | 0; j < (i + 1) * st; j++) s += x.lo[j]; return Math.round(Math.sqrt(s / st / HOP) * 1000); });
  // fertig gemasterte Musik auf die Lautstärke der Übungstracks bringen, damit zwei Decks zusammen nicht verzerren
  let spitze = .01; const teil = []; for (let i = 0; i + sr < d.length; i += sr) { let s = 0; for (let j = i; j < i + sr; j++) { const v = Math.abs(d[j]); s += v * v; if (v > spitze) spitze = v; } teil.push(Math.sqrt(s / sr)); }
  const laut = teil.sort((a, b) => b - a)[teil.length >> 2] || .1, pegel = Math.min(1.5, .6 / spitze, .27 / laut);
  return { bpm, pegel, off: (s0 + phrase(x, bl, s0) * bl) / x.rate, druck };
}

export function abschnitte(t) { // 8-Takt-Blöcke nach Bassdruck benennen
  const n = Math.ceil(t.beats / 32), bs = 60 / t.bpm; if (n < 5 || !t.druck?.length) return null;
  const v = Array.from({ length: n }, (_, k) => { const a = (t.off + k * 32 * bs) * 4 | 0, b = Math.min(t.druck.length, (t.off + Math.min(t.beats, (k + 1) * 32) * bs) * 4 | 0); let s = 0; for (let i = a; i < b; i++) s += t.druck[i]; return s / Math.max(1, b - a); });
  const voll = [...v].sort((a, b) => b - a)[n >> 2], out = t.beats - (n - 1) * 32 >= 24 ? n - 2 : Math.max(1, n - 3), S = []; let nach = false, hat = false;
  for (let k = 0; k < n; k++) {
    const leer = v[k] < voll * .55; let name = k >= out ? 'Outro' : leer ? (hat ? 'Break' : 'Intro') : nach ? 'Drop' : 'Groove'; if (!leer) hat = true; if (name === 'Break') nach = true; else if (name === 'Drop' && S.at(-1)?.name === 'Drop' && S.at(-1).beats >= 64) { nach = false; name = 'Groove'; }
    const beats = Math.min(32, t.beats - k * 32), l = S.at(-1); if (l?.name === name) l.beats += beats; else S.push({ name, start: k * 32, beats });
  }
  return S;
}
