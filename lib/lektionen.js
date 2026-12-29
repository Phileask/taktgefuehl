import { E, A, B, wrap } from './engine';
import { keyFit } from './tracks';
import { LV, level, toast } from './speicher';
import { AB, de, wait } from './format';
import { glide, koppel } from './desk';
import { Co, want, phraseOff, nudgeText, leg } from './coach';
import { G, hoch, lage, tausch, tempo } from './gruende';
import { S, auf, ausstieg, drei, drops, einer, hatLauf, intro, kreis, lauf, nah, outro, paar, passt, voll } from './songs';

/* Lehrbuch. Jede Lektion: Lesetext + Schritte am Pult.
   Schritt: t Ansage, w Warum, hl markierte Regler, ok Prüfung, hold Sekunden am Stück, do Vormachen, n Countdown in Beats, tap Tipp-Taste, init
   pop Popups am Regler { id: [was, warum] }, ab: so viele Beats vor null heißt es schon „Jetzt“ */
const near = (x, y, e = .08) => Math.abs(x - y) <= e;
export const tol = () => LV[level].tol;
export const inSync = d => A.playing && B.playing && !B.waiting && Math.abs(E.err(d)) <= tol();
const tempoOk = d => Math.abs(want(d) - d.v.tempo) <= .15;
const playOn = (D, S, mult) => D.play(S.timeOf(S.next(mult, .3)));
const fixPhase = d => { if (Math.abs(want(d) - d.v.tempo) > .02) glide('tempo' + d.i, want(d), 300); setTimeout(() => d.autoNudge(E.err(d)), 350); };
export const lane = (n, c, parts) => `<div class="lane" style="--c:${c}"><span>${n}</span><div>${parts.map(([t, w, k]) => `<i style="flex:${w}" class="${k || ''}">${t}</i>`).join('')}</div></div>`;
const CA = '#ff6a55', CB = '#4db0ff';
function wheel() {
  const maj = ['H', 'Fis', 'Des', 'As', 'Es', 'B', 'F', 'C', 'G', 'D', 'A', 'E'], min = ['As', 'Es', 'B', 'F', 'C', 'G', 'D', 'A', 'E', 'H', 'Fis', 'Des'], hot = { '8A': 1, '7A': 1, '9A': 1, '8B': 1 }; let s = '';
  for (let i = 0; i < 12; i++) for (const [l, r0, r1, nm] of [['A', 62, 118, min[i] + 'm'], ['B', 120, 176, maj[i]]]) {
    const a = ((i + 1) * 30 - 105) * Math.PI / 180, b = a + Math.PI / 6 - .02, p = (r, x) => `${180 + r * Math.cos(x)} ${180 + r * Math.sin(x)}`, m = (a + b) / 2, k = `${i + 1}${l}`, on = hot[k], rm = (r0 + r1) / 2;
    s += `<path d="M${p(r0, a)}L${p(r1, a)}A${r1} ${r1} 0 0 1 ${p(r1, b)}L${p(r0, b)}A${r0} ${r0} 0 0 0 ${p(r0, a)}" fill="${k === '8A' ? '#ffd21f' : on ? '#5fd08c' : '#8d9096'}"/><text x="${180 + rm * Math.cos(m)}" y="${180 + rm * Math.sin(m) - 7}">${k}</text><text x="${180 + rm * Math.cos(m)}" y="${180 + rm * Math.sin(m) + 8}">${nm}</text>`;
  }
  return `<svg class="wheel" viewBox="0 0 360 360" role="img" aria-label="Camelot-Rad: zu 8A passen 7A, 9A und 8B">${s}</svg>`;
}

// A läuft kurz vor dem Ausstieg, B wartet am Anfang. vor/nach: so viele Beats Kick bzw. Song braucht die Übung um den Ausstieg herum
const mixPrep = (o = {}) => async () => {
  const own = await auf(paar(t => ausstieg(t, o.vor, o.nach) != null, intro, o.fit || nah), o.a || 'presswerk', o.b || 'sperrstunde');
  S.x = own ? ausstieg(A.track, o.vor, o.nach) : A.outro; A.p0 = A.posOf(S.x - (o.pre || 48)); A.set('vol', 1); if (o.sync !== false) B.set('tempo', want(B)); if (o.low !== false) B.set('low', -1); A.play();
};
const examPrep = async () => { await auf(paar(t => outro(t) != null, intro), 'presswerk', 'sperrstunde'); A.p0 = A.posOf(A.outro - 96); Co.lead = 0; Co.played = [A.track.id]; };
const laufPaar = p => paar(hatLauf, hatLauf, (a, b) => nah(a, b, p));
const cam = d => d.track.cam || 'unsicher';
const ziele = c => { const n = parseInt(c), l = c.slice(-1); return `${(n + 10) % 12 + 1}${l}, ${c}, ${n % 12 + 1}${l} oder ${n}${l === 'A' ? 'B' : 'A'}`; };
const stStart = (mult = 32) => ({ pop: { play1: G.start }, t: 'Starte Deck B genau auf der Eins der nächsten Phrase.', w: 'Der Zähler läuft mit. Bei null drückst du PLAY. Ein bisschen daneben ist okay, das korrigierst du gleich.', hl: ['play1'], n: () => A.next(mult, 0) - A.beat(), ok: () => B.playing && B.start && B.start.other != null && A.pos() > 0 && B.now > B.t0, do: () => playOn(B, A, mult), after: m => { m.off = Math.round(phraseOff(B)); if (Math.abs(m.off) > 0) { toast(`Du warst ${Math.abs(m.off)} ${Math.abs(m.off) === 1 ? 'Beat' : 'Beats'} neben der Phrase. Ich rücke B zurecht, damit du weiterüben kannst.`); B.jump(-m.off); } } });
const stPhase = (w = 'Erst wenn die Kickdrums genau übereinander liegen, darf jemand Deck B hören.') => ({ pop: () => lage(B, tol()), t: 'Schieb die Beats übereinander, mit den Stups-Tasten oder am Tellerrand.', w, hl: ['nm1', 'np1', 'jog1'], hold: 2, ok: () => inSync(B), live: () => inSync(B) ? 'Passt, halten …' : nudgeText(B, E.err(B)), do: () => fixPhase(B) });
const stUp = { pop: () => hoch(1), t: 'Zieh Kanalfader B langsam hoch.', w: () => koppel.vol ? 'Zähl dabei 4 Takte mit. Der Fader ist mit dem Bass verbunden: LOW A geht dabei von selbst raus.' : 'Zähl dabei 4 Takte mit. Ein langsamer Fader verzeiht kleine Fehler.', hl: ['vol1'], ok: () => B.v.vol > .85, do: () => glide('vol1', 1, 4000) };
const stSwap = { pop: () => tausch(0), t: 'Basswechsel: LOW A ganz raus, LOW B auf die Mitte.', w: () => koppel.low ? 'LOW ist verbunden: Warte auf den Countdown und dreh LOW A ganz runter. LOW B geht von selbst hoch.' : 'Warte auf den Countdown und dreh beide in einem Zug. Mit der Maus: Schalte vorher die Verbinden-Taste zwischen den beiden LOW-Reglern ein, dann reicht einer.', hl: ['low0', 'low1'], n: () => A.next(16) - A.beat(), ok: () => A.v.low < -.6 && B.v.low > -.12, do: () => setTimeout(() => { glide('low0', -1, 300); glide('low1', 0, 300); }, Math.max(0, (A.timeOf(A.next(16, .5)) - E.ctx.currentTime) * 1000 - 150)) };
const stOut = { pop: { vol0: G.runter }, t: 'Zieh Kanalfader A langsam runter.', w: 'A hat keinen Bass mehr. Das Publikum hört längst B.', hl: ['vol0'], ok: () => A.v.vol < .05, do: () => glide('vol0', 0, 4000) };

