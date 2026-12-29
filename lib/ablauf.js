import { E, A, B } from './engine';
import { LV, level, store, toast, nav, sSaved } from './speicher';
import { AB, wait } from './format';
import { applyLevel, setSplit, mounted } from './desk';
import { Co, say, coachFree } from './coach';
import { LESSONS } from './lektionen';
import { S, leer } from './songs';
import { bereit } from './kiste';

/* Lektion am Pult ausführen */
export const Le = { cur: null, i: 0, m: {}, held: 0, flash: 0, nr: 0, laedt: null, wartet: -1 };
const schloss = () => store.get('lock', []).concat([false, false]).slice(0, 2).forEach((on, i) => E.decks[i].setLock(!!on)); // KEY LOCK, wie man ihn selbst gestellt hat
export async function startLesson(id) {
  const L = typeof id === 'string' ? LESSONS.find(x => x.id === id) : id; if (!L) return;
  stopLesson(true); const nr = ++Le.nr; if (!mounted) nav('/'); while (!mounted || !A?.track) await wait(30);
  await Le.laedt; if (nr !== Le.nr) return; let fertig; Le.laedt = new Promise(ja => { fertig = ja; }); Le.wartet = nr;
  try {
  E.ctx.resume();
  say({ meta: `${L.drill ? 'Training' : 'Lektion'}: ${L.t}`, t: 'Songs werden aufgelegt …', b: [{ t: 'Beenden', f: () => stopLesson() }] }); await Promise.race([bereit, wait(3000)]); await wait(40);
  E.decks.forEach(d => d.reset()); E.setXf(0); setSplit(false); Co.rec = Co.rep = null; Co.lead = 0; schloss(); leer();
  await L.setup(); if (nr !== Le.nr) { E.decks.forEach(d => d.halt()); return; }
  Le.cur = L; Le.i = -1; Le.done = false; nextStep(); applyLevel(); scrollTo(0, 0);
  } finally { Le.laedt = null; fertig(); }
}
export function stopLesson(q) { Le.nr++; if (!Le.cur) return; Le.cur = null; applyLevel(); schloss(); if (!q) { E.decks.forEach(d => d.halt()); Co.lead = 0; } }
function nextStep() {
  const L = Le.cur, s = L.steps[Le.i], lv = Le.m.lv ?? level; if (s?.after) s.after(Le.m); Le.i++; Le.m = {}; Le.held = 0; Le.flash = 0; Le.tapMsg = ''; const n = L.steps[Le.i];
  if (!n) { Le.done = true; if (L.id) { const d = store.get('done', {}); d[L.id] = Math.max(d[L.id] ?? 0, lv + 1); store.set('done', d); sSaved.bump(); } L.end?.(); return; }
  n.init?.(Le.m);
}
export function onTap() {
  const s = Le.cur?.steps[Le.i]; if (!s?.tap || Le.flash) return;
  const lat = E.ctx.outputLatency || E.ctx.baseLatency || 0, b = A.beat(E.ctx.currentTime - lat), k = s.tap === 'bar' ? 4 : s.tap === 'phrase' ? 32 : 1, off = (b - k * Math.round(b / k)) * 60000 / A.eff; Le.tapMsg = s.onTap(Le.m, off);
}
export function onHot(d) { const s = Le.cur?.steps[Le.i]; if (!s?.jump || d !== A) return; const L = Le.last ?? 0, e = Math.abs(L - 32 * Math.round(L / 32)); if (s.any || e < .8) Le.m.j = 1; else toast(`Das war ${Math.round(e)} Beats neben der Phrase. Warte, bis der Zähler auf null springt.`); }
export function onExamMix(r) { if (Le.cur?.exam) {
    const s = Le.cur.steps[Le.i], m = Le.m; if (!s) return; if (level < (s.lv || 0)) return toast(`Zählt nicht: Die Prüfung gibt es ab Stufe ${LV[s.lv].n}.`);
    if (s.tek && !r.tek) return toast('Zählt nicht: In der Prüfung mischst du Techno auf Techno.'); if (s.len && r.len < s.len) return toast(`Zählt nicht: ${r.len} Takte gemischt, gefordert sind ${s.len}.`);
    if (r.s >= s.min) { m.good++; m.lv = Math.min(m.lv ?? 3, level); }
  }
}

