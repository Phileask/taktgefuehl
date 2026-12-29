/* Tests für den Musikordner: Geladene Songs kommen heil an, nichts wird überschrieben, kein Pfad führt hinaus */
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const start = process.cwd(), W = mkdtempSync(path.join(tmpdir(), 'taktgefuehl-')), M = path.join(W, 'musik');
process.chdir(W); const { GET, PUT } = await import('@/app/api/musik/[[...datei]]/route.js');
after(() => { process.chdir(start); rmSync(W, { recursive: true, force: true }); });
beforeEach(() => rmSync(M, { recursive: true, force: true }));

const ton = n => Uint8Array.from({ length: n }, (_, i) => i * 7 % 256), da = () => existsSync(M) ? readdirSync(M).sort() : [];
const put = (name, body, kopf = {}) => PUT(new Request('http://localhost:3000/api/musik/x', { method: 'PUT', body, duplex: 'half', headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'content-type': 'application/octet-stream', ...kopf } }), { params: Promise.resolve({ datei: [name].flat() }) });

test('ein neuer Song kommt Byte für Byte an, auch wenn der Ordner fehlt', async () => {
  const b = ton(300000), n = 'Ä & Ö – 100% #1?.mp3'; assert.equal((await put(n, b)).status, 201); assert.deepEqual(da(), [n]); assert.ok(readFileSync(path.join(M, n)).equals(b));
  const h = { headers: { host: 'localhost:3000' } }; assert.deepEqual(await (await GET(new Request('http://localhost:3000/', h), { params: Promise.resolve({}) })).json(), [n]);
});
test('was schon da ist, bleibt unverändert', async () => {
  mkdirSync(M); writeFileSync(path.join(M, 'Song.mp3'), 'alt'); assert.equal((await put('Song.mp3', ton(50))).status, 200); assert.equal((await put('Song.wav', ton(50))).status, 200); // gleicher Titel, andere Endung
  assert.deepEqual(da(), ['Song.mp3']); assert.equal(readFileSync(path.join(M, 'Song.mp3'), 'utf8'), 'alt');
});
test('gleichzeitig geladen: genau eine Datei, heil', async () => {
  const s = (await Promise.all(Array.from({ length: 8 }, () => put('Song.mp3', ton(200000))))).map(r => r.status); assert.equal(s.filter(x => x === 201).length, 1); assert.equal(s.filter(x => x === 200).length, 7); assert.deepEqual(da(), ['Song.mp3']); assert.equal(readFileSync(path.join(M, 'Song.mp3')).length, 200000);
});
test('kein Pfad und keine fremde Dateiart', async () => {
  for (const n of ['../raus.mp3', '..\\raus.mp3', '/etc/x.mp3', '.versteckt.mp3', 'lernstand.json', 'x.mp3.js', 'a\u0000.mp3', '', 'x'.repeat(300) + '.mp3', ['a', 'b.mp3']]) assert.equal((await put(n, ton(9))).status, 400, String(n)); assert.deepEqual(da(), []); assert.deepEqual(readdirSync(W).filter(f => f !== 'musik'), []);
});
test('fremde Webseiten und andere Rechner dürfen nicht', async () => {
  assert.equal((await put('a.mp3', ton(9), { origin: 'https://boese.example' })).status, 403); assert.equal((await put('a.mp3', ton(9), { host: '192.168.0.5:3000', origin: 'http://192.168.0.5:3000' })).status, 403); assert.equal((await put('a.mp3', ton(9), { 'content-type': 'text/plain' })).status, 415); assert.deepEqual(da(), []);
});
test('abgebrochen, leer oder zu groß: es bleibt nichts liegen', async () => {
  const ab = new ReadableStream({ start(c) { c.enqueue(ton(5000)); }, pull(c) { c.error(new Error('weg')); } });
  assert.equal((await put('a.mp3', ab)).status, 500); assert.equal((await put('a.mp3', ton(100), { 'content-length': '200' })).status, 500); assert.equal((await put('a.mp3', new ReadableStream({ start(c) { c.close(); } }))).status, 500); assert.equal((await put('a.mp3', ton(9), { 'content-length': '2000000000' })).status, 413); assert.deepEqual(da(), []);
});