export const LESSONS = [
  {
    id: 'pult', ch: 'Grundlagen', t: 'Das Pult kennenlernen', goal: 'Du weißt, was jeder Regler tut, und hast alle einmal bewegt.',
    read: `<p>Ein DJ-Pult besteht immer aus denselben drei Teilen: <b>Deck A</b>, <b>Mixer</b> und <b>Deck B</b>. Auf den Decks laufen die Tracks, im Mixer entscheidest du, was das Publikum davon hört. Während A läuft, bereitest du B vor. Dann tauschen sie die Rollen. Das ist Auflegen.</p>
    <h3>Der Weg des Tons</h3><ol><li><b>GAIN</b> gleicht aus, dass Tracks verschieden laut aufgenommen sind.</li><li><b>HIGH, MID, LOW</b> regeln Höhen, Mitten und Bass. Mitte heißt unverändert, ganz links heißt weg.</li><li><b>FILTER</b> nimmt nach links die Höhen weg (dumpf), nach rechts den Bass (dünn).</li><li><b>Kanalfader</b>: Lautstärke des Decks nach draußen.</li><li><b>Crossfader</b>: blendet zwischen A und B. In der Mitte sind beide voll da.</li></ol>
    <h3>Am Deck</h3><ul><li><b>PLAY</b> startet und stoppt. <b>CUE</b> springt zurück zum gemerkten Startpunkt.</li><li><b>Wellenform</b>: Zieh die obere Spur (Deck A) oder die untere (Deck B) mit der Maus nach links oder rechts. Steht das Deck, suchst du so eine Stelle. Läuft es, schiebst du es gegen das andere. Mit SYNC rastet es auf dem Beat ein.</li><li><b>Jogwheel</b>: Am Rand schiebst du den Track an oder bremst ihn, in der Mitte hältst du ihn fest wie eine Schallplatte.</li><li><b>Tempo-Fader</b>: macht den Track schneller oder langsamer. Achtung: Wie bei den Playern im Club heißt <b>nach unten schneller</b>.</li></ul>`,
    setup: async () => { const [a] = await kreis(laufPaar(4), 'presswerk', 'sperrstunde'); A.p0 = A.posOf(a); }, keep: [64, 128],
    steps: [
      { pop: { play0: ['Song starten', 'Das Deck läuft los. Ob man es hört, entscheidet erst der Kanalfader.'] }, t: 'Drück PLAY an Deck A.', w: 'Der Teller dreht sich, aber du hörst noch nichts. Der Fader ist unten.', hl: ['play0'], ok: () => A.playing, do: () => A.play() },
      { pop: { vol0: ['Fader hoch', 'Er bestimmt, wie laut dieses Deck beim Publikum ankommt.'] }, t: 'Zieh Kanalfader A ganz hoch.', w: 'Jetzt kommt der Track beim Publikum an.', hl: ['vol0'], ok: () => A.v.vol > .85, do: () => glide('vol0', 1) },
      { pop: { low0: ['Bass ganz raus', 'Hier sitzen Kick und Bass. Diesen Regler brauchst du bei fast jedem Übergang.'] }, t: 'Dreh LOW an Kanal A ganz nach links und hör hin.', w: 'Kick und Bass verschwinden. Merk dir diesen Klang, du brauchst ihn später bei jedem Übergang. Ziehen dreht den Regler.', hl: ['low0'], ok: () => A.v.low < -.8, do: () => glide('low0', -1) },
      { pop: { low0: ['Zurück auf die Mitte', 'In der Mitte klingt der Song so, wie er produziert wurde.'] }, t: 'Und wieder auf die Mitte.', w: 'Ein Doppelklick auf den Regler stellt ihn genau auf die Mitte.', hl: ['low0'], ok: () => near(A.v.low, 0), do: () => glide('low0', 0) },
      { pop: { filt0: ['Nach links: dumpf', 'Nimmt die Höhen weg, bis nur noch der Bass wummert. Das baut Spannung auf.'] }, t: 'Dreh FILTER A nach links, bis es dumpf klingt.', w: 'So klingt Musik durch eine Clubtür. DJs bauen damit Spannung auf.', hl: ['filt0'], ok: () => A.v.filt < -.5, do: () => glide('filt0', -.7, 1500) },
      { pop: { filt0: ['Zurück auf die Mitte', 'Ein vergessener Filter macht den nächsten Song dumpf, und du suchst den Fehler.'] }, t: 'FILTER zurück auf die Mitte.', w: 'Vergessene Filter sind einer der häufigsten Anfängerfehler.', hl: ['filt0'], ok: () => near(A.v.filt, 0), do: () => glide('filt0', 0, 1200) },
      { pop: { xf: ['Ganz nach rechts', 'Rechts hört man nur Deck B. So wechselst du mit einer einzigen Bewegung.'] }, t: 'Schieb den Crossfader ganz nach rechts.', w: 'Rechts gehört Deck B. A verstummt, obwohl es weiterläuft.', hl: ['xf'], ok: () => E.xf > .92, do: () => glide('xf', 1) },
      { pop: { xf: ['Zurück in die Mitte', 'Hier sind beide Decks voll da. Das ist die normale Stellung beim Mixen.'] }, t: 'Crossfader zurück in die Mitte.', w: 'In der Mitte sind beide Decks voll zu hören.', hl: ['xf'], ok: () => near(E.xf, 0, .1), do: () => glide('xf', 0) },
      { pop: { jog0: ['Festhalten und drehen', 'So bewegst du den Song von Hand. Damit findest du auch genau eine Stelle.'] }, t: 'Halt den Teller A in der Mitte fest und dreh ihn hin und her.', w: 'Das ist Scratchen. Lass los, und der Track läuft weiter.', hl: ['jog0'], init: m => { m.s = 0; }, ok: m => { if (A.scr) m.s = 1; return m.s && !A.scr; }, do: async m => { A.grab(); for (let i = 0; i < 40; i++) { await wait(25); A.drag(Math.sin(i / 3) * .05); } A.release(); } }
    ]
  },
  {
    id: 'zaehlen', ch: 'Grundlagen', t: 'Beats, Takte und Phrasen zählen', goal: 'Du findest die Eins und spürst, wann ein neuer Abschnitt beginnt.',
    read: `<p>Fast jede Clubmusik steht im 4/4-Takt. Vier Beats sind ein <b>Takt</b>, acht Takte sind eine <b>Phrase</b>, also 32 Beats. Produzenten bauen ihre Tracks aus solchen Blöcken: Alle 8 oder 16 Takte kommt etwas dazu oder fällt weg.</p>
    <div class="fig">${lane('Beats', '#fff', Array.from({ length: 16 }, (_, i) => [i % 4 + 1, 1, i % 4 ? 'lo' : '']))}${lane('Takte', '#ffd21f', [['Takt 1', 1], ['Takt 2', 1], ['Takt 3', 1], ['Takt 4', 1]])}${lane('Track', CA, [['Intro', 2], ['Groove', 2], ['Break', 1], ['Drop', 2], ['Outro', 2]])}<p>Oben 4 Takte zu je 4 Beats. Darunter der typische Aufbau eines House-Tracks: Jeder Abschnitt ist ein Vielfaches von 8 Takten.</p></div>
    <h3>So findest du die Eins</h3><ul><li>Auf <b>2 und 4</b> klatscht es (Clap oder Snare). Die Eins ist der Kick direkt nach dem zweiten Klatscher.</li><li>Neue Klänge, Becken und Gesang setzen fast immer auf einer Eins ein.</li><li>Zähl laut: „<b>Eins</b> zwei drei vier, <b>Zwei</b> zwei drei vier, <b>Drei</b> zwei drei vier …“ bis acht. Dann weißt du immer, in welchem Takt der Phrase du bist.</li></ul>
    <p>Dieses Zählen läuft irgendwann von allein. Bis dahin: bei jedem Track, den du hörst, im Kopf mitzählen, auch im Bus.</p>`,
    setup: async () => { const [a] = await kreis(laufPaar(4), 'presswerk', 'sperrstunde'); A.set('vol', 1); A.p0 = A.posOf(a); A.play(); }, keep: [64, 128],
    steps: [
      { t: 'Tipp 8-mal genau auf den Beat.', w: 'Taste T oder der große Knopf rechts. Wippe mit dem Fuß, dann wird es leichter.', tap: true, init: m => { m.h = 0; }, onTap: (m, off) => { Math.abs(off) < 90 ? m.h++ : m.h = Math.max(0, m.h - 1); return `${off < 0 ? 'zu früh' : 'zu spät'} um ${Math.abs(Math.round(off))} ms`; }, p: m => m.h / 8, ok: m => m.h >= 8, do: m => { m.h = 8; } },
      { pop: { beats0: ['Weiß ist die Eins', 'Ein Takt hat vier Beats. Auf dem weißen Licht fängt ein neuer Takt an.'] }, t: 'Jetzt nur auf die Eins: 4-mal.', w: 'Schau auf die vier Lichter im Deck. Das weiße ist die Eins. Danach versuch es mit geschlossenen Augen.', hl: ['beats0'], tap: 'bar', init: m => { m.h = 0; }, onTap: (m, off) => { const g = Math.abs(off) < 130; g ? m.h++ : m.h = Math.max(0, m.h - 1); return g ? 'Das war die Eins' : 'Das war nicht die Eins'; }, p: m => m.h / 4, ok: m => m.h >= 4, do: m => { m.h = 4; } },
      { pop: { phr0: ['Zähl die Takte bis 8', 'Nach acht Takten passiert in Techno fast immer etwas Neues. Dort startest du später Songs.'] }, t: 'Triff den Beginn der nächsten Phrase.', w: 'Zähl die Takte bis acht. Auf die Eins danach tippst du.', hl: ['phr0'], tap: 'phrase', n: () => level < 2 ? A.next(32) - A.beat() : null, init: m => { m.h = 0; }, onTap: (m, off) => { const g = Math.abs(off) < 200; if (g) m.h = 1; return g ? 'Genau auf der neuen Phrase!' : 'Noch nicht. Warte auf Takt 1'; }, ok: m => m.h, do: m => { m.h = 1; } }
    ]
  },
  {
    id: 'cue', ch: 'Grundlagen', t: 'Cue setzen und auf der Eins starten', goal: 'Du startest einen Track auf den Punkt.',
    read: `<p>Ein Übergang steht und fällt mit dem Start. Drückst du PLAY auf der Eins des laufenden Tracks, liegen Takte und Phrasen richtig, und du musst nur noch fein nachschieben.</p>
    <h3>Der CUE-Knopf</h3><ul><li>Track steht: CUE drücken merkt sich diese Stelle.</li><li>Track steht am Cue-Punkt: CUE <b>halten</b> spielt an, loslassen springt zurück. So kannst du im Takt mitklopfen, bevor du startest.</li><li>Track läuft: CUE stoppt und springt zum Cue-Punkt.</li></ul>
    <h3>Der Trick mit dem Anlauf</h3><p>Warte nicht starr auf die Eins. Klopf den Takt mit, zähl „fünf, sechs, sieben, acht“ und drück in der Bewegung. Wer reagiert, kommt immer zu spät. Wer mitzählt, kommt pünktlich.</p>`,
    setup: async () => { const t = einer(t => voll(t, 0, 64)), own = await auf([t, t], 'presswerk', 'presswerk'), a = own ? 0 : 64; if (own) S.halt = E.decks.map(d => ({ t: d.track, a: 0 })); A.set('vol', 1); B.set('vol', .8); A.p0 = A.posOf(a); B.p0 = B.posOf(3); A.play(); }, keep: [64, 128],
    steps: [
      { pop: { hc10: ['An den Anfang', 'Springt genau auf den ersten Beat. Von dort startest du sauber.'] }, t: 'Drück an Deck B den Hot Cue „Start“.', w: 'Deck B steht irgendwo im Track. Der Hot Cue bringt dich auf den ersten Beat und setzt dort auch den Cue-Punkt.', hl: ['hc10'], ok: () => !B.playing && Math.abs(B.beat()) < .1, do: () => B.hotCue(0) },
      { pop: { cue1: ['Kurz halten', 'So hörst du den ersten Kick zur Probe. Beim Loslassen springt der Song zurück.'] }, t: 'Halt CUE an Deck B kurz gedrückt und lass wieder los.', w: 'Du hörst den ersten Kick. Beim Loslassen springt der Track zurück.', hl: ['cue1'], init: m => { m.a = 0; }, ok: m => { if (B.preview) m.a = 1; return m.a && !B.playing; }, do: () => { B.cueDown(); setTimeout(() => B.cueUp(), 400); } },
      { pop: { play1: ['PLAY auf die Eins', 'Triffst du genau, hörst du beide Songs wie einen einzigen.'] }, t: 'Starte B auf der nächsten Eins von A.', w: 'Beide Decks spielen denselben Track. Triffst du genau, klingt es wie einer.', hl: ['play1'], n: () => A.next(4) - A.beat(), ok: m => { if (B.playing && !B.preview && B.start.other != null && B.now > B.t0 + .3) { const x = B.start.other - B.start.mine, e = x - 4 * Math.round(x / 4); if (Math.abs(e) < .3) return true; toast(`${Math.abs(e) < 1 ? Math.round(Math.abs(e) * 60000 / A.eff) + ' ms' : Math.round(Math.abs(e)) + ' Beats'} zu ${e > 0 ? 'spät' : 'früh'}. Noch mal!`); B.halt(); B.p0 = B.cuePt; } }, do: () => playOn(B, A, 4) },
      { pop: { cue1: ['Zurück auf Anfang', 'CUE stoppt und springt zurück. Das Deck ist sofort wieder startklar.'] }, t: 'Stopp B mit CUE.', w: 'Zurück auf Anfang, bereit für den nächsten Versuch.', hl: ['cue1'], ok: () => !B.playing, do: () => { B.cueDown(); } },
      { pop: { play1: G.start }, t: 'Und jetzt auf den Beginn der nächsten Phrase.', w: 'Zähl die acht Takte mit. So starten Profis jeden Track.', hl: ['play1', 'phr0'], n: () => A.next(32) - A.beat(), ok: m => { if (B.playing && !B.preview && B.start.other != null && B.now > B.t0 + .3) { const x = B.start.other - B.start.mine, e = x - 32 * Math.round(x / 32); if (Math.abs(e) < .35) return true; toast(`${Math.abs(e) < 1 ? 'Knapp daneben' : Math.round(Math.abs(e)) + ' Beats neben der Phrase'}. Noch mal!`); B.halt(); B.p0 = B.cuePt; } }, do: () => playOn(B, A, 32) }
    ]
  },
  {
    id: 'pegel', ch: 'Grundlagen', t: 'Lautstärke im Griff', goal: 'Zwei Tracks sind gleich laut, und nichts verzerrt.',
    read: `<p>Tracks sind unterschiedlich laut gemastert. Wechselst du von einem lauten auf einen leisen, sackt die Tanzfläche ein. Deshalb gleichst du <b>vor</b> dem Übergang den Pegel mit GAIN an.</p>
    <h3>Vorhören</h3><p>Mit <b>Vorhören</b> hörst du ein Deck im Kopfhörer, bevor es das Publikum hört. Im Browser gibt es nur einen Ausgang, darum benutzt diese App <b>SPLIT</b>: links im Kopfhörer das vorgehörte Deck, rechts der Master. Viele Clubmixer können das auch.</p>
    <h3>Regeln, die immer gelten</h3><ul><li>Pegel mit GAIN einstellen, wenn EQ und Filter auf Mitte stehen und der Kanalfader oben ist.</li><li>Vergleich immer die lauten Stellen, also Drop mit Drop.</li><li>Rot heißt Verzerrung. Zwei volle Tracks zusammen sind lauter als einer. EQ-Regler lieber absenken als anheben.</li><li>Zu leise? Die Anlage lauter drehen, nicht den Mixer in den roten Bereich.</li></ul>`,
    setup: async () => { const [a, b] = await kreis(laufPaar(4), 'stahlwerk', 'nachtbus', 160), t = E.ctx.currentTime + .05; if (S.own) { B.leise = .5; B.set('gain', 0); B.set('tempo', want(B)); } A.set('vol', 1); B.set('vol', 0); A.p0 = A.posOf(a); B.p0 = B.posOf(b); A.play(t); B.play(t); }, keep: [160, 224],
    steps: [
      { pop: { vol1: ['Fader hoch', 'Erst wenn er oben ist, kann der Crossfader Deck B hörbar machen.'], xf: ['Dann nach rechts', 'So hörst du Deck B allein und merkst, wie viel leiser es ist.'] }, t: 'Blende mit dem Crossfader zu B, nachdem du Kanalfader B hochgezogen hast.', w: () => `Hör, wie viel leiser „${B.track.name}“ ist.${S.own ? ' Für diese Übung läuft er absichtlich mit halber Lautstärke.' : ''}`, hl: ['vol1', 'xf'], ok: () => B.v.vol > .85 && E.xf > .85, do: () => { glide('vol1', 1); glide('xf', 1, 1200); } },
      { pop: { gain1: ['Lauter drehen', 'GAIN gleicht laute und leise Songs an. So springt die Lautstärke beim Übergang nicht.'] }, t: 'Dreh GAIN B auf, bis die Pegel gleich hoch stehen.', w: 'Schau auf die Balken neben den Kanalfadern. Wechsle mit dem Crossfader hin und her und vergleich auch mit den Ohren.', hl: ['gain1', 'met0', 'met1'], hold: 1, ok: () => Math.abs(20 * Math.log10(.5 / 1) + B.v.gain * 12 - A.v.gain * 12) < 1.8, live: () => { const x = -6 + (B.v.gain - A.v.gain) * 12; return Math.abs(x) < 1.8 ? 'Gleich laut' : x < 0 ? 'B ist noch zu leise' : 'B ist jetzt zu laut'; }, do: () => glide('gain1', .5, 1200) },
      { pop: { xf: ['Zurück in die Mitte', 'Beide Songs zusammen sind lauter. Schau, wie der Master-Pegel steigt.'] }, t: 'Crossfader zurück in die Mitte.', w: 'Beide Tracks zusammen: Schau auf den Master-Pegel. Er steigt deutlich.', hl: ['xf', 'metm'], ok: () => near(E.xf, 0, .1), do: () => glide('xf', 0) },
      { pop: { low1: ['Bass raus', 'Bass braucht die meiste Lautstärke. Ohne ihn hat der Master wieder Luft.'] }, t: 'Nimm bei B den Bass raus und sieh, wie der Master sinkt.', w: 'Bass braucht die meiste Energie. Darum gilt beim Mixen: nur ein Bass zur Zeit.', hl: ['low1'], ok: () => B.v.low < -.8, do: () => glide('low1', -1) }
    ]
  },
  {
    id: 'tempo', ch: 'Beatmatching', t: 'Tempo angleichen', goal: 'Zwei Tracks laufen gleich schnell.',
    read: `<p>BPM heißt <b>Beats pro Minute</b>. House liegt meist bei 118 bis 128, Techno bei 125 bis 145, Hip-Hop bei 80 bis 105, Drum & Bass bei 170 bis 178. Zum Mixen müssen beide Tracks dieselbe effektive Zahl haben.</p>
    <h3>Die Rechnung</h3><p>Nötige Tempo-Änderung in Prozent = (Ziel-BPM ÷ Original-BPM − 1) × 100. Von 155 auf 150 sind das −3,23 %.</p>
    <h3>Warum Genauigkeit zählt</h3><p>Bei 125 BPM dauert ein Beat 480 ms. Sind die Decks nur 0,5 % auseinander, verschieben sie sich pro Beat um 2,4 ms. Nach 8 Takten sind das 77 ms, und es klappert deutlich. Bei 0,05 % sind es 8 ms, das hört niemand.</p>
    <h3>Grenzen</h3><ul><li>Bis ±3 % klingt fast alles natürlich, bis ±6 % vieles.</li><li>Ohne <b>KEY LOCK</b> ändert das Tempo auch die Tonhöhe, wie bei Vinyl. 6 % sind etwa ein Halbton. Mit KEY LOCK bleibt sie stehen. An CDJs heißt die Taste <b>Master Tempo</b>.</li></ul>`,
    setup: async () => {
      const p = drei((a, b, c) => hatLauf(a) && hatLauf(b) && b.bpm > a.bpm * 1.008 && nah(a, b, 6.5) && c.bpm < a.bpm - .9 && a.bpm * 1.025 / c.bpm < 1.07), [a] = await kreis(p, 'presswerk', 'sperrstunde');
      S.c = S.own ? p[2] : { id: 'saeurebad', name: 'Säurebad', bpm: 145 }; A.set('vol', 1); A.p0 = A.posOf(a); A.play();
    }, keep: [64, 128], cls: ['noSync'],
    steps: [
      { pop: () => tempo(B), t: 'Bring Deck B auf das Tempo von Deck A.', sag: () => ({ t: `Bring Deck B auf ${de(A.eff, 1)} BPM.` }), w: 'B ist zu schnell. Schieb den Tempo-Fader nach oben (langsamer), dann mit den Tasten „Tempo −/+“ fein nachstellen.', hl: ['tempo1', 'tm1', 'tp1'], hold: .8, ok: () => tempoOk(B), live: () => `${de(B.eff, 2)} BPM`, do: () => glide('tempo1', want(B)) },
      { pop: () => tempo(B), t: 'Der laufende Track wird schneller. Zieh B nach!', w: 'A läuft jetzt mit einem anderen Tempo. Genau das passiert, wenn du ein Set langsam steigerst.', hl: ['tempo1', 'tm1', 'tp1'], init: () => glide('tempo0', 2.5, 1500), hold: .8, ok: () => A.v.tempo > 2.4 && tempoOk(B), live: () => `Ziel ${de(A.eff, 2)}, B ${de(B.eff, 2)} BPM`, do: () => glide('tempo1', (A.track.bpm * 1.025 / B.track.bpm - 1) * 100) },
      { pop: () => B.track.id === S.c.id ? tempo(B) : { name1: ['Neuen Song laden', 'Unten in der Plattenkiste. Danach gleichst du sein Tempo an.'] }, t: 'Lade einen langsameren Track auf Deck B und gleich ihn an.', sag: () => ({ t: `Jetzt lade „${S.c.name}“ auf Deck B und gleich ihn an.`, w: `In der Plattenkiste unter dem Pult. ${de(S.c.bpm, 0)} BPM: B muss also schneller werden, der Fader geht nach unten.`, hl: [`ld${S.c.id}1`, 'tempo1'] }), hold: .8, ok: () => B.track.id === S.c.id && tempoOk(B), live: () => B.track.id === S.c.id ? `Ziel ${de(A.eff, 2)}, B ${de(B.eff, 2)} BPM` : '', do: async () => { if (B.track.id === S.c.id || await leg(1, S.c.id)) glide('tempo1', want(B)); } }
    ]
  },
  {
    id: 'phase', ch: 'Beatmatching', t: 'Beats übereinander schieben', goal: 'Aus zwei Kickdrums wird eine.',
    read: `<p>Gleiches Tempo reicht nicht. Die Beats müssen auch <b>zur selben Zeit</b> kommen. Das nennt man Phase. Dafür schiebst du das neue Deck kurz an oder bremst es, ohne den Tempo-Fader zu berühren.</p>
    <div class="fig">${lane('A', CA, [['Kick', 1], ['', 3, 'e'], ['Kick', 1], ['', 3, 'e'], ['Kick', 1], ['', 3, 'e']])}${lane('B', CB, [['', .6, 'e'], ['Kick', 1], ['', 3, 'e'], ['Kick', 1], ['', 3, 'e'], ['Kick', 1], ['', 2.4, 'e']])}<p>B kommt zu spät. Schieb B an, bis die Kicks genau untereinander stehen.</p></div>
    <h3>So klingt es</h3><ul><li><b>Über 50 ms</b>: zwei getrennte Schläge, es galoppiert.</li><li><b>20 bis 40 ms</b>: der Kick klingt breit oder doppelt.</li><li><b>Unter 15 ms</b>: ein Kick, voll und fest. Oft klingt er sogar hohl oder pfeift ganz leicht, dann liegt alles richtig.</li></ul>
    <h3>Tempo oder Phase?</h3><p>Schieb die Beats übereinander und warte 8 Takte. Bleiben sie liegen, stimmt das Tempo. Wandert B nach vorn, ist es zu schnell. Wandert B nach hinten, ist es zu langsam. Erst Tempo korrigieren, dann noch mal schieben.</p>`,
    setup: async () => { const [a, b] = await kreis(laufPaar(4), 'presswerk', 'sperrstunde'); A.set('vol', 1); B.set('vol', .9); B.set('tempo', want(B)); A.p0 = A.posOf(a); B.p0 = B.posOf(b + 32 - .22); A.play(); B.play(); }, keep: [64, 128], cls: ['noSync'],
    steps: [
      { pop: () => lage(B, tol()), t: 'B kommt zu spät. Halt „Stups ▶“, bis es ein Kick ist.', w: 'Kurz drücken, hören, wieder drücken. In den Wellenformen oben siehst du, wie die Kicks zusammenrücken.', hl: ['np1', 'jog1', 'wave'], hold: 2.5, ok: () => inSync(B), live: () => inSync(B) ? 'Passt, halten …' : nudgeText(B, E.err(B)), do: () => fixPhase(B) },
      { pop: () => lage(B, tol()), t: 'Jetzt ist B zu früh. Bremsen!', w: 'Diesmal am Tellerrand: außen anfassen und gegen den Uhrzeigersinn ziehen. Oder „◀ Stups“.', hl: ['nm1', 'jog1'], init: () => B.jump(.2 - wrap(B.beat() - A.beat())), hold: 2.5, ok: () => inSync(B), live: () => inSync(B) ? 'Passt, halten …' : nudgeText(B, E.err(B)), do: () => fixPhase(B) },
      { pop: () => { const t = Object.values(tempo(B))[0]; return t ? { [E.tempoGap(B) > 0 ? 'tm1' : 'tp1']: [E.tempoGap(B) > 0 ? 'Etwas langsamer' : 'Etwas schneller', 'Schieben allein hilft nur kurz. Erst mit gleichem Tempo bleiben die Beats zusammen.'] } : lage(B, tol()); }, t: 'Jetzt stimmt auch das Tempo nicht ganz. Halt die Beats 8 Sekunden zusammen.', w: 'B driftet weg. Find heraus, in welche Richtung, und korrigiere mit „Tempo −/+“. Dann schieben.', hl: ['tm1', 'tp1', 'nm1', 'np1'], init: () => { B.set('tempo', want(B) + .7); }, hold: 8, ok: () => inSync(B), live: () => { const g = E.tempoGap(B); return Math.abs(g) > .15 ? `B ist ${g > 0 ? 'zu schnell' : 'zu langsam'}` : inSync(B) ? 'Halten …' : nudgeText(B, E.err(B)); }, do: () => fixPhase(B) }
    ]
  },
  {
    id: 'gehoer', ch: 'Beatmatching', t: 'Nach Gehör angleichen', goal: 'Du schaffst es ohne Bildschirm.',
    read: `<p>Warum ohne Anzeigen üben, wenn es SYNC gibt? Weil Taktraster falsch sein können, weil nicht jeder Club dein Lieblings-Setup hat, und weil du dann beim Auflegen in die Menge schaust statt auf den Bildschirm.</p>
    <h3>Die Methode</h3><ol><li>Starte B auf der Eins.</li><li>Schieb die Beats übereinander und merk dir, in welche Richtung du geschoben hast.</li><li>Hör 4 bis 8 Takte zu. Musst du wieder in <b>dieselbe</b> Richtung schieben, ändere das Tempo in diese Richtung.</li><li>Wiederhole mit immer kleineren Schritten: 2 %, 0,5 %, 0,1 %.</li></ol>
    <h3>Worauf hören?</h3><p>Achte auf kurze, spitze Klänge: Clap und Hi-Hat verraten den Versatz genauer als der Bass. Nimm bei B ruhig LOW raus. Mit SPLIT und Kopfhörern hast du B links und A rechts getrennt auf den Ohren.</p>`,
    setup: async () => { const [a, b] = await kreis(laufPaar(4), 'presswerk', 'sperrstunde'); A.set('vol', 1); B.set('vol', .9); B.set('tempo', want(B) + (Math.random() < .5 ? -1.4 : 1.6)); A.p0 = A.posOf(a); B.p0 = B.posOf(b); A.play(); B.play(); }, keep: [64, 128], cls: ['noSync', 'noPhase', 'noWave', 'noBpm'],
    steps: [
      { pop: { tempo1: ['Nach Gehör suchen', 'Hör, ob der Kick von B nach vorn oder hinten wegläuft. Zu früh heißt zu schnell.'] }, t: 'Finde das richtige Tempo. Nur mit den Ohren.', w: 'Schieb die Beats zusammen und hör, wohin B wandert. Das Tempo stimmt, wenn B höchstens 0,3 % daneben liegt.', hl: ['tempo1', 'nm1', 'np1'], hold: 3, ok: () => Math.abs(E.tempoGap(B)) < .3, do: () => glide('tempo1', want(B)) },
      { pop: { nm1: ['Bremst', 'Nimm die Taste, wenn B zu früh kommt.'], np1: ['Schiebt an', 'Nimm die Taste, wenn B zu spät kommt.'] }, t: 'Jetzt die Beats übereinander legen und 4 Sekunden halten.', w: 'Ein Kick, kein Galopp.', hl: ['nm1', 'np1', 'jog1'], hold: 4, ok: () => Math.abs(E.err(B)) < Math.max(25, tol()), do: () => fixPhase(B) }
    ]
  },
  {
    id: 'uebergang', ch: 'Mixen', t: 'Dein erster Übergang', goal: 'Du mischst zwei Tracks von Anfang bis Ende.',
    read: `<p>Jetzt kommt alles zusammen. Der klassische Übergang legt das <b>Intro</b> des neuen Tracks über das <b>Outro</b> des alten. Beide bestehen fast nur aus Schlagzeug, darum stören sie sich nicht.</p>
    <div class="fig">${lane('Deck A', CA, [['Drop', 3], ['Outro', 2], ['', 3, 'e']])}${lane('Deck B', CB, [['', 3, 'e'], ['Intro', 2], ['Groove', 3]])}${lane('Du', '#ffd21f', [['vorbereiten', 3, 'lo'], ['mischen', 2], ['nächster Track', 3, 'lo']])}<p>Das Intro von B beginnt genau mit dem Outro von A. Wenn A zu Ende ist, setzt bei B der Groove ein.</p></div>
    <h3>Die Checkliste vor dem Start</h3><ul><li>Tempo angeglichen</li><li>B steht auf dem ersten Beat</li><li>Kanalfader B unten, Crossfader Mitte</li><li>LOW B raus</li></ul><p>Diese vier Punkte gehst du künftig vor jedem Übergang durch.</p>`,
    setup: async () => { await mixPrep({ pre: 80, sync: false, low: false })(); },
    steps: [
      { pop: () => ({ [level ? 'tempo1' : 'sync1']: G.tempo }), t: 'Gleich das Tempo von B an A an.', w: 'Mit SYNC (Stufe Einsteiger) oder von Hand am Tempo-Fader.', hl: ['sync1', 'tempo1'], ok: () => tempoOk(B), do: () => glide('tempo1', want(B)) },
      { pop: { low1: G.zu }, t: 'Dreh LOW B ganz raus.', w: 'Der Bass von B wartet, bis A seinen abgibt.', hl: ['low1'], ok: () => B.v.low < -.8, do: () => glide('low1', -1) },
      stStart(), stPhase(), stUp, stSwap, stOut
    ]
  },
  {
    id: 'bass', ch: 'Mixen', t: 'Der Basswechsel', goal: 'Der neue Track übernimmt mit Wucht, ohne Matsch.',
    read: `<p>Kick und Bass liegen etwa zwischen 40 und 200 Hz. Spielen zwei Tracks dort gleichzeitig, löschen sie sich teilweise aus oder dröhnen. Darum hat immer <b>nur ein Deck</b> den Bass.</p><p>Am echten Mixer drehst du beide LOW-Regler gleichzeitig, eine Hand pro Regler. Mit der Maus geht das über die <b>Verbinden-Taste</b> (⇅) zwischen den Reglern: Drehst du einen runter, geht der andere hoch. Es gibt sie auch für HIGH und MID.</p><p>Die Taste <b>BASS</b> zwischen den Kanalfadern geht noch weiter: Ziehst du den Fader von B hoch, geht bei A der Bass raus. Sauberer klingt meist der klassische Weg in zwei Schritten: erst B ohne Bass hochziehen, dann auf der Eins den Bass tauschen.</p>
    <div class="fig">${lane('LOW A', CA, [['Bass an', 4], ['raus', 4, 'lo']])}${lane('LOW B', CB, [['raus', 4, 'lo'], ['Bass an', 4]])}${lane('Beats', '#fff', [['Takte 1 bis 8: beide hörbar', 4, 'lo'], ['Takte 9 bis 16: B führt', 4, 'lo']])}<p>Der Tausch passiert in einem Zug auf der Eins einer neuen Phrase.</p></div>
    <h3>Drei Arten zu tauschen</h3><ul><li><b>Schnitt</b>: beide LOW-Regler in einem Beat. Kraftvoll, ideal für House und Techno.</li><li><b>Überblenden</b>: über 4 bis 8 Takte gegeneinander drehen. Weich, gut für melodische Tracks.</li><li><b>Lücke</b>: LOW A einen Takt vorher raus, dann B auf der Eins rein. Der Moment ohne Bass baut Spannung auf.</li></ul>
    <h3>Und die Mitten?</h3><p>Singen beide Tracks oder spielen beide eine Melodie, zieh MID beim leiseren Partner auf etwa 10 Uhr zurück. Zwei Stimmen gleichzeitig sind fast immer zu viel.</p>`,
    setup: mixPrep({ pre: 48 }),
    steps: [stStart(), stPhase(), stUp,
      { pop: { low1: ['Mit Absicht falsch', 'Jetzt dröhnen zwei Bässe gleichzeitig. Merk dir den Klang, dann erkennst du ihn sofort.'] }, t: 'Hör dir den Fehler an: dreh LOW B jetzt schon auf.', w: () => koppel.low || koppel.vol ? 'Schalte dafür kurz die gelben Verbinden-Tasten aus und dreh beide LOW-Regler auf die Mitte. Nur so laufen beide Bässe gleichzeitig.' : 'Zwei Bässe gleichzeitig. Das ist der Matsch, den du vermeiden willst.', hl: ['low1'], ok: () => B.v.low > -.15 && A.v.low > -.15, hold: 1.5, do: () => { glide('low1', 0, 400); glide('low0', 0, 400); } },
      { pop: { low1: ['Bass wieder raus', 'Sofort klingt es sauber, weil nur noch ein Bass spielt.'] }, t: 'LOW B wieder raus.', w: 'Merkst du, wie der Klang aufräumt?', hl: ['low1'], ok: () => B.v.low < -.8, do: () => glide('low1', -1, 400) }, stSwap, stOut]
  },
  {
    id: 'phrasen', ch: 'Mixen', t: 'Phrasen treffen', goal: 'Break, Drop und Einsätze passen zusammen.',
    read: `<p>Beats können perfekt liegen, und der Mix klingt trotzdem falsch: weil der neue Track mitten in der Phrase des alten startet. Dann kommt der Break von A, während B gerade voll loslegt.</p>
    <div class="fig">${lane('A', CA, [['Drop', 4], ['Outro', 4]])}${lane('B gut', '#5fd08c', [['', 4, 'e'], ['Intro', 4]])}${lane('B falsch', '#8d9096', [['', 5.3, 'e'], ['Intro', 2.7]])}<p>Starte B an einer Phrasengrenze von A. In den Wellenformen sind das die gelben Linien.</p></div>
    <h3>Welche Phrase?</h3><ul><li><b>Outro auf Intro</b>: sicher, lang, passt immer.</li><li><b>Break auf Intro</b>: B läuft unter dem Break von A an und übernimmt, wenn bei A der Drop käme. Überraschend.</li><li><b>Drop auf Drop</b> (Double Drop): beide Höhepunkte gleichzeitig. Typisch für Drum & Bass, braucht passende Tonarten.</li></ul>
    <h3>Rückwärts rechnen</h3><p>Soll der Groove von B (Takt 17) genau einsetzen, wenn A endet, musst du B 16 Takte vor dem Ende von A starten. Merk dir bei jedem Track, wie lang das Intro ist.</p>`,
    setup: async () => { await auf(paar(t => outro(t) != null, t => t.sections[1].name === 'Groove' && t.sections[1].start === 64), 'stahlwerk', 'nachtbus'); A.p0 = A.posOf(A.outro - 64); A.set('vol', 1); B.set('tempo', want(B)); B.set('low', -1); A.play(); },
    steps: [
      { pop: { play1: ['PLAY zum Outro', 'Wenn A ausläuft, setzt B ein. So entsteht keine Lücke und kein Durcheinander.'], phr0: ['Takte mitzählen', 'Bei Takt 8 machst du dich bereit, auf Takt 1 drückst du.'] }, t: 'Zähl die Phrase von A mit und starte B auf die Eins des Outros.', w: 'Zwei Phrasen liegen noch vor dir. Lass die erste vorbeiziehen und zähl mit.', hl: ['play1', 'phr0'], n: () => Math.max(0, A.outro - A.beat()), ok: () => { if (B.playing && B.start.other != null && B.now > B.t0 + .3) { const e = B.start.other - A.outro; if (Math.abs(e) < .5) return true; toast(e < 0 ? `${Math.round(-e)} Beats zu früh. Zurück und noch mal.` : `${Math.max(1, Math.round(e))} Beats zu spät. Ich spul zurück.`); B.halt(); B.p0 = B.posOf(0); if (e > 0) A.jump(-64); } }, do: () => B.play(A.timeOf(A.outro)) },
      stPhase(() => S.own ? 'Das Intro von B hat noch kaum Bass. Achte auf die Hi-Hats, oder schau auf die Wellenformen.' : 'Erst wenn die Kickdrums genau übereinander liegen, darf jemand Deck B hören.'), { ...stUp, init: () => { if (!S.own) B.set('gain', .5); } }, stSwap, stOut,
      { t: 'Hör zu: Gleich setzt der Groove von B ein.', w: 'Genau dann, wenn A zu Ende geht. Das ist gutes Timing.', n: () => Math.max(0, 64 - B.beat()), ok: () => B.beat() > 65, do: () => B.jump(Math.max(0, Math.floor((60 - B.beat()) / 4) * 4)) }
    ]
  },
  {
    id: 'tonart', ch: 'Mixen', t: 'Harmonisch mischen', goal: 'Du wählst Tracks, deren Töne zusammenpassen.',
    read: `<p>Laufen zwei Melodien in fremden Tonarten übereinander, klingt es schief. Das <b>Camelot-Rad</b> macht aus Musiktheorie eine Uhr: Jede Tonart hat eine Zahl von 1 bis 12 und einen Buchstaben, A für Moll und B für Dur.</p>
    <div class="fig">${wheel()}<p>Läuft ein Track in 8A (gelb), passen die grünen Felder: gleiche Zahl, eine Zahl daneben, oder gleiche Zahl mit dem anderen Buchstaben.</p></div>
    <h3>Was macht welcher Schritt?</h3><ul><li><b>Gleiche Tonart</b>: nahtlos, auf Dauer etwas gleichförmig.</li><li><b>Eine Zahl hoch</b> (8A → 9A): etwas mehr Energie.</li><li><b>Eine Zahl runter</b> (8A → 7A): ruhiger, tiefer.</li><li><b>A ↔ B</b>: Stimmung wechselt zwischen dunkel und hell.</li></ul>
    <h3>Deine eigenen Songs</h3><p>Die App misst die Tonart auch bei deiner Musik. Bei hartem Techno überdecken verzerrte Kicks oft die Melodie, dann steht dort „unsicher“. Hör in diesem Fall mit dem Kopfhörer rein, bevor du zwei Melodien übereinander legst.</p>
    <h3>KEY LOCK</h3><p>Schon 3 % mehr Tempo verschieben die Töne um einen halben Halbton. Schalte an beiden Decks KEY LOCK ein, wenn sich Melodien überlagern. Dann bleibt jeder Track in seiner Tonart.</p>
    <h3>Wann es egal ist</h3><p>Reine Schlagzeug-Passagen haben kaum Tonhöhe. Mischst du Outro auf Intro, stört eine falsche Tonart wenig. Und ein guter Track zur richtigen Zeit schlägt jede Theorie.</p>`,
    setup: async () => {
      const f = t => t.cam && hatLauf(t), p = drei((a, b, c) => f(a) && f(b) && f(c) && !passt(a, b) && passt(a, c) && nah(a, b, 6) && nah(a, c, 6)), [a, b] = await kreis(p, 'kellerlicht', 'glasdach', 96);
      S.c = S.own ? p[2] : { id: 'sonnendeck' }; E.decks.forEach(d => d.setLock(true)); A.set('vol', 1); B.set('vol', .85); B.set('tempo', want(B)); A.p0 = A.posOf(a); B.p0 = B.posOf(b); A.play(); B.play();
    }, keep: [96, 160],
    steps: [
      { pop: { low1: ['Auf und zu', 'Mit Bass reiben sich die Töne am stärksten. Hör, wie es ohne ihn besser wird.'], hi1: ['Danach diesen', 'Höhen haben kaum Tonhöhe. Sie stören fast nie, auch bei falscher Tonart.'] }, t: 'Hör, wie sich zwei unpassende Tonarten reiben. Dreh LOW und dann HIGH bei B auf und zu.', sag: () => ({ t: `Hör hin: „${A.track.name}“ ist ${cam(A)}, „${B.track.name}“ ist ${cam(B)}. Dreh LOW und dann HIGH bei B auf und zu.` }), w: 'Bass, Akkorde und Melodien reiben sich. KEY LOCK ist hier an, damit das Tempo die Tonhöhe nicht verschiebt.', hl: ['low1', 'hi1', 'mid1'], init: m => { m.t = [B.v.low, B.v.hi, B.v.mid].join(); }, ok: m => [B.v.low, B.v.hi, B.v.mid].join() !== m.t && B.now > B.t0 + 4, do: () => glide('low1', -.6) },
      { pop: { name1: ['Passenden Song laden', 'Unten in der Plattenkiste. Passt die Tonart, klingen beide Melodien wie eine.'] }, t: 'Lade auf Deck B einen Track, der zur Tonart von A passt.', sag: () => ({ t: `Lade auf Deck B einen Track, der zu ${cam(A)} passt.`, w: `Schau in der Plattenkiste auf die Tonart: ${ziele(A.track.cam)}. Das Tempo muss auch in Reichweite sein.` }), hl: ['tracks'], ok: () => B.track.id !== A.track.id && keyFit(B.track.cam, A.track.cam) && Math.abs(want(B)) <= 8, live: () => `B ist gerade ${cam(B)}`, do: () => leg(1, S.c.id) },
      { pop: () => { const t = Math.abs(want(B) - B.v.tempo) > .15; return t ? { [level ? 'tempo1' : 'sync1']: G.tempo } : !B.playing ? { play1: G.start } : B.v.vol < .8 ? { vol1: ['Fader hoch', 'Jetzt hörst du, wie gut zwei passende Tonarten zusammen klingen.'] } : lage(B, tol()); }, t: 'Gleich das Tempo an und starte B auf einer Eins.', w: 'Kanalfader B hoch, dann vergleich den Klang mit vorher.', hl: ['tempo1', 'sync1', 'play1', 'vol1'], n: () => A.next(4) - A.beat(), hold: 4, ok: () => B.audible && inSync(B) && Math.abs(E.tempoGap(B)) < .3, live: () => !B.playing ? '' : inSync(B) ? 'So klingt es, wenn die Tonarten passen.' : nudgeText(B, E.err(B)), do: () => { glide('tempo1', want(B), 200); glide('vol1', .85, 300); setTimeout(() => B.playing ? fixPhase(B) : (B.p0 = B.posOf(B.track.own ? lauf(B.track) ?? 0 : 64), playOn(B, A, 4)), 400); } }
    ]
  },
  {
    id: 'filter', ch: 'Kreativ', t: 'Filter-Übergang', goal: 'Du lässt einen Track verschwinden wie durch eine Tür.',
    read: `<p>Der FILTER ist ein Regler für zwei Effekte. Nach rechts (Hochpass) verschwindet der Bass, dann die Mitten, bis nur noch Zischen bleibt. Nach links (Tiefpass) verschwinden die Höhen, bis nur noch dumpfes Wummern bleibt.</p>
    <h3>Zwei Rezepte</h3><ul><li><b>Raus mit Hochpass</b>: A langsam nach rechts drehen, während B mit vollem Bass läuft. Ersetzt den Basswechsel, A wird dünn und verschwindet.</li><li><b>Rein mit Tiefpass</b>: B startet dumpf und öffnet sich über 8 Takte. Klingt, als käme der Track näher.</li></ul>
    <h3>Dosierung</h3><p>Dreh über mindestens 4 Takte und lande auf einer Eins. Setz den Filter höchstens bei jedem dritten Übergang ein, sonst nutzt er sich ab. Und danach: <b>zurück auf Mitte</b>.</p>`,
    setup: mixPrep({ a: 'morgenlinie', b: 'sonnendeck', pre: 48 }),
    steps: [stStart(), stPhase(), stUp,
      { pop: { filt0: ['Langsam nach rechts', 'Der alte Song wird von unten her dünner. Das baut Spannung auf.'] }, t: 'Dreh FILTER A langsam nach rechts, bis der Bass weg ist.', w: 'Über 4 Takte, bis etwa zwei Uhr.', hl: ['filt0'], ok: () => A.v.filt > .5, do: () => glide('filt0', .6, 4000) },
      { pop: { low1: ['Bass rein', 'Der Filter hat den alten Bass schon entfernt. Der Platz ist frei, und der neue schlägt richtig ein.'] }, t: 'Hol auf der Eins den Bass von B rein.', w: 'A ist jetzt dünn, B bekommt den ganzen Platz.', hl: ['low1'], n: () => A.next(4) - A.beat(), ok: () => B.v.low > -.12, do: () => glide('low1', 0, 300) },
      { pop: { filt0: ['Ganz nach rechts', 'Vom alten Song bleibt nur noch ein Zischen.'], vol0: ['Dann runter', 'Das Zischen blendest du einfach weg.'] }, t: 'Filter A ganz auf und Kanalfader A runter.', w: 'Das letzte Zischen verschwindet.', hl: ['filt0', 'vol0'], ok: () => A.v.vol < .05, do: () => { glide('filt0', .95, 2500); glide('vol0', 0, 3500); } },
      { pop: { filt0: G.mitte }, t: 'Aufräumen: FILTER A zurück auf die Mitte.', w: 'Sonst klingt der nächste Track auf Deck A falsch, und du suchst ewig nach dem Grund.', hl: ['filt0'], ok: () => near(A.v.filt, 0), do: () => glide('filt0', 0) }]
  },
  {
    id: 'loops', ch: 'Kreativ', t: 'Loops: Zeit kaufen', goal: 'Du verlängerst ein Outro, bis du so weit bist.',
    read: `<p>Ein Loop wiederholt einen Abschnitt nahtlos. Er ist dein Sicherheitsnetz: Läuft A gleich aus und B ist noch nicht bereit, setz einen <b>Loop über 16 Beats</b> ins Outro, und du hast alle Zeit der Welt.</p>
    <h3>Welche Länge wofür</h3><dl><dt>32 oder 16 Beats</dt><dd>Zeit gewinnen, ohne dass es auffällt.</dd><dt>8 oder 4 Beats</dt><dd>Spannung halten, zum Beispiel vor einem Drop.</dd><dt>Kürzer, an anderen Pulten</dt><dd>2, 1, ½, ¼ Beat hintereinander ergeben einen Trommelwirbel.</dd></dl>
    <h3>Damit es sauber bleibt</h3><ul><li>Setz den Loop auf der Eins. Mit <b>Q</b> (Quantize) rastet er auf dem Beat ein.</li><li>Such dir eine Stelle ohne Gesang.</li><li>Geh an einer Phrasengrenze wieder raus. Nach einem 16er-Loop passt die Zählung nur, wenn du ein Vielfaches von zwei Runden drehst.</li></ul>`,
    setup: mixPrep({ pre: 16 }),
    steps: [
      { pop: { lp016: ['Loop 16 drücken', 'Der Song dreht jetzt Runden, statt zu Ende zu gehen. Das kauft dir Zeit.'] }, t: 'Warte auf die letzte Phrase vor dem Ende und drück dann „Loop 16“ an Deck A.', w: 'Der grüne Bereich in der Wellenform zeigt den Loop.', hl: ['lp016'], n: () => Math.max(0, S.x - A.beat()), ok: () => A.loop && A.loop.n === 16 && A.beat() >= S.x - .3, do: () => setTimeout(() => A.setLoop(16), Math.max(0, (A.timeOf(S.x) - E.ctx.currentTime) * 1000 + 40)) },
      { pop: { play1: ['PLAY auf die Eins', 'Verpasst du sie, kommt sie in 4 Takten wieder. Der Loop wartet auf dich.'] }, t: 'Starte B auf der Eins des Loops.', w: 'A dreht Runden, du hast keine Eile.', hl: ['play1'], n: () => A.next(16) - A.beat(), ok: () => B.playing && !B.preview && B.now > B.t0 + .1, do: () => playOn(B, A, 16), after: () => { const o = Math.round(B.beat() - A.beat()), k = ((o % 4) + 4) % 4; if (k) { toast('Nicht ganz auf der Eins. Ich rücke B zurecht.'); B.jump(k > 2 ? 4 - k : -k); } } },
      stPhase('Der Loop gibt dir so viel Zeit, wie du brauchst.'), stUp, stSwap,
      { pop: { lp016: ['Noch mal drücken', 'Der Loop löst sich, und der alte Song spielt sein Ende aus.'] }, t: 'Lös den Loop: noch mal „Loop 16“ drücken.', w: 'A läuft weiter und spielt sein Ende aus.', hl: ['lp016'], ok: () => !A.loop, do: () => A.setLoop(16) }, stOut]
  },
  {
    id: 'cut', ch: 'Kreativ', t: 'Echo-Out und harter Schnitt', goal: 'Du wechselst in einem Beat den Track.',
    read: `<p>Nicht jeder Übergang muss lang sein. Im Hip-Hop, Pop und Drum & Bass wird oft <b>geschnitten</b>: A weg, B da, auf der Eins. Das ist auch die Lösung, wenn zwei Tracks im Tempo nicht zusammenpassen.</p>
    <h3>Der Echo-Trick</h3><p>Ein harter Stopp klingt abgehackt. Schaltest du kurz vorher <b>ECHO</b> ein, hallt A im Takt nach, während du den Fader schließt. Der Nachhall überbrückt die Lücke, und B startet mit voller Wucht.</p>
    <h3>Ablauf</h3><ol><li>B steht auf einer starken Stelle, zum Beispiel der Strophe oder dem Drop. Der Kanalfader B ist schon oben.</li><li>Im letzten Takt der Phrase ECHO an A einschalten.</li><li>Auf der Eins: Fader A zu und PLAY an B.</li></ol>
    <p>Bei einem Schnitt zählt nur das Timing. Übe ihn zuerst ohne Echo, bis er sitzt.</p>`,
    setup: async () => { const own = await auf(paar(hatLauf, t => drops(t).length), 'halbmond', 'bordstein'); if (own) B.set('tempo', want(B)); A.set('vol', 1); A.p0 = A.posOf(own ? lauf(A.track) + 8 : 72); B.p0 = B.cuePt = own ? B.posOf(drops(B.track)[0].d) : B.hot[1]; A.play(); },
    steps: [
      { pop: { vol1: ['Schon mal hoch', 'Das Deck steht noch, man hört also nichts. So ist der neue Song gleich sofort voll da.'] }, t: 'Zieh Kanalfader B hoch. Deck B steht noch, also hört man nichts.', w: () => S.own ? 'B wartet genau auf seinem Drop.' : 'B wartet am Anfang der Strophe.', hl: ['vol1'], ok: () => B.v.vol > .85, do: () => glide('vol1', 1, 500) },
      { pop: { echo0: ['Echo an', 'Es füllt gleich die Lücke, wenn der alte Song plötzlich weg ist.'] }, t: 'Schalt im letzten Takt der Phrase ECHO an A ein.', w: 'Wenn der Zähler bei 4 oder weniger steht.', hl: ['echo0'], n: () => A.next(32) - A.beat(), ok: () => A.echo && A.next(32) - A.beat() < 8, do: () => { const k = A.next(32) - A.beat(); if (k > 8) A.jump(Math.floor((k - 6) / 4) * 4); setTimeout(() => A.setEcho(true), 1200); } },
      { pop: { play1: ['PLAY auf die Eins', 'Der neue Song knallt genau dann rein, wenn alle einen Wechsel erwarten.'], vol0: ['Sofort zu', 'Der alte Song verschwindet auf einen Schlag, nur sein Echo klingt nach.'] }, t: 'Auf der Eins: PLAY an B und Kanalfader A zu.', w: 'Tastatur hilft: P startet B. Den Fader ziehst du direkt danach.', hl: ['play1', 'vol0'], n: () => B.playing ? null : A.next(32) - A.beat(), ok: () => B.playing && A.v.vol < .05, do: () => { const t = A.timeOf(A.next(32, .3)); B.play(t); setTimeout(() => glide('vol0', 0, 90), Math.max(0, (t - E.ctx.currentTime) * 1000 - 60)); } },
      { pop: { echo0: ['Echo aus', 'Sonst hallt es beim nächsten Song auf diesem Deck gleich wieder mit.'], play0: ['Deck stoppen', 'So ist es frei für den nächsten Song.'] }, t: 'ECHO an A ausschalten und A stoppen.', w: 'Aufräumen, dann ist das Deck bereit für den nächsten Track.', hl: ['echo0', 'play0'], ok: () => !A.echo && !A.playing, do: () => { A.setEcho(false); A.halt(); } }]
  },
  {
    id: 'hotcues', ch: 'Kreativ', t: 'Hot Cues spielen', goal: 'Du springst durch einen Track, ohne den Takt zu verlieren.',
    read: `<p>Hot Cues sind Lesezeichen, die du sofort anspringen kannst. In dieser App sind vier vorbereitet: Start, Groove, Break und Vor Outro. Leere Tasten speichern beim Drücken die aktuelle Stelle, Umschalt + Klick löscht.</p>
    <h3>Wofür?</h3><ul><li><b>Vorbereitung</b>: Marker auf Intro, ersten Drop und Mix-Ausstieg. Das machst du zu Hause, nicht im Club.</li><li><b>Kürzen</b>: Ist die Tanzfläche unruhig, spring vom Groove direkt in den Drop.</li><li><b>Verlängern</b>: Vor dem Outro zurück zum Groove.</li><li><b>Spielen</b>: Den ersten Kick im Takt mehrmals anschlagen, wie eine Drum-Taste.</li></ul>
    <p>Spring immer am Ende einer Phrase auf den Anfang einer anderen. Dann merkt niemand, dass der Track eigentlich anders geht.</p>`,
    setup: async () => { const f = t => { const s = lauf(t), b = t.sections.find(x => x.name === 'Break'); return s != null && b && t.sections.some(x => x.name === 'Groove' && x.start) && (b.start < s - 32 || b.start > s + 96); }, own = await auf(paar(f, hatLauf), 'sonnendeck', 'kellerlicht'); A.set('vol', 1); A.p0 = A.posOf(own ? lauf(A.track) + 16 : 80); A.play(); },
    steps: [
      { pop: { hc02: ['Zum Break springen', 'Am Ende einer Phrase merkt niemand den Sprung, weil dort sowieso etwas Neues kommt.'] }, t: 'Spring am Phrasenende von A zum Hot Cue „Break“.', w: 'Der Zähler zeigt die Beats bis zur neuen Phrase. Taste 3 geht auch.', hl: ['hc02'], n: () => A.next(32) - A.beat(), init: m => { m.j = 0; m.h = E.on.hot?.length; }, jump: true, ok: m => m.j === 1, do: () => setTimeout(() => A.hotCue(2), Math.max(0, (A.timeOf(A.next(32, .3)) - E.ctx.currentTime) * 1000 - 10)) },
      { pop: { hc01: ['Neu setzen', 'So merkst du dir deine Lieblingsstelle und kannst jederzeit dorthin springen.'] }, t: 'Lösch Hot Cue „Groove“ (Umschalt + Klick) und setz ihn neu auf eine Stelle, die dir gefällt.', w: 'Ein zweiter Klick auf die leere Taste speichert die aktuelle Stelle. Ohne Tastatur: einfach überspringen.', hl: ['hc01'], init: m => { m.o = A.hot[1]; }, ok: m => A.hot[1] != null && A.hot[1] !== m.o, do: () => { A.hotCue(1, true); A.hotCue(1); } },
      { pop: { hc01: ['Hinspringen', 'Quantize hält dich im Takt, auch wenn du nicht ganz genau drückst.'] }, t: 'Spring zu deinem neuen Hot Cue.', w: 'Mit Quantize (Q) bleibst du dabei im Takt.', hl: ['hc01'], init: m => { m.j = 0; }, jump: true, any: true, ok: m => m.j === 1, do: () => A.hotCue(1) }]
  },
  {
    id: 'set', ch: 'Kreativ', t: 'Dein erstes Mini-Set', goal: 'Drei Tracks, zwei Übergänge, eine Geschichte.', exam: true,
    read: `<p>Ein Set ist mehr als gute Übergänge. Es hat einen <b>Bogen</b>: ankommen, steigern, Höhepunkt, loslassen.</p>
    <div class="fig">${lane('Energie', '#ffd21f', [['4', 1, 'lo'], ['5', 1, 'lo'], ['6', 1], ['7', 1], ['6', 1], ['8', 1], ['9', 1], ['6', 1, 'lo']])}<p>Ein Beispiel für 8 Tracks. Nach der 7 eine kleine Pause, damit der Höhepunkt wirkt. Die Energiezahlen sind Bauchgefühl, vergib sie für deine eigenen Tracks selbst.</p></div>
    <h3>Tracks auswählen</h3><ul><li>Kenn deine Musik. 30 Tracks, die du auswendig kannst, sind mehr wert als 3000 unbekannte.</li><li>Nimm doppelt so viele mit, wie du brauchst, und ordne sie nach Energie statt nach Reihenfolge.</li><li>Tempo langsam steigern: 1 bis 2 BPM pro Übergang fallen niemandem auf.</li></ul>
    <h3>Wenn etwas schiefgeht</h3><ul><li><b>Beats laufen auseinander</b>: nicht hektisch schieben. LOW und Fader vom neuen Track runter, neu ansetzen.</li><li><b>Track läuft aus</b>: Loop ins Outro.</li><li><b>Alles daneben</b>: Echo, Schnitt, nächster Track. Lächeln. Die meisten merken es nicht.</li></ul>
    <h3>Aufnehmen und anhören</h3><p>Nimm jedes Übungsset auf und hör es am nächsten Tag. Du wirst Fehler hören, die dir beim Spielen entgangen sind, und Stellen, die besser waren als gedacht.</p>`,
    setup: examPrep,
    steps: [
      { t: 'Mach zwei Übergänge mit mindestens 55 von 100 Punkten.', w: 'Der Coach begleitet dich je nach Stufe.', exam: true, need: 2, min: 55, ok: m => m.good >= 2, init: m => { m.good = 0; } }]
  },
  {
    id: 'tk-kick', ch: 'Techno', t: 'Kick-Tausch bei Hard Techno', goal: 'Zwei verzerrte Kicks laufen zusammen, und es klingt trotzdem nach einer.',
    read: `<p>Bei Hard Techno <b>ist die Kick der Bass</b>. Sie ist verzerrt, lang und füllt fast den ganzen Beat. Laufen zwei davon gleichzeitig, wird aus Druck nur Matsch. Deshalb ist der Kick-Tausch hier wichtiger als jede Melodie.</p>
    <div class="fig">${lane('Deck A', CA, [['LOW + MID', 3], ['nur HIGH', 1, 'lo']])}${lane('Deck B', CB, [['nur HIGH', 3, 'lo'], ['LOW + MID', 1]])}<p>Bis zur Eins trägt A die Kick. Auf der Eins übernimmt B, in einem Zug.</p></div>
    <h3>So bleibt es sauber</h3><ul><li><b>LOW ganz raus</b> beim neuen Track, bevor der Fader hochgeht.</li><li><b>MID etwas zurück.</b> Der Knall der verzerrten Kick sitzt in den Mitten, LOW allein reicht oft nicht.</li><li><b>Tausch auf der Eins</b>, am besten zur neuen Phrase. Ein halber Takt zu früh fällt sofort auf.</li><li><b>Lautstärke im Blick.</b> Zwei harte Tracks treiben den Master schnell ins Rote.</li></ul>
    <p>Bei 150 BPM dauert ein Beat nur 400 ms. Leg die Hände vorher an die Regler.</p>`,
    setup: mixPrep({ pre: 48, low: false }),
    steps: [
      { pop: { low1: G.zu, mid1: ['Mitten etwas zurück', 'Verzerrte Kicks sitzen auch hier. Nur LOW würde sie nicht leise machen.'] }, t: 'Bereite B vor: LOW ganz raus, MID etwas zurück.', w: 'MID etwa auf zehn Uhr. So bleibt vom neuen Track nur das Hi-Hat-Gerüst übrig.', hl: ['low1', 'mid1'], ok: () => B.v.low < -.6 && B.v.mid < -.2, do: () => { glide('low1', -1, 500); glide('mid1', -.4, 500); } },
      stStart(32), stPhase('Bei harten Kicks hörst du schon kleine Fehler als Doppelschlag.'), stUp,
      { pop: () => ({ ...tausch(0), mid1: ['Mitten rein', 'Der obere Teil der neuen Kick kommt dazu, erst jetzt klingt sie komplett.'] }), t: 'Kick-Tausch auf der Eins: LOW A raus, LOW und MID B auf die Mitte.', w: 'Erst LOW A und LOW B, das zählt. MID B darf einen Moment später kommen.', hl: ['low0', 'low1', 'mid1'], n: () => A.next(16) - A.beat(), ok: () => A.v.low < -.6 && B.v.low > -.12 && B.v.mid > -.12, do: () => setTimeout(() => { glide('low0', -1, 200); glide('low1', 0, 200); glide('mid1', 0, 300); }, Math.max(0, (A.timeOf(A.next(16, .5)) - E.ctx.currentTime) * 1000 - 100)) },
      stOut]
  },
  {
    id: 'tk-blend', ch: 'Techno', t: 'Der lange Blend', goal: 'Zwei Tracks laufen 8 Takte und länger wie ein einziger.',
    read: `<p>Techno lebt davon, dass man nicht merkt, wo ein Track aufhört. Statt schnell zu wechseln, lässt du beide <b>eine Weile zusammen laufen</b>. Aus zwei Tracks entsteht ein dritter.</p>
    <div class="fig">${lane('Deck A', CA, [['voll', 2], ['voll', 2], ['ohne LOW', 2, 'lo'], ['', 1, 'e']])}${lane('Deck B', CB, [['', 1, 'e'], ['ohne LOW', 3, 'lo'], ['voll', 3]])}<p>Je länger beide laufen, desto genauer muss das Tempo stimmen.</p></div>
    <h3>Darauf kommt es an</h3><ul><li><b>Tempo auf die zweite Nachkommastelle.</b> Ein kleiner Rest summiert sich über 16 Takte zu einem Doppelschlag.</li><li><b>Dranbleiben.</b> Hör die ganze Zeit hin und stups klein nach, bevor es jemand merkt.</li><li><b>HIGH teilen.</b> Zwei volle Hi-Hats zischen. Nimm sie beim alten Track etwas zurück.</li></ul>
    <p>Lange Blends passen am besten zu ruhigerem, hypnotischem Techno. Je härter und voller die Tracks, desto kürzer der Wechsel.</p>`,
    setup: mixPrep({ a: 'stahlwerk', b: 'endlos', pre: 72, vor: 64, nach: 128 }),
    steps: [stStart(32), stPhase(), { ...stUp, w: () => koppel.vol ? 'LOW B soll hier noch draußen bleiben. Schalte dafür die gelbe BASS-Taste zwischen den Fadern aus.' : 'LOW B bleibt noch draußen.' },
      { pop: () => lage(B, tol()), ab: 1e9, t: 'Halt den Blend 8 Takte zusammen.', w: 'Hör auf die Kick. Wird sie dicker oder doppelt, stups sofort nach.', hl: ['nm1', 'np1', 'jog1'], init: m => { m.b = B.beat(); }, n: m => 32 - (B.beat() - m.b), p: m => (B.beat() - m.b) / 32, live: () => inSync(B) ? 'Läuft wie ein Track' : nudgeText(B, E.err(B)), ok: m => { if (!inSync(B) && Math.abs(E.err(B)) > tol() * 1.5) m.b = B.beat(); return B.beat() - m.b >= 32; }, do: () => fixPhase(B) },
      stSwap, { pop: { hi0: ['Höhen etwas zurück', 'Zwei Hi-Hats übereinander zischen. Jetzt soll man die neue hören.'] }, t: 'Nimm HIGH A etwas zurück.', w: 'Macht Platz für die Hi-Hats von B.', hl: ['hi0'], ok: () => A.v.hi < -.25, do: () => glide('hi0', -.5, 1500) }, stOut]
  },
  {
    id: 'tk-drop', ch: 'Techno', t: 'Drop-Swap', goal: 'A baut die Spannung auf, und B liefert den Drop.',
    read: `<p>Der Klassiker auf harten Floors: Alle warten im Break auf den Drop von Track A, und dann kommt <b>der Drop von Track B</b>. Das wirkt nur, wenn beide Drops auf denselben Schlag fallen.</p>
    <div class="fig">${lane('Deck A', CA, [['Groove', 1], ['Break', 1, 'lo'], ['', 1, 'e']])}${lane('Deck B', CB, [['läuft stumm', 1, 'e'], ['läuft stumm', 1, 'e'], ['Drop', 1]])}<p>Beide Tracks laufen parallel. Erst auf dem Drop wechselst du die Seite.</p></div>
    <h3>So bereitest du ihn vor</h3><ol><li>Zähl bei beiden Tracks, wie viele Takte vor dem Drop liegen.</li><li>Starte B stumm genau so, dass beide Drops zusammenfallen.</li><li>Gleich die Beats an, solange A noch Kicks hat. Im Break fehlt dir die Orientierung.</li><li>Auf dem Drop: Crossfader rüber, in einem Ruck.</li></ol>
    <p>Setz ihn sparsam ein. Einer pro Stunde bleibt hängen, zehn nerven.</p>`,
    setup: async () => { // beide Drops liegen gleich weit hinter dem Startpunkt s
      let z = null; const suche = (a, b) => { if (!nah(a, b)) return false; for (const x of drops(a)) for (const y of drops(b)) { const L = Math.max(x.l, y.l) + 64; if (L <= 160 && x.d - L >= 32 && y.d >= L && voll(a, x.d - L, x.d - x.l)) { z = { d: x.d, e: y.d, s: x.d - L }; return true; } } return false; };
      const own = await auf(paar(t => drops(t).length, t => drops(t).length, suche), 'presswerk', 'sperrstunde'); Object.assign(S, own ? z : { d: 192, e: 192, s: 96 });
      A.set('vol', 1); B.set('vol', 1); E.setXf(-1); B.set('tempo', want(B)); A.p0 = A.posOf(S.s - 16); B.p0 = B.cuePt = B.posOf(S.e - S.d + S.s); A.play();
    },
    steps: [
      { ...stStart(32), w: 'B steht so, dass beide Drops genau gleichzeitig kommen. Der Crossfader steht auf A, niemand hört B.', ok: () => { if (!B.playing && A.beat() > S.s + 2) A.jump(-32); return B.playing && !B.waiting && B.start?.other != null && B.now > B.t0; }, after: () => { const o = Math.round((A.beat() - S.d) - (B.beat() - S.e)); if (o) { toast(`Du warst ${Math.abs(o)} ${Math.abs(o) === 1 ? 'Beat' : 'Beats'} daneben. Ich rücke B zurecht, damit die Drops zusammenfallen.`); B.jump(o); } } },
      stPhase('Mach das jetzt, solange A noch eine Kick hat. Im Break hörst du sie nicht mehr.'),
      { pop: { xf: ['Ganz nach rechts', 'Alle warten auf den Drop von A. Stattdessen kommt der von B, das überrascht.'] }, t: 'Auf den Drop: Crossfader ganz nach rechts!', w: 'Lass den Break von A komplett laufen. Bei null ziehst du in einem Ruck rüber.', hl: ['xf'], n: () => Math.max(0, S.d - A.beat()), ok: m => { if (E.xf > .9 && m.at == null) m.at = A.beat(); return m.at != null; }, do: () => { if (A.beat() < S.d - 22) { const k = Math.floor((S.d - 20 - A.beat()) / 16) * 16; if (k > 0) { A.jump(k); B.jump(k); } } setTimeout(() => glide('xf', 1, 90), Math.max(0, (A.timeOf(S.d) - E.ctx.currentTime) * 1000 - 60)); }, after: m => { if (m.at == null) return; const o = Math.round(m.at - S.d); toast(Math.abs(o) < 1 ? 'Genau auf dem Drop!' : `Du warst ${Math.abs(o)} ${Math.abs(o) === 1 ? 'Beat' : 'Beats'} zu ${o < 0 ? 'früh' : 'spät'}. Zähl die letzten 4 Beats laut mit.`); } },
      { pop: { play0: G.frei }, t: 'Stopp Deck A.', w: 'Dann ist das Deck frei. Den Crossfader schiebst du in Ruhe zurück, sobald Kanalfader A unten ist.', hl: ['play0'], ok: () => !A.playing, do: () => A.halt() }]
  },
  {
    id: 'tk-layer', ch: 'Techno', t: 'Loop-Layering', goal: 'Der alte Track wird zur Percussion-Spur des neuen.',
    read: `<p>Ein Deck muss nicht verschwinden, wenn das andere übernommen hat. Mit einem <b>Loop ohne Bass</b> liegt es als zusätzliche Schicht über dem neuen Track. Viele Techno-Sets klingen genau deshalb so dicht.</p>
    <h3>Rezept</h3><ol><li>Bass an B übergeben.</li><li>Auf A einen Loop über 8 Beats setzen.</li><li>FILTER A nach rechts, bis nur Hi-Hats und Zischen bleiben.</li><li>8 Takte laufen lassen, dann ausblenden.</li></ol>
    <h3>Wann es passt</h3><ul><li>Wenn der neue Track eher leer ist und Bewegung braucht.</li><li>Ohne Melodie im Loop. Zwei Melodien streiten sich.</li><li>Leiser als der Haupttrack. Man soll es vermissen, wenn es weg ist, aber nicht bewusst hören.</li></ul>`,
    setup: mixPrep({ pre: 48 }),
    steps: [stStart(32), stPhase(), stUp, stSwap,
      { pop: { lp08: ['Loop 8 drücken', 'Der alte Song läuft so nicht mehr aus und wird zur Begleitung für den neuen.'] }, t: 'Setz einen „Loop 8“ auf Deck A.', w: 'Auf der Eins drücken. A dreht jetzt Runden und läuft nicht mehr aus.', hl: ['lp08'], n: () => A.next(4) - A.beat(), ok: () => A.loop && A.loop.n === 8, do: () => setTimeout(() => A.setLoop(8), Math.max(0, (A.timeOf(A.next(4, .3)) - E.ctx.currentTime) * 1000 + 30)) },
      { pop: { filt0: ['Nach rechts', 'Übrig bleiben nur die Hi-Hats. Sie machen den neuen Song voller, ohne zu stören.'] }, t: 'Dreh FILTER A nach rechts, bis nur die Hi-Hats bleiben.', w: 'Aus dem Track wird eine Percussion-Schicht.', hl: ['filt0'], ok: () => A.v.filt > .4, do: () => glide('filt0', .55, 2500) },
      { pop: { filt0: ['Ein bisschen bewegen', 'Ein Loop wird schnell langweilig. Kleine Bewegungen halten ihn lebendig.'] }, ab: 1e9, t: 'Lass die Schicht 8 Takte laufen.', w: 'Beweg dabei den Filter ein bisschen, dann lebt sie.', hl: ['filt0'], init: m => { m.b = B.beat(); }, n: m => 32 - (B.beat() - m.b), p: m => (B.beat() - m.b) / 32, ok: m => B.beat() - m.b >= 32 },
      { ...stOut, w: 'Am besten zum Phrasenwechsel von B, dann reißt es eine Lücke, die B sofort füllt.' }]
  },
  {
    id: 'tk-tempo', ch: 'Techno', t: 'Das Tempo hochziehen', goal: 'Dein Set wird schneller, und niemand merkt es.',
    read: `<p>Ein Hard-Techno-Set beginnt selten bei 160 BPM. Es <b>klettert dorthin</b>. Du mischst im Tempo des alten Tracks und ziehst den neuen danach langsam auf sein eigenes Tempo.</p>
    <div class="fig">${lane('BPM', '#ffd21f', [['145', 1, 'lo'], ['148', 1, 'lo'], ['150', 1], ['153', 1], ['155', 1], ['152', 1, 'lo'], ['158', 1], ['160', 1]])}<p>Ein Beispiel für 8 Tracks. Der kleine Schritt zurück gibt dem Ende mehr Wirkung.</p></div>
    <h3>Regeln</h3><ul><li><b>Nie während des Übergangs.</b> Erst wenn ein Deck allein läuft.</li><li><b>Über 8 Takte oder mehr.</b> Schnelle Sprünge hört man, weil die Tonhöhe mitwandert.</li><li><b>Plan rückwärts.</b> Leg fest, wo du enden willst, und verteil die Schritte davor.</li></ul>`,
    setup: mixPrep({ pre: 48, fit: (a, b) => b.bpm > a.bpm * 1.012 && nah(a, b, 4) }),
    steps: [stStart(32), stPhase(), stUp, stSwap, stOut,
      { pop: { play0: G.frei }, t: 'Stopp Deck A.', w: 'Tempo änderst du erst, wenn B allein läuft.', hl: ['play0'], ok: () => !A.playing, do: () => A.halt() },
      { pop: { tempo1: ['Langsam auf 0 %', 'Über viele Takte merkt niemand, dass es schneller wird. Ein Ruck würde auffallen.'] }, t: 'Zieh den Tempo-Fader B langsam auf 0 %.', w: () => `Bis auf ${de(B.track.bpm, 0)} BPM, das Originaltempo von B. Nimm dir etwa 8 Takte Zeit.`, hl: ['tempo1'], init: m => { m.v = B.v.tempo; }, live: () => `${de(B.eff)} BPM`, ok: m => { if (m.b == null && Math.abs(B.v.tempo - m.v) > .1) m.b = B.beat(); m.e = B.beat(); return near(B.v.tempo, 0, .1); }, do: () => glide('tempo1', 0, 12000), after: m => { if (m.b == null) return; const k = Math.round((m.e - m.b) / 4); toast(k < 4 ? `In ${k} Takten hochgezogen. Das hört man, nimm dir beim nächsten Mal 8.` : `Über ${k} Takte hochgezogen. Schön unauffällig.`); } }]
  },
  {
    id: 'tk-pruefung', ch: 'Techno', t: 'Die Techno-Prüfung', goal: 'Drei starke Übergänge am Stück, ohne SYNC.', exam: true,
    read: `<p>Jetzt zählt alles zusammen: Tempo, Phrase, Kick-Tausch und Auswahl. Du spielst frei, und nur gute Techno-Übergänge zählen.</p>
    <h3>So bestehst du</h3><ul><li><b>Drei Übergänge</b> mit mindestens 75 von 100 Punkten.</li><li>Jeder läuft <b>mindestens 8 Takte</b> gemischt, von Techno zu Techno. Deine eigenen Tracks zählen auch.</li><li>Ab Stufe <b>Fortgeschritten</b>, also ohne SYNC.</li></ul>
    <h3>Drei Medaillen</h3><p>Bestehst du auf Stufe Fortgeschritten, hast du das Handwerk. Auf Stufe Profi kommt der Coach nur noch bei Fehlern. Auf Stufe Club mischst du ohne Wellenform und ohne BPM-Anzeige. Es zählt die niedrigste Stufe, auf der du währenddessen gespielt hast.</p>
    <h3>Danach</h3><p>Die App prüft Technik. Geschmack, Trackauswahl und das Gespür für Leute lernst du mit eigener Musik, Aufnahmen und echten Auftritten.</p>`,
    setup: async () => { await examPrep(); if (level < 1) toast('Stell oben die Stufe auf Fortgeschritten oder höher, sonst zählen die Übergänge nicht.'); },
    steps: [
      { t: 'Mach drei Techno-Übergänge mit mindestens 75 von 100 Punkten.', w: 'Jeder mindestens 8 Takte lang, ab Stufe Fortgeschritten.', exam: true, need: 3, min: 75, len: 8, tek: true, lv: 1, ok: m => m.good >= 3, init: m => { m.good = 0; } }]
  }

];

