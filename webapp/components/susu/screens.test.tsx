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
import { ContractCallError } from '@/lib/contracts/errors';
import { fakeServices, type FakeSusuContractService } from '@/test/fixtures/circles';
import { renderWithServices } from '@/test/render';

/** A valid contract address with no circle behind it (the testnet XLM asset contract). */
const UNKNOWN_CIRCLE = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';

const mockServices = () => fakeServices();
const fakeContracts = (services: { contracts: unknown }) =>
  services.contracts as FakeSusuContractService;

vi.mock('next/navigation', () => ({
  usePathname: () => '/groups',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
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

describe('Have an invite?', () => {
  it('enables Go only for a circle address or invite link', async () => {
    const user = userEvent.setup();
    renderWithServices(<GroupsScreen />);
    const input = screen.getByRole('textbox', { name: 'Circle address or invite link' });
    const go = input.closest('form')!.querySelector('button[type="submit"]')!;
    expect(go).toBeDisabled();

    await user.type(input, 'hello');
    expect(screen.getByRole('alert')).toHaveTextContent('isn’t a circle address');
    expect(go).toBeDisabled();

    await user.clear(input);
    await user.type(input, `https://susu-cycle.vercel.app/groups/${SAMPLE_CIRCLES.open}/join`);
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(go).toBeEnabled();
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
    const user = userEvent.setup();
    const { services } = renderWithServices(<GroupDetailScreen id={SAMPLE_CIRCLES.inviteOnly} />);

    const box = await screen.findByRole('textbox', { name: 'Wallet addresses to invite' });
    await user.type(box, 'not-an-address');
    await user.click(screen.getByRole('button', { name: 'Invite' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Not wallet addresses');

    await user.clear(box);
    await user.type(box, SAMPLE_WALLETS.kwame);
    await user.click(screen.getByRole('button', { name: 'Invite' }));
    await user.click(await screen.findByRole('button', { name: /Send invites/ }));

    expect(await screen.findByText('Transaction confirmed')).toBeInTheDocument();
    expect(fakeContracts(services).calls[0]).toEqual({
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
    renderWithServices(<GroupDetailScreen id={UNKNOWN_CIRCLE} />);
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't find that circle.");
  });

  it('rejects an invalid address in the URL without calling the API', () => {
    const getCircle = vi.fn();
    renderWithServices(<GroupDetailScreen id="CNOPE" />, {
      services: { circles: Object.assign(mockServices().circles, { getCircle }) },
    });
    expect(screen.getByRole('alert')).toHaveTextContent("That link doesn't point to a circle");
    expect(getCircle).not.toHaveBeenCalled();
  });

  it('disables Invite until every address is valid and new', async () => {
    const user = userEvent.setup();
    renderWithServices(<GroupDetailScreen id={SAMPLE_CIRCLES.inviteOnly} />);

    const box = await screen.findByRole('textbox', { name: 'Wallet addresses to invite' });
    const invite = screen.getByRole('button', { name: 'Invite' });
    expect(invite).toBeDisabled();

    await user.type(box, `${SAMPLE_WALLETS.kwame} ${SAMPLE_WALLETS.kwame}`);
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('only be listed once');
    expect(invite).toBeDisabled();

    await user.clear(box);
    await user.type(box, SAMPLE_WALLETS.kwame);
    expect(box).toHaveAttribute('aria-invalid', 'false');
    expect(invite).toBeEnabled();
  });
});

describe('transaction states', () => {
  it('shows the hash, an explorer link and when Susu has caught up', async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<JoinGroupScreen id={SAMPLE_CIRCLES.open} />);

    await user.click(await screen.findByRole('button', { name: /Confirm & join/ }));
    await user.click(await screen.findByRole('button', { name: /Join circle/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Transaction confirmed' });
    const hash = `${1}`.padStart(64, 'f');
    expect(within(dialog).getByRole('link', { name: /Verify on-chain/ })).toHaveAttribute(
      'href',
      `https://stellar.expert/explorer/testnet/tx/${hash}`,
    );
    expect(await within(dialog).findByText('Susu is up to date.')).toBeInTheDocument();
    expect(fakeContracts(services).calls).toHaveLength(1);
  });

  it('shows each pending phase while the wallet signs', async () => {
    const user = userEvent.setup();
    let release: () => void = () => {};
    const contracts = Object.assign(mockServices().contracts, {
      joinCircle: vi.fn(
        (_circle: string, options?: { onPhase?: (phase: 'signing') => void }) =>
          new Promise<{ hash: string; ledger: number }>((resolve) => {
            options?.onPhase?.('signing');
            release = () => resolve({ hash: 'ab'.repeat(32), ledger: 9 });
          }),
      ),
    });
    renderWithServices(<JoinGroupScreen id={SAMPLE_CIRCLES.open} />, { services: { contracts } });

    await user.click(await screen.findByRole('button', { name: /Confirm & join/ }));
    await user.click(await screen.findByRole('button', { name: /Join circle/ }));

    const progress = await screen.findByRole('status', { name: 'Transaction progress' });
    expect(within(progress).getByText('Preparing the transaction…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Waiting for your wallet to sign/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();

    release();
    expect(await screen.findByText('Transaction confirmed')).toBeInTheDocument();
  });

  it('shows why a transaction failed and lets you try again', async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<JoinGroupScreen id={SAMPLE_CIRCLES.open} />);
    fakeContracts(services).failWith = new ContractCallError(
      'This circle is invite-only and your wallet hasn’t been invited.',
      'contract',
      { code: 10 },
    );

    await user.click(await screen.findByRole('button', { name: /Confirm & join/ }));
    await user.click(await screen.findByRole('button', { name: /Join circle/ }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'your wallet hasn’t been invited',
    );
    fakeContracts(services).failWith = null;
    await user.click(within(dialog).getByRole('button', { name: /Try again/ }));
    expect(await screen.findByText('Transaction confirmed')).toBeInTheDocument();
    expect(fakeContracts(services).calls).toHaveLength(2);
  });
});

describe('JoinGroupScreen', () => {
  it('explains the stake and payout position, then joins', async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<JoinGroupScreen id={SAMPLE_CIRCLES.open} />);

    expect(await screen.findByText('Joining locks a stake of 25 XLM')).toBeInTheDocument();
    expect(screen.getByText('#4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Confirm & join/ }));
    await user.click(await screen.findByRole('button', { name: /Join circle/ }));

    expect(await screen.findByText('Transaction confirmed')).toBeInTheDocument();
    expect(fakeContracts(services).calls[0]).toEqual({
      method: 'joinCircle',
      args: [SAMPLE_CIRCLES.open],
    });
  });

  it('rejects an invalid address in the URL without calling the API', () => {
    const getCircle = vi.fn();
    renderWithServices(<JoinGroupScreen id="not-a-circle" />, {
      services: { circles: Object.assign(mockServices().circles, { getCircle }) },
    });
    expect(screen.getByRole('alert')).toHaveTextContent("That link doesn't point to a circle");
    expect(getCircle).not.toHaveBeenCalled();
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

    expect(screen.getByText('The first due date must be in the future.')).toBeInTheDocument();
    expect(screen.getByLabelText('First contribution due')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: /Create circle/ })).toBeDisabled();
  });

  it('shows amount errors as you type and disables submit until valid', async () => {
    const user = userEvent.setup();
    renderWithServices(<CreateGroupScreen />);
    const amount = screen.getByRole('textbox', { name: 'Contribution amount' });
    const submit = screen.getByRole('button', { name: /Create circle/ });
    expect(submit).toBeEnabled();

    for (const bad of ['0', '1.12345678', 'abc']) {
      await user.clear(amount);
      await user.type(amount, bad);
      expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount above 0');
      expect(amount).toHaveAttribute('aria-describedby', 'amount-hint');
      expect(submit).toBeDisabled();
    }

    await user.clear(amount);
    await user.type(amount, '0.0000001');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(submit).toBeEnabled();
  });

  it('creates an invite-only circle with the GroupConfig values', async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<CreateGroupScreen />);

    const amount = screen.getByRole('textbox', { name: 'Contribution amount' });
    await user.clear(amount);
    await user.type(amount, '12.5');
    await user.click(screen.getByRole('checkbox', { name: /Invite-only/ }));
    await user.click(screen.getByRole('button', { name: /Create circle/ }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /Create circle/ }),
    );

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Susu is up to date.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));

    expect(await screen.findByRole('heading', { name: 'Your circle is live' })).toBeInTheDocument();
    expect(fakeContracts(services).calls[0].args[0]).toMatchObject({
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
