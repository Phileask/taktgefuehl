/* Tests für das inkrementelle Lernen: npm test
   Browser und Server laufen hier in einem Prozess. Die Lerndatei liegt in einem Temp-Ordner, die echte wird nie angefasst. */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ORT = mkdtempSync(path.join(tmpdir(), 'lernen-')), DATEI = path.join(ORT, 'lernstand.json'), daheim = process.cwd();
process.chdir(ORT); const { POST } = await import('@/app/api/lernen/route.js'); await import('@/lib/lernen.js'); process.chdir(daheim); // der Server merkt sich den Ordner beim Laden
process.on('exit', () => rmSync(ORT, { recursive: true, force: true }));

let speicher, wer, netz, nr = 0; // netz: 'da', 'weg' oder 'stumm' (kommt an, aber die Antwort geht verloren)
globalThis.localStorage = { getItem: k => speicher[wer]?.[k] ?? null, setItem: (k, v) => { (speicher[wer] ||= {})[k] = v; } };
const anfrage = (body, kopf = {}) => POST(new Request('http://localhost:3000/api/lernen', { method: 'POST', body, headers: { host: 'localhost:3000', 'Content-Type': 'application/json', ...kopf } }));
globalThis.fetch = async (_, o) => { if (netz === 'weg') throw new Error('weg'); const a = await anfrage(o.body); if (netz === 'stumm') throw new Error('Antwort verloren'); return a; };
beforeEach(() => { speicher = {}; wer = 'A'; netz = 'da'; for (const f of readdirSync(ORT)) rmSync(path.join(ORT, f)); });

