import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  ActivityScreen,
  CreateGroupScreen,
  GroupDetailScreen,
  GroupsScreen,
  JoinGroupScreen,
  ProfileScreen,
} from '@/components/susu/screens';
import { walletStats } from '@/components/susu/screens/profile';
import { buildSampleData, overviewFor, SAMPLE_CIRCLES, SAMPLE_WALLETS } from '@/lib/sample-data';
import { MockSusuContractService } from '@/services/contracts/mock-susu-contract-service';
import { renderWithServices } from '@/test/render';

vi.mock('next/navigation', () => ({
  usePathname: () => '/groups',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('GroupsScreen', () => {
  it("shows the wallet's circles and open circles, titled by their terms", async () => {
    renderWithServices(<GroupsScreen />);

    expect(await screen.findByRole('heading', { name: '50 XLM · Weekly' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '25 XLM · Every 2 weeks' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /50 XLM · Weekly/ })).toHaveAttribute(
      'href',
      `/groups/${SAMPLE_CIRCLES.active}`,
    );
    expect(screen.getByText('Your turn')).toBeInTheDocument();
  });

  it('shows an error message when circles fail to load', async () => {
    renderWithServices(<GroupsScreen />, {
      services: {
        members: {
          getWallet: async () => {
            throw new Error('offline');
          },
        },
      },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load your circles.");
  });
});

describe('GroupDetailScreen', () => {
  it('computes the cycle, pot and progress from the circle', async () => {
    renderWithServices(<GroupDetailScreen id={SAMPLE_CIRCLES.active} />);

    expect(await screen.findByRole('heading', { name: '50 XLM · Weekly' })).toBeInTheDocument();
    expect(screen.getByText('CYCLE 2 OF 4')).toBeInTheDocument();
    expect(screen.getByText('200 XLM')).toBeInTheDocument();
    expect(screen.getByText('2 / 4')).toBeInTheDocument();
    const members = screen.getByRole('list', { name: 'Members in payout order' });
    expect(within(members).getAllByRole('listitem')).toHaveLength(4);
  });

  it('lets the creator of an invite-only circle invite valid addresses only', async () => {
    const contracts = new MockSusuContractService();
    const user = userEvent.setup();
    renderWithServices(<GroupDetailScreen id={SAMPLE_CIRCLES.inviteOnly} />, {
      services: { contracts },
    });

    const box = await screen.findByRole('textbox', { name: 'Wallet addresses to invite' });
    await user.type(box, 'not-an-address');
    await user.click(screen.getByRole('button', { name: 'Invite' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Not wallet addresses');

    await user.clear(box);
    await user.type(box, SAMPLE_WALLETS.kwame);
    await user.click(screen.getByRole('button', { name: 'Invite' }));
    await user.click(await screen.findByRole('button', { name: /Send invites/ }));

    expect(await screen.findByText('Transaction submitted')).toBeInTheDocument();
    expect(contracts.calls[0]).toEqual({
      method: 'inviteMembers',
      args: [SAMPLE_CIRCLES.inviteOnly, [SAMPLE_WALLETS.kwame]],
    });
  });

  it('shows the open invites with a revoke button for the creator', async () => {
    renderWithServices(<GroupDetailScreen id={SAMPLE_CIRCLES.inviteOnly} />);

    const list = await screen.findByRole('list', { name: 'Open invites' });
    // Esi is invited and already joined, so only Tunde and Zuri are open.
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getAllByRole('button', { name: 'Revoke' })).toHaveLength(2);
  });

  it('says why a circle cannot be found', async () => {
    renderWithServices(<GroupDetailScreen id="CNOPE" />);
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't find that circle.");
  });
});

describe('JoinGroupScreen', () => {
  it('explains the stake and payout position, then joins', async () => {
    const contracts = new MockSusuContractService();
    const user = userEvent.setup();
    renderWithServices(<JoinGroupScreen id={SAMPLE_CIRCLES.open} />, { services: { contracts } });

    expect(await screen.findByText('Joining locks a stake of 25 XLM')).toBeInTheDocument();
    expect(screen.getByText('#4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Confirm & join/ }));
    await user.click(await screen.findByRole('button', { name: /Join circle/ }));

    expect(await screen.findByText('Transaction submitted')).toBeInTheDocument();
    expect(contracts.calls[0]).toEqual({ method: 'joinCircle', args: [SAMPLE_CIRCLES.open] });
  });

  it("doesn't offer joining a circle the wallet already belongs to", async () => {
    renderWithServices(<JoinGroupScreen id={SAMPLE_CIRCLES.active} />);

    expect(await screen.findByText(/no longer accepting members/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Confirm & join/ })).not.toBeInTheDocument();
  });
});

describe('CreateGroupScreen', () => {
  it('rejects a first due date in the past', async () => {
    const user = userEvent.setup();
    renderWithServices(<CreateGroupScreen />);

    await user.type(screen.getByLabelText('First contribution due'), '2020-01-01T10:00');
    await user.click(screen.getByRole('button', { name: /Create circle/ }));

    expect(screen.getByText('The first due date must be in the future.')).toBeInTheDocument();
  });

  it('creates an invite-only circle with the GroupConfig values', async () => {
    const contracts = new MockSusuContractService();
    const user = userEvent.setup();
    renderWithServices(<CreateGroupScreen />, { services: { contracts } });

    const amount = screen.getByRole('textbox', { name: 'Contribution amount' });
    await user.clear(amount);
    await user.type(amount, '12.5');
    await user.click(screen.getByRole('checkbox', { name: /Invite-only/ }));
    await user.click(screen.getByRole('button', { name: /Create circle/ }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /Create circle/ }),
    );

    expect(await screen.findByRole('heading', { name: 'Your circle is live' })).toBeInTheDocument();
    expect(contracts.calls[0].args[0]).toMatchObject({
      contributionAmount: 125000000n,
      cycleDurationSecs: 604800,
      maxMembers: 6,
      inviteOnly: true,
    });
  });
});

describe('ProfileScreen', () => {
  it('shows on-chain stats instead of tiers', async () => {
    renderWithServices(<ProfileScreen />);

    expect(await screen.findByText('CIRCLES JOINED')).toBeInTheDocument();
    expect(screen.getByText('MISSED PAYMENTS')).toBeInTheDocument();
    expect(screen.queryByText(/Gold|Silver|Bronze/)).not.toBeInTheDocument();
  });

  it('derives the stats from the wallet overview', () => {
    const stats = walletStats(overviewFor(buildSampleData().groups, SAMPLE_WALLETS.you));
    expect(stats).toMatchObject({ joined: 3, created: 1, completed: 1, payoutsReceived: 1 });
  });
});

describe('ActivityScreen', () => {
  it("merges the wallet's circles' events", async () => {
    renderWithServices(<ActivityScreen />);

    expect((await screen.findAllByText(/^Payout released to /)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('You contributed').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /Verify on-chain/ }).length).toBeGreaterThan(5);
  });
});
