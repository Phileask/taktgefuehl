'use client';
import { E } from '@/lib/engine';
import { setSplit, toggleKoppel, toggleQuant, togglePfl } from '@/lib/desk';
import { Fader, Knopf } from './Regler';

const EQ = [['gain', 'GAIN'], ['hi', 'HIGH'], ['mid', 'MID'], ['low', 'LOW'], ['filt', 'FILTER']];

// Taste zwischen den Reglern von A und B: verbindet sie gegenläufig
const Koppel = ({ k, l }) => <button className="kop" id={'kop' + k} onClick={() => E && toggleKoppel(k)} title={`${l} A und B verbinden: Einer geht runter, der andere hoch`} aria-label={`${l} A und B verbinden`}>
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5v14M4 15l4 4 4-4M16 19V5M12 9l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></button>;
const FaderBass = () => <button className="kop vb" id="kopvol" onClick={() => E && toggleKoppel('vol')} title="Kanalfader hoch nimmt beim anderen Deck den Bass raus" aria-label="Kanalfader mit dem Bass des anderen Decks verbinden">
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5v14M4 15l4 4 4-4M16 19V5M12 9l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg><span>BASS</span></button>;

export default function Mixer() {
  return <div id="mixer">
    <div className="strips">{[0, 1].map(i => <div className="strip" key={i}>
      {EQ.map(([k, l]) => <Knopf key={k} id={k + i} name={l} ort={`Kanal ${'AB'[i]}`}>{!i && ['hi', 'mid', 'low'].includes(k) && <Koppel k={k} l={l} />}</Knopf>)}
      <div className="vol"><Fader id={`vol${i}`} name={`Kanalfader ${'AB'[i]}`} /><div className="met"><i id={`met${i}`} /></div>{!i && <FaderBass />}</div>
      <button className="hw pfl" id={`pfl${i}`} onClick={() => E && togglePfl(i)} aria-label={`Kanal ${'AB'[i]} vorhören`}>Vorhören</button>
    </div>)}</div>
    <div className="xf"><Fader id="xf" name="Crossfader" quer /></div>
    <div className="outs">
      <Knopf id="master" name="MASTER" ort="Lautstärke" /><div className="met"><i id="metm" /></div>
      <button className="hw" id="split" onClick={() => E && setSplit(!E.splitOn)} title="Links Vorhören, rechts Master">Kopfhörer SPLIT</button>
      <button className="hw" id="quant" onClick={() => E && toggleQuant()} title="Quantize: Cues und Loops rasten auf dem Beat ein" aria-label="Quantize">Q</button>
    </div>
  </div>;
}
