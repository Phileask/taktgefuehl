/* Texte für die Popups am Regler: [was passiert, warum]. Coach, Lektionen und „Zuschauen“ benutzen dieselben. */
import { E } from './engine';
import { koppel } from './desk';

export const G = {
  tempo: ['Tempo angleichen', 'Beide Songs müssen gleich schnell laufen, sonst stolpern die Kicks übereinander.'],
  zu: ['Bass ganz raus', 'Der neue Song startet ohne Bass, damit gleich nicht zwei Kicks gleichzeitig dröhnen.'],
  rein: ['Bass rein', 'Der neue Bass übernimmt im selben Moment. So bleibt der Druck auf der Tanzfläche.'],
  raus: ['Bass raus', 'Macht Platz für den neuen Bass. Beide zusammen wären nur Matsch.'],
  start: ['PLAY auf die Eins', 'Hier fängt bei beiden Songs ein neuer Block an. Nur so passen später Breaks und Drops zusammen.'],
  hoch: ['Langsam hoch', 'So schleicht sich der neue Song rein, statt plötzlich dazuplatzen.'],
  runter: ['Langsam runter', 'Der neue Song trägt schon. Langsam ausgeblendet merkt kaum jemand, dass der alte geht.'],
  frei: ['Deck stoppen', 'Den Song hört niemand mehr. So ist das Deck frei für den nächsten.'],
  mitte: ['Zurück auf die Mitte', 'Sonst klingt der nächste Song auf diesem Deck falsch. Doppelklick reicht.']
};
export const hoch = i => ({ ['vol' + i]: G.hoch, ...(koppel.vol && { ['low' + (1 - i)]: ['Geht von selbst raus', 'BASS ist verbunden: Der Fader nimmt hier den Bass gleich mit weg.'] }) });
export const tausch = m => koppel.low ? { ['low' + m]: ['Nur diesen runter', 'LOW ist verbunden. So tauschst du beide Bässe mit einem einzigen Regler.'], ['low' + (1 - m)]: ['Geht von selbst hoch', 'Der neue Bass übernimmt im selben Moment, in dem der alte geht.'] } : { ['low' + m]: G.raus, ['low' + (1 - m)]: G.rein };
// Zeigt nur die Taste, die gerade hilft
export function lage(d, tol) {
  const ms = E.err(d); if (!d.playing || !d.o.playing || d.waiting || Math.abs(ms) <= tol) return {};
  return ms > 0 ? { ['nm' + d.i]: ['Abbremsen', 'Der Kick von diesem Deck kommt zu früh. Halten, bis beide Kicks wie einer klingen.'] } : { ['np' + d.i]: ['Anschieben', 'Der Kick von diesem Deck kommt zu spät. Halten, bis beide Kicks wie einer klingen.'] };
}
export function tempo(d) {
  const g = E.tempoGap(d); if (Math.abs(g) <= .15) return {};
  return { ['tempo' + d.i]: g > 0 ? ['Nach oben: langsamer', 'Dieses Deck ist zu schnell. Solange das so ist, laufen die Beats immer wieder auseinander.'] : ['Nach unten: schneller', 'Dieses Deck ist zu langsam. Solange das so ist, laufen die Beats immer wieder auseinander.'] };
}
