'use client';
import { useEffect } from 'react';
import { openDesk } from '@/lib/schleife';
import { startLesson } from '@/lib/ablauf';
import Coach from './Coach';
import Deck from './Deck';
import Mixer from './Mixer';
import Plattenkiste from './Plattenkiste';
import PultPopups from './Popups';

export default function Pult() {
  useEffect(() => {
    const zu = openDesk(), id = new URLSearchParams(location.search).get('lektion');
    if (id) { history.replaceState(null, '', '/'); startLesson(id); }
    return zu;
  }, []);
  return <main id="pult">
    <h1 className="vh">DJ-Pult</h1>
    <Coach />
    <section id="console" aria-label="DJ-Pult">
      <div id="waves"><canvas id="wave" aria-label="Wellenformen beider Decks, oben A, unten B. Zum Verschieben ziehen" /><p id="blind">Augen zu, Ohren auf.</p></div>
      <div id="phase"><span id="phasetxt" /><div id="phasebar" aria-hidden="true"><i id="phasezone" /><b id="phasedot" /></div></div>
      <div id="desk"><Deck i={0} /><Mixer /><Deck i={1} /></div>
      <PultPopups />
    </section>
    <Plattenkiste />
  </main>;
}
