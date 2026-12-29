import { notFound } from 'next/navigation';
import Lektion from '@/components/Lektion';
import { LESSONS } from '@/lib/lektionen';

export const dynamicParams = false;
export const generateStaticParams = () => LESSONS.map(({ id }) => ({ id }));
export async function generateMetadata({ params }) { const { id } = await params, l = LESSONS.find(x => x.id === id); return l ? { title: l.t, description: l.goal } : {}; }
export default async function Page({ params }) { const { id } = await params, l = LESSONS.find(x => x.id === id); if (!l) notFound(); return <Lektion l={l} />; }
