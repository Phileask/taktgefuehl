/* Welcher Song wann zuletzt dran war. Der frischeste steht hinten. Gemerkt wird die ganze Kiste, auch über das Neuladen der Seite hinweg:
   Wer nur die letzten paar Songs kennt, landet danach immer wieder bei denselben Lieblingen */
import { store } from './speicher';

const MAX = 500; let liste = null;
const verlauf = () => { if (!liste) { const x = store.get('verlauf', []); liste = Array.isArray(x) ? x.filter(i => typeof i === 'string') : []; } return liste; };
export const zuletztDran = t => verlauf().indexOf(t.id); // -1: noch nie gelaufen, sonst je höher, desto frischer
export const merk = n => { liste = [...verlauf().filter(x => !n.includes(x)), ...n].slice(-MAX); store.set('verlauf', liste); };
/* Abzug für einen Song, der schon dran war: gerade eben voll, danach mit jedem anderen Song weniger. Null ist er erst, wenn n andere Songs liefen.
   n ist die Zahl der Songs, die zur Auswahl stehen. VOLL liegt über dem, was ein Song durch Lernen gewinnen kann. So kommt erst die ganze Kiste dran,
   und Gelerntes entscheidet, wer früher und wer später an der Reihe ist */
const VOLL = 5;
export const abzug = (t, n) => { const i = zuletztDran(t); return i < 0 ? 0 : VOLL * Math.max(0, 1 - (verlauf().length - 1 - i) / Math.max(1, n)); };
