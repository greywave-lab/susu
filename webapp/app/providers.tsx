'use client';

import type { ReactNode } from 'react';
import { ServicesProvider } from '@/components/providers/services-provider';

/** Client-side providers for the whole app. */
export function Providers({ children }: { children: ReactNode }) {
  return <ServicesProvider>{children}</ServicesProvider>;
}
