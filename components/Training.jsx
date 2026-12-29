'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { E, A, B, clamp, wrap } from '@/lib/engine';
import { LV, best, sSaved, store } from '@/lib/speicher';
import { de, wait } from '@/lib/format';
import { boot, training } from '@/lib/schleife';
import { Le, startLesson, stopLesson } from '@/lib/ablauf';
import { leg, loadTo } from '@/lib/coach';
import { einer, hatLauf, lauf } from '@/lib/songs';
import { bereit } from '@/lib/kiste';
import { uhrDrill } from '@/lib/drill';
import { useSignal } from './useSignal';

const los = async () => { boot(); stopLesson(); while (!A.track) await wait(30); await Le.laedt; await Promise.race([bereit, wait(3000)]); E.ctx.resume(); E.decks.forEach(d => d.reset()); E.setXf(0); };
const start = async () => { await los(); training.on = true; };
const anfang = () => A.track.own ? lauf(A.track) ?? 0 : 64;
const song = async () => { const t = einer(hatLauf); return t && await leg(0, t.id) ? t.id : null; }; // echter Song mit durchlaufender Kick
const ende = () => { if (!training.on) return; training.on = false; E.decks.forEach(d => d.reset()); A.set('vol', 1); if (A.track.id === B.track.id) loadTo(1, 'sperrstunde'); };

function Karte({ k, titel, info, out, wert, children }) {
  const v = useSignal(sSaved), [b, setB] = useState(); useEffect(() => setB(best(k)), [k, v]);
  return <section><h2>{titel}</h2><p>{info}</p><p className="out" aria-live="polite">{out}</p><div className="ans">{children}</div><p className="best">{b == null ? 'Noch kein Ergebnis' : wert(b)}</p></section>;
}

