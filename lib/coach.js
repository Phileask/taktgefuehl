import { TRACKS, keyFit, isTechno } from './tracks';
import { E, A, B, clamp, wrap } from './engine';
import { LV, level, store, sCoach, sPops, sSaved } from './speicher';
import { $, cls, glide, clip, koppel } from './desk';
import { AB, de, sg } from './format';
import { hol } from './kiste';
import { G, hoch, lage, tausch, tempo } from './gruende';

/* Live-Coach: schaut auf den Zustand des Pults und nennt den nächsten sinnvollen Handgriff. */
export const Co = { lead: 0, rec: null, rep: null, swap: null, played: [], clash: 0, nobass: 0, peek: 0, quiet: 0 };
let btns = [], last = '', lastP = '[]', lastW = '', jetztBis = 0, von = 0, lastN = 0;
export const pressCoach = i => btns[i]?.f();
function mark(ids) { const want = new Set(ids || []); document.querySelectorAll('.hl').forEach(e => { if (!want.has(e.id)) e.classList.remove('hl'); }); want.forEach(id => $(id) && cls(id, 'hl', true)); }
// Ansage an die Coach-Komponente. React rendert nur, wenn sich wirklich etwas geändert hat.
export function say(o) {
  btns = o.b || []; mark(o.hl);
  // Popups: „Jetzt“ bei null und einen Moment danach, sonst „Gleich“. ab: schon so viele Beats vorher gilt „Jetzt“
  const now = performance.now(), wer = Object.keys(o.pop || {}).join(); if (wer !== lastW) { lastW = wer; jetztBis = von = 0; } if (o.n == null || o.n <= (o.ab ?? .15)) jetztBis = o.n == null ? 0 : now + 900;
  const jetzt = o.n == null || now < jetztBis, ps = Object.entries(o.pop || {}).filter(e => e[1]).map(([id, [titel, warum]]) => ({ id, titel, warum, jetzt, rest: jetzt ? 0 : Math.max(1, Math.ceil(o.n - .02)) })), kp = JSON.stringify(ps); if (kp !== lastP) { lastP = kp; sPops.set(ps); }
  // Balken im Popup: läuft voll, bis es so weit ist. Springt der Countdown auf die nächste Phrase, fängt er neu an
  if (o.n != null) { if (!von || o.n > lastN + .5) von = o.n; lastN = o.n; const k = jetzt ? 1 : clamp(1 - o.n / Math.max(von, .01), 0, 1); document.querySelectorAll('#console .lauf').forEach(e => { e.style.transform = `scaleX(${k})`; }); }
  const n = o.n == null ? null : Math.max(0, Math.ceil(o.n - .02));
  const v = { meta: o.meta || '', t: o.t || '', w: o.w || '', tone: o.tone || '', n, p: o.p == null ? null : Math.round(clamp(o.p, 0, 1) * 100), b: btns.map(b => ({ t: b.t, pri: !!b.pri, tap: !!b.tap })) };
  const k = JSON.stringify(v); if (k !== last) { last = k; sCoach.set(v); }
}

// Hilfen, die auch die Lektionen benutzen
export const want = d => (d.o.eff / d.track.bpm - 1) * 100;                    // nötige Tempo-Stellung in %
export const barOff = d => { const x = Math.round(d.beat() - d.o.beat()); return ((x % 4) + 6) % 4 - 2; };  // −2…1 Beats neben der Eins
export const phraseOff = d => { const x = d.beat() - d.o.beat(); return x - 32 * Math.round(x / 32); };
export const nudgeText = (d, ms) => `Deck ${AB[d.i]} kommt ${Math.round(Math.abs(ms))} ms zu ${ms > 0 ? 'früh. Halt „◀ Stups“ kurz gedrückt.' : 'spät. Halt „Stups ▶“ kurz gedrückt.'}`;
function planStart(M) { // sinnvollster Startpunkt für das andere Deck, in Beats von M
  const b = M.beat(), o = M.outro; if (b < o - .02) return o; const nx = M.next(32, .3); return M.track.beats - nx >= 32 ? nx : M.next(4, 1);
}
export function suggest(M) {
  let best = null; for (const t of [...E.own, ...TRACKS]) { if (t.id === M.track.id) continue; const g = Math.abs((M.eff / t.bpm - 1) * 100); if (g > 8) continue; const s = g + ({ true: 0, false: 4 }[keyFit(t.cam, M.track.cam)] ?? 2) + (Co.played.includes(t.id) ? 12 : 0) + (isTechno(M.track) && !isTechno(t) ? 9 : 0) + (t.bpm < M.eff - 1 ? 4 : 0) - (t.own ? 6 : 0); /* Techno bleibt Techno, Tempo eher nach oben, eigene Musik zuerst */ if (!best || s < best.s) best = { s, t }; } return best && best.t;
}
export function loadTo(i, id) { const d = E.decks[i]; d.load(E.get(id)); }
// wie loadTo, holt eigene Musik aber erst aus dem Speicher
export async function leg(i, id) { const t = E.own.find(x => x.id === id); if (t && !await hol(t)) return false; loadTo(i, id); return true; }

