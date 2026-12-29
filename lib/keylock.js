/* Key Lock: Tempo ändern, ohne dass sich die Tonhöhe ändert.
   Der Track läuft immer in Originalgeschwindigkeit. Die gewonnene oder fehlende Zeit gleicht pro Beat ein kurzer Übergang aus,
   der an der ähnlichsten Stelle zwischen zwei Kicks sitzt. Alles ist einige Sekunden im Voraus geplant und hängt nicht am Bildaufbau. */
const VOR = 4, FADE = .02, EPS = .004; // Sekunden: Vorausplanung, Länge des Übergangs, erlaubte Abweichung vom Raster
const STRAFE = 3; // wie stark eine Abweichung vom Raster zählt: Kicks bleiben damit unter 2 ms genau

export class KeyLock {
  constructor(deck, ziel, t, p) { // ab Uhrzeit t den Track ab Stelle p spielen
    this.d = deck; this.ziel = ziel; this.st = []; this.T = t; this.P = p; this.ende = false; this.stueck(t, p, 0); this.plan(1);
    this.iv = setInterval(() => this.plan(), 200);
  }
  get now() { return this.d.E.ctx.currentTime; }
  stueck(t, c, fade) {
    const x = this.d.E.ctx, s = x.createBufferSource(), g = x.createGain(); if (c < 0) { t -= c; c = 0; }
    s.buffer = this.d.track.buffer; if (fade) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + fade); } s.connect(g).connect(this.ziel); s.start(t, c);
    const alt = this.st.at(-1); if (alt) { alt.g.gain.setValueAtTime(1, t); alt.g.gain.linearRampToValueAtTime(0, t + fade); alt.s.stop(t + fade + .002); }
    this.st.push({ s, g, t, c, fe: t + fade });
  }
  stop(t) { clearInterval(this.iv); this.aus = true; for (const k of this.st) try { k.s.stop(k.t > t ? 0 : t); } catch { } }
  // Tempo oder Loop hat sich geändert: Was noch nicht klingt, wird neu geplant
  neu() {
    const n = this.now, d = this.d; while (this.st.length > 1 && this.st.at(-1).t > n + .004) {
      const w = this.st.pop(), k = this.st.at(-1); w.s.stop(0); w.g.disconnect(); k.g.gain.cancelScheduledValues(Math.max(n, k.fe + .0005)); k.s.stop(n + 1e5);
    }
    this.T = Math.max(d.t0, n); this.P = d.pos(this.T); this.ende = false; this.plan(1);
  }
  plan(vor = VOR) {
    if (this.aus) return; const d = this.d, n = this.now, tr = d.track, r = d.r, bl = 60 / tr.bpm; while (this.st.length > 1 && this.st[1].fe < n - .1) this.st.shift().g.disconnect();
    if (this.T < n - 1) { this.T = n; this.P = d.pos(n); } // nach einer langen Pause des Browsers wieder einsteigen
    let seg = 4; while (seg > .125 && seg * bl * Math.abs(1 / r - 1) > (seg > 1 ? .004 : .02)) seg /= 2;
    while (!this.ende && this.T < n + vor) {
      const { T, P } = this, l = d.loop, k = this.st.at(-1); let A = tr.off + (Math.floor((P - tr.off) / bl / seg + 1e-4) + 1) * seg * bl; const um = l && P < l.b && A > l.b - 1e-4; if (um) A = l.b;
      const Z = um ? l.a : A, TA = T + (A - P) / r; if (A >= d.dur) { this.ende = true; break; }
      const J = Z - (k.c + TA - k.t); // so weit muss der Sprung im Track sein, damit der nächste Beat genau sitzt
      if (um) { const f = Math.min(.005, Math.max(.001, Z)); if (TA - f > n) this.stueck(TA - f, Z - f, f); }
      else if (Math.abs(J) > .0004) { const u = Math.max(T + (TA - T) * .25, n + .015, k.fe + .002), o = TA - FADE - .012; if (o > u) { const [t, e] = this.suche(k, u, o, J); this.stueck(t, k.c + t - k.t + J + e, FADE); } }
      this.T = TA; this.P = Z;
    }
  }
  suche(k, u, o, J) { // Stelle und Feinversatz mit dem kleinsten Unterschied zwischen alt und neu
    const b = this.d.track.buffer, sr = b.sampleRate, RAFF = Math.max(1, Math.round(sr / 11025)), q = sr / RAFF, w = FADE * q | 0, E = Math.round(EPS * q), L = b.getChannelData(0), R = b.numberOfChannels > 1 ? b.getChannelData(1) : L;
    const hol = (c, n) => { const y = new Float32Array(n), a = Math.round(c * q) * RAFF; let v = 0; for (let i = 0; i < n; i++) { let s = 0; for (let j = a + i * RAFF, z = j + RAFF; j < z; j++) s += (L[j] || 0) + (R[j] || 0); y[i] = s - .7 * v; v = s; } return y; };
    const len = Math.round((o - u) * q), alt = hol(k.c + u - k.t, len + w + 1), neu = hol(k.c + u - k.t + J - E / q, len + w + 2 * E + 1); let en = 1e-6; for (const v of alt) en += v * v; en *= w / alt.length;
    let best = Infinity, t = u, e = 0; const schritt = Math.max(1, len / 24);
    for (let i = 0; i <= len; i += schritt) { const a = i | 0; for (let j = 0; j <= 2 * E; j += 2) { const g = STRAFE * ((j - E) / E) ** 2; let s = 0; const max = (best - g) * en; for (let m = 1; m < w && s < max; m++) { const v = alt[a + m] - neu[a + j + m]; s += v * v; } if (s / en + g < best) { best = s / en + g; t = u + a / q; e = (j - E) / q; } } }
    return [t, e];
  }
}
