/* Tests für den Verlauf: Jeder Song kommt an die Reihe, auch wenn die App ein paar Lieblinge hat */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

let speicher = {}, nr = 0; globalThis.localStorage = { getItem: k => speicher[k] ?? null, setItem: (k, v) => { speicher[k] = v; } };
beforeEach(() => { speicher = {}; });
const neu = () => import('@/lib/verlauf.js?tab=' + ++nr), kiste = n => Array.from({ length: n }, (_, i) => ({ id: 's' + i, plus: i < 15 ? 1.7 : i % 3 ? 0 : -.6 })); // die ersten 15 sind Lieblinge
const mix = (v, l, n) => { const r = []; for (let i = 0; i < n; i++) { const w = l.filter(t => t.id !== r.at(-1)).map(t => [t.plus - v.abzug(t, l.length - 1) - Math.random() * .5, t]).sort((a, b) => b[0] - a[0])[0][1]; v.merk([w.id]); r.push(w.id); } return r; };

test('die ganze Kiste kommt dran, trotz Lieblingen', async () => { const v = await neu(), l = kiste(100), r = mix(v, l, 200); assert.equal(new Set(r).size, 100); });
test('Lieblinge kommen öfter, aber nicht gleich wieder', async () => {
  const v = await neu(), l = kiste(100), r = mix(v, l, 600), oft = id => r.filter(x => x === id).length, mittel = f => { const x = l.filter(f); return x.reduce((s, t) => s + oft(t.id), 0) / x.length; };
  assert.ok(mittel(t => t.plus > 0) > mittel(t => t.plus < 0)); let kurz = 1e9; r.forEach((id, i) => { const j = r.lastIndexOf(id, i - 1); if (i && j >= 0) kurz = Math.min(kurz, i - j); }); assert.ok(kurz > 25, `nach ${kurz} Songs schon wieder`);
});
test('der Verlauf übersteht das Neuladen', async () => { const a = await neu(); a.merk(['x', 'y']); const b = await neu(); assert.equal(b.zuletztDran({ id: 'y' }), 1); assert.equal(b.zuletztDran({ id: 'z' }), -1); });
test('zwei Songs und kaputter Speicher gehen auch', async () => { speicher['taktgefuehl.verlauf'] = '{"a":1}'; const v = await neu(), l = kiste(2), r = mix(v, l, 6); assert.equal(new Set(r).size, 2); });
