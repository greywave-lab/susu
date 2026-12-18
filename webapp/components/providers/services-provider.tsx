'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { createServices, type Services } from '@/services';

const ServicesContext = createContext<Services | null>(null);

/**
 * Makes the services available to hooks. Pass `services` to inject fakes in
 * tests; otherwise they are built once from the environment.
 */
export function ServicesProvider({
  services,
  children,
}: {
  services?: Services;
  children: ReactNode;
}) {
  const [value] = useState(() => services ?? createServices());
  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('useServices must be used inside <ServicesProvider>');
  return services;
}
