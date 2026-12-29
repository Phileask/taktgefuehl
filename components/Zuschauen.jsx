'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { E } from '@/lib/engine';
import { boot } from '@/lib/schleife';
import { $, drawWave, fit, overview } from '@/lib/desk';
import { TECHNIK, kurve, los, neuWaehlen, nochmal, opt, pause, plan, sAuto, selbst, spuren, springe, stelle, stopp, taugt, urteil, weiter, wert } from '@/lib/automix';
import { abgleich, gelernt, sDatei, sLernen, vergissAlles } from '@/lib/lernen';
import { bereit } from '@/lib/kiste';
import { sTracks } from '@/lib/speicher';
import { useSignal } from './useSignal';
import { Popup } from './Popups';

const KNOEPFE = [['hi', 'HIGH'], ['mid', 'MID'], ['low', 'LOW'], ['filt', 'FILTER']];

// Kurve einer Spur als SVG-Pfad, 0…1000 breit und 0…40 hoch
function pfad(p, wer, k) {
  const pts = kurve(p, wer, k), hart = k === 'echo', null1 = hart || k === 'vol', n = (p.ende - p.von) * 2, l = [];
  for (let i = 0; i <= n; i++) { const v = wert(pts, p.von + i / 2, hart); l.push(`${(i / n * 1000).toFixed(1)} ${(37 - (null1 ? v : (v + 1) / 2) * 34).toFixed(1)}`); }
  return 'M' + l.join('L');
}

