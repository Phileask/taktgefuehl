/* Die Playlist „Certified Banger“. Die App lädt nichts herunter, sie verlinkt nur die offiziellen Quellen der Künstler.
   k: Wörter, an denen eine geladene Datei erkannt wird. gratis: vom Künstler oder Label als Free Download angeboten (Stand Dezember 2026). */
export const PLAYLIST = [
  { a: 'THISO', t: 'Back The F Up', k: ['thiso'], u: 'https://thiso.bandcamp.com/track/back-the-f-up' },
  { a: 'Strenx', t: 'Battleforged (Niotech Remix)', k: ['battleforged'], gratis: true, u: 'https://hypeddit.com/durlabel/strenxbattleforgedniotechremixdur006' },
  { a: 'Sancer', t: 'Fuck You!', k: ['sancer', 'fuck'], gratis: true, u: 'https://hypeddit.com/durlabel/sancerfuckyoudurva011' },
  { a: 'PALØ', t: 'Parallel', k: ['parallel'], gratis: true, u: 'https://hypeddit.com/influencerecordsie/palparallelinfluencerecords' },
  { a: 'Azulo', t: 'Black Sky', k: ['black sky'], gratis: true, u: 'https://hypeddit.com/azulo/blacksky' },
  { a: 'Paul Clark (UK)', t: 'Raw Power', k: ['raw power'], u: 'https://www.beatport.com/track/raw-power/18912651' },
  { a: 'ONEFIVE', t: 'Overdrive', k: ['overdrive'], gratis: true, u: 'https://hypeddit.com/onefive/onefiveoverdriveha001' },
  { a: 'PSP', t: 'Pictures Of You (Hard Edit)', k: ['pictures of you'], gratis: true, u: 'https://hypeddit.com/pspmusic/picturesofyoupsphardeditfreedl' },
  { a: 'Connor O’keefe', t: 'Lemme Tell U', k: ['lemme tell'], gratis: true, u: 'https://hypeddit.com/keepnraving/connorokeefelemmetellufreedownload' },
  { a: 'DIMENSION 9', t: 'Wasted Mother Txcker', k: ['wasted mother'], u: 'https://unfacedbxl.bandcamp.com/album/unfacedd22-fxck-polizei-ep' },
  { a: 'Sancer', t: 'LSD', k: ['sancer', 'lsd'], u: 'https://taapion.bandcamp.com/album/fresh-blood-tome-3' },
  { a: 'Jayron & Gewoonraves', t: 'Just For Fun', k: ['just for fun'], gratis: true, u: 'https://hypeddit.com/jayrongewoonraves/justforfun' },
  { a: 'Cassa Cristano', t: 'Rush', k: ['cassa', 'rush'], u: 'https://www.beatport.com/release/rush-ep/4541436' },
  { a: 'Cluster Bomb', t: 'Insanity VIP', k: ['insanity'], gratis: true, u: 'https://hypeddit.com/ushtechno/clusterbombinsanityvip' },
  { a: 'Nik Sitz, Luke Noize', t: 'FCK YOU', k: ['fck you'], gratis: true, u: 'https://droploud.com/track/d5061b65-d8dc-4717-9e62-e46c8b4decfe' },
  { a: 'Rekkt', t: 'Oldschool', k: ['oldschool'], gratis: true, u: 'https://hypeddit.com/rekkt/oldschool-download' },
  { a: 'BØDRU', t: 'Scream & Shout (Edit)', k: ['scream', 'shout'], gratis: true, u: 'https://hypeddit.com/bodru/screamshoutbodruedit' },
  { a: 'NEØKHIN, Edyom', t: 'BASS GO', k: ['bass go'], gratis: true, u: 'https://hypeddit.com/nekhinedyom/nekhinedyombassgo' }
];
const norm = s => ` ${s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ')} `;
export const ausPlaylist = name => { const n = norm(name); return PLAYLIST.findIndex(p => p.k.every(k => n.includes(` ${k} `))); };
export const MUSIK = /\.(mp3|wav|flac|m4a|aac|ogg|aiff?)$/i; // Dateien, die der Musikordner kennt
// Tracks aus der Playlist bekommen ihren sauberen Namen statt des Dateinamens
export const titel = datei => { const n = datei.replace(/\.[^.]+$/, ''), p = PLAYLIST[ausPlaylist(n)]; return p ? `${p.a} – ${p.t}` : n; };
