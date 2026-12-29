/* Musikordner: Dateien in „musik/“ liest die App in jedem Browser selbst ein. Nur auf dem Server benutzen. */
import { readdir } from 'node:fs/promises';
import path from 'node:path';

export const ORDNER = path.join(/* turbopackIgnore: true */ process.cwd(), 'musik');
export const liste = async () => { try { return (await readdir(ORDNER)).filter(f => /\.(mp3|wav|flac|m4a|aac|ogg|aiff?)$/i.test(f)).sort(); } catch { return []; } };
// Die Musik ist privat: Anfragen beantwortet die App nur auf dem eigenen Rechner
export const lokal = req => /^(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9-]+\.localhost)(:\d+)?$/i.test(req.headers.get('host') || '');
