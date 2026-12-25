import { describe, expect, it } from 'vitest';
import { createServices } from '@/services';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { ApiCirclesService } from '@/services/circles/api-circles-service';
import { MockCirclesService } from '@/services/circles/mock-circles-service';
import { MockSusuContractService } from '@/services/contracts/mock-susu-contract-service';
import { ApiMembersService } from '@/services/members/api-members-service';
import { ApiProfileService } from '@/services/profile/api-profile-service';
import { fakeHttp } from '@/test/fixtures/profile';
import { SAMPLE_WALLETS } from '@/lib/sample-data';

describe('createServices', () => {
  it('uses sample data for the mock data source, with profile writes still on the backend', async () => {
    const http = fakeHttp();
    const services = createServices({ dataSource: 'mock', http });
    expect(services.circles).toBeInstanceOf(MockCirclesService);
    expect(services.members).not.toBeInstanceOf(ApiMembersService);
    expect(services.profile).toBeInstanceOf(ApiProfileService);
    expect(services.dataSource).toBe('mock');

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

  it('uses the backend for the api data source', () => {
    const http = fakeHttp();
    const services = createServices({ dataSource: 'api', http });
    expect(services.circles).toBeInstanceOf(ApiCirclesService);
    expect(services.members).toBeInstanceOf(ApiMembersService);
    expect(services.activity).toBeInstanceOf(ApiActivityService);
    expect(services.profile).toBeInstanceOf(ApiProfileService);
    expect(services.dataSource).toBe('api');
  });

  it('keeps contract writes mocked until the wallet is wired in', () => {
    const http = fakeHttp();
    expect(createServices({ dataSource: 'api', http }).contracts).toBeInstanceOf(
      MockSusuContractService,
    );
  });

  it('defaults to the mock data source', () => {
    expect(createServices().circles).toBeInstanceOf(MockCirclesService);
  });
});
