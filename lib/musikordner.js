/* Musikordner: Dateien in „musik/“ liest die App in jedem Browser selbst ein. Nur auf dem Server benutzen. */
import { link, mkdir, open, readdir, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { MUSIK, titel } from './playlist';

export const ORDNER = path.join(/* turbopackIgnore: true */ process.cwd(), 'musik');
export const liste = async () => { try { return (await readdir(ORDNER)).filter(f => MUSIK.test(f) && !f.startsWith('.')).sort(); } catch { return []; } };
// Die Musik ist privat: Anfragen beantwortet die App nur auf dem eigenen Rechner
export const lokal = req => /^(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9-]+\.localhost)(:\d+)?$/i.test(req.headers.get('host') || '');

export const MAX = 1e9; // größer ist kein einzelner Song
export const erlaubt = n => typeof n === 'string' && MUSIK.test(n) && !/^\.|[/\\\u0000-\u001f\u007f]/.test(n) && Buffer.byteLength(n) <= 240; // nur ein Dateiname, kein Pfad
export const leere = async strom => { try { for await (const _ of strom); } catch { } }; // zu Ende annehmen, sonst wartet der Browser sekundenlang auf die Antwort
const gleich = (a, b) => titel(a).normalize('NFC') === titel(b).normalize('NFC');
/* Legt einen Song in den Ordner. true: neu, false: war schon da. Überschrieben wird nie etwas.
   Geschrieben wird zuerst in eine versteckte Datei. Erst wenn alles angekommen ist, bekommt sie ihren Namen, so liest kein Browser einen halben Song */
export async function lege(name, strom, laenge) {
  if ((await liste()).some(f => gleich(f, name))) { await leere(strom); return false; }
  const tmp = path.join(ORDNER, `.${randomUUID()}.neu`); let f, n = 0; try { await mkdir(ORDNER, { recursive: true }); f = await open(tmp, 'wx'); } catch (e) { await leere(strom); throw e; }
  try {
    await pipeline(Readable.fromWeb(strom), async function* (q) { for await (const c of q) { if ((n += c.length) > MAX) throw new Error('zu groß'); yield c; } }, f.createWriteStream());
    if (!n || (laenge && n !== laenge)) throw new Error('unvollständig');
    await link(tmp, path.join(ORDNER, name)); return true; // link schlägt fehl, wenn es den Namen inzwischen gibt
  } catch (e) { if (e.code === 'EEXIST') return false; throw e; } finally { await rm(tmp, { force: true }); }
}
