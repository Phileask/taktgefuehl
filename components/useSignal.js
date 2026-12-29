'use client';
import { useSyncExternalStore } from 'react';
export const useSignal = s => useSyncExternalStore(f => s.sub(f), s.get, () => s.init);
