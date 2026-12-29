import { Fragment } from 'react';
import { GLOSS } from '@/lib/lektionen';
export const metadata = { title: 'Begriffe' };
export default function Page() { return <article id="page"><h1>Begriffe</h1><dl>{GLOSS.map(([a, b]) => <Fragment key={a}><dt>{a}</dt><dd>{b}</dd></Fragment>)}</dl></article>; }
