import { describe, expect, it } from 'vitest';
import { createServices } from '@/services';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { ApiCirclesService } from '@/services/circles/api-circles-service';
import { MockCirclesService } from '@/services/circles/mock-circles-service';
import { MockSusuContractService } from '@/services/contracts/mock-susu-contract-service';
import { ApiMembersService } from '@/services/members/api-members-service';
import { ApiProfileService } from '@/services/profile/api-profile-service';
import { fakeHttp } from '@/test/fixtures/profile';

describe('createServices', () => {
  it('uses sample circles for the mock data source', () => {
    const services = createServices({ dataSource: 'mock', http: fakeHttp() });
    expect(services.circles).toBeInstanceOf(MockCirclesService);
    expect(services.dataSource).toBe('mock');
  });

  it('always reads wallets, activity and profiles from the backend', () => {
    for (const dataSource of ['mock', 'api'] as const) {
      const services = createServices({ dataSource, http: fakeHttp() });
      expect(services.members).toBeInstanceOf(ApiMembersService);
      expect(services.activity).toBeInstanceOf(ApiActivityService);
      expect(services.profile).toBeInstanceOf(ApiProfileService);
    }
  });

  it('uses the backend for the api data source', () => {
    const http = fakeHttp();
    const services = createServices({ dataSource: 'api', http });
    expect(services.circles).toBeInstanceOf(ApiCirclesService);
    expect(services.members).toBeInstanceOf(ApiMembersService);
    expect(services.activity).toBeInstanceOf(ApiActivityService);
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
