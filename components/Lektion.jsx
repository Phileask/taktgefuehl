import Link from 'next/link';
import { LESSONS } from '@/lib/lektionen';
import Geschafft from './Geschafft';

// Wird auf dem Server gerendert. Der Lesetext ist eigener, fester Inhalt aus lib/lektionen.js.
export default function Lektion({ l }) {
  const nx = LESSONS[LESSONS.indexOf(l) + 1];
  return <article id="page">
    <h1>{l.t}</h1><p className="goal">{l.goal}</p>
    <div dangerouslySetInnerHTML={{ __html: l.read }} />
    <h2>Am Pult</h2>
    {l.exam ? <p>{l.steps[0].t} {l.steps[0].w}</p> : <ol>{l.steps.map(s => <li key={s.t}>{s.t}</li>)}</ol>}
    <p>Du übst mit deinen eigenen Songs, sobald welche in der Plattenkiste liegen, und bei jedem Durchlauf mit anderen. Passt keiner zur Übung, nimmt die App ihre Übungstracks.</p>
    <Geschafft id={l.id} />
    <div className="act"><Link className="btn pri" href={`/?lektion=${l.id}`}>Am Pult üben</Link>{nx && <Link className="btn" href={`/lehrbuch/${nx.id}`}>Weiter: {nx.t}</Link>}</div>
  </article>;
}
