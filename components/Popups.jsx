'use client';
import { useLayoutEffect, useRef } from 'react';
import { $ } from '@/lib/desk';
import { sPops } from '@/lib/speicher';
import { useSignal } from './useSignal';

const NAME = { gain: 'GAIN', hi: 'HIGH', mid: 'MID', low: 'LOW', filt: 'FILTER', vol: 'Fader', echo: 'ECHO', play: 'PLAY', cue: 'CUE', sync: 'SYNC', tempo: 'Tempo', tm: 'Tempo −', tp: 'Tempo +', nm: '◀ Stups', np: 'Stups ▶', jog: 'Teller', beats: 'Takt', phr: 'Phrase', name: 'Deck', hc: 'Hot Cue', lp: 'Loop' };
const wo = id => { const [, k, i] = id.match(/^([a-z]+)(\d?)/); return k === 'xf' ? 'Crossfader' : `${NAME[k] || ''} ${'AB'[i] || ''}`; };

export const Popup = ({ id, mit = [], titel, warum, jetzt, stand = jetzt ? 'jetzt' : 'gleich', rest, nr, von, b, bis }) => <div data-id={id} data-mit={mit.join(' ') || undefined} className={'pop ' + stand}>
  <p className="wo"><span>{[id, ...mit].map(wo).join(' + ')}</span>{stand === 'jetzt' ? 'Jetzt' : stand === 'fertig' ? 'Erledigt' : rest ? `Gleich, noch ${rest}` : 'Gleich'}</p>
  <p className="was">{nr ? <b>{nr}</b> : null}{titel}</p>{mit.length > 0 && <p className="zugleich">Beide gleichzeitig</p>}<p>{warum}</p>{bis != null ? <i className="lauf" data-w={[von, b, bis].join()} /> : rest ? <i className="lauf" /> : null}</div>;

/* Am Pult bedient man die Regler selbst. Darum sucht sich jedes Popup den Platz in der Nähe, an dem es am wenigsten verdeckt:
   der Teller stört kaum, Tasten mehr, Mixerregler sehr, die gerade gefragten Regler und andere Popups nie. */
const STOERT = [['.jog', .15], ['#waves', .7], ['.scr', 1.2], ['#phase', .6], ['.hw,.tempo', 1], ['.knob,.fad,.kop', 3], ['.hl', 14]];
export default function PultPopups() {
  const pops = useSignal(sPops), box = useRef(null), svg = useRef(null);
  useLayoutEffect(() => {
    const setze = () => {
      const c = box.current?.parentElement; if (!c) return; const C = c.getBoundingClientRect(), R = e => { const r = e.getBoundingClientRect(); return { l: r.left - C.left, r: r.right - C.left, t: r.top - C.top, b: r.bottom - C.top }; };
      const schmal = C.width < 700, feld = STOERT.flatMap(([q, g]) => [...c.querySelectorAll(q)].filter(e => e.offsetWidth).map(e => [R(e), schmal && q === '#waves' ? 9 : g])), L = [], w = Math.min(250, C.width * .52), ziele = [];
      const alle = [...box.current.children].map(el => { const z = $(el.dataset.id); el.hidden = !z?.offsetWidth || !c.contains(z); if (el.hidden) return null; el.style.width = w + 'px'; const r = R(z); ziele.push([r, 14]); return { el, z: r, h: el.offsetHeight, mx: (r.l + r.r) / 2, my: (r.t + r.b) / 2 }; }).filter(Boolean);
      const belegt = [];
      for (const a of alle.sort((p, q) => p.my - q.my)) {
        let best = null; const { z, h } = a;
        for (const x0 of [z.r + 18, z.l - 18 - w, z.r + 70, z.l - 70 - w, z.r + 140, z.l - 140 - w, a.mx - w / 2, a.mx - w + 24, a.mx - 24]) for (let dy = -340; dy <= 340; dy += 17) {
          const l = Math.max(6, Math.min(C.width - w - 6, x0)), t = Math.max(6, Math.min(C.height - h - 6, a.my - h / 2 + dy)), p = { l, t, r: l + w, b: t + h };
          const deckt = (o, luft = 0) => Math.max(0, Math.min(p.r, o.r + luft) - Math.max(p.l, o.l - luft)) * Math.max(0, Math.min(p.b, o.b + luft) - Math.max(p.t, o.t - luft));
          let s = Math.hypot(Math.max(l - z.r, z.l - p.r, 0), Math.max(t - z.b, z.t - p.b, 0)) * .05 + Math.abs((t + h / 2) - a.my) * .012;
          for (const [o, g] of feld) s += deckt(o) * g / 1000; for (const [o, g] of ziele) s += deckt(o, 5) * g / 1000; for (const o of belegt) s += deckt(o, 6) * .05;
          if (!best || s < best.s) best = { s, ...p };
        }
        belegt.push(best); a.el.style.translate = `${best.l}px ${best.t}px`;
        const x1 = Math.max(best.l + 3, Math.min(best.r - 3, a.mx)), y1 = Math.max(best.t + 12, Math.min(best.b - 12, a.my)), oben = best.t > z.b || best.b < z.t, breit = best.l < z.r && best.r > z.l;
        const x2 = breit ? x1 : best.l >= z.r ? z.r + 5 : z.l - 5, y2 = breit && oben ? best.t > z.b ? z.b + 5 : z.t - 5 : Math.max(z.t + 6, Math.min(z.b - 6, y1)); L.push(`M${x1} ${breit && oben ? best.t > z.b ? best.t + 3 : best.b - 3 : y1}L${x2} ${y2}`);
      }
      svg.current.setAttribute('d', L.join(''));
    };
    setze(); const o = new ResizeObserver(setze); o.observe(box.current.parentElement); return () => o.disconnect();
  }, [pops.map(p => p.id + p.titel + p.jetzt).join()]); // nicht bei jedem Beat neu platzieren, sonst könnte das Popup wandern
  return <><svg id="faeden" aria-hidden="true"><path ref={svg} /></svg><div id="pops" ref={box}>{pops.map(p => <Popup key={p.id + p.titel} {...p} />)}</div></>;
}
