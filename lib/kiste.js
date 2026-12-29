/* Eigene Musik merken: Dateien liegen in der IndexedDB dieses Browsers und verlassen das Gerät nicht.
   Im Arbeitsspeicher bleibt nur, was auf einem Deck liegt. Ein entpackter Track braucht rund 100 MB. */
import { E } from './engine';
import { bands, eigenerTrack, regrid } from './tracks';
import { sPruef, store, toast } from './speicher';
import { de, wait } from './format';
import { titel } from './playlist';
import { TON, mitTon } from './tonart';
import { genre } from './genres';
import { untersuche } from './pruefen';

const PV = 4; // hochzählen, wenn sich die Beat-Erkennung ändert: gemerkte Songs werden dann neu ausgewertet

let db; const offen = () => db ??= new Promise((ja, nein) => {
  const q = indexedDB.open('taktgefuehl', 1); q.onupgradeneeded = () => { q.result.createObjectStore('info', { keyPath: 'id' }); q.result.createObjectStore('datei'); }; q.onsuccess = () => ja(q.result); q.onerror = () => nein(q.error);
});
const tu = async (laden, art, f) => { const d = await offen(); return new Promise((ja, nein) => { const t = d.transaction(laden, art), q = f(t); t.oncomplete = () => ja(q?.result); t.onerror = t.onabort = () => nein(t.error); }); };
const info = t => ({ id: t.id, name: t.name, stil: t.stil, hand: t.hand, selbst: t.selbst, pv: t.pv, bpm: t.bpm, off: t.off, dur: t.dur, druck: t.druck, mitte: t.mitte, hell: t.hell, teil: t.teil, pegel: t.pegel, ton: t.ton, halb: t.halb });
const aufnahme = t => t.datei ? Promise.resolve(t.datei) : tu(['datei'], 'readonly', s => s.objectStore('datei').get(t.id));

let da; export const bereit = new Promise(ja => { da = ja; }); // eigene Songs stehen in der Liste
export async function regal() { // beim Start: Liste ohne Audiodaten. Was beim letzten Mal nicht fertig wurde oder kein Tempo hat, wird geprüft
  try { for (const x of await tu(['info'], 'readonly', t => t.objectStore('info').getAll())) if (x.offen || !(x.bpm > 0)) pruef(x); else if (!E.own.some(o => o.id === x.id)) E.own.push(mitTon(regrid({ ...x, genre: 'Eigene Datei', energy: 0, lvl: 1, own: true, fest: true }), x.ton)); } catch { }
  da(); for (const t of E.own.filter(t => t.ton?.v !== TON || t.pv !== PV || !t.druck?.length)) auffrischen(t); ordner();
}
// Dateien aus dem Musikordner der App holen, die dieser Browser noch nicht kennt
async function ordner() {
  try {
    const weg = store.get('musikWeg', []);
    for (const f of await (await fetch('/api/musik')).json()) if (!kennt(titel(f)) && !weg.includes(titel(f))) try { await nimm(titel(f), await (await fetch('/api/musik/' + encodeURIComponent(f))).blob()); } catch { toast(`${f} im Musikordner konnte der Browser nicht lesen.`); }
  } catch { }
}

