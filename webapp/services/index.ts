import { getApiBaseUrl, getDataSource, type DataSource } from '@/lib/api/config';
import { createHttpClient, type HttpClient } from '@/lib/api/http-client';
import type { ActivityService } from '@/services/activity/activity-service';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { MockActivityService } from '@/services/activity/mock-activity-service';
import { ApiCirclesService } from '@/services/circles/api-circles-service';
import type { CirclesService } from '@/services/circles/circles-service';
import { MockCirclesService } from '@/services/circles/mock-circles-service';
import { MockSusuContractService } from '@/services/contracts/mock-susu-contract-service';
import type { SusuContractService } from '@/services/contracts/susu-contract-service';

/** Every service the UI uses, injected through `ServicesProvider`. */
export interface Services {
  circles: CirclesService;
  activity: ActivityService;
  contracts: SusuContractService;
}

export interface CreateServicesOptions {
  dataSource?: DataSource;
  http?: HttpClient;
}

/** Builds the services for the configured data source (sample data by default). */
export function createServices({
  dataSource = getDataSource(),
  http,
}: CreateServicesOptions = {}): Services {
  if (dataSource === 'api') {
    const client = http ?? createHttpClient({ baseUrl: getApiBaseUrl() });
    return {
      circles: new ApiCirclesService(client),
      activity: new ApiActivityService(client),
      // Contract writes stay mocked until feat/frontend-group-flows.
      contracts: new MockSusuContractService(),
    };
  }
  return {
    circles: new MockCirclesService(),
    activity: new MockActivityService(),
    contracts: new MockSusuContractService(),
  };
}

export type { ActivityService, CirclesService, SusuContractService };