function Zeitleiste({ v }) {
  const p = plan(); if (!p) return null; const x = t => (t - p.von) / (p.ende - p.von) * 100;
  const klick = e => { const r = e.currentTarget.getBoundingClientRect(); springe(p.von + (e.clientX - r.left) / r.width * (p.ende - p.von)); };
  return <div id="leiste">
    <ol className="schritte">{v.schritte.map((s, i) => <li key={i}><button className={i === v.i ? 'an' : i < v.i ? 'war' : ''} aria-current={i === v.i ? 'step' : undefined} onClick={() => springe(s.an)}><b>{i + 1}</b>{s.k}</button></li>)}</ol>
    <div className="spuren">
      <div className="namen" aria-hidden="true">{spuren(p).map(([k, n]) => <span key={k}>{n}</span>)}</div>
      <div className="bahn" onClick={klick} title="Klick springt an diese Stelle">
        {spuren(p).map(([k]) => <svg key={k} viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true"><path className="m" d={k === 'vol' || k === 'echo' ? '' : 'M0 20H1000'} />{[p.M, p.N].map((d, j) => <path key={j} className={'k' + d.i} d={pfad(p, 'MN'[j], k)} />)}</svg>)}
        {v.schritte.map((s, i) => <i key={i} className="marke" style={{ left: x(s.b) + '%' }}><b>{i + 1}</b></i>)}
        <i id="nadel" />
      </div>
    </div>
    <p className="legende"><span className="a">Deck A</span><span className="b">Deck B</span>Die Linien zeigen, wie weit jeder Regler offen ist. Klick in die Leiste, um zu springen.</p>
  </div>;
}

const Zug = ({ i, d }) => <div className={'zug z' + i}>
  <div className="hw" id={'play' + i} data-an={d?.an || undefined}>PLAY</div>
  <output id={'tempo' + i}><small>Tempo</small>{d?.tempo} %</output>
  {KNOEPFE.map(([k, n]) => <div className="kn" key={k}><div className="knob" id={k + i} /><span>{n}</span></div>)}
  <div className="hw" id={'echo' + i} data-an={d?.echo || undefined}>ECHO</div>
  <div className="vol"><div className="fad v" id={'vol' + i}><div className="cap" /></div><div className="met"><i id={'zmet' + i} /></div></div>
</div>;

// Popups neben den Regler setzen, ohne dass sie sich überdecken, und mit einer Linie verbinden
function Popups({ pops, fokus }) {
  const box = useRef(null), svg = useRef(null), ring = useRef(null), ring2 = useRef(null);
  useLayoutEffect(() => {
    const setze = () => {
      const st = box.current?.parentElement; if (!st) return; const S = st.getBoundingClientRect(), R = e => { const r = e.getBoundingClientRect(); return { l: r.left - S.left, r: r.right - S.left, t: r.top - S.top, b: r.bottom - S.top, y: r.top - S.top + r.height / 2 }; };
      const schmal = matchMedia('(max-width:860px)').matches, mix = R($('zmix')), z = [0, 1].map(i => R(st.querySelector('.z' + i))), L = [];
      const alle = [...box.current.children].map(el => { const c = R($(el.dataset.id)), i = +el.dataset.id.slice(-1), sc = R(st.querySelectorAll('.scr')[i]); const w = schmal ? Math.min(240, z[1].l - z[0].r - 28) : Math.min(300, sc.r - sc.l); el.style.width = w + 'px'; return { el, c, i, w, h: el.offsetHeight, min: schmal ? mix.t + 8 : sc.b + 10 }; });
      for (const g of schmal ? [alle] : [alle.filter(a => !a.i), alle.filter(a => a.i)]) {
        g.sort((a, b) => a.c.y - b.c.y || a.i - b.i); let u = -1e9; for (const a of g) { a.y = Math.max(a.c.y - a.h / 2, a.min, u + 8); u = a.y + a.h; }
        let o = S.height - 8; for (const a of [...g].reverse()) { a.y = Math.min(a.y, o - a.h); o = a.y - 8; }
      }
      for (const a of alle) {
        const rechts = schmal ? !a.i : a.i, x = schmal ? a.i ? z[1].l - 14 - a.w : z[0].r + 14 : a.i ? mix.r + 16 : mix.l - 16 - a.w; a.el.style.translate = `${x}px ${a.y}px`;
        const x1 = rechts ? x + 2 : x + a.w - 2, y1 = Math.max(a.y + 14, Math.min(a.y + a.h - 14, a.c.y)), x2 = rechts ? a.c.r + 3 : a.c.l - 3; L.push(`M${x1} ${y1}L${x2} ${a.c.y}`);
        for (const id of a.el.dataset.mit?.split(' ') || []) { // zweiter Regler: am Handy vom Popup aus, sonst vom ersten Regler weiter oder am selben Deck direkt vom Popup
          const c = R($(id)), j = +id.slice(-1); if (schmal || j === a.i) { const li = schmal ? j : !j; const X = li ? x + a.w - 2 : x + 2; L.push(`M${X} ${Math.max(a.y + 14, Math.min(a.y + a.h - 14, c.y))}L${li ? c.l - 3 : c.r + 3} ${c.y}`); }
          else { const nach = j > a.i; L.push(`M${nach ? a.c.r + 3 : a.c.l - 3} ${a.c.y}L${nach ? c.l - 3 : c.r + 3} ${c.y}`); }
        }
      }
      svg.current.setAttribute('d', L.join(''));
      // Der Ring wandert zum nächsten Regler und nimmt den Blick mit. Alles andere tritt zurück
      const f = fokus && $(fokus), hell = new Set(pops.flatMap(p => [p.id, ...p.mit]).map($)); st.classList.toggle('fokus', !!f); st.querySelectorAll('.zug>*').forEach(e => e.classList.toggle('licht', [...hell].some(h => e === h || e.contains(h))));
const zwei = $(pops.find(p => p.id === fokus)?.mit[0]); // ohne zweiten Regler liegt der zweite Ring unsichtbar unter dem ersten und löst sich dann von ihm
      [[ring, f, f], [ring2, zwei || f, zwei]].forEach(([el, z, da]) => { el.current.style.opacity = da ? 1 : 0; if (!z) return; const r = R(z), g = 6; Object.assign(el.current.style, { translate: `${r.l - g}px ${r.t - g}px`, width: r.r - r.l + 2 * g + 'px', height: r.b - r.t + 2 * g + 'px', borderRadius: z.classList.contains('knob') ? '50%' : '12px' }); });
    };
    setze(); const o = new ResizeObserver(setze); o.observe(box.current.parentElement); return () => o.disconnect();
  }, [pops, fokus]);
  return <><svg id="faeden" aria-hidden="true"><path ref={svg} /></svg>{[ring, ring2].map((r, i) => <i key={i} ref={r} className={'ring ' + (pops.find(p => p.id === fokus)?.stand || '')} aria-hidden="true" />)}
    <div id="pops" ref={box}>{pops.map(p => <Popup key={p.id + p.titel} {...p} />)}</div></>;
}

function Buehne({ v }) {
  const da = !!v.id, war = useRef(false);
  useEffect(() => { // sobald der erste Übergang steht, dorthin scrollen, wo die Regler sind. Am Handy klebt der Coach oben und braucht Platz
    if (!da || war.current) return; war.current = true; const c = $('szene'), klein = matchMedia('(max-width:860px)').matches;
    scrollTo({ top: scrollY + (klein ? $('zmix').getBoundingClientRect().top - c.offsetHeight - 8 : c.getBoundingClientRect().top - 8), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }, [da]);
  useEffect(() => {
    let af; const mt = [0, 0], mal = () => {
      af = requestAnimationFrame(mal); if (!E?.decks[0].track || !$('stage')) return; const clock = E.ctx.currentTime - (E.ctx.outputLatency || 0); drawWave(clock, true);
      E.decks.forEach((d, i) => {
        if (!d.track) return; const p = d.pos(clock);
        for (const [k] of KNOEPFE) { const e = $(k + i); e.style.transform = `rotate(${d.v[k] * 140}deg)`; e.classList.toggle('killed', k === 'low' && d.v[k] <= -.6); }
        $('vol' + i).firstElementChild.style.top = (1 - d.v.vol) * 100 + '%'; $('zplat' + i).style.transform = `rotate(${p / 1.8 * 360 % 360}deg)`;
        mt[i] = Math.max(d.playing ? Math.sqrt(d.rms()) * 1.25 : 0, mt[i] * .92); $('zmet' + i).style.clipPath = `inset(${100 - Math.min(1, mt[i]) * 100}% 0 0 0)`;
        const cv = $('zov' + i); if (!d.ov || d.ov.w !== cv.clientWidth) d.ov = overview(d, cv);
        if (d.ov) { const [g, w, h] = fit(cv); g.clearRect(0, 0, w, h); g.drawImage(d.ov, 0, 0, w, h); g.fillStyle = '#17181a99'; g.fillRect(0, 8, p / d.dur * w, h); g.fillStyle = '#fff'; g.fillRect(p / d.dur * w - 1, 0, 2, h); }
      });
      const T = stelle(); document.querySelectorAll('.lauf').forEach(e => { const [a, b, c] = e.dataset.w.split(',').map(Number), k = T < b ? (T - a) / (b - a) : (T - b) / (c - b); e.style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; });
      const n = $('nadel'), P = plan(); if (n && P) n.style.left = Math.max(0, Math.min(100, (stelle() - P.von) / (P.ende - P.von) * 100)) + '%';
    };
    af = requestAnimationFrame(mal); return () => cancelAnimationFrame(af);
  }, []);
  return <>
    <div id="waves"><canvas id="wave" aria-label="Wellenformen beider Decks, oben A, unten B" /></div>
    <div id="stage">
      {[0, 1].map(i => <div className={'zdeck d' + i} key={i}>
        <div className="scr"><div className="t"><b data-d={'AB'[i]}>{v.decks[i].name || '…'}</b><span className="bpm">{v.decks[i].name && v.decks[i].bpm}</span></div><div className="s"><span>{v.decks[i].name && `Original ${v.decks[i].orig} BPM${v.decks[i].cam ? ', ' + v.decks[i].cam : ''}`}</span></div><canvas className="ov" id={'zov' + i} /></div>
        <div className="jog"><div className="plat" id={'zplat' + i} /></div>
      </div>)}
      <div id="zmix"><Zug i={0} d={v.decks[0]} /><Zug i={1} d={v.decks[1]} /></div>
      <Popups pops={v.pops} fokus={v.fokus} />
    </div>
  </>;
}

// Dein Urteil über den letzten Übergang. Die App lernt daraus sofort
function Urteil({ u }) {
  return <div className="urteil" role="group" aria-label="Übergang bewerten"><span>{u.u == null ? `Wie war der Übergang zu ${u.name}?` : 'Gemerkt. Das fließt gleich in die nächste Auswahl ein.'}</span>
    <button aria-pressed={u.u === 1} onClick={() => urteil(1)}>Gut</button><button aria-pressed={u.u === 0} onClick={() => urteil(0)}>Nicht gut</button></div>;
}
function Gelernt() {
  useSignal(sLernen); const datei = useSignal(sDatei), { n, urteile, w } = gelernt(), l = Object.entries(TECHNIK).map(([k, t]) => [t.n, w['t:' + k] || 0]).sort((a, b) => b[1] - a[1]), gut = l.filter(x => x[1] > .08).slice(0, 2), schlecht = l.filter(x => x[1] < -.08).slice(-2).reverse(), N = l => l.map(x => x[0]).join(' und ');
  return <div className="gelernt"><h2>Was die App gelernt hat</h2>
    {n + urteile ? <><p>{n === 1 ? 'Ein Übergang' : `${n} Übergänge`} selbst abgehört, {urteile === 1 ? 'einer' : urteile || 'keiner'} von dir bewertet.{gut.length > 0 && ` Läuft gut: ${N(gut)}.`}{schlecht.length > 0 && ` Läuft weniger gut: ${N(schlecht)}.`}</p>{datei != null && <p className="wo">{datei ? 'Gespeichert in lernstand.json im Projektordner, für alle Browser auf diesem Rechner.' : 'Die Datei lernstand.json ist gerade nicht erreichbar. Das Gelernte liegt so lange in diesem Browser und wird später nachgetragen.'}</p>}<button onClick={vergissAlles}>Gelerntes vergessen</button></>
      : <p>Noch nichts. Nach jedem Übergang passt sie ihre Auswahl ein Stück an: welche Technik, welche Songs zusammen und welcher Drop. Am meisten hilft es, wenn du die Übergänge bewertest.</p>}</div>;
}

export default function Zuschauen() {
  const v = useSignal(sAuto), m = useSignal(sTracks), [o, setO] = useState(() => ({ ...opt }));
  useEffect(() => { boot(); bereit.then(() => abgleich(E.own)); return () => stopp(); }, []);
  useEffect(() => setO({ ...opt }), [v?.dann]); // Die App leert den Wunsch, sobald der Song läuft. Das Feld soll das zeigen
  const eigene = (m?.all || []).filter(taugt).sort((a, b) => a.name.localeCompare(b.name)), an = !!v, genug = eigene.length > 1;
  const setz = (k, x) => { opt[k] = x; setO({ ...opt }); if (k === 'technik' || k === 'dann') neuWaehlen(); };
  const Wahl = ({ k, l, leer }) => <label>{l}<select value={o[k]} onChange={e => setz(k, e.target.value)}><option value="">{leer}</option>{eigene.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>;
  return <main id="schau">
    <h1 className={an ? 'vh' : ''}>Zuschauen</h1>
    {!an && <p className="lead">Die App mischt deine eigenen Songs von selbst, Techno und House ebenso wie Dubstep. Bei Dubstep richtet sie sich nach dem Stil, den du in der Plattenkiste gewählt hast: Riddim beginnt mit Double Drops, bei Melodic Dubstep laufen zwei Drops nur zusammen, wenn die Tonarten passen. Mit jedem Übergang lernt sie dazu, vor allem wenn du ihn bewertest. An jedem Regler, der sich bewegt, erklärt ein Popup, warum das gerade passiert.</p>}
    {an && <><section id="szene" aria-label="Was gerade passiert"><div><p className="meta">{v.kopf.meta}</p><p className="titel" aria-live="polite">{v.kopf.t}</p></div>
      {v.pause ? <button className="pri" onClick={pause}>Weiter</button> : v.kopf.dann && <p className="dann"><span>Danach</span>{v.kopf.dann}</p>}</section>
      <section id="console" aria-label="Automatischer Mix"><Buehne v={v} />
      <div className="steuer">
        <button className="pri" onClick={pause} disabled={v.laedt}>{v.pause ? 'Weiter' : 'Anhalten'}</button>
        <button onClick={nochmal} disabled={v.laedt || !v.id}>Noch mal ansehen</button>
        <button onClick={weiter} disabled={v.laedt}>Nächster Übergang</button>
        <button onClick={selbst} disabled={!v.kann}>Selbst nachmachen</button>
        <button onClick={() => stopp()}>Beenden</button>
      </div>{v.urteil && <Urteil u={v.urteil} />}<Zeitleiste v={v} /></section></>}
    <section id="wahl" aria-label="Einstellungen">
      <fieldset><legend>Technik</legend><div className="technik">{[['', { n: 'Abwechselnd', d: 'Die App wechselt durch und nimmt öfter, was gut ankommt.' }], ...Object.entries(TECHNIK)].map(([k, t]) => <label key={k} className={o.technik === k ? 'an' : ''}><input type="radio" name="technik" checked={o.technik === k} onChange={() => setz('technik', k)} /><b>{t.n}</b><span>{t.d}</span></label>)}</div></fieldset>
      <div className="songs">{!an && Wahl({ k: 'erst', l: 'Erster Song', leer: 'App sucht aus' })}{Wahl({ k: 'dann', l: 'Nächster Song', leer: 'App sucht passenden aus' })}</div>
      <label className="haken"><input type="checkbox" checked={o.halt} onChange={e => setz('halt', e.target.checked)} />Vor jedem Handgriff anhalten, damit ich in Ruhe lesen kann</label>
      <label className="haken"><input type="checkbox" checked={o.ganz} onChange={e => setz('ganz', e.target.checked)} />Songs ganz ausspielen, statt gleich zum nächsten Übergang zu springen</label>
      {m && <Gelernt />}
      {!an && (genug ? <button className="pri" onClick={los}>Mix starten</button> : <p>{m ? <>Dafür brauchst du mindestens zwei eigene Songs. Lade sie am <Link href="/">Pult</Link> über „Eigene Musik laden“.</> : 'Deine Songs werden geladen …'}</p>)}
    </section>
  </main>;
}
