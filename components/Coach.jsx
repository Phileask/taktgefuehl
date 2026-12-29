'use client';
import { sCoach } from '@/lib/speicher';
import { pressCoach } from '@/lib/coach';
import { onTap } from '@/lib/ablauf';
import { useSignal } from './useSignal';

export default function Coach() {
  const c = useSignal(sCoach), now = c.n === 0;
  return <section id="coach" className={c.tone} aria-label="Coach">
    {c.n != null && <div id="count" className={now ? 'now' : ''} aria-hidden="true"><b id="cnum">{now ? 'Jetzt' : c.n}</b><span>{now ? '' : c.n === 1 ? 'Beat' : 'Beats'}</span></div>}
    <div className="say">
      <p id="cmeta">{c.meta}</p>
      <p id="ctext" aria-live="polite">{c.t}</p>
      <p id="cwhy">{c.w}</p>
      <div id="cbar" className={c.p == null ? 'off' : ''}><i style={{ width: `${c.p || 0}%` }} /></div>
    </div>
    <div id="cbtn">{c.b.map((b, i) => <button key={b.t} className={b.pri ? 'pri' : ''} onPointerDown={b.tap ? onTap : undefined} onClick={() => pressCoach(i)}>{b.t}</button>)}</div>
  </section>;
}
