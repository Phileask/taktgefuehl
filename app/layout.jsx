import { Barlow, Barlow_Condensed } from 'next/font/google';
import Kopf from '@/components/Kopf';
import './globals.css';

const text = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--f-text' });
const eng = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--f-eng' });

export const metadata = {
  title: { default: 'Taktgefühl DJ-Schule', template: '%s | Taktgefühl' },
  description: 'Techno auflegen lernen im Browser: virtuelles Pult mit Live-Coach, Lehrbuch mit 22 Lektionen, Techno-Prüfung und Gehörtraining.'
};

export default function Layout({ children }) {
  return <html lang="de" className={`${text.variable} ${eng.variable}`}><body><Kopf />{children}</body></html>;
}
