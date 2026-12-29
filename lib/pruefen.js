/* Songs im Hintergrund prüfen: Tempo, Beat, Aufbau und Tonart. Es läuft immer nur einer, denn ein entpackter Song braucht rund 100 MB */
import { E } from './engine';
import { pruefe } from './tracks';
import { tonart } from './tonart';
import { wait } from './format';

let w, nr = 0, kette = Promise.resolve(); const offen = new Map();
function arbeiter() {
  if (w !== undefined) return w;
  try {
    w = new Worker(new URL('./pruefen.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { const p = offen.get(data.nr); offen.delete(data.nr); data.ok ? p?.ja(data.ok) : p?.nein(new Error(data.fehler)); };
    w.onerror = e => { e.preventDefault?.(); w = null; for (const p of offen.values()) p.nein(new Error('Worker')); offen.clear(); }; // dann ohne ihn weiter
  } catch { w = null; } return w;
}
async function messe(b, wunsch, ton) {
  const a = arbeiter(), l = b.getChannelData(0), r = b.numberOfChannels > 1 ? b.getChannelData(1) : null;
  if (a) try { return await new Promise((ja, nein) => { const n = ++nr, x = l.slice(), y = ton && r ? r.slice() : null; offen.set(n, { ja, nein }); a.postMessage({ nr: n, l: x, r: y, sr: b.sampleRate, wunsch, ton }, y ? [x.buffer, y.buffer] : [x.buffer]); }); } catch (e) { if (w) throw e; }
  await wait(30); return { ...pruefe(l, b.sampleRate, wunsch), ton: ton ? tonart(b) : null };
}
const LANG = 15 * 60; // länger ist kein Song, sondern ein Set. Entpackt bräuchte es über 1 GB und könnte den Tab abstürzen lassen
const dauer = f => new Promise(ja => { const a = new Audio(), u = URL.createObjectURL(f), fertig = d => { clearTimeout(t); URL.revokeObjectURL(u); a.onloadedmetadata = a.onerror = null; ja(d); }, t = setTimeout(() => fertig(0), 5000); a.preload = 'metadata'; a.onloadedmetadata = () => fertig(a.duration); a.onerror = () => fertig(0); a.src = u; });

/* wunsch: { stil, fest }. stil ist ein Genre als Starthilfe, fest heißt: Der Mensch hat den Beat von Hand bestimmt.
   holen liefert die Datei erst, wenn der Song an der Reihe ist. Gibt dur, bpm, off, druck, pegel, halb und ton zurück, aber keine Audiodaten */
export function untersuche(holen, wunsch = {}, ton = true) {
  const p = kette.then(async () => { const f = await holen(); if (!f) throw new Error('entfernt'); const lang = await dauer(f); if (lang > LANG) return { dur: lang, lang: true }; const b = await E.ctx.decodeAudioData(await f.arrayBuffer()); return b.duration < 20 ? { dur: b.duration, kurz: true } : { dur: b.duration, ...await messe(b, wunsch, ton) }; });
  kette = p.catch(() => { }); return p;
}