export function tickLesson(dt) {
  const L = Le.cur, s = L.steps[Le.i], quit = { t: 'Beenden', f: () => stopLesson() }, meta = `${L.drill ? 'Training' : 'Lektion'}: ${L.t}`;
  if (L.keep) for (const d of E.decks) { const h = S.halt?.[d.i], k = !S.halt ? L.keep : h.t === d.track ? [h.a, h.a + 64] : null; if (k && d.playing && !d.scr && !d.loop && d.beat() >= k[1] - .02 && d.beat() < k[1] + 40) d.jump(k[0] - k[1]); }
  if (Le.done) {
    const nx = LESSONS[LESSONS.indexOf(L) + 1];
    return say({ meta, t: L.msg?.() || 'Geschafft! Lektion abgeschlossen.', w: L.drill ? '' : level < 3 ? `Wiederhol sie auf Stufe ${LV[level + 1].n}, dann sitzt sie wirklich.` : 'Auf höchster Stufe bestanden. Respekt.', tone: 'good', b: [!L.drill && nx && { t: 'Nächste Lektion', pri: 1, f: () => { stopLesson(); nav('/lehrbuch/' + nx.id); } }, { t: 'Noch mal', f: () => startLesson(L.drill ? L : L.id) }, { t: 'Frei weitermixen', f: () => { Co.lead = B.audible && !A.audible ? 1 : 0; stopLesson(true); } }].filter(Boolean) });
  }
  const m = Le.m;
  if (s.exam) { if (s.ok(m)) return nextStep(); const p = `${L.t}: ${m.good} von ${s.need} Übergängen geschafft`; coachFree(p); return; }
  if (Le.flash) { if (performance.now() > Le.flash) nextStep(); return; }
  const ok = s.ok(m); Le.held = ok ? Le.held + dt : 0; Le.last = A.beat();
  if (ok && Le.held >= (s.hold || 0)) { Le.flash = performance.now() + 850; return say({ meta, t: ['Genau so!', 'Sitzt.', 'Sauber!', 'Stark.'][Le.i % 4], w: '', tone: 'good', p: (Le.i + 1) / L.steps.length, b: [quit] }); }
  const dry = !L.keep && A.track && !B.audible && (A.left < 1 || (!A.playing && A.left < 8));
  if (dry) return say({ meta, t: 'Deck A ist zu Ende gelaufen.', w: 'Kein Problem, das passiert jedem. Wir legen noch mal neu auf.', tone: 'warn', b: [{ t: 'Lektion neu starten', pri: 1, f: () => startLesson(L.drill ? L : L.id) }, quit] });
  const j = { ...s, ...s.sag?.() }, live = level < 3 && !(L.cls || []).includes('noPhase') ? s.live?.() : '', w = typeof j.w === 'function' ? j.w(level) : j.w;
  say({
    meta: `${meta}, Schritt ${Le.i + 1} von ${L.steps.length}`, t: j.t, w: [Le.tapMsg || live, w].filter(Boolean).join(Le.tapMsg || !/[.!?…]$/.test(live || '.') ? '. ' : ' '), hl: level < 2 ? j.hl : [], pop: level < (L.drill ? 1 : 2) ? typeof j.pop === 'function' ? j.pop(m) : j.pop : null, n: s.n ? s.n(m) : null, ab: s.ab,
    p: s.p ? s.p(m) : s.hold > 1 && Le.held ? Le.held / s.hold : (Le.i) / L.steps.length,
    b: [s.tap && { t: 'Tippen (T)', pri: 1, tap: true, f() { } }, s.do && { t: 'Zeig’s mir', pri: !s.tap, f: () => { E.ctx.resume(); s.do(m); } }, { t: 'Überspringen', f: nextStep }, quit].filter(Boolean)
  });
}