function tipNow() {
  const M = E.decks[Co.lead], N = M.o, m = AB[M.i], n = AB[N.i], tol = LV[level].tol, T = (t, w, hl, act, x) => ({ t, w, hl: Array.isArray(hl) ? hl : Object.keys(hl), pop: Array.isArray(hl) ? null : hl, act, ...x }) /* hl als Objekt: Regler mit Popup-Text */, W = { tone: 'warn' };
  if (!M.track || !N.track) return T('Tracks werden gebaut …', '', []);
  if (!A.playing && !B.playing) return T(`Drück PLAY an Deck ${m}.`, 'Deck ' + m + ' wird der erste Track, den das Publikum hört. Der Kanalfader im Mixer muss dafür oben sein.', { ['play' + M.i]: ['Erster Song', 'Damit fängt dein Set an. Der Song läuft los, sobald du drückst.'], ...(M.v.vol < .85 && { ['vol' + M.i]: ['Fader hoch', 'Nur wenn er oben ist, kommt der Song beim Publikum an.'] }) }, () => { glide('vol' + M.i, 1, 400); glide('xf', 0, 300); M.play(); });
  if (!A.audible && !B.audible) {
    const P = M.playing ? M : N; if (E.xGain(P.i) < .2) return T(`Zieh den Crossfader Richtung Mitte.`, `Deck ${AB[P.i]} läuft, aber der Crossfader steht ganz auf der anderen Seite.`, { xf: ['Richtung Mitte', 'Er steht ganz auf der Seite vom anderen Deck. Darum hört man gerade nichts.'] }, () => glide('xf', 0), W);
    return T(`Zieh Kanalfader ${AB[P.i]} hoch.`, 'Der Track läuft, aber niemand hört ihn. Der Kanalfader bestimmt, wie laut ein Deck nach draußen geht.', { ['vol' + P.i]: ['Fader hoch', 'Der Song läuft schon, aber draußen ist es noch still.'] }, () => glide('vol' + P.i, 1));
  }
  if (N.waiting) return T(`Deck ${n} steht bereit und startet auf die Eins.`, 'Hör zu, wie das Intro genau mit der neuen Phrase einsetzt.', { ['play' + N.i]: ['Startet von selbst', 'Das Deck wartet auf die Eins. Du musst nichts mehr drücken.'] }, null, { n: (N.t0 - N.now) * M.eff / 60 });
  if (!M.playing && N.audible) return T(`Deck ${n} übernimmt.`, '', []);
  if (clip > 25) { const L = A.v.gain + A.level > B.v.gain + B.level ? A : B; return T(`Zu laut: dreh GAIN ${AB[L.i]} zurück.`, 'Der Master ist im roten Bereich und verzerrt. Lauter wird es dadurch nicht, nur schlechter.', { ['gain' + L.i]: ['Etwas zurück', 'Der Master ist im roten Bereich. Dort verzerrt es, statt lauter zu werden.'] }, () => glide('gain' + L.i, Math.min(0, L.v.gain - .25)), W); }
  if (A.playing && B.playing) {
    const ms = E.err(N), gap = E.tempoGap(N), off = barOff(N), silent = !N.audible;
    if (silent && !N.fresh && Co.lead === M.i) return T(`Stopp Deck ${n}.`, `${N.track.name} hört niemand mehr. Halt das Deck an, dann ist es frei für den nächsten Track.`, { ['play' + N.i]: G.frei }, () => N.halt());
    if (Math.abs(gap) > .25) { const to = want(N); return Math.abs(to) > 8 ? T(`Tempo passt nicht: ${n} ist zu weit weg.`, 'Mehr als 8 % kann der Tempo-Fader nicht ausgleichen. Fader runter und einen anderen Track laden.', { ['vol' + N.i]: ['Wieder runter', 'Die Tempi liegen zu weit auseinander. Dieser Song passt gerade nicht.'] }, () => { glide('vol' + N.i, 0); }, W) : T(`Deck ${n} läuft ${gap > 0 ? 'zu schnell' : 'zu langsam'}. Tempo-Fader ${n} auf ${sg(to, 2)} %.`, 'Solange die Tempi verschieden sind, laufen die Beats immer wieder auseinander, egal wie oft du schubst.', tempo(N), () => glide('tempo' + N.i, to), W); }
    if (Math.abs(ms) > tol) return T(nudgeText(N, ms), silent ? 'Bring die Beats übereinander, bevor jemand das Deck hört.' : 'Man hört jetzt zwei Kickdrums kurz nacheinander, wie ein galoppierendes Pferd.', lage(N, tol), () => N.autoNudge(ms), silent ? {} : W);
    if (silent && off) return T(`Die Eins liegt daneben: ${Math.abs(off)} ${Math.abs(off) === 1 ? 'Beat' : 'Beats'}.`, `Die Beats passen, aber Takt 1 von ${n} liegt nicht auf Takt 1 von ${m}. Stopp mit CUE und starte ${n} noch mal genau auf der Eins.`, { ['cue' + N.i]: ['Zurück und neu starten', 'Die Beats passen, aber die Takte sind verschoben. Dann klatscht es an der falschen Stelle.'], beats0: 0, beats1: 0 }, () => N.jump(-off), W);
    if (silent) {
      if (N.v.low > -.6) return T(`Dreh LOW an Kanal ${n} ganz nach links.`, 'So kommt der neue Track erst mal ohne Bass dazu. Zwei Bässe gleichzeitig klingen matschig.', { ['low' + N.i]: G.zu }, () => glide('low' + N.i, -1));
      if (E.xGain(N.i) < .2) return T('Stell den Crossfader in die Mitte.', `Sonst bleibt Deck ${n} stumm.`, { xf: ['In die Mitte', 'Nur dort sind beide Decks zu hören.'] }, () => glide('xf', 0));
      return T(`Beats passen. Zieh Kanalfader ${n} langsam hoch.`, 'Lass dir etwa 4 Takte Zeit. Das Publikum soll merken, dass etwas dazukommt, aber nicht wann.', hoch(N.i), () => glide('vol' + N.i, 1, 5000));
    }
    const b = M.beat(), before = Co.swap != null && b < Co.swap - .3;
    if (Co.clash > 1.4) { const X = before ? N : M; return T(`Zwei Bässe gleichzeitig: LOW ${AB[X.i]} raus.`, 'Tiefe Frequenzen brauchen Platz. Immer nur ein Deck darf den Bass haben.', { ['low' + X.i]: ['Sofort raus', 'Gerade laufen zwei Bässe. Das dröhnt, und keiner der beiden hat Druck.'] }, () => glide('low' + X.i, -1, 350), W); }
    if (Co.nobass > 5) return T(`Kein Bass da: dreh LOW ${n} auf die Mitte.`, 'Ohne Bass fällt die Energie weg. Als kurzer Effekt ist das gut, länger als 4 Takte wirkt es leer.', { ['low' + N.i]: ['Bass rein', 'Gerade hat kein Deck Bass. Der Tanzfläche fehlt der Druck.'] }, () => glide('low' + N.i, 0, 350), W);
    if (M.bass && !N.bass) {
      if (N.v.vol < .8 && before) return T(`Kanalfader ${n} weiter hoch.`, 'Mitten und Höhen von beiden Tracks dürfen sich ruhig mischen.', hoch(N.i), () => glide('vol' + N.i, 1, 3000), { n: Co.swap - b, ab: 1e9 });
      return T(before ? `Gleich Basswechsel: LOW ${m} raus, LOW ${n} rein.` : `Basswechsel: LOW ${m} raus, LOW ${n} rein.`, koppel.low ? `LOW ist verbunden: Dreh nur LOW ${m} runter, genau auf der Eins der neuen Phrase. LOW ${n} geht von selbst hoch.` : 'Beide Regler in einer Bewegung, genau auf der Eins der neuen Phrase. Mit der Maus hilft die Verbinden-Taste zwischen den LOW-Reglern.', tausch(M.i), () => { const go = () => { glide('low' + M.i, -1, 300); glide('low' + N.i, 0, 300); }; before ? setTimeout(go, (M.timeOf(Co.swap) - E.ctx.currentTime) * 1000 - 150) : go(); }, { n: Math.max(0, Co.swap - b) });
    }
    return T(`Zieh Kanalfader ${m} langsam runter.`, `Der Bass liegt bei ${n}, also trägt ${n} jetzt den Raum. Nimm ${m} über 4 bis 8 Takte raus.`, { ['vol' + M.i]: G.runter }, () => glide('vol' + M.i, 0, 5000), M.left < 24 ? { n: M.left, ab: 1e9 } : {});
  }
  // nur M läuft: Übergang vorbereiten
  if (M.v.low < -.3) return T(`LOW ${m} wieder auf die Mitte.`, 'Dem laufenden Track fehlt noch der Bass.', { ['low' + M.i]: ['Zurück auf die Mitte', 'Dieser Song läuft allein. Ohne seinen Bass klingt es dünn.'] }, () => glide('low' + M.i, 0));
  if (Math.abs(M.v.filt) > .15) return T(`FILTER ${m} wieder auf die Mitte.`, 'Doppelklick auf einen Regler stellt ihn zurück.', { ['filt' + M.i]: ['Zurück auf die Mitte', 'Der Filter schneidet noch einen Teil vom Song weg.'] }, () => glide('filt' + M.i, 0));
  const need = want(N), s = suggest(M);
  if ((!N.fresh || Math.abs(need) > 8) && s) return T(`Leg den nächsten Track auf Deck ${n}: „${s.name}“.`, `${N.fresh ? `${N.track.name} liegt mehr als 8 % neben dem Tempo.` : `${N.track.name} lief gerade.`} ${s.name} hat ${de(s.bpm, s.own ? 1 : 0)} BPM${s.cam ? ` in ${s.key}` : ''}${keyFit(s.cam, M.track.cam) ? ' und passt auch harmonisch' : ''}.`, { ['ld' + s.id + N.i]: 0, ['name' + N.i]: ['Nächsten Song laden', 'Unten in der Plattenkiste. Je früher er liegt, desto mehr Zeit hast du zum Vorbereiten.'] }, () => leg(N.i, s.id));
  if (M.left < 14) return T(`Deck ${m} ist gleich zu Ende! Starte ${n} jetzt.`, 'Lieber ein harter Wechsel als Stille. Nächstes Mal früher vorbereiten.', { ['play' + N.i]: ['Jetzt starten', 'Der alte Song ist gleich zu Ende. Stille ist schlimmer als ein harter Wechsel.'], ['vol' + N.i]: ['Fader hoch', 'Sonst läuft der neue Song, aber keiner hört ihn.'] }, () => { N.sync(); glide('vol' + N.i, 1, 200); glide('low' + N.i, 0, 100); N.play(M.timeOf(M.next(4, .3))); }, { ...W, n: M.left, ab: 1e9 });
  if (Math.abs(need - N.v.tempo) > .15) return level === 0 && !document.body.classList.contains('noSync') ? T(`Drück SYNC an Deck ${n}.`, `${m} läuft mit ${de(M.eff)} BPM, ${n} mit ${de(N.eff)}. SYNC stellt das Tempo gleich. Von Hand wäre das ${sg(need, 2)} %.`, { ['sync' + N.i]: G.tempo }, () => N.sync()) : T(`Stell das Tempo von ${n} auf ${de(M.eff)} BPM.`, `Das sind ${sg(need, 2)} % am Tempo-Fader.`, { ['tempo' + N.i]: G.tempo }, () => glide('tempo' + N.i, need));
  if (N.v.vol > .05) return T(`Kanalfader ${n} ganz nach unten.`, 'Dann kannst du den neuen Track in Ruhe starten, ohne dass ihn jemand hört.', { ['vol' + N.i]: ['Ganz runter', 'So kannst du den neuen Song heimlich starten und in Ruhe anpassen.'] }, () => glide('vol' + N.i, 0));
  if (Math.abs(E.xf) > .12) return T('Crossfader in die Mitte.', 'Beim langen Mixen arbeitest du mit den Kanalfadern. Der Crossfader bleibt dann in der Mitte.', { xf: ['In die Mitte', 'Dann regelst du beide Songs nur mit den Kanalfadern.'] }, () => glide('xf', 0));
  if (N.v.low > -.6) return T(`Dreh LOW an Kanal ${n} ganz nach links.`, 'Bereite den Basswechsel jetzt schon vor. Dann musst du später nur noch tauschen.', { ['low' + N.i]: G.zu }, () => glide('low' + N.i, -1));
  const nb = N.beat(); if (Math.abs(nb - 32 * Math.round(nb / 32)) > .1) return T(`Stell Deck ${n} an den Anfang.`, 'Mit Hot Cue „Start“ stehst du genau auf dem ersten Beat.', { [`hc${N.i}0`]: ['An den Anfang', 'Der Song steht dann genau auf seinem ersten Beat, bereit für die Eins.'] }, () => N.hotCue(0));
  const st = planStart(M), k = st - M.beat();
  if (k > 32) return T(`${n} ist bereit. Noch ${Math.round(k / 4)} Takte bis zum Outro von ${m}.`, `Genieß den Track, zähl mit. Oder spring mit „Vor Outro“ direkt an die spannende Stelle.`, { [`hc${M.i}3`]: ['Vorspulen, wenn du magst', 'Bringt dich kurz vor den Schluss. Dort beginnt der Übergang.'] }, () => M.jump(Math.floor((k - 16) / 16) * 16), { bt: 'Vorspulen' });
  return T(`PLAY an Deck ${n}, genau auf die Eins.`, `Drück, wenn der Zähler auf null springt. Dann beginnt das Intro von ${n} zusammen mit ${st === M.outro ? 'dem Outro' : 'einer neuen Phrase'} von ${m}.`, { ['play' + N.i]: G.start }, () => N.play(M.timeOf(st)), { n: k });
}

