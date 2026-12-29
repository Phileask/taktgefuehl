'use client';
import { Fragment, useState } from 'react';
import { E } from '@/lib/engine';
import { isTechno, keyFit, trackFromBuffer } from '@/lib/tracks';
import { sMusik, sTracks, toast } from '@/lib/speicher';
import { de, sg, wait } from '@/lib/format';
import { leg } from '@/lib/coach';
import { lege, wirf } from '@/lib/kiste';
import { Le } from '@/lib/ablauf';
import { useSignal } from './useSignal';
import Playlist from './Playlist';
import { titel } from '@/lib/playlist';

const KEYS = [['Q / P', 'Play A / B'], ['W / O', 'CUE A / B (halten)'], ['A S / K L', 'Stups A / B zurück, vor'], ['1–4 / 7–0', 'Hot Cues A / B'], ['← →', 'Crossfader'], ['E / I', 'Key Lock A / B'], ['T', 'Takt tippen'], ['Umschalt + Ziehen', 'Regler fein bewegen'], ['Doppelklick', 'Regler zurück auf Mitte'], ['Mausrad', 'Regler in kleinen Schritten'], ['Teller Mitte ziehen', 'Scratchen und Suchen'], ['Teller Rand ziehen', 'Anschieben, Abbremsen']];

const art = t => t.own ? 'Deine Musik' : isTechno(t) ? 'Techno zum Üben' : 'Andere Stile zum Üben';

function Passt({ t, m }) {
  if (t.id === m.id) return <span className="no">liegt auf Deck {'AB'[m.deck]}</span>;
  const g = (m.eff / t.bpm - 1) * 100, ok = Math.abs(g) <= 8, k = keyFit(t.cam, m.cam), schief = k && Math.abs((m.lock ? 0 : g) - m.pitch) > 2;
  return <><span className={ok ? 'yes' : 'no'}>{ok ? `Tempo ${sg(g)} %` : 'Tempo zu weit weg'}</span>{k != null && <>, <span className={k ? 'yes' : 'no'}>Tonart {k ? schief ? 'passt mit KEY LOCK' : 'passt' : 'reibt sich'}</span></>}</>;
}

const Tonart = ({ t }) => t.cam ? `${t.key} / ${t.cam}` : t.ton ? <span className="unklar">unsicher{t.eher && <small>eher {t.eher}</small>}</span> : '–';

export default function Plattenkiste() {
  const m = useSignal(sTracks), liest = useSignal(sMusik), [busy, setBusy] = useState(''), [zieh, setZieh] = useState(false);
  const laden = async (t, i) => {
    const d = E.decks[i]; if (d.audible && !Le.cur) return toast(`Deck ${'AB'[i]} läuft gerade fürs Publikum. Lade den Track auf das andere Deck.`);
    setBusy(t.id + i); await wait(30); const ok = await leg(i, t.id); setBusy(''); if (ok) toast(`${t.name} liegt auf Deck ${'AB'[i]}.`);
  };
  const dateien = async liste => {
    const fs = [...liste].filter(f => /^audio\//.test(f.type) || /\.(mp3|wav|flac|m4a|aac|ogg|aiff?)$/i.test(f.name)); let n = 0; if (!fs.length) return toast('Das sind keine Audiodateien. MP3 und WAV gehen sicher, ZIP-Ordner musst du vorher entpacken.');
    for (const f of fs) {
      toast(`${f.name} wird analysiert …`); await wait(30);
      try {
        const buf = await E.ctx.decodeAudioData(await f.arrayBuffer());
        if (buf.duration < 20) { toast(`${f.name} ist kürzer als 20 Sekunden und taugt nicht zum Mixen.`); continue; }
        const t = trackFromBuffer(titel(f.name), buf), alt = E.own.find(x => x.name === t.name);
        if (alt) { toast(`${t.name} ist schon in deiner Kiste.`); continue; }
        n++; const fest = await lege(t, f);
        if (!fest) { toast(`${t.name} ist geladen, aber der Browser hat keinen Platz zum Merken. Nach dem Neuladen ist der Track weg.`); continue; }
        toast(`${t.name}: ${de(t.bpm, 2)} BPM erkannt, Tonart ${t.cam ? `${t.key} (${t.cam})` : 'unsicher'}. Stimmt etwas nicht, korrigier es am Deck mit „Hier ist die Eins“ oder „BPM ÷ 2“.`);
      } catch { toast(`${f.name} konnte der Browser nicht lesen. Versuch MP3 oder WAV.`); }
    }
    if (n > 1) toast(`${n} Tracks sind in deiner Kiste. Prüf beim ersten Auflegen, ob die BPM stimmen.`);
  };
  const weg = t => { if (E.decks.some(d => d.track === t)) return toast('Der Track liegt noch auf einem Deck.'); wirf(t); toast(`${t.name} ist aus der Kiste. Deine Datei auf dem Gerät bleibt.`); };
  return <section id="library" aria-label="Plattenkiste" className={zieh ? 'zieh' : ''} onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setZieh(true); } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setZieh(false); }} onDrop={e => { e.preventDefault(); setZieh(false); dateien(e.dataTransfer.files); }}>
    <div className="row"><h2>Plattenkiste</h2><label className="btn">Eigene Musik laden<input type="file" id="file" accept="audio/*" multiple onChange={async e => { const el = e.target; await dateien(el.files); el.value = ''; }} /></label></div>
    <p id="libnote">Die Übungstracks erzeugt die App selbst. Eigene Dateien bleiben auf deinem Gerät, und dieser Browser merkt sie sich. Steht bei der Tonart „unsicher“, ist sie nicht eindeutig messbar. Dann entscheidet dein Ohr.</p>
    {liest && <p id="liest" role="status">{liest.ton ? 'Die Tonart deiner Songs wird ermittelt' : 'Deine Musik wird eingelesen'}: {liest.n} von {liest.von}. Das passiert nur beim ersten Mal, du kannst schon loslegen.</p>}
    <Playlist liest={!!liest && !liest.ton} own={m?.all.filter(t => t.own) || []} />
    <table className="stack">
      <thead><tr>{['Track', 'Stil', 'BPM', 'Tonart', 'Passt zum laufenden Track', 'Laden'].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody id="tracks">{m?.all.map((t, i, l) => <Fragment key={t.id}>{(i === 0 || art(l[i - 1]) !== art(t)) && <tr className="grp"><th colSpan={6} scope="rowgroup">{art(t)}</th></tr>}<tr className={m.rec === t.id ? 'rec' : ''}>
        <td data-l="Track">{t.name}</td><td data-l="Stil">{t.genre}</td><td data-l="BPM" className="num">{de(t.bpm, t.own ? 2 : 0)}</td><td data-l="Tonart"><Tonart t={t} /></td>
        <td data-l="Passt"><Passt t={t} m={m} /></td>
        <td data-l="Laden"><div className="btns">{[0, 1].map(i => <button key={i} id={`ld${t.id}${i}`} onClick={() => laden(t, i)} aria-label={`${t.name} auf Deck ${'AB'[i]} laden`}>{busy === t.id + i ? 'Lädt …' : `Deck ${'AB'[i]}`}</button>)}{t.own && <button onClick={() => weg(t)} aria-label={`${t.name} aus der Kiste nehmen`}>Entfernen</button>}</div></td>
      </tr></Fragment>)}</tbody>
    </table>
    <details><summary>Tastatur und Maus</summary><div className="keys">{KEYS.map(([k, t]) => <div key={k}><span>{t}</span><kbd>{k}</kbd></div>)}</div></details>
  </section>;
}
