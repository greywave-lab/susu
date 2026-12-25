import { getApiBaseUrl, getDataSource, type DataSource } from '@/lib/api/config';
import { createHttpClient, type HttpWriteClient } from '@/lib/api/http-client';
import { buildSampleData } from '@/lib/sample-data';
import type { ActivityService } from '@/services/activity/activity-service';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { ApiCirclesService } from '@/services/circles/api-circles-service';
import type { CirclesService } from '@/services/circles/circles-service';
import { MockCirclesService } from '@/services/circles/mock-circles-service';
import { MockSusuContractService } from '@/services/contracts/mock-susu-contract-service';
import type { SusuContractService } from '@/services/contracts/susu-contract-service';
import { ApiMembersService } from '@/services/members/api-members-service';
import type { MembersService } from '@/services/members/members-service';
import { ApiProfileService } from '@/services/profile/api-profile-service';
import type { ProfileService } from '@/services/profile/profile-service';

/** Every service the UI uses, injected through `ServicesProvider`. */
export interface Services {
  dataSource: DataSource;
  circles: CirclesService;
  members: MembersService;
  activity: ActivityService;
  /** The signed-in wallet's own profile (display name, avatar). */
  profile: ProfileService;
  contracts: SusuContractService;
}

export interface CreateServicesOptions {
  dataSource?: DataSource;
  http?: HttpWriteClient;
}

/** Builds the services for the configured data source (sample data by default). */
export function createServices({
  dataSource = getDataSource(),
  http,
}: CreateServicesOptions = {}): Services {
  const client = http ?? createHttpClient({ baseUrl: getApiBaseUrl() });
  // Wallets, profiles and activity always come from the backend.
  const wallets = {
    members: new ApiMembersService(client),
    activity: new ApiActivityService(client),
    profile: new ApiProfileService(client),
  };
  if (dataSource === 'api') {
    return {
      ...wallets,
      dataSource,
      circles: new ApiCirclesService(client),
      // Contract writes stay mocked until feat/frontend-group-flows.
      contracts: new MockSusuContractService(),
    };
  }
  return {
    ...wallets,
    dataSource,
    circles: new MockCirclesService(buildSampleData()),
    contracts: new MockSusuContractService(),
  };
}

export type {
  ActivityService,
  CirclesService,
  MembersService,
  ProfileService,
  SusuContractService,
};
