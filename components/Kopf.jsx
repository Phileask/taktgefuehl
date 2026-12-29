'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { LV, sLevel, sToast, setLevel, setRouter, store, toast } from '@/lib/speicher';
import { applyLevel } from '@/lib/desk';
import Lautstaerke from './Lautstaerke';
import { useSignal } from './useSignal';

const TABS = [['/', 'Pult'], ['/weg', 'Dein Weg'], ['/lehrbuch', 'Lehrbuch'], ['/zuschauen', 'Zuschauen'], ['/training', 'Training']];

export default function Kopf() {
  const path = usePathname(), router = useRouter(), level = useSignal(sLevel), msg = useSignal(sToast);
  useEffect(() => { setRouter(p => router.push(p)); setLevel(store.get('level', 0), false); }, [router]);
  const change = e => { const n = +e.target.value; setLevel(n); applyLevel(); toast(`${LV[n].n}: ${LV[n].d}`); e.target.blur(); };
  return <>
    <header>
      <p className="logo"><Link href="/">Taktgefühl</Link></p>
      <nav aria-label="Bereiche">
        {TABS.map(([h, t]) => <Link key={h} href={h} aria-current={(h === '/' ? path === '/' : path.startsWith(h)) ? 'page' : undefined}>{t}</Link>)}
      </nav>
      <Lautstaerke />
      <label className="lv">Stufe
        <select id="level" value={level} onChange={change}>{LV.map((l, i) => <option key={l.n} value={i}>{l.n}</option>)}</select>
      </label>
    </header>
    <div id="toast" role="status" className={msg ? 'on' : ''}>{msg}</div>
  </>;
}
