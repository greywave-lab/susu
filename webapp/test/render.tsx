import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { ServicesProvider } from '@/components/providers/services-provider';
import { WalletProvider } from '@/components/providers/wallet-provider';
import { createServices, type Services } from '@/services';

/** Renders `ui` inside a ServicesProvider and WalletProvider, with mock services unless overridden. */
export function renderWithServices(
  ui: ReactElement,
  { services, ...options }: { services?: Partial<Services> } & RenderOptions = {},
) {
  const value: Services = { ...createServices({ dataSource: 'mock' }), ...services };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={value}>
      <WalletProvider>{children}</WalletProvider>
    </ServicesProvider>
  );
  return { services: value, ...render(ui, { wrapper, ...options }) };
}
