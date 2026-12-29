import Verzeichnis from '@/components/Verzeichnis';
import { LESSONS } from '@/lib/lektionen';

export default function Layout({ children }) {
  const kapitel = [...new Set(LESSONS.map(l => l.ch))].map(n => ({ n, l: LESSONS.filter(l => l.ch === n).map(({ id, t }) => ({ id, t })) }));
  return <main className="book"><Verzeichnis kapitel={kapitel} />{children}</main>;
}
