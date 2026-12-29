/* Kleiner Zustand außerhalb von React: die Audio-Schleife schreibt, Komponenten lesen mit useSignal(). */
export function signal(init) {
  let v = init; const subs = new Set();
  return { init, get: () => v, set(x) { v = x; subs.forEach(f => f()); }, sub(f) { subs.add(f); return () => subs.delete(f); }, bump() { this.set((v | 0) + 1); } };
}
export const sLevel = signal(0), sToast = signal(''), sSaved = signal(0), sTracks = signal(null), sBusy = signal(true), sPruef = signal([]); // sPruef: eigene Songs, deren Prüfung noch läuft
export const sPops = signal([]); // Popups am Regler
export const sCoach = signal({ meta: '', t: 'Willkommen am Pult. Gleich geht es los.', w: '', tone: '', n: null, p: null, b: [] });

export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('taktgefuehl.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('taktgefuehl.' + k, JSON.stringify(v)); } catch { } } };

// Lautstärke der ganzen App (Kopfzeile), unabhängig vom MASTER am Pult. v: Stellung 0 bis 1, aus: stumm
export const sLaut = signal({ v: 1, aus: false });
export function setLaut(x, merken = true) { const n = { ...sLaut.get(), ...x }; n.v = Math.max(0, Math.min(1, +n.v || 0)); sLaut.set(n); if (merken) store.set('laut', n); }

export const LV = [
  { n: 'Einsteiger', tol: 40, grid: true, cls: [], d: 'Der Coach sagt jeden Handgriff an, markiert den Regler und macht ihn auf Wunsch vor. SYNC ist erlaubt.' },
  { n: 'Fortgeschritten', tol: 25, grid: true, cls: ['noSync'], d: 'Ohne SYNC. Der Coach sagt an, was dran ist, die Regler findest du selbst.' },
  { n: 'Profi', tol: 15, grid: false, cls: ['noSync', 'noPhase'], d: 'Ohne Taktraster und Beat-Anzeige. Der Coach meldet sich nur bei Fehlern.' },
  { n: 'Club', tol: 15, grid: false, cls: ['noSync', 'noPhase', 'noWave', 'noBpm'], d: 'Keine Wellenform, keine BPM. Du hast nur deine Ohren, die Bewertung kommt danach.' }
];

export let level = 0;
export function setLevel(n, save = true) { level = Math.max(0, Math.min(3, n | 0)); if (save) store.set('level', level); sLevel.set(level); }

let tm; export function toast(s) { sToast.set(s); clearTimeout(tm); tm = setTimeout(() => sToast.set(''), 4200); }

// Seitenwechsel aus der Logik heraus (der Router wird von der Kopfzeile eingehängt)
let push = null; export const setRouter = f => { push = f; }; export const nav = p => push?.(p);

// Bestwerte der Trainingsübungen
export function best(k, v, less) { const b = store.get('best', {}); if (v != null && (b[k] == null || (less ? v < b[k] : v > b[k]))) { b[k] = v; store.set('best', b); sSaved.bump(); } return b[k]; }
