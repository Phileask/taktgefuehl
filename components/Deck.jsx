'use client';
import { E } from '@/lib/engine';
import { doSync, toggleLock } from '@/lib/desk';
import { regrid } from '@/lib/tracks';
import { merke } from '@/lib/kiste';
import { toast } from '@/lib/speicher';
import { de } from '@/lib/format';
import { Fader } from './Regler';

export default function Deck({ i }) {
  const n = 'AB'[i], act = f => e => { const d = E?.decks[i]; if (d?.track) f(d, e); };
  const Taste = ({ id, f, c = '', children, ...p }) => <button className={`hw ${c}`} id={id + i} onClick={f && act(f)} {...p}>{children}</button>;
  const eins = d => { const t = d.track; t.off = d.pos() % (1920 / t.bpm); t.selbst = true; regrid(t); merke(t); toast('Raster gesetzt: Hier beginnt jetzt eine Phrase.'); };
  const okt = k => d => {
    const t = d.track, x = t.bpm * k; if (x < 50 || x > 220) return toast('Das wäre kein sinnvolles Tempo mehr.');
    t.bpm = x; t.selbst = true; regrid(t); merke(t); d.synced = false; toast(`${t.name} zählt jetzt mit ${de(x, 2)} BPM.`);
  };
  const springe = (d, e) => { const r = e.currentTarget.getBoundingClientRect(), p = (e.clientX - r.left) / r.width * d.dur; d.seek(E.quant ? d.snap(p) : p); };
  return <div className="deck" id={`deck${i}`}>
    <div className="scr">
      <div className="t"><b id={`name${i}`} data-d={n}>…</b><span className="bpm" id={`bpm${i}`} /></div>
      <div className="s"><span id={`info${i}`} /><span id={`time${i}`} /></div>
      <canvas className="ov" id={`ov${i}`} aria-label={`Übersicht Deck ${n}, Klick springt zur Stelle`} onClick={act(springe)} />
      <div className="beats" id={`beats${i}`}><i /><i /><i /><i /><span id={`phr${i}`} /></div>
    </div>
    <div className="mid">
      <div className="jog" id={`jog${i}`} aria-label={`Jogwheel ${n}: Rand schiebt, Mitte scratcht`}><div className="plat" id={`plat${i}`} /></div>
      <div className="tempo"><span>langsam −</span><Fader id={`tempo${i}`} name={`Tempo Deck ${n}`} /><span>schnell +</span><output id={`tout${i}`} /></div>
    </div>
    <div className="grid">
      {Taste({ id: 'nm', 'aria-label': `Deck ${n} abbremsen, halten`, children: '◀ Stups' })}
      {Taste({ id: 'np', 'aria-label': `Deck ${n} anschieben, halten`, children: 'Stups ▶' })}
      {Taste({ id: 'tm', f: d => d.set('tempo', Math.max(-8, d.v.tempo - .05)), 'aria-label': `Tempo Deck ${n} fein langsamer`, children: 'Tempo −' })}
      {Taste({ id: 'tp', f: d => d.set('tempo', Math.min(8, d.v.tempo + .05)), 'aria-label': `Tempo Deck ${n} fein schneller`, children: 'Tempo +' })}
    </div>
    <div className="grid g3">
      {Taste({ id: 'cue', c: 'big cue', children: 'CUE' })}
      {Taste({ id: 'play', c: 'big play', f: d => d.toggle(), children: 'PLAY' })}
      {Taste({ id: 'sync', c: 'big sync', f: doSync, children: 'SYNC' })}
    </div>
    <div className="grid">{['Start', 'Groove', 'Break', 'Vor Outro'].map((t, k) => <button key={t} className="hw hot" id={`hc${i}${k}`} onClick={act((d, e) => d.hotCue(k, e.shiftKey))} title="Hot Cue. Leer: Klick speichert. Umschalt + Klick löscht.">{t}</button>)}</div>
    <div className="grid">{[4, 8, 16, 32].map(k => <button key={k} className="hw" id={`lp${i}${k}`} onClick={act(d => d.setLoop(k))}>Loop {k}</button>)}</div>
    <div className="grid">
      {Taste({ id: 'jm', f: d => d.jump(-16), children: '◀ 16 Beats' })}
      {Taste({ id: 'jp', f: d => d.jump(16), children: '16 Beats ▶' })}
      {Taste({ id: 'echo', f: d => d.setEcho(!d.echo), children: 'ECHO' })}
      {Taste({ id: 'lock', f: () => toggleLock(i), title: 'Hält die Tonhöhe fest, wenn du das Tempo änderst', 'aria-label': `Key Lock Deck ${n}: Tonhöhe festhalten`, children: 'KEY LOCK' })}
    </div>
    <div className="grid g3 own1">
      {Taste({ id: 'one', f: eins, title: 'Setzt das Taktraster: an dieser Stelle beginnt eine Phrase', children: 'Hier ist die Eins' })}
      {Taste({ id: 'hb', f: okt(.5), children: 'BPM ÷ 2' })}
      {Taste({ id: 'db', f: okt(2), children: 'BPM × 2' })}
    </div>
  </div>;
}
