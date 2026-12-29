/* Damit Node die Dateien der App ohne Next lesen kann: „@/lib/x“ und „./x“ ohne Endung */
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const WURZEL = pathToFileURL((process.env.WURZEL || process.cwd()) + '/').href;
registerHooks({ resolve(s, c, weiter) { if (s.startsWith('@/')) s = new URL(s.slice(2), WURZEL).href; if (/^(\.\.?\/|file:)/.test(s) && !/\.m?js(\?.*)?$/.test(s)) s += '.js'; return weiter(s, c); } });
