import { describe, expect, it } from 'vitest';
import { subscribeToLiveEvents } from '@/lib/api/live-events';
import { SAMPLE_WALLETS } from '@/lib/sample-data';
import { createServices } from '@/services';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { ApiCirclesService } from '@/services/circles/api-circles-service';
import { SorobanSusuContractService } from '@/services/contracts/soroban-susu-contract-service';
import { ApiMembersService } from '@/services/members/api-members-service';
import { ApiProfileService } from '@/services/profile/api-profile-service';
import { fakeHttp } from '@/test/fixtures/profile';

describe('createServices', () => {
  it('reads everything from the backend for the api data source', () => {
    const services = createServices({ dataSource: 'api', http: fakeHttp() });
    expect(services.circles).toBeInstanceOf(ApiCirclesService);
    expect(services.members).toBeInstanceOf(ApiMembersService);
    expect(services.activity).toBeInstanceOf(ApiActivityService);
    expect(services.profile).toBeInstanceOf(ApiProfileService);
    expect(services.dataSource).toBe('api');
  });

  it('always reads circles from the backend, sends real contract calls and edits the profile on the backend', () => {
    for (const dataSource of ['api', 'mock'] as const) {
      const services = createServices({ dataSource, http: fakeHttp() });
      expect(services.circles).toBeInstanceOf(ApiCirclesService);
      expect(services.contracts).toBeInstanceOf(SorobanSusuContractService);
      expect(services.profile).toBeInstanceOf(ApiProfileService);
      expect(services.live.subscribe).toBe(subscribeToLiveEvents);
    }
  });

  it('keeps sample profiles and activity for the mock data source', async () => {
    const http = fakeHttp();
    const services = createServices({ dataSource: 'mock', http });
    expect(services.members).not.toBeInstanceOf(ApiMembersService);
    expect(services.activity).not.toBeInstanceOf(ApiActivityService);

    const overview = await services.members.getWallet(SAMPLE_WALLETS.you);
    const events = await services.activity.listWalletActivity(SAMPLE_WALLETS.you);
    expect(overview.groupContractIds.length).toBeGreaterThan(0);
    expect(events.length).toBeGreaterThan(0);
    expect(http.get).not.toHaveBeenCalled();
  });

  it('pages the sample wallet activity by ledger', async () => {
    const { activity } = createServices({ dataSource: 'mock', http: fakeHttp() });
    const [first, second] = await activity.listWalletActivity(SAMPLE_WALLETS.you, { limit: 2 });
    const older = await activity.listWalletActivity(SAMPLE_WALLETS.you, { before: second.ledger });
    expect(first.ledger).toBeGreaterThanOrEqual(second.ledger);
    expect(older.every((e) => e.ledger < second.ledger)).toBe(true);
  });

  it('defaults to the backend', () => {
    expect(createServices({ http: fakeHttp() }).dataSource).toBe('api');
  });
});
