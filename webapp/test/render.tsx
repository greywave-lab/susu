import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { ServicesProvider } from '@/components/providers/services-provider';
import { WalletProvider } from '@/components/providers/wallet-provider';
import { buildSampleData, overviewFor } from '@/lib/sample-data';
import { createServices, type Services } from '@/services';
import { fakeHttp } from '@/test/fixtures/profile';

/**
 * Sample-data stand-ins for the wallet services, which have no mock in the
 * app, so screens built on the sample circles still find the sample wallet's
 * circles and events.
 */
function sampleWalletServices(): Pick<Services, 'members' | 'activity'> {
  const data = buildSampleData();
  const newest = <T extends { ledger: number; eventIndex: number }>(events: T[]) =>
    [...events].sort((a, b) => b.ledger - a.ledger || b.eventIndex - a.eventIndex);
  return {
    members: { getWallet: async (address) => overviewFor(data.groups, address) },
    activity: {
      listCircleActivity: async (circle) =>
        newest(data.events.filter((e) => e.circleAddress === circle)),
      listWalletActivity: async (address) => {
        const circles = new Set(overviewFor(data.groups, address).groupContractIds);
        return newest(data.events.filter((e) => e.circleAddress && circles.has(e.circleAddress)));
      },
    },
  };
}

/** Renders `ui` inside a ServicesProvider and WalletProvider, with mock services unless overridden. */
export function renderWithServices(
  ui: ReactElement,
  { services, ...options }: { services?: Partial<Services> } & RenderOptions = {},
) {
  const value: Services = {
    ...createServices({ dataSource: 'mock', http: fakeHttp() }),
    ...sampleWalletServices(),
    ...services,
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={value}>
      <WalletProvider>{children}</WalletProvider>
    </ServicesProvider>
  );
  return { services: value, ...render(ui, { wrapper, ...options }) };
}
