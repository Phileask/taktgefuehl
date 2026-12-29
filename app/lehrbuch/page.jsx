import Lektion from '@/components/Lektion';
import { LESSONS } from '@/lib/lektionen';
export const metadata = { title: 'Lehrbuch' };
export default function Page() { return <Lektion l={LESSONS[0]} />; }
