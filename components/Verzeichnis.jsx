'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { sSaved, store } from '@/lib/speicher';
import { useSignal } from './useSignal';

export default function Verzeichnis({ kapitel }) {
  const v = useSignal(sSaved), here = usePathname().split('/')[2], [done, setDone] = useState({});
  useEffect(() => setDone(store.get('done', {})), [v]);
  const alle = kapitel.flatMap(k => k.l), n = alle.filter(l => done[l.id]).length, akt = here || alle[0].id;
  return <aside>
    <p className="h">Lehrbuch</p>
    <p id="prog">{n ? `${n} von ${alle.length} Lektionen geschafft` : `${alle.length} Lektionen, jede mit Übung am Pult`}</p>
    <div id="toc">
      {kapitel.map(k => <section key={k.n}><h2>{k.n}</h2>{k.l.map(l => <Link key={l.id} href={`/lehrbuch/${l.id}`} className={done[l.id] ? 'done' : ''} aria-current={akt === l.id ? 'page' : undefined}>{l.t}{done[l.id] && <span className="vh"> (geschafft)</span>}</Link>)}</section>)}
      <section><h2>Nachschlagen</h2><Link href="/lehrbuch/begriffe" className="plain" aria-current={akt === 'begriffe' ? 'page' : undefined}>Begriffe von A bis V</Link></section>
    </div>
  </aside>;
}