const echteUhr = globalThis.setTimeout; let wecker = []; globalThis.setTimeout = (f, ms, ...a) => ms === 30000 ? (wecker.push(f), 0) : echteUhr(f, ms, ...a); // das Nachsenden nach 30 Sekunden löst der Test selbst aus
const ruhe = () => new Promise(r => setTimeout(r, 60)), datei = () => JSON.parse(readFileSync(DATEI, 'utf8')), neu = () => import('@/lib/lernen.js?tab=' + ++nr); // neu: ein frisch geladener Tab
const nah = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} statt ${b}`), lied = n => ({ name: n, dropmix: true });
const F = (m, M = 'M', N = 'N', x = 64, d = 32) => m.merkmale(lied(M), lied(N), 'direkt', x, d), chance = z => 1 / (1 + Math.exp(-z));

test('ein Urteil wirkt mindestens viermal so stark wie eine Messung', async () => {
  netz = 'weg'; const a = await neu(), f = F(a); a.lerneMessung(f, 1); const mess = a.neigung(f); wer = 'B'; const b = await neu(); b.lerne(f, 1, 1, true); const mensch = b.neigung(f);
  assert.ok(mess > 0 && mensch >= 4 * mess, `${mensch} gegen ${mess}`); assert.ok(mensch > 1, 'das Urteil bleibt kräftig');
});
test('Eigenes lernt schneller als Allgemeines', async () => { netz = 'weg'; const a = await neu(); a.lerne(F(a), 1, 1, true); const { w } = a.gelernt(); assert.ok(w['e@N|32'] > 2 * w['t:direkt']); });
test('gute Messungen bauen ein gutes Urteil nicht ab', async () => {
  netz = 'weg'; const a = await neu(), f = F(a); for (let i = 0; i < 3; i++) a.lerne(f, 1, 1, true); const vor = a.neigung(f); for (let i = 0; i < 200; i++) a.lerneMessung(f, 1); assert.ok(a.neigung(f) >= vor * .97, `${vor} -> ${a.neigung(f)}`);
});
test('gute Messungen drehen ein schlechtes Urteil nicht um, auch nicht für andere Songs', async () => {
  netz = 'weg'; const a = await neu(); for (let i = 0; i < 6; i++) a.lerne(F(a, 'M' + i, 'N' + i), 0, 1, true); const neuesPaar = F(a, 'neu', 'auch neu'), alt = F(a, 'M0', 'N0'), [n0, a0] = [a.neigung(neuesPaar), a.neigung(alt)]; assert.ok(n0 < 0);
  for (let i = 0; i < 300; i++) a.lerneMessung(F(a, 'M' + i % 6, 'N' + i % 6), i % 2 ? 1 : .9); assert.ok(a.neigung(alt) <= a0 * .97, `Paar ${a0} -> ${a.neigung(alt)}`); assert.ok(a.neigung(neuesPaar) <= n0 * .97, `allgemein ${n0} -> ${a.neigung(neuesPaar)}`);
});
test('der Vergleichswert m wandert weiter mit, auch wenn schon ein Urteil da ist', async () => {
  netz = 'da'; const a = await neu(), f = F(a); for (let i = 0; i < 60; i++) a.lerneMessung(f, .9); await ruhe(); nah(datei().m, .9, .01); const vor = a.neigung(f), n = a.gelernt().n; a.lerneMessung(f, 0, true); assert.equal(a.neigung(f), vor); assert.equal(a.gelernt().n, n + 1);
});
test('Ausreißer: der größte Schritt ist begrenzt', async () => {
  netz = 'weg'; const a = await neu(), f = F(a); for (let i = 0; i < 40; i++) a.lerne(f, 1, 1, true); const vor = { ...a.gelernt().w }; a.lerne(f, 0, 1, true); const w = a.gelernt().w; for (const k in vor) assert.ok(Math.abs(w[k] - vor[k]) <= (k[1] === '@' ? .52 : .25), `${k} ${vor[k]} -> ${w[k]}`); assert.ok(a.neigung(f) < 3, 'das Urteil wirkt trotzdem');
});
test('Rücknahme direkt danach stellt alles genau wieder her', async () => {
  const a = await neu(), f = F(a); a.lerne(F(a, 'X', 'N'), 1, 1, true); a.lerneMessung(f, .3); const vor = structuredClone(a.gelernt()), g = a.lerne(f, 0, 1, true); a.nimmZurueck(g); const n = a.gelernt(); assert.equal(n.n, vor.n); assert.equal(n.urteile, vor.urteile);
  for (const k of new Set([...Object.keys(vor.w), ...Object.keys(n.w)])) nah(n.w[k] || 0, vor.w[k] || 0, 2e-6); await ruhe(); assert.equal(datei().urteile, vor.urteile);
});
test('Rücknahme nach weiteren Übergängen nimmt nur den eigenen Anteil weg', async () => {
  netz = 'weg'; const a = await neu(), f = F(a), g = a.lerne(f, 1, 1, true), roh = g['t:direkt']; for (let i = 0; i < 30; i++) { a.lerneMessung(F(a, 'M' + i, 'N' + i), i % 3 / 2); a.lerne(F(a, 'M' + i, 'N' + i), i % 2, 1, true); } const vor = a.gelernt(), t = vor.w['t:direkt']; a.nimmZurueck(g); const nach = a.gelernt(), weg = t - nach.w['t:direkt'];
  assert.ok(weg > 0 && weg < roh, `Anteil ist mitgeschrumpft: ${roh} -> ${weg}`); nah(nach.w['e@N|32'] || 0, 0, 2e-6); assert.equal(nach.urteile, vor.urteile - 1); assert.equal(nach.n, vor.n);
});
test('doppelte Rücknahme und Rücknahme nach „Vergessen“ sind wirkungslos', async () => {
  const a = await neu(), f = F(a), g = a.lerne(f, 1, 1, true), h = a.lerne(f, 1, 1, true); a.nimmZurueck(g); const vor = structuredClone(a.gelernt()); a.nimmZurueck(g); assert.deepEqual(a.gelernt(), vor); a.vergissAlles(); a.nimmZurueck(h); assert.deepEqual(a.gelernt(), { n: 0, urteile: 0, w: {} }); await ruhe(); assert.equal(datei().urteile, 0); assert.deepEqual(datei().w, {});
});
test('offline weiterlernen, Neustart, dann nachreichen: alles genau einmal', async () => {
  let a = await neu(); a.lerne(F(a), 1, 1, true); await ruhe(); netz = 'weg'; for (let i = 0; i < 25; i++) { a.lerneMessung(F(a, 'M' + i), .5 + i % 5 / 10); if (i % 5 === 0) await ruhe(); } a.lerne(F(a, 'M3'), 0, 1, true); await ruhe(); assert.equal(a.sDatei.get(), false); assert.equal(datei().n, 0);
  const soll = structuredClone(a.gelernt()); assert.ok(JSON.parse(speicher.A['taktgefuehl.lernstand']).L.length <= 3, 'die Warteschlange bleibt kurz'); a = await neu(); assert.deepEqual(a.gelernt(), soll); netz = 'da'; a.abgleich([]); await ruhe(); const d = datei(); assert.equal(d.n, 25); assert.equal(d.urteile, 2); for (const k in soll.w) nah(d.w[k] || 0, soll.w[k], 1e-5); assert.equal(JSON.parse(speicher.A['taktgefuehl.lernstand']).L.length, 0);
});
test('Antwort verloren: das Päckchen zählt trotzdem nur einmal, auch nach Neustart', async () => {
  let a = await neu(); netz = 'stumm'; a.lerne(F(a), 1, 1, true); await ruhe(); assert.equal(datei().urteile, 1); const w = datei().w; a = await neu(); netz = 'da'; a.abgleich([]); await ruhe(); assert.equal(datei().urteile, 1); assert.deepEqual(datei().w, w);
});
test('Server wieder da: Es wird von selbst nachgereicht', async () => {
  const a = await neu(); netz = 'weg'; wecker = []; a.lerne(F(a), 1, 1, true); await ruhe(); assert.equal(wecker.length, 1); assert.equal(a.sDatei.get(), false); netz = 'da'; wecker[0](); await ruhe(); assert.equal(datei().urteile, 1); assert.equal(a.sDatei.get(), true);
});
test('ein abgelehntes Päckchen hält die anderen nicht auf und bleibt liegen', async () => {
  speicher.A = { 'taktgefuehl.lernstand': JSON.stringify({ S: { v: 2, n: 0, urteile: 0, m: .7, w: {} }, L: [{ id: 'gut1', n: 1, w: {} }, { id: 'x'.repeat(80), n: 1, w: {} }, { id: 'gut2', n: 1, w: {} }] }) };
  const a = await neu(); a.abgleich([]); await ruhe(); assert.equal(datei().n, 2); assert.equal(a.sDatei.get(), false); a.lerne(F(a), 1, 1, true); await ruhe(); assert.equal(datei().urteile, 1); assert.equal(a.sDatei.get(), false); assert.deepEqual(JSON.parse(speicher.A['taktgefuehl.lernstand']).L.map(p => p.id.length), [80]);
});
test('sehr spät wiederholtes Päckchen zählt nicht doppelt', async () => {
  const p = JSON.stringify([{ id: 'spaet', n: 1, w: { 't:echo': .1 } }]); await anfrage(p); for (let i = 0; i < 300; i++) await anfrage(JSON.stringify([{ id: 'x' + i, n: 1 }])); await anfrage(p); assert.equal(datei().n, 301); nah(datei().w['t:echo'], .1);
});
test('zwei Tabs im selben Browser verlieren offline nichts', async () => {
  netz = 'weg'; const a = await neu(), b = await neu(); a.lerne(F(a, 'M1'), 1, 1, true); await ruhe(); b.lerne(F(b, 'M2'), 1, 1, true); await ruhe(); a.lerne(F(a, 'M3'), 1, 1, true); await ruhe(); netz = 'da'; const c = await neu(); c.abgleich([]); await ruhe(); const d = datei(); assert.equal(d.urteile, 3); for (const m of ['M1', 'M2', 'M3']) assert.ok(d.w[`a@${m}|64`] > 0, m);
});
test('gemeinsam geladenes offenes Päckchen: beide Tabs hängen etwas an', async () => {
  netz = 'da'; const S = { v: 2, n: 1, urteile: 0, m: .7, w: { 't:kick': .1 } }; speicher.A = { 'taktgefuehl.lernstand': JSON.stringify({ S, L: [{ id: 'offen', n: 1, urteile: 0, m: 0, w: { 't:kick': .1 } }] }) };
  const a = await neu(), b = await neu(); a.gelernt(); b.gelernt(); a.lerne(F(a, 'M1'), 1, 1, true); await ruhe(); b.lerne(F(b, 'M2'), 1, 1, true); await ruhe(); const d = datei(); assert.equal(d.urteile, 2); assert.equal(d.n, 1); nah(d.w['t:kick'], .1);
});
test('Lerndatei gelöscht oder kaputt: die Browser bringen ihr Wissen zurück, und zwar einmal', async () => {
  for (const wie of ['weg', 'kaputt']) {
    speicher = {}; if (existsSync(DATEI)) rmSync(DATEI); wer = 'A'; const a = await neu(); for (let i = 0; i < 5; i++) a.lerne(F(a, 'M' + i), 1, 1, true); await ruhe(); wer = 'B'; const b = await neu(); b.abgleich([]); await ruhe(); const vor = datei();
    wie === 'weg' ? rmSync(DATEI) : writeFileSync(DATEI, '{"v":2,'); wer = 'A'; a.lerne(F(a, 'M9'), 1, 1, true); await ruhe(); wer = 'B'; b.abgleich([]); await ruhe(); const d = datei(); assert.equal(d.urteile, 6, wie); nah(d.w['a@M0|64'], vor.w['a@M0|64'], 1e-6); assert.equal(b.gelernt().urteile, 6);
  } assert.ok(readdirSync(ORT).some(f => f.includes('kaputt')));
});
test('„Vergessen“ in einem Browser wird vom anderen nicht rückgängig gemacht', async () => {
  const a = await neu(); for (let i = 0; i < 4; i++) a.lerne(F(a, 'M' + i), 1, 1, true); await ruhe(); wer = 'B'; const b = await neu(); b.abgleich([]); await ruhe(); b.vergissAlles(); await ruhe(); wer = 'A'; a.abgleich([]); await ruhe(); assert.equal(datei().urteile, 0); assert.deepEqual(a.gelernt().w, {});
});
test('unsinnige Serverantwort löscht nichts', async () => {
  const a = await neu(); a.lerne(F(a), 1, 1, true); await ruhe(); const vor = structuredClone(a.gelernt()), echt = globalThis.fetch; globalThis.fetch = async () => Response.json({}); a.abgleich([]); await ruhe(); globalThis.fetch = echt; assert.deepEqual(a.gelernt(), vor); assert.equal(a.sDatei.get(), false);
});
test('alte Lernstände bleiben erhalten', async () => {
  const w = { 't:direkt': -.4, 'e@N|32': 2.5, 'p@M>N': -.3 }; writeFileSync(DATEI, JSON.stringify({ v: 2, n: 41, urteile: 20, m: .88, w, ids: ['alt1'] })); speicher.A = { 'taktgefuehl.lernstand': JSON.stringify({ S: { v: 2, n: 41, urteile: 20, m: .88, w }, L: [{ id: 'alt1', n: 1, urteile: 1, w: { 't:direkt': 9 } }] }) };
  const a = await neu(); a.abgleich([]); await ruhe(); const d = datei(); assert.equal(d.n, 41); assert.equal(d.urteile, 20); assert.deepEqual(d.w, w); a.lerne(F(a), 1, 1, true); await ruhe(); assert.ok(datei().w['e@N|32'] > 2.4 && datei().w['e@N|32'] <= 2.5, 'über der Grenze: wird nicht gekappt, wächst aber nicht weiter');
});
test('Stand aus der ersten Version: Unbekannte Songs warten, statt verloren zu gehen', async () => {
  speicher.A = { 'taktgefuehl.lernen': JSON.stringify({ v: 1, n: 3, urteile: 2, m: .8, w: { 't:direkt': .3, 'e@own-1-abcd|64': .5, 'e@own-2-efgh|0': .7 } }) }; let a = await neu(); a.abgleich([{ id: 'own-1-abcd', name: 'Eins' }]); await ruhe(); assert.equal(datei().w['e@Eins|64'], .5); assert.equal(datei().n, 3);
  a = await neu(); a.abgleich([{ id: 'own-2-efgh', name: 'Zwei' }]); await ruhe(); const d = datei(); assert.equal(d.w['e@Zwei|0'], .7); assert.equal(d.w['t:direkt'], .3); assert.equal(d.n, 3); assert.equal(d.urteile, 2);
});
test('60 Anfragen zugleich, Fremde und Unsinn', async () => {
  await Promise.all(Array.from({ length: 60 }, (_, i) => anfrage(JSON.stringify([{ id: 'p' + i, n: 1, w: { 't:kick': .01 } }])))); assert.equal(datei().n, 60); nah(datei().w['t:kick'], .6, 1e-6);
  assert.equal((await anfrage('[]', { Origin: 'https://boese.example' })).status, 403); assert.equal((await anfrage('[]', { host: 'boese.example' })).status, 403); assert.equal((await anfrage('[]', { 'Content-Type': 'text/plain' })).status, 415); assert.equal((await anfrage('{')).status, 400);
  await anfrage('[{"id":"gift","n":"x","w":{"__proto__":1,"boese":5,"t:echo":1e300,"t:bass":"abc"},"h":{"boese":1}}]'); const d = datei(); assert.equal(d.n, 60); assert.ok(!('boese' in d.w)); assert.ok(Math.abs(d.w['t:echo']) <= 10); assert.ok(!d.w['t:bass']);
});
test('Langzeit: 6000 Übergänge bleiben stabil, treffen den Geschmack und folgen, wenn er sich ändert', async () => {
  netz = 'weg'; let z = 7; const zufall = () => (z = (z * 16807) % 2147483647) / 2147483647, a = await neu(), T = ['wechsel', 'direkt', 'doppel', 'echo']; let mag = { wechsel: .85, direkt: .7, doppel: .2, echo: .3 };
  const f = (k, i, j) => a.merkmale(lied('S' + i), lied('S' + j), k, 64, 32), lauf = (n) => { for (let i = 0; i < n; i++) { const k = T[zufall() * 4 | 0], x = zufall() * 30 | 0, y = zufall() * 30 | 0, g = f(k, x, y); a.lerneMessung(g, .5 + zufall() * .5); if (i % 2) a.lerne(g, zufall() < mag[k] ? 1 : 0, 1, true); } };
  const rang = () => { const s = Object.fromEntries(T.map(k => [k, 0])); for (const k of T) for (let i = 0; i < 40; i++) s[k] += a.neigung(f(k, 'neu' + i, 'auch' + i)) / 40; return s; };
  lauf(4000); let r = rang(); assert.ok(Math.min(r.wechsel, r.direkt) > Math.max(r.doppel, r.echo) + .5, JSON.stringify(r)); const g1 = Math.max(...Object.values(a.gelernt().w).map(Math.abs)); assert.ok(g1 <= 3, 'größtes Gewicht ' + g1);
  let eig = 0, zahl = 0; for (let i = 0; i < 30; i++) for (const k of T) { const g = f(k, i, (i + 7) % 30), w = a.gelernt().w; eig += Math.abs(Object.keys(g).filter(k => k[1] === '@').reduce((s, k) => s + (w[k] || 0) * g[k], 0)); zahl++; } assert.ok(eig / zahl < 3, 'Eigenes im Schnitt ' + eig / zahl);
  mag = { wechsel: .2, direkt: .3, doppel: .85, echo: .7 }; lauf(2000); r = rang(); assert.ok(Math.min(r.doppel, r.echo) > Math.max(r.wechsel, r.direkt), 'umgelernt ' + JSON.stringify(r)); assert.ok(Object.values(a.gelernt().w).every(Number.isFinite)); assert.equal(a.gelernt().n, 6000); assert.equal(a.gelernt().urteile, 3000);
});
test('viele Songs: Allgemeines wird nie aussortiert', async () => {
  const { LEER, dazu } = await import('@/lib/lernstand.js'); let s = dazu(LEER(), { id: 'a', w: { 't:kick': .001, 'z:fern': .0005 } }); for (let i = 0; i < 60; i++) s = dazu(s, { id: 'b' + i, w: Object.fromEntries(Array.from({ length: 100 }, (_, j) => [`e@Song ${i}-${j}|0`, .1 + j / 100])) }); assert.equal(s.w['t:kick'], .001); assert.equal(s.w['z:fern'], .0005); assert.ok(Object.keys(s.w).length <= 4100);
});