/* Neue Songs landen sofort im Speicher und in der Warteschlange. Die Prüfung läuft im Hintergrund, danach stehen sie in der Kiste */
const liste = f => sPruef.set(f(sPruef.get()));
export const kennt = name => E.own.some(t => t.name === name) || sPruef.get().some(x => x.name === name);
const vergiss = id => tu(['info', 'datei'], 'readwrite', s => { s.objectStore('info').delete(id); s.objectStore('datei').delete(id); }).catch(() => { });
export async function nimm(name, datei, stil = '') {
  if (kennt(name)) return false;
  const x = { id: 'own-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), name, stil, offen: true, datei }; liste(l => [...l, x]); // zuerst in die Liste, damit nichts doppelt kommt
  try { await tu(['info', 'datei'], 'readwrite', s => { s.objectStore('info').put({ id: x.id, name, stil, offen: true }); s.objectStore('datei').put(datei, x.id); }); x.datei = null; } catch { x.lose = true; }
  pruef(x); return true;
}
const zuLang = (x, d) => { vergiss(x.id); merkWeg(x.name); toast(`${x.name} dauert ${Math.round(d.dur / 60)} Minuten und ist damit ein ganzes Set. In die Kiste kommen nur einzelne Songs.`); };
async function pruef(x) {
  if (!sPruef.get().some(y => y.id === x.id)) liste(l => [...l, x]);
  const wartet = () => sPruef.get().some(y => y.id === x.id); let d;
  try { d = await untersuche(() => wartet() && aufnahme(x), { stil: x.stil }); } catch { d = null; }
  if (!wartet()) return; // inzwischen entfernt
  liste(l => l.filter(y => y.id !== x.id));
  if (d?.lang) return zuLang(x, d);
  if (!d || d.kurz) { vergiss(x.id); return toast(d ? `${x.name} ist kürzer als 20 Sekunden und taugt nicht zum Mixen.` : `${x.name} konnte der Browser nicht lesen. Versuch MP3 oder WAV.`); }
  const g = genre(x.stil), irrt = g && !!g.halb !== !!d.halb, t = eigenerTrack(x.name, d, irrt ? '' : x.stil); t.id = x.id; t.pv = PV; t.fest = !x.lose; if (x.lose) t.datei = x.datei;
  E.own.push(t); merke(t);
  if (x.lose) return toast(`${t.name} ist geladen, aber der Browser hat keinen Platz zum Merken. Nach dem Neuladen ist der Track weg.`);
  toast(irrt ? `${t.name}: Du hast ${g.name} gewählt, die App hört aber ${d.halb ? 'einen Dubstep-Beat' : 'keinen Dubstep-Beat'}. Liegt sie falsch, wähl das Genre in der Spalte „Stil“ noch mal.`
    : `${t.name}: ${de(t.bpm, 2)} BPM erkannt${t.halb ? ', Dubstep' : ''}, Tonart ${t.cam ? `${t.key} (${t.cam})` : 'unsicher'}.${sPruef.get().length ? '' : ' Stimmt etwas nicht, korrigier es am Deck.'}`);
}
export function verwirf(x) { liste(l => l.filter(y => y.id !== x.id)); vergiss(x.id); merkWeg(x.name); }

const klang = (t, d) => { Object.assign(t, { druck: d.druck, mitte: d.mitte, hell: d.hell }); regrid(t); }, raster = (t, d) => { Object.assign(t, { bpm: d.bpm, off: d.off, teil: d.teil, halb: d.halb }); klang(t, d); };
// Songs, die mit einer älteren Erkennung gespeichert wurden, einmal neu auswerten
// Nur bei Songs, die von Drop zu Drop gebaut sind, ändert sich das Raster. Bei älteren Einträgen steht nicht dabei, ob es am Deck von Hand korrigiert wurde. Dort bleibt es sonst, wie es ist
async function auffrischen(t) {
  try { const d = await untersuche(() => E.own.includes(t) && aufnahme(t), { stil: t.stil }, t.ton?.v !== TON); while (E.decks.some(x => x.track === t && (x.playing || x.o.playing))) await wait(1000); // nicht das Raster ändern, während der Song im Mix steckt
    if (!E.own.includes(t)) return; if (d.lang) { E.own = E.own.filter(x => x !== t); return zuLang(t, d); } if (!(d.bpm > 0)) return; // ohne Messwerte bleibt alles, wie es war
    if (d.ton) mitTon(t, d.ton); if (t.hand && !!t.halb !== !!d.halb) klang(t, d); else if (!t.selbst && (t.pv > 2 || t.halb || regrid({ ...t, ...d }).dropmix)) raster(t, d); else klang(t, d);
    t.pv = PV; merke(t); } catch { }
}
// Genre von Hand ändern. Wechselt damit der Beat zwischen gerader Kick und Dubstep, wird das Raster neu gesucht
export async function setzeStil(t, stil) {
  const g = genre(stil), frei = !g; if (g && !!g.halb === !!t.halb || frei && !t.hand) { t.stil = stil; t.hand = !!g; merke(t); return true; }
  const alt = [t.stil, t.hand]; t.stil = stil; t.hand = !!g; t.neu = true;
  try { const d = await untersuche(() => aufnahme(t), { stil, fest: !!g }, false); if (!(d.bpm > 0)) throw new Error('ohne Messwerte'); if (t.stil === stil && E.own.includes(t)) { raster(t, d); merke(t); } return true; } catch { [t.stil, t.hand] = alt; return false; } finally { t.neu = false; }
}
export function merke(t) { if (t.fest) tu(['info'], 'readwrite', s => { s.objectStore('info').put(info(t)); }).catch(() => { }); }
const merkWeg = n => store.set('musikWeg', [...new Set([...store.get('musikWeg', []), n])]); // nicht beim nächsten Start wieder einlesen
export function wirf(t) { E.own = E.own.filter(x => x !== t); merkWeg(t.name); if (t.fest) vergiss(t.id); }
const raeum = ausser => { for (const t of E.own) if (t.buffer && t !== ausser && !E.decks.some(d => d.track === t)) t.buffer = t.bins = null; };

export function hol(t) { // Audiodaten entpacken, wenn sie gebraucht werden
  if (t.buffer) return Promise.resolve(true);
  return t.laeuft ??= (async () => {
    toast(`${t.name} wird aufgelegt …`);
    try { const f = await aufnahme(t), b = await E.ctx.decodeAudioData(await f.arrayBuffer()); t.bins = bands(b.getChannelData(0), b.sampleRate); t.buffer = b; raeum(t); return true; }
    catch { toast(`${t.name} ließ sich nicht mehr öffnen. Lade die Datei noch mal.`); return false; } finally { t.laeuft = null; }
  })();
}
