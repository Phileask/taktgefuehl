/* Der Lernstand als reine Rechnung, für Browser und Server gleich. Gespeichert wird nie „der neue Stand“, sondern immer nur, was dazukam (ein Päckchen).
   So können mehrere Browser in dieselbe Datei schreiben, ohne sich gegenseitig etwas zu überschreiben.
   Päckchen: { id, leer, n, urteile, m, w, h }. leer heißt: vorher alles vergessen. w sind die Änderungen an den Gewichten,
   h ist der Teil davon, der aus deinen Urteilen stammt. Der Rest (w - h) kommt aus der eigenen Messung */
const MAX = 4000, START = .7, HART = 10; // HART fängt nur Unsinn ab. Die eigentlichen Grenzen setzt lerne()
export const LEER = () => ({ v: 2, n: 0, urteile: 0, m: START, w: {}, h: {} });
export const zahl = x => Number.isFinite(x) ? x : 0;
export const eigen = k => k[1] === '@'; // gehört zu einem Song oder Songpaar. Alles andere gilt allgemein
export const name = k => typeof k === 'string' && k.length < 600 && /^([tmz]:|[eap]@)/.test(k); // nur solche Merkmale gibt es, siehe merkmale() in lernen.js

// Ältere Stände kennen h noch nicht. Gibt es darin Urteile, gilt alles als dein Wissen: Die Messung darf dann nicht dagegen arbeiten
export const ergaenze = s => s.h ? s : { ...s, h: s.urteile > 0 ? { ...s.w } : {} };

function kuerze(s) { // nur bei sehr vielen Songs: Die schwächsten eigenen Gewichte fliegen raus. Allgemeines Wissen bleibt immer
  if (Object.keys(s.w).length <= MAX && Object.keys(s.h).length <= MAX) return; const g = k => Math.abs(s.w[k] || 0) + Math.abs(s.h[k] || 0), l = Object.keys({ ...s.w, ...s.h }).filter(eigen);
  for (const k of l.sort((a, b) => g(a) - g(b)).slice(0, Math.max(0, l.length - MAX))) { delete s.w[k]; delete s.h[k]; }
}
function addiere(auf, w) { for (const k in w) if (name(k)) { const v = Math.max(-HART, Math.min(HART, (auf[k] || 0) + zahl(w[k]))); if (Math.abs(v) < 1e-6) delete auf[k]; else auf[k] = v; } }
export function dazu(s0, p) { // rechnet ein Päckchen auf den Stand
  const s = ergaenze(s0), r = p.leer ? { ...LEER(), stamm: s.stamm, gen: p.id } : { ...s, w: { ...s.w }, h: { ...s.h } }; r.n = Math.max(0, r.n + zahl(p.n)); r.urteile = Math.max(0, r.urteile + zahl(p.urteile)); r.m = Math.max(0, Math.min(1, r.m + zahl(p.m)));
  addiere(r.w, p.w); addiere(r.h, p.h ?? (p.urteile > 0 ? p.w : null)); kuerze(r); return r;
}
