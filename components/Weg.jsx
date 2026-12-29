'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { sSaved, store } from '@/lib/speicher';
import { useSignal } from './useSignal';

/* Etappen zum Techno-DJ. Jede Bedingung wird aus dem gespeicherten Fortschritt gemessen: [Text, Stand, Ziel, Link] */
function etappen(lek, { done, mixes, best }) {
  const kap = (...n) => { const l = lek.filter(x => n.includes(x.ch) && x.id !== 'tk-pruefung'), off = l.find(x => !done[x.id]); return [`Lektionen „${n[0]}“`, l.length - l.filter(x => !done[x.id]).length, l.length, `/lehrbuch/${(off || l[0]).id}`]; };
  const wert = (k, ziel, text, less) => [text, best[k] != null && (less ? best[k] <= ziel : best[k] >= ziel) ? 1 : 0, 1, '/training'];
  const tek = mixes.filter(m => m.tek && !m.cut), gut = tek.filter(m => m.s >= 75).length; let serie = 0, max = 0; for (const m of tek) { serie = m.ph && m.cl <= 4 && m.ms <= 25 ? serie + 1 : 0; max = Math.max(max, serie); }
  const p = done['tk-pruefung'] || 0, pr = (n, t) => [t, p >= n ? 1 : 0, 1, '/lehrbuch/tk-pruefung'];
  return [
    ['Fundament', 'Du kennst das Pult und findest die Eins im Schlaf.', [kap('Grundlagen'), wert('takt', 40, 'Innere Uhr: höchstens 40 ms daneben', true)]],
    ['Beatmatching', 'Zwei Kicks werden eine, auch ohne SYNC.', [kap('Beatmatching'), wert('ohr', 5, 'Gehör: 5 richtig in Folge'), wert('uhr', 30, 'Beatmatch in höchstens 30 Sekunden', true)]],
    ['Saubere Übergänge', 'Bass, Phrase und Tonart sitzen.', [kap('Mixen'), ['Techno-Übergänge mit 75 Punkten oder mehr', gut, 5, '/']]],
    ['Techno-Handwerk', 'Kick-Tausch, Drop-Swap, Layering und Tempo.', [kap('Techno'), ['Saubere Übergänge in Folge: auf der Phrase, ohne doppelten Bass, höchstens 25 ms Versatz', max, 5, '/']]],
    ['Techno-Prüfung', 'Drei starke Übergänge, erst mit Hilfe, am Ende nur mit den Ohren.', [pr(2, 'Bestanden auf Stufe Fortgeschritten'), pr(3, 'Bestanden auf Stufe Profi'), pr(4, 'Bestanden auf Stufe Club')]]
  ];
}

export default function Weg({ lektionen }) {
  const v = useSignal(sSaved), [d, setD] = useState({ done: {}, mixes: [], best: {} });
  useEffect(() => setD({ done: store.get('done', {}), mixes: store.get('mixes', []), best: store.get('best', {}) }), [v]);
  const e = etappen(lektionen, d).map(([n, t, z]) => ({ n, t, z, p: z.reduce((s, x) => s + Math.min(1, x[1] / x[2]), 0) / z.length })), jetzt = e.findIndex(x => x.p < 1), ziel = jetzt < 0 ? null : e[jetzt].z.find(x => x[1] < x[2]);
  return <main id="weg"><h1>Dein Weg zum Techno-DJ</h1>
    <p className="lead">Fünf Etappen, alles gemessen. Die App prüft dein Handwerk. Geschmack und das Gespür für Leute kommen mit eigener Musik und echten Auftritten dazu.</p>
    <p className="next">{ziel ? <><span>Als Nächstes: {ziel[0]}{ziel[2] > 1 && ` (${ziel[1]} von ${ziel[2]})`}</span><Link className="btn pri" href={ziel[3]}>Los geht’s</Link></> : <span>Alle Etappen geschafft, auch auf Stufe Club. Jetzt raus auf die echte Tanzfläche.</span>}</p>
    <ol>{e.map((x, i) => <li key={x.n} className={x.p >= 1 ? 'fertig' : i === jetzt ? 'jetzt' : ''}>
      <h2>{x.n}</h2><p>{x.t}</p><div className="bar" role="img" aria-label={`${Math.round(x.p * 100)} Prozent geschafft`}><i style={{ width: `${x.p * 100}%` }} /></div>
      <ul>{x.z.map(([t, a, b, h]) => <li key={t}><Link href={h}>{t}</Link><span className={a >= b ? 'yes' : 'no'}>{a >= b ? 'Geschafft' : b > 1 ? `${a} von ${b}` : 'Offen'}</span></li>)}</ul>
    </li>)}</ol></main>;
}
