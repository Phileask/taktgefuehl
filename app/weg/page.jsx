import Weg from '@/components/Weg';
import { LESSONS } from '@/lib/lektionen';
export const metadata = { title: 'Dein Weg' };
export default function Page() { return <Weg lektionen={LESSONS.map(({ id, t, ch }) => ({ id, t, ch }))} />; }
