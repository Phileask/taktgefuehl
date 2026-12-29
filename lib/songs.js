/* Echte Songs für die Übungen. Jede Übung sagt, was sie braucht (durchlaufende Kick, sauberer Ausstieg, Drop, sichere Tonart),
   und bekommt passende Songs aus der Plattenkiste, bei jedem Durchlauf andere. Passt nichts, laufen die Übungstracks der App. */
import { E, A, B } from './engine';
import { leg, loadTo } from './coach';
import { keyFit } from './tracks';

export const S = {}; // Merkzettel der laufenden Übung: own, halt (Schleifen je Deck), x (Ausstieg), d/e (Drops), c (dritter Track)
export const leer = () => { for (const k in S) delete S[k]; };

// Bassdruck je 4 Takte, 1 heißt volle Kick
const cache = new WeakMap();
function druck(t) {
  const k = t.bpm + '|' + t.off, c = cache.get(t); if (c?.k === k) return c.v;
  const bs = 60 / t.bpm, r = Array.from({ length: t.beats / 16 | 0 }, (_, i) => { const a = (t.off + i * 16 * bs) * 4 | 0, b = Math.min(t.druck.length, (t.off + (i + 1) * 16 * bs) * 4 | 0); let s = 0; for (let j = a; j < b; j++) s += t.druck[j]; return s / Math.max(1, b - a); });
  const m = [...r].sort((a, b) => b - a)[r.length >> 2] || 1, v = r.map(x => x / m); cache.set(t, { k, v }); return v;
}
export function voll(t, a, b, min = .72) { const v = druck(t); if (a < 0 || b > v.length * 16) return false; for (let i = a / 16; i < b / 16; i++) if (v[i] < min) return false; return true; }
export function lauf(t) { // Anfang der längsten Strecke mit durchlaufender Kick, mindestens 16 Takte
  let best = null, n = 48; for (let s = 0; s + 64 <= t.beats; s += 32) { let e = s; while (voll(t, e, e + 16)) e += 16; if (e - s > n) { n = e - s; best = s; } } return best;
}
export function ausstieg(t, vor = 32, nach = 96) { // letzte Phrase, ab der noch genug Kick für einen ganzen Übergang kommt
  for (let x = Math.floor((t.beats - nach) / 32) * 32; x >= vor + 80; x -= 32) if (voll(t, x - vor, x + 64, .6)) return x; return null;
}
export const outro = t => { const o = t.sections.at(-1).start; return o >= 128 && t.beats - o >= 60 && voll(t, o, o + 48, .6) ? o : null; };
export const intro = t => voll(t, 0, 64, .55);
export const drops = t => t.sections.flatMap((s, i) => s.name === 'Drop' && t.sections[i - 1]?.name === 'Break' && voll(t, s.start, s.start + 32) ? [{ d: s.start, l: t.sections[i - 1].beats }] : []);
export const nah = (a, b, p = 4) => Math.abs(a.bpm / b.bpm - 1) * 100 <= p;

let zuletzt = []; export const zuletztDran = t => zuletzt.indexOf(t.id); // -1: lange nicht gelaufen, sonst je höher, desto frischer
export const gebaut = t => !!t.druck?.length && (t.sections.length > 2 || (!!t.dropmix && t.sections.some(s => s.name === 'Drop'))); // der Aufbau ist bekannt. Kurze Dubstep-Edits haben oft nur Intro und Drop
export const songs = f => E.own.filter(t => gebaut(t) && f(t)).map(t => [zuletzt.indexOf(t.id) + Math.random() * .9, t]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
// Dubstep hat keine durchlaufende Kick. In den Übungen geht es aber genau darum, also bleibt er dort draußen
const gerade = f => songs(t => !t.dropmix && f(t));
export const einer = f => gerade(f)[0];
export function paar(fa, fb, fit = nah) { const l = gerade(fb); for (const a of gerade(fa)) for (const b of l) if (a !== b && fit(a, b)) return [a, b]; return null; }
export function drei(fit) { const l = gerade(() => true); for (const a of l) for (const b of l) for (const c of l) if (a !== b && a !== c && b !== c && fit(a, b, c)) return [a, b, c]; return null; }
export const passt = (a, b) => !!keyFit(a.cam, b.cam);

export const merk = n => { zuletzt = [...zuletzt.filter(x => !n.includes(x)), ...n].slice(-12); };
export async function auf(p, a, b) { // legt das Songpaar auf, sonst die Übungstracks a und b
  if (p?.[0] && p[1] && await leg(0, p[0].id) && await leg(1, p[1].id)) { merk([p[0].id, p[1].id]); return S.own = true; }
  loadTo(0, a); loadTo(1, b); return S.own = false;
}
export async function kreis(p, a, b, s = 64) { // beide Decks drehen 16 Takte im Kreis, gibt die Anfänge zurück
  if (!await auf(p, a, b)) return [s, s];
  const h = [lauf(A.track), lauf(B.track)]; S.halt = E.decks.map((d, i) => ({ t: d.track, a: h[i] })); return h;
}
export const hatLauf = t => lauf(t) != null;
