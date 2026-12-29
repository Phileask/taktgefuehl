'use client';
import { useEffect, useState } from 'react';
import { LV, store } from '@/lib/speicher';
export default function Geschafft({ id }) {
  const [n, setN] = useState(0); useEffect(() => setN(store.get('done', {})[id] || 0), [id]);
  return n ? <p className="yes">Geschafft auf Stufe {LV[n - 1].n}.</p> : null;
}
