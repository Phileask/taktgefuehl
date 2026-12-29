/* Eigene Musik merken: Dateien liegen in der IndexedDB dieses Browsers und verlassen das Gerät nicht.
   Im Arbeitsspeicher bleibt nur, was auf einem Deck liegt. Ein entpackter Track braucht rund 100 MB. */
import { E } from './engine';
import { bands, regrid, trackFromBuffer } from './tracks';
import { sMusik, store, toast } from './speicher';
import { wait } from './format';
import { titel } from './playlist';
import { TON, mitTon, tonart } from './tonart';

let db; const offen = () => db ??= new Promise((ja, nein) => {
  const q = indexedDB.open('taktgefuehl', 1); q.onupgradeneeded = () => { q.result.createObjectStore('info', { keyPath: 'id' }); q.result.createObjectStore('datei'); }; q.onsuccess = () => ja(q.result); q.onerror = () => nein(q.error);
});
const tu = async (laden, art, f) => { const d = await offen(); return new Promise((ja, nein) => { const t = d.transaction(laden, art), q = f(t); t.oncomplete = () => ja(q?.result); t.onerror = t.onabort = () => nein(t.error); }); };
const info = t => ({ id: t.id, name: t.name, bpm: t.bpm, off: t.off, dur: t.dur, druck: t.druck, pegel: t.pegel, ton: t.ton });

let da; export const bereit = new Promise(ja => { da = ja; }); // eigene Songs stehen in der Liste
export async function regal() { // beim Start: Liste ohne Audiodaten
  try { for (const x of await tu(['info'], 'readonly', t => t.objectStore('info').getAll())) if (!E.own.some(o => o.id === x.id)) E.own.push(mitTon(regrid({ ...x, genre: 'Eigene Datei', energy: 0, lvl: 1, own: true, fest: true }), x.ton)); } catch { }
  da(); ordner();
}
// Dateien aus dem Musikordner der App holen, die dieser Browser noch nicht kennt
async function ordner() {
  try {
    const da = n => E.own.some(t => t.name === n), weg = store.get('musikWeg', []), neu = (await (await fetch('/api/musik')).json()).filter(f => !da(titel(f)) && !weg.includes(titel(f)));
    for (const [n, f] of neu.entries()) {
      sMusik.set({ n, von: neu.length }); await wait(60); if (da(titel(f))) continue;
      try { const b = await (await fetch('/api/musik/' + encodeURIComponent(f))).blob(), t = trackFromBuffer(titel(f), await E.ctx.decodeAudioData(await b.arrayBuffer())); if (!da(t.name)) await lege(t, b); } catch { toast(`${f} im Musikordner konnte der Browser nicht lesen.`); }
    }
  } catch { } finally { sMusik.set(null); }
  await toene();
}
// Songs, die vor der Tonart-Erkennung gespeichert wurden, einmal nachträglich auswerten
async function toene() {
  const alt = E.own.filter(t => t.fest && t.ton?.v !== TON);
  for (const [n, t] of alt.entries()) {
    sMusik.set({ n, von: alt.length, ton: true }); await wait(60); if (!E.own.includes(t)) continue;
    try { const b = t.buffer || await E.ctx.decodeAudioData(await (await tu(['datei'], 'readonly', s => s.objectStore('datei').get(t.id))).arrayBuffer()); mitTon(t, tonart(b)); if (E.own.includes(t)) merke(t); } catch { }
  }
  sMusik.set(null);
}
export async function lege(t, datei) {
  try { await tu(['info', 'datei'], 'readwrite', s => { s.objectStore('info').put(info(t)); s.objectStore('datei').put(datei, t.id); }); t.fest = true; } catch { t.fest = false; }
  E.own.push(t); raeum(); return t.fest;
}
export function merke(t) { if (t.fest) tu(['info'], 'readwrite', s => { s.objectStore('info').put(info(t)); }).catch(() => { }); }
export async function wirf(t) { E.own = E.own.filter(x => x !== t); store.set('musikWeg', [...new Set([...store.get('musikWeg', []), t.name])]); // nicht beim nächsten Start wieder einlesen
  if (t.fest) try { await tu(['info', 'datei'], 'readwrite', s => { s.objectStore('info').delete(t.id); s.objectStore('datei').delete(t.id); }); } catch { } }
const raeum = ausser => { for (const t of E.own) if (t.fest && t.buffer && t !== ausser && !E.decks.some(d => d.track === t)) t.buffer = t.bins = null; };

export function hol(t) { // Audiodaten entpacken, wenn sie gebraucht werden
  if (t.buffer) return Promise.resolve(true);
  return t.laeuft ??= (async () => {
    toast(`${t.name} wird aufgelegt …`);
    try { const f = await tu(['datei'], 'readonly', s => s.objectStore('datei').get(t.id)), b = await E.ctx.decodeAudioData(await f.arrayBuffer()); t.bins = bands(b.getChannelData(0), b.sampleRate); t.buffer = b; raeum(t); return true; }
    catch { toast(`${t.name} ließ sich nicht mehr öffnen. Lade die Datei noch mal.`); return false; } finally { t.laeuft = null; }
  })();
}