// Übergänge mitschreiben und bewerten
export function record(dt) {
  const M = E.decks[Co.lead], N = M.o, both = A.audible && B.audible;
  Co.clash = both && A.bass && B.bass ? Co.clash + dt : Math.max(0, Co.clash - dt * 3); Co.nobass = (both && !A.bass && !B.bass) ? Co.nobass + dt : 0;
  if (both) {
    if (!Co.rec) { Co.rec = { t: 0, sum: 0, clash: 0, nob: 0, clip: 0, worst: 0, from: M.track.name, to: N.track.name, fk: M.track.cam, tk: N.track.cam, tek: isTechno(M.track) && isTechno(N.track), lang: M.eff < 142 }; const b = M.beat(), p32 = Math.ceil((b + 8) / 32) * 32; Co.swap = p32 - b <= 40 && M.track.beats - p32 > 12 ? p32 : Math.ceil((b + 4) / 16) * 16; }
    const r = Co.rec, ms = Math.abs(E.err(N)), bt = dt * M.eff / 60; r.t += bt; r.sum += Math.min(200, ms) * bt; r.worst = Math.max(r.worst, ms); if (A.bass && B.bass) r.clash += bt; if (!A.bass && !B.bass) r.nob += bt; if (clip > 20) r.clip += bt; r.ph = phraseOff(N); r.bar = barOff(N); r.solo = 0; r.vs = Math.max(r.vs || 0, Math.abs(M.pitch - N.pitch));
  } else if (N.audible && !M.audible) {
    const r = Co.rec || (Co.rec = { t: 0, sum: 0, clash: 0, nob: 0, clip: 0, worst: 0, from: M.track.name, to: N.track.name, fk: M.track.cam, tk: N.track.cam, ph: M.playing ? phraseOff(N) : null, bar: M.playing ? barOff(N) : null }); r.solo = (r.solo || 0) + dt;
    if (r.solo > 1.2) { Co.rec = null; Co.swap = null; Co.lead = N.i; M.fresh = false; Co.played = [...new Set([N.track.id, M.track.id, ...Co.played])].slice(0, 6); if (r.ph != null || r.t > 2) E.emit('mix', judge(r)); }
  } else if (Co.rec) { Co.rec.solo = (Co.rec.solo || 0) + dt; if (Co.rec.solo > 2) { Co.rec = null; Co.swap = null; } }
  if (!M.playing && N.playing && !N.audible && !Co.rec && !M.preview) Co.lead = N.i;
}
function judge(r) {
  const notes = [], cut = r.t < 6; let s = 0; const avg = r.t ? r.sum / r.t : 0;
  if (cut) { const f = Math.abs(r.ph - Math.round(r.ph)) * 480; const p = 40 * clamp(1 - (f - 25) / 120, 0, 1); s += p; notes.push(p > 34 ? 'Harter Schnitt, sauber auf dem Beat.' : 'Harter Schnitt, aber neben dem Beat. Zähl laut mit und drück genau auf die Eins.'); }
  else { const p = 40 * clamp(1 - (avg - 12) / 65, 0, 1); s += p; notes.push(p > 34 ? `Beats lagen sehr gut übereinander (im Schnitt ${Math.round(avg)} ms Versatz).` : p > 18 ? `Beats leicht verschoben (im Schnitt ${Math.round(avg)} ms). Stups früher nach, am besten bevor der Fader hochgeht.` : `Beats liefen auseinander (im Schnitt ${Math.round(avg)} ms). Gleich erst das Tempo an, dann die Lage.`); }
  const q = Math.abs(r.ph ?? 99); if (q < 1) { s += 22; notes.push('Start genau auf der Phrase.'); } else if (r.bar === 0) { s += 12; notes.push(`Start auf der Eins, aber ${Math.round(q / 4)} Takte neben der Phrase. Warte auf den nächsten 8-Takt-Block.`); } else notes.push('Der Start lag nicht auf der Eins. Dadurch wirken Klatscher und Melodien verschoben.');
  if (r.clash <= 4) { s += 23; if (!cut) notes.push('Bass sauber getauscht.'); } else { s += 23 * clamp(1 - (r.clash - 4) / 20, 0, 1); notes.push(`${Math.round(r.clash)} Beats lang liefen beide Bässe. Dreh beim neuen Track LOW raus, bevor du ihn hochziehst.`); }
  if (r.nob > 16) { s -= 6; notes.push(`${Math.round(r.nob)} Beats ganz ohne Bass: der Wechsel darf schneller gehen.`); }
  if (r.clip < 2) s += 15; else notes.push('Der Master war im roten Bereich. Nimm GAIN oder Kanalfader etwas zurück.');
  if (r.fk && r.tk && !keyFit(r.fk, r.tk)) notes.push(`Die Tonarten ${r.fk} und ${r.tk} reiben sich. Das ist kein Abzug, aber hör mal hin.`);
  else if (r.fk && r.tk && !cut && r.vs > 2) notes.push(`Die Tonarten passen, aber das Tempo hat die Tonhöhe verschoben (${Math.round(r.vs)} %). Schalte KEY LOCK an beiden Decks ein, dann klingt es sauber.`);
  const len = Math.round(r.t / 4); if (r.tek && r.lang && !cut && len < 8) notes.push(`Nur ${len} Takte gemischt. Bei ruhigerem Techno darf ein Blend 16 Takte und länger dauern.`);
  s = Math.round(clamp(s, 0, 100)); return { ms: Math.round(avg), ph: q < 1, cl: Math.round(r.clash), cut, tek: !!r.tek, s, notes, from: r.from, to: r.to, len: Math.round(r.t / 4), at: Date.now(), lv: level };
}
const grade = s => s >= 90 ? 'Clubreif' : s >= 75 ? 'Richtig gut' : s >= 55 ? 'Solide Basis' : s >= 35 ? 'Da geht mehr' : 'Noch mal in Ruhe';
export function onMix(r) { const h = store.get('mixes', []); h.push(r); store.set('mixes', h.slice(-60)); Co.rep = r; Co.repT = performance.now(); sSaved.bump(); }

