import { describe, expect, it, vi } from 'vitest';
import { createServices } from '@/services';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { MockActivityService } from '@/services/activity/mock-activity-service';
import { ApiCirclesService } from '@/services/circles/api-circles-service';
import { MockCirclesService } from '@/services/circles/mock-circles-service';
import { MockSusuContractService } from '@/services/contracts/mock-susu-contract-service';

describe('createServices', () => {
  it('uses sample data for the mock data source', () => {
    const services = createServices({ dataSource: 'mock' });
    expect(services.circles).toBeInstanceOf(MockCirclesService);
    expect(services.activity).toBeInstanceOf(MockActivityService);
  });

  it('uses the backend for the api data source', () => {
    const http = { get: vi.fn(), post: vi.fn() };
    const services = createServices({ dataSource: 'api', http });
    expect(services.circles).toBeInstanceOf(ApiCirclesService);
    expect(services.activity).toBeInstanceOf(ApiActivityService);
  });

  it('keeps contract writes mocked until the wallet is wired in', () => {
    const http = { get: vi.fn(), post: vi.fn() };
    expect(createServices({ dataSource: 'api', http }).contracts).toBeInstanceOf(
      MockSusuContractService,
    );
  });

  it('defaults to the mock data source', () => {
    expect(createServices().circles).toBeInstanceOf(MockCirclesService);
  });
});
