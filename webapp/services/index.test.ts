import { describe, expect, it, vi } from 'vitest';
import { subscribeToLiveEvents } from '@/lib/api/live-events';
import { createServices } from '@/services';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { MockActivityService } from '@/services/activity/mock-activity-service';
import { ApiCirclesService } from '@/services/circles/api-circles-service';
import { SorobanSusuContractService } from '@/services/contracts/soroban-susu-contract-service';
import { ApiMembersService } from '@/services/members/api-members-service';
import { MockMembersService } from '@/services/members/mock-members-service';

const http = () => ({ get: vi.fn(), post: vi.fn() });

describe('createServices', () => {
  it('reads everything from the backend for the api data source', () => {
    const services = createServices({ dataSource: 'api', http: http() });
    expect(services.circles).toBeInstanceOf(ApiCirclesService);
    expect(services.members).toBeInstanceOf(ApiMembersService);
    expect(services.activity).toBeInstanceOf(ApiActivityService);
    expect(services.dataSource).toBe('api');
  });

  it('always reads circles from the backend and sends real contract calls', () => {
    for (const dataSource of ['api', 'mock'] as const) {
      const services = createServices({ dataSource, http: http() });
      expect(services.circles).toBeInstanceOf(ApiCirclesService);
      expect(services.contracts).toBeInstanceOf(SorobanSusuContractService);
      expect(services.live.subscribe).toBe(subscribeToLiveEvents);
    }
  });

  it('keeps sample profiles and activity for the mock data source', () => {
    const services = createServices({ dataSource: 'mock', http: http() });
    expect(services.members).toBeInstanceOf(MockMembersService);
    expect(services.activity).toBeInstanceOf(MockActivityService);
  });

  it('defaults to the backend', () => {
    expect(createServices({ http: http() }).dataSource).toBe('api');
  });
});
