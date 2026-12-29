/* /api/musik nennt die Dateien im Musikordner, /api/musik/<Datei> liefert eine davon.
   Ausgeliefert wird nur, was in der Liste steht. So führt kein Pfad aus dem Ordner hinaus. */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ORDNER, liste, lokal } from '@/lib/musikordner';

export async function GET(req, { params }) {
  if (!lokal(req)) return new Response('Nur auf dem eigenen Rechner', { status: 403 });
  const { datei } = await params, da = await liste();
  if (!datei) return Response.json(da);
  const name = datei.length === 1 && da.find(f => f === datei[0]); // Next hat den Namen schon dekodiert
  if (!name) return new Response('Nicht im Musikordner', { status: 404 });
  return new Response(await readFile(path.join(ORDNER, name)), { headers: { 'Content-Type': 'application/octet-stream' } });
}
