export const AB = 'AB';
export const de = (x, n = 1) => x.toFixed(n).replace('.', ',').replace('-', '−');
export const sg = (x, n = 1) => (x >= 0 ? '+' : '') + de(x, n);
export const mmss = s => { s = Math.max(0, s); return `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`; };
export const wait = ms => new Promise(r => setTimeout(r, ms));
