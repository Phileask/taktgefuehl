'use client';
import { PLAYLIST, ausPlaylist } from '@/lib/playlist';

export default function Playlist({ own, liest }) {
  const da = new Set(own.map(t => ausPlaylist(t.name))), n = PLAYLIST.filter((_, i) => da.has(i)).length;
  return <details id="playlist" open={(!n && !liest) || undefined}>
    <summary>Deine Playlist „Certified Banger“: {n} von {PLAYLIST.length} Tracks geladen</summary>
    <p>Öffne den Link, lade den Track beim Künstler herunter und hol die Dateien dann über „Eigene Musik laden“ in die App oder zieh sie hierher, gern alle auf einmal. Für die Gratis-Downloads musst du meist dein SoundCloud-Konto verbinden und dem Artist folgen, den Track liken, kommentieren oder reposten. Manche fragen auch nach Instagram, Spotify oder deiner E-Mail-Adresse.</p>
    <ul>{PLAYLIST.map((p, i) => <li key={p.u}><span><b>{p.t}</b> {p.a}</span>{da.has(i) ? <span className="yes">Geladen</span> : liest ? <span>Wird eingelesen</span> : <a href={p.u} target="_blank" rel="noopener noreferrer">{p.gratis ? 'Gratis-Download' : `Bei ${p.u.includes('beatport') ? 'Beatport' : 'Bandcamp'} ansehen`}<span className="vh"> für {p.t}, neuer Tab</span></a>}</li>)}</ul>
  </details>;
}
