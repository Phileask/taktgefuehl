# Taktgefühl

DJ-Schule im Browser: virtuelles Pult mit Live-Coach, Lehrbuch mit 22 Lektionen, Weg zum Techno-DJ mit Prüfung, vier Stufen, Gehörtraining.

```
npm install
npm run dev     # http://localhost:3000
npm run build && npm start
```

| Ort | Inhalt |
| --- | --- |
| `app/` | Seiten: `/` Pult, `/weg` Etappen, `/lehrbuch/[id]`, `/training`, `/zuschauen` |
| `components/` | React-Oberfläche |
| `lib/tracks.js` | Synthese der Übungstracks, BPM-Erkennung, Tonarten |
| `lib/engine.js` | Decks, Mixer, Effekte (Web Audio) |
| `lib/desk.js` | Regler, Teller, Wellenformen, Tastatur |
| `lib/coach.js` | Live-Tipps und Bewertung der Übergänge |
| `lib/lektionen.js` | Lehrbuchtexte und Übungsschritte |
| `lib/gruende.js` | Texte der Popups am Regler: was passiert und warum |
| `lib/automix.js` | „Zuschauen“: mischt eigene Songs selbst und erklärt jeden Handgriff |
| `lib/songs.js` | sucht für jede Übung passende eigene Songs aus, sonst Übungstracks |
| `musik/` | Eigene Musik: liest die App in jedem Browser selbst ein, nur auf diesem Rechner, nicht im Git |
| `lib/keylock.js` | Key Lock: hält die Tonhöhe fest, wenn sich das Tempo ändert |
| `lib/tonart.js` | Schätzt die Tonart eigener Musik und sagt, ob sie sicher ist |
| `lib/raster.js` | Findet Kick, Eins und Phrasen in eigener Musik |
| `lib/kiste.js` | Merkt sich eigene Musik (IndexedDB) |
| `lib/ablauf.js` | Führt eine Lektion Schritt für Schritt aus |

## Eigene Musik

Songs sind nicht dabei. Lege deine eigenen Dateien (mp3, m4a, wav, flac …) in einen Ordner `musik/` neben `app/`, dann liest die App sie selbst ein. Du kannst sie auch direkt im Browser laden. „Zuschauen“ braucht mindestens zwei eigene Songs mit durchlaufender Kick. Ohne eigene Musik übst du mit den eingebauten Übungstracks.

Fortschritt liegt im `localStorage` des Browsers. Es gibt keinen Server und keine Datenbank.
