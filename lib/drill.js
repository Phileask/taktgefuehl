/* „Beatmatch gegen die Uhr“ läuft wie eine Lektion am Pult */
import { E, A, B, clamp } from './engine';
import { best } from './speicher';
import { de } from './format';
import { want } from './coach';
import { hatLauf, kreis, nah, paar } from './songs';
import { inSync, tol } from './lektionen';
import { lage, tempo } from './gruende';
import { Le } from './ablauf';

export function uhrDrill() {
  const pool = ['saeurebad', 'presswerk', 'sperrstunde', 'abriss'].map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); let t0 = 0, res = 0;
  return {
    drill: true, t: 'Beatmatch gegen die Uhr', keep: [64, 128], cls: ['noSync'], msg: () => `Geschafft in ${de(res)} Sekunden! Bestzeit: ${de(best('uhr'))} Sekunden.`,
    setup: async () => {
      const [a, b] = await kreis(paar(hatLauf, hatLauf, (a, b) => nah(a, b, 6)), pool[0], pool[1]); A.set('vol', 1); B.set('vol', .9); B.set('tempo', clamp(want(B) + (Math.random() * 3 + 1.2) * (Math.random() < .5 ? -1 : 1), -8, 8));
      A.p0 = A.posOf(a); B.p0 = B.posOf(b + 32 + Math.random() * .6 - .3); A.play(); B.play(); t0 = performance.now();
    },
    steps: [{
      t: 'Erst Tempo, dann Lage. Halt die Beats 4 Sekunden zusammen!', w: 'Die Uhr läuft.', hl: [], pop: () => { const t = tempo(B); return Object.keys(t).length ? t : lage(B, tol()); }, hold: 4, live: () => `${Math.round((performance.now() - t0) / 1000)} Sekunden`,
      ok: () => { const k = inSync(B) && Math.abs(E.tempoGap(B)) < .35; if (k) res = (performance.now() - t0) / 1000 - Le.held; return k; }
    }],
    end: () => best('uhr', Math.round(res * 10) / 10, true)
  };
}
