/* POST /api/lernen nimmt neue Lernschritte an, schreibt sie in lernstand.json und gibt den gemeinsamen Stand zurück.
   Eine leere Liste fragt nur nach dem Stand. */
import { schreibe } from '@/lib/lerndatei';
import { lokal } from '@/lib/musikordner';

const nein = (t, status) => new Response(t, { status });
export async function POST(req) {
  if (!lokal(req)) return nein('Nur auf dem eigenen Rechner', 403);
  const o = req.headers.get('origin'); if (o && o.replace(/^https?:\/\//, '') !== req.headers.get('host')) return nein('Nur von der App selbst', 403); // fremde Webseiten sollen hier nichts eintragen
  if (!/^application\/json/.test(req.headers.get('content-type') || '')) return nein('Nur JSON', 415);
  const t = await req.text(); if (t.length > 8e6) return nein('Zu groß', 413);
  let l; try { l = JSON.parse(t); } catch { return nein('Kein JSON', 400); }
  const tafel = x => x == null || (typeof x === 'object' && !Array.isArray(x));
  if (!Array.isArray(l) || l.length > 20 || !l.every(p => p && typeof p.id === 'string' && p.id && p.id.length < 60 && tafel(p.w) && tafel(p.h))) return nein('Unbekanntes Format', 400);
  try { return Response.json(await schreibe(l)); } catch { return nein('Datei ließ sich nicht schreiben', 500); }
}