export function coachFree(metaText) {
  const now = performance.now();
  if (Co.rep && now - Co.repT < 22000) {
    const r = Co.rep; return say({ meta: metaText || `Dein Übergang: ${r.from} → ${r.to}, ${r.len} Takte`, t: `${r.s} von 100. ${grade(r.s)}!`, w: r.notes.join(' '), tone: r.s >= 55 ? 'good' : 'warn', b: [{ t: 'Weiter mixen', pri: 1, f: () => { Co.rep = null; } }] });
  }
  const x = tipNow(), peek = now < Co.peek, act = { t: x.bt || 'Zeig’s mir', pri: 1, f: () => { E.ctx.resume(); x.act?.(); } }, meta = metaText || `Freies Mixen, Stufe ${LV[level].n}`, tip = { t: 'Tipp', f: () => { Co.peek = performance.now() + 6000; } };
  if (level === 0 || (peek && level < 3)) return say({ meta, ...x, b: x.act ? [act] : [] });
  if (level === 1) return say({ meta, ...x, hl: [], pop: null, b: [{ t: 'Regler zeigen', f: () => { Co.peek = now + 5000; } }] });
  if (peek) return say({ meta, ...x, hl: [], pop: null, n: null, b: [] });
  if (level === 2 && x.tone === 'warn') return say({ meta, t: x.t.replace(/ \d+ ms/, ''), w: x.w, tone: 'warn', b: [tip] });
  say({ meta, t: Co.rec ? 'Übergang läuft. Hör genau hin.' : A.playing || B.playing ? 'Dein Set. Ich höre zu.' : 'Bereit, wenn du es bist.', w: LV[level].d, b: [tip] });
}