export const GLOSS = [['Acid', 'Techno mit dem zwitschernden, resonanten Bass der Roland TB-303.'], ['Beat', 'Ein Grundschlag. Bei House und Techno meist ein Kick.'], ['Beatgrid', 'Taktraster, das die Software über den Track legt.'], ['Beatmatching', 'Tempo und Lage zweier Tracks angleichen.'], ['Blend', 'Langer, fließender Übergang, bei dem beide Tracks eine Weile zusammen laufen.'], ['Break', 'Ruhiger Teil ohne Kick, oft vor dem Drop.'], ['Cue-Punkt', 'Gemerkte Startstelle.'], ['Drop', 'Der Moment, in dem Kick und Bass zurückkommen.'], ['EQ', 'Klangregler für Höhen, Mitten und Bass.'], ['Kill', 'Ein EQ-Band ganz herausdrehen.'], ['Layering', 'Einen Loop oder zweiten Track dauerhaft über den laufenden legen.'], ['Key Lock', 'Hält die Tonhöhe fest, während du das Tempo änderst. An CDJs heißt die Taste Master Tempo.'], ['Master', 'Das, was das Publikum hört.'], ['Phrase', 'Musikalischer Block, meist 8 Takte oder 32 Beats.'], ['Pitch / Tempo', 'Geschwindigkeit des Decks in Prozent.'], ['Quantize', 'Lässt Cues und Loops auf dem Beat einrasten.'], ['Rumble', 'Tiefes Grollen zwischen den Kicks, typisch für Techno.'], ['Sync', 'Das Pult gleicht Tempo und Beats selbst an.'], ['Trainwreck', 'Ein Übergang, bei dem die Beats hörbar durcheinanderlaufen.'], ['Vorhören (PFL)', 'Ein Deck nur im Kopfhörer hören.']];
