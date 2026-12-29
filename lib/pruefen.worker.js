/* Prüft Songs in einem eigenen Thread, damit Musik und Bedienung nicht stocken */
import { pruefe } from './tracks';
import { tonart } from './tonart';
self.onmessage = ({ data: { nr, l, r, sr, wunsch, ton } }) => {
  try { self.postMessage({ nr, ok: { ...pruefe(l, sr, wunsch), ton: ton ? tonart({ sampleRate: sr, numberOfChannels: r ? 2 : 1, getChannelData: k => k ? r : l }) : null } }); } catch (e) { self.postMessage({ nr, fehler: String(e) }); }
};
