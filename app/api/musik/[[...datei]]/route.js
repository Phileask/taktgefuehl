/* GET /api/musik nennt die Dateien im Musikordner, GET /api/musik/<Datei> liefert eine davon, PUT /api/musik/<Datei> legt eine neue dazu.
   Ausgeliefert wird nur, was in der Liste steht, und angelegt nur ein einfacher Dateiname. So führt kein Pfad aus dem Ordner hinaus. */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { MAX, ORDNER, erlaubt, leere, lege, liste, lokal } from '@/lib/musikordner';

export async function GET(req, { params }) {
  if (!lokal(req)) return new Response('Nur auf dem eigenen Rechner', { status: 403 });
  const { datei } = await params, da = await liste();
  if (!datei) return Response.json(da);
  const name = datei.length === 1 && da.find(f => f === datei[0]); // Next hat den Namen schon dekodiert
  if (!name) return new Response('Nicht im Musikordner', { status: 404 });
  return new Response(await readFile(path.join(ORDNER, name)), { headers: { 'Content-Type': 'application/octet-stream' } });
}

const nein = (t, status) => new Response(t, { status });
export async function PUT(req, { params }) {
  if (!lokal(req)) return nein('Nur auf dem eigenen Rechner', 403);
  const o = req.headers.get('origin'); if (o && o.replace(/^https?:\/\//, '') !== req.headers.get('host')) return nein('Nur von der App selbst', 403); // fremde Webseiten sollen hier nichts ablegen
  if (req.headers.get('content-type') !== 'application/octet-stream') return nein('Nur Dateien', 415);
  const { datei } = await params, laenge = +req.headers.get('content-length') || 0;
  if (datei?.length !== 1 || !erlaubt(datei[0]) || !req.body) { if (req.body) await leere(req.body); return nein('Kein Name für einen Song', 400); }
  if (laenge > MAX) return nein('Zu groß', 413);
  try { return new Response(null, { status: await lege(datei[0], req.body, laenge) ? 201 : 200 }); } catch { return nein('Datei ließ sich nicht schreiben', 500); }
}
