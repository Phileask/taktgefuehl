/* Die Datei lernstand.json im Projektordner. Nur auf dem Server benutzen. */
import { open, readFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { LEER, dazu, ergaenze } from './lernstand';

const DATEI = path.join(/* turbopackIgnore: true */ process.cwd(), 'lernstand.json'), IDS = 3000; // so viele Päckchen-Nummern merkt sich der Server gegen doppeltes Zählen
const neuerStamm = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); // Kennung dieser Datei. Fehlt die Datei, bekommt die nächste eine andere, und die Browser bringen ihr Wissen zurück
async function lies() { // neu: muss geschrieben werden, auch wenn nichts dazukam
  let t; try { t = await readFile(DATEI, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return { s: { ...LEER(), stamm: neuerStamm() }, ids: [], neu: true }; throw e; }
  try { const x = JSON.parse(t); if (x?.v === 2 && x.w && typeof x.w === 'object') { const { ids, ...s } = x; return { s: ergaenze({ stamm: neuerStamm(), ...LEER(), h: undefined, ...s }), ids: Array.isArray(ids) ? ids : [], neu: !s.stamm }; } } catch { }
  await rename(DATEI, DATEI.replace('.json', `-kaputt-${Date.now()}.json`)); return { s: { ...LEER(), stamm: neuerStamm() }, ids: [], neu: true }; // unlesbar: zur Seite legen, nicht überschreiben
}
async function sichere(x) { // erst fertig schreiben und auf die Platte bringen, dann tauschen: Ein Absturz lässt nie eine halbe Datei zurück
  const t = DATEI + '.neu', f = await open(t, 'w'); try { await f.writeFile(JSON.stringify(x, null, 1)); await f.sync(); } finally { await f.close(); } await rename(t, DATEI);
}
// Immer nur einer nach dem anderen, sonst gehen Änderungen verloren
const G = globalThis; G.lernKette ??= Promise.resolve();
export function schreibe(l) { // l: Päckchen. Jedes zählt genau einmal, auch wenn der Browser es zur Sicherheit noch mal schickt
  const p = G.lernKette.then(async () => {
    let { s, ids, neu } = await lies(); for (const x of l) if (!ids.includes(x.id)) { s = dazu(s, x); ids = [...ids, x.id].slice(-IDS); neu = true; }
    if (neu) await sichere({ ...s, ids }); return s;
  }); G.lernKette = p.catch(() => { }); return p;
}
