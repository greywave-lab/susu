import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { ServicesProvider } from '@/components/providers/services-provider';
import { SessionProvider } from '@/components/providers/session-provider';
import { WalletProvider } from '@/components/providers/wallet-provider';
import type { Services } from '@/services';
import { fakeServices } from '@/test/fixtures/circles';
import { fakeAuthService, fakeSigner } from '@/test/fixtures/session';

/**
 * Renders `ui` inside the app's providers, with sample-data fakes unless
 * overridden, and a signed-out session (fake backend and wallet signer).
 */
export function renderWithServices(
  ui: ReactElement,
  { services, ...options }: { services?: Partial<Services> } & RenderOptions = {},
) {
  const value: Services = fakeServices(services);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={value}>
      <WalletProvider>
        <SessionProvider auth={fakeAuthService()} signer={fakeSigner()}>
          {children}
        </SessionProvider>
      </WalletProvider>
    </ServicesProvider>
  );
  return { services: value, ...render(ui, { wrapper, ...options }) };
}
