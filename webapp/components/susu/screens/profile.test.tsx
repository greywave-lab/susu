import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActivityScreen } from '@/components/susu/screens/activity';
import { ProfileScreen, walletStats } from '@/components/susu/screens/profile';
import { ApiError } from '@/lib/api/errors';
import { AVATAR_MAX_BYTES } from '@/lib/profile/rules';
import {
  CREATED_CIRCLE,
  eventFixture,
  fakeActivity,
  fakeMembers,
  fakeProfile,
  OTHER_WALLET,
  overviewFixture,
  PROFILE_CIRCLE,
  PROFILE_WALLET,
  TX_HASH,
} from '@/test/fixtures/profile';
import { renderWithServices } from '@/test/render';

vi.mock('next/navigation', () => ({
  usePathname: () => '/profile',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

// A connected wallet, without the real wallet kit.
vi.mock('@/services/wallet/wallet-service', () => ({
  getStellarNetworkName: () => 'testnet',
  getConnectedAddress: async () => PROFILE_WALLET,
  onWalletAddressChange: async () => () => {},
  connectWallet: async () => ({ address: PROFILE_WALLET }),
  disconnectWallet: async () => {},
}));

function renderProfile(profile = fakeProfile(), overview = overviewFixture()) {
  renderWithServices(<ProfileScreen />, {
    services: { dataSource: 'api', members: fakeMembers(overview), profile },
  });
  return profile;
}

describe('walletStats', () => {
  it('reads the reputation the backend counted', () => {
    expect(walletStats(overviewFixture())).toMatchObject({
      cyclesCompleted: 4,
      missedPayments: 1,
      contributionsMade: 5,
      payoutsReceived: 1,
      joined: 1,
      completed: 0,
      created: 1,
    });
  });
});

describe('ProfileScreen', () => {
  it('shows the real reputation, with cycles completed and missed payments', async () => {
    renderProfile();

    const record = await screen.findByRole('region', { name: 'Your on-chain record' });
    const stat = (label: string) => within(record).getByText(label).nextElementSibling;
    expect(stat('CYCLES COMPLETED')).toHaveTextContent('4');
    expect(stat('MISSED PAYMENTS')).toHaveTextContent('1');
    expect(stat('CONTRIBUTIONS MADE')).toHaveTextContent('5');
    expect(screen.getByRole('heading', { name: 'Ada' })).toBeInTheDocument();
  });

  it("lists the wallet's group contracts, linked to the circle and the explorer", async () => {
    renderProfile();

    const list = await screen.findByRole('list', { name: 'Your group contracts' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByRole('link', { name: /Open circle CB3E/ })).toHaveAttribute(
      'href',
      `/groups/${CREATED_CIRCLE}`,
    );
    expect(
      within(list).getByRole('link', { name: /View contract CCCB.* on stellar.expert/ }),
    ).toHaveAttribute('href', `https://stellar.expert/explorer/testnet/contract/${PROFILE_CIRCLE}`);
  });

  it('shows the avatar image when there is one', async () => {
    const overview = overviewFixture({
      profile: { ...overviewFixture().profile!, avatarUrl: 'https://storage.example/a.png' },
    });
    renderProfile(fakeProfile(overview), overview);

    expect(await screen.findByRole('img', { name: 'Your avatar' })).toHaveAttribute(
      'src',
      'https://storage.example/a.png',
    );
  });

  it('asks to sign in when there is no session (401)', async () => {
    const profile = fakeProfile();
    profile.getMe.mockRejectedValue(new ApiError('Unauthorized', 401));
    renderProfile(profile);

    expect(await screen.findByText('Sign in to edit your profile.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save name' })).not.toBeInTheDocument();
  });

  it('says so when the session is for another wallet', async () => {
    const profile = fakeProfile(overviewFixture({ walletAddress: OTHER_WALLET }));
    renderProfile(profile);

    expect(await screen.findByText(/signed in as GA5T…7LLY/)).toBeInTheDocument();
  });

  it('saves a new display name and shows it at once', async () => {
    const user = userEvent.setup();
    const profile = renderProfile();

    const input = await screen.findByRole('textbox', { name: 'Display name' });
    const save = screen.getByRole('button', { name: 'Save name' });
    expect(save).toBeDisabled();

    await user.clear(input);
    await user.type(input, '  Grace  ');
    await user.click(save);

    expect(profile.updateDisplayName).toHaveBeenCalledWith('Grace');
    expect(await screen.findByText('Name saved.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Grace' })).toBeInTheDocument();
  });

  it('checks the name before saving', async () => {
    const user = userEvent.setup();
    const profile = renderProfile();

    const input = await screen.findByRole('textbox', { name: 'Display name' });
    await user.clear(input);
    await user.type(input, 'a'.repeat(41));

    expect(screen.getByRole('alert')).toHaveTextContent('Use at most 40 characters.');
    expect(screen.getByRole('button', { name: 'Save name' })).toBeDisabled();
    expect(profile.updateDisplayName).not.toHaveBeenCalled();
  });

  it('shows the field error the backend returns', async () => {
    const user = userEvent.setup();
    const profile = renderProfile();
    profile.updateDisplayName.mockRejectedValue(
      new ApiError('Bad Request', 400, {
        fieldErrors: [{ path: 'displayName', message: 'Name is taken' }],
      }),
    );

    const input = await screen.findByRole('textbox', { name: 'Display name' });
    await user.clear(input);
    await user.type(input, 'Grace');
    await user.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Name is taken');
  });

  it('uploads an avatar through the profile service', async () => {
    const user = userEvent.setup();
    const profile = renderProfile();
    const file = new File([new Uint8Array(10)], 'me.png', { type: 'image/png' });

    await user.upload(await screen.findByLabelText('Avatar image'), file);

    expect(profile.uploadAvatar).toHaveBeenCalledWith(file);
    expect(await screen.findByText('Avatar updated.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Your avatar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Remove avatar/ })).toBeInTheDocument();
  });

  it('refuses an image over 2 MB without uploading it', async () => {
    const user = userEvent.setup();
    const profile = renderProfile();
    const big = new File([new Uint8Array(AVATAR_MAX_BYTES + 1)], 'big.png', { type: 'image/png' });

    await user.upload(await screen.findByLabelText('Avatar image'), big);

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose an image of 2 MB or less.');
    expect(profile.uploadAvatar).not.toHaveBeenCalled();
  });

  it('removes the avatar', async () => {
    const user = userEvent.setup();
    const overview = overviewFixture({
      profile: { ...overviewFixture().profile!, avatarUrl: 'https://storage.example/a.png' },
    });
    const profile = renderProfile(fakeProfile(overview), overview);

    await user.click(await screen.findByRole('button', { name: /Remove avatar/ }));

    expect(profile.removeAvatar).toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: /Upload avatar/ })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Your avatar' })).not.toBeInTheDocument();
  });
});

describe('ActivityScreen', () => {
  const events = [
    eventFixture(),
    eventFixture({
      name: 'payout_released',
      circleAddress: CREATED_CIRCLE,
      contractAddress: CREATED_CIRCLE,
      ledger: 6406300,
      txHash: 'a'.repeat(64),
      topics: [PROFILE_WALLET],
      data: { amount: '1500000000', cycle: 1 },
    }),
  ];

  function renderActivity(activity = fakeActivity(events)) {
    renderWithServices(<ActivityScreen />, {
      services: { dataSource: 'api', members: fakeMembers(), activity },
    });
  }

  it("shows the wallet's timeline with Verify on-chain links to the explorer", async () => {
    const user = userEvent.setup();
    renderActivity();

    expect(await screen.findByText('You contributed')).toBeInTheDocument();
    expect(screen.getByText('Payout released to You')).toBeInTheDocument();

    const [first] = screen.getAllByRole('button', { name: /Verify on-chain/ });
    await user.click(first);
    expect(screen.getByRole('link', { name: /Open explorer/ })).toHaveAttribute(
      'href',
      `https://stellar.expert/explorer/testnet/tx/${TX_HASH}`,
    );
  });

  it('narrows the timeline to one circle', async () => {
    const user = userEvent.setup();
    const activity = fakeActivity(events);
    const listCircle = vi.spyOn(activity, 'listCircleActivity');
    renderActivity(activity);

    await screen.findByText('You contributed');
    const filters = screen.getByRole('group', { name: 'Filter by circle' });
    const [, firstCircle] = within(filters).getAllByRole('button');
    await user.click(firstCircle);

    expect(listCircle).toHaveBeenCalledWith(PROFILE_CIRCLE);
    expect(await screen.findByText('You contributed')).toBeInTheDocument();
    expect(screen.queryByText('Payout released to You')).not.toBeInTheDocument();
  });

  it('loads older events a page at a time', async () => {
    const user = userEvent.setup();
    const page = Array.from({ length: 50 }, (_, i) =>
      eventFixture({ ledger: 6407000 - i, txHash: `${i}`.padStart(64, 'b') }),
    );
    const older = [eventFixture({ ledger: 6400000, name: 'group_started', data: {} })];
    const listWalletActivity = vi.fn().mockResolvedValueOnce(page).mockResolvedValueOnce(older);
    renderActivity({ listCircleActivity: async () => [], listWalletActivity });

    await user.click(await screen.findByRole('button', { name: 'Load older activity' }));

    expect(listWalletActivity).toHaveBeenLastCalledWith(PROFILE_WALLET, {
      limit: 50,
      before: 6406951,
    });
    expect(await screen.findByText('Circle started')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load older activity' })).not.toBeInTheDocument();
  });

  it('shows an error when the timeline fails to load', async () => {
    renderActivity({
      listCircleActivity: async () => [],
      listWalletActivity: async () => {
        throw new Error('offline');
      },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load activity.");
  });
});