function InnereUhr({ aktiv, setAktiv }) {
  const [hits, setHits] = useState([]), [out, setOut] = useState(''), roh = useRef([]), an = aktiv === 'takt';
  const go = async () => {
    setAktiv('takt'); setHits([]); roh.current = []; setOut('Track wird aufgelegt …'); await start(); await wait(30);
    if (!await song()) loadTo(0, ['stahlwerk', 'druckluft', 'presswerk'][Math.random() * 3 | 0]); if (!training.on) return; A.set('vol', 1); A.p0 = A.posOf(anfang()); A.play(); setOut('Hör kurz rein und tipp dann jeden Beat.');
  };
  const tap = useCallback(() => {
    if (!A?.playing) return; const lat = E.ctx.outputLatency || E.ctx.baseLatency || 0, h = roh.current, ms = wrap(A.beat(E.ctx.currentTime - lat)) * 60000 / A.eff;
    h.push(ms); setHits([...h]); const n = h.length; if (n === 8) A.set('vol', 0);
    if (n < 16) return setOut(`${n} von 16${n < 8 ? '' : '. Halt den Takt!'}`);
    const a = Math.round(h.reduce((s, x) => s + Math.abs(x), 0) / 16), m = h.reduce((s, x) => s + x, 0) / 16; best('takt', a, true); setAktiv(null);
    setOut(`${a} ms daneben im Schnitt. ${a < 25 ? 'Wie ein Uhrwerk.' : a < 50 ? 'Gutes Timing.' : 'Wippe mit dem Fuß und tipp aus dem Handgelenk.'}${Math.abs(m) > 20 ? ` Du tippst eher zu ${m > 0 ? 'spät' : 'früh'}.` : ''}`);
  }, [setAktiv]);
  useEffect(() => { if (!an) return; const f = e => { if (e.key.toLowerCase() === 't' && !e.repeat) tap(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [an, tap]);
  return <Karte k="takt" titel="Innere Uhr" info="16 Beats mittippen. Nach 8 Beats wird es still, und du hältst den Takt allein." out={out} wert={v => `Bestwert: ${v} ms im Schnitt`}>
    {hits.length > 0 && <div className="dots" aria-hidden="true">{hits.map((ms, i) => <i key={i} style={{ left: `${clamp(50 + ms / 3, 2, 98)}%`, opacity: i < 8 ? .4 : 1 }} />)}</div>}
    {an ? <button className="pad pri" id="pad" onPointerDown={tap}>Tippen (T)</button> : <button id="go-takt" onClick={go}>{hits.length ? 'Noch mal' : 'Start'}</button>}
  </Karte>;
}

function Ohr({ aktiv, setAktiv }) {
  const [out, setOut] = useState(''), r = useRef({ run: 0, up: true, id: 'kellerlicht' }), an = aktiv === 'ohr';
  const beide = () => { A.halt(); B.halt(); A.p0 = A.posOf(anfang()); B.p0 = B.posOf(anfang()); const t = E.ctx.currentTime + .15; A.play(t); B.play(t); };
  const runde = () => {
    const d = Math.max(.6, 5 * .82 ** r.current.run), up = r.current.up = Math.random() < .5; E.decks.forEach(x => x.reset()); loadTo(0, r.current.id); loadTo(1, r.current.id);
    A.set('vol', .9); B.set('vol', .9); B.set('hi', .4); B.set('tempo', up ? d : -d); beide(); setOut(`Runde ${r.current.run + 1}: Beide starten gemeinsam. Wer läuft davon? (${de(d)} % Unterschied)`);
  };
  const go = async () => { setAktiv('ohr'); r.current.run = 0; setOut('Song wird aufgelegt …'); await start(); r.current.id = await song() || 'kellerlicht'; if (training.on) runde(); };
  const sag = up => {
    if (up === r.current.up) { r.current.run++; best('ohr', r.current.run); return runde(); }
    const n = r.current.run; setAktiv(null); setOut(`Falsch, B war ${r.current.up ? 'schneller' : 'langsamer'}. ${n} richtig in Folge. ${n > 7 ? 'Starkes Gehör!' : 'Achte darauf, welcher Kick zuerst kommt. Der hellere gehört zu B.'}`);
  };
  return <Karte k="ohr" titel="Schneller oder langsamer?" info="Zwei Decks laufen los. Läuft B schneller oder langsamer als A? Der Unterschied wird immer kleiner." out={out} wert={v => `Bestwert: ${v} richtig in Folge`}>
    {an ? <><button onClick={() => sag(true)}>B ist schneller</button><button onClick={() => sag(false)}>B ist langsamer</button><button onClick={beide}>Noch mal hören</button></> : <button id="go-ohr" onClick={go}>{out ? 'Noch mal' : 'Start'}</button>}
  </Karte>;
}

function Uhr() {
  const go = async () => { ende(); boot(); E.ctx.resume(); startLesson(uhrDrill()); };
  return <Karte k="uhr" titel="Beatmatch gegen die Uhr" info="Zufälliges Tempo, zufällige Lage. Wie schnell liegen die Beats 4 Sekunden lang übereinander? Es gilt deine Stufe." out="" wert={v => `Bestzeit: ${de(v)} Sekunden`}><button id="go-uhr" onClick={go}>Ans Pult</button></Karte>;
}

const mix = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
function frage() {
  const a = (Math.random() * 12 | 0) + 1, l = Math.random() < .5 ? 'A' : 'B', o = l === 'A' ? 'B' : 'A', w = x => (x + 23) % 12 + 1;
  const gut = mix([w(a + 1) + l, w(a - 1) + l, a + o])[0], schlecht = mix([w(a + 2) + o, w(a + 5) + l, w(a - 3) + l, w(a + 6) + o, w(a - 4) + o]).slice(0, 3);
  return { t: `${a}${l}`, gut, alle: mix([gut, ...schlecht]) };
}
function Quiz({ aktiv, setAktiv }) {
  const [q, setQ] = useState(null), [out, setOut] = useState(''), z = useRef({ n: 0, ok: 0 }), an = aktiv === 'rad';
  const stelle = vor => { const f = frage(); setQ(f); setOut(`${vor}Es läuft ein Track in ${f.t}. Was passt?`); };
  const go = () => { ende(); setAktiv('rad'); z.current = { n: 0, ok: 0 }; stelle(''); };
  const sag = x => {
    const hit = x === q.gut, s = z.current; s.n++; s.ok += hit; if (s.n < 10) return stelle(hit ? 'Richtig! ' : `Leider nein, ${q.gut} passt zu ${q.t}. `);
    best('rad', s.ok); setAktiv(null); setOut(`${s.ok} von 10 richtig. ${s.ok > 8 ? 'Das Rad sitzt.' : 'Merksatz: gleiche Zahl oder eine daneben. Den Buchstaben nur wechseln, wenn die Zahl gleich bleibt.'}`);
  };
  return <Karte k="rad" titel="Tonarten-Quiz" info="Welcher Track passt harmonisch? Zehn Fragen mit dem Camelot-Rad im Kopf." out={out} wert={v => `Bestwert: ${v} von 10`}>
    {an && q ? q.alle.map(x => <button key={x} onClick={() => sag(x)}>{x}</button>) : <button id="go-rad" onClick={go}>{out ? 'Noch mal' : 'Start'}</button>}
  </Karte>;
}

function Verlauf() {
  const v = useSignal(sSaved), [h, setH] = useState([]); useEffect(() => setH(store.get('mixes', []).slice(-20)), [v]);
  if (!h.length) return <section id="history"><h2>Deine Übergänge</h2><p>Hier erscheinen deine Punkte, sobald du am Pult den ersten Übergang gemischt hast.</p></section>;
  return <section id="history"><h2>Deine letzten Übergänge</h2><p>Im Schnitt {Math.round(h.reduce((s, x) => s + x.s, 0) / h.length)} von 100 Punkten.</p>
    <div>{h.slice(-8).reverse().map(x => <div className="hist" key={x.at}><span>{x.from} → {x.to}</span><div><i style={{ width: `${x.s}%` }} /></div><b>{x.s}</b><span>{LV[x.lv]?.n}</span></div>)}</div></section>;
}

export default function Training() {
  const [aktiv, set] = useState(null), setAktiv = useCallback(x => { if (x === null) ende(); set(x); }, []), p = { aktiv, setAktiv };
  useEffect(() => ende, []);
  return <main id="training"><h1>Training</h1><p className="lead">Kurze Übungen für Ohr und Timing. Fünf Minuten am Tag bringen mehr als eine Stunde am Sonntag.</p>
    <div id="drills"><InnereUhr {...p} /><Ohr {...p} /><Uhr /><Quiz {...p} /></div><Verlauf /></main>;
}
