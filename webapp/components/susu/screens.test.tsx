import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ActivityScreen, GroupsScreen } from '@/components/susu/screens';
import { renderWithServices } from '@/test/render';

vi.mock('next/navigation', () => ({ usePathname: () => '/groups' }));

describe('GroupsScreen', () => {
  it('shows the circles from the injected service', async () => {
    renderWithServices(<GroupsScreen />, {
      services: {
        circles: {
          listMyCircles: async () => [
            {
              id: 'c1',
              name: 'Test Circle',
              memberCount: 4,
              potLabel: '40 XLM',
              amountLabel: '10 XLM',
              nextPayoutLabel: '1 day, 2 hrs',
              isYourTurn: false,
              color: 'gold',
            },
          ],
          getCircle: async () => null,
        },
      },
    });

    expect(await screen.findByRole('heading', { name: 'Test Circle' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Test Circle/ })).toHaveAttribute('href', '/groups/c1');
  });

  it('shows an error message when circles fail to load', async () => {
    renderWithServices(<GroupsScreen />, {
      services: {
        circles: {
          listMyCircles: async () => {
            throw new Error('offline');
          },
          getCircle: async () => null,
        },
      },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load your circles.");
  });
});

describe('ActivityScreen', () => {
  it('lists the sample activity feed', async () => {
    renderWithServices(<ActivityScreen />);

    expect(await screen.findByText('Payout released to Kofi')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Verify on-chain/ })).toHaveLength(4);
  });
});
