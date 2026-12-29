'use client';
import { useEffect } from 'react';
import { sLaut, setLaut, store } from '@/lib/speicher';
import { useSignal } from './useSignal';

// Wie laut die App insgesamt ist. Der MASTER am Pult gehört zum Mix, dieser Regler nicht
export default function Lautstaerke() {
  const { v, aus } = useSignal(sLaut), still = aus || v === 0, wert = still ? 0 : Math.round(v * 100);
  useEffect(() => { const x = store.get('laut', null); if (x) setLaut(x, false); }, []);
  const los = e => e.currentTarget.blur(); // sonst gehen die Pfeiltasten danach an den Regler statt ans Pult
  return <div className="laut">
    <button type="button" aria-pressed={still} aria-label="Ton aus" title={still ? 'Ton an' : 'Ton aus'} onClick={() => setLaut(still ? { aus: false, v: v || .5 } : { aus: true })}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor" />
        {still ? <path d="M16 9.5l5 5m0-5l-5 5" /> : <><path d="M15.5 9.2a4 4 0 0 1 0 5.6" />{v > .5 && <path d="M18.3 6.5a8 8 0 0 1 0 11" />}</>}
      </svg>
    </button>
    <input type="range" min="0" max="100" value={wert} aria-label="Lautstärke der App" title={`Lautstärke der App: ${wert} %`}
      onChange={e => setLaut({ v: e.target.value / 100, aus: false })} onPointerUp={los} />
  </div>;
}
