import { getApiBaseUrl, getDataSource, type DataSource } from '@/lib/api/config';
import { createHttpClient, type HttpWriteClient } from '@/lib/api/http-client';
import { subscribeToLiveEvents, type SubscribeToLiveEvents } from '@/lib/api/live-events';
import { createSusuClients, type SusuClients } from '@/lib/contracts/clients';
import { getContractsConfig, NETWORK_PASSPHRASES } from '@/lib/contracts/config';
import { buildSampleData, sampleWalletServices } from '@/lib/sample-data';
import type { ActivityService } from '@/services/activity/activity-service';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { ApiCirclesService } from '@/services/circles/api-circles-service';
import type { CirclesService } from '@/services/circles/circles-service';
import { SorobanSusuContractService } from '@/services/contracts/soroban-susu-contract-service';
import type { SusuContractService } from '@/services/contracts/susu-contract-service';
import { ApiMembersService } from '@/services/members/api-members-service';
import type { MembersService } from '@/services/members/members-service';
import { ApiProfileService } from '@/services/profile/api-profile-service';
import type { ProfileService } from '@/services/profile/profile-service';
import { getConnectedAddress, getStellarNetworkName } from '@/services/wallet/wallet-service';
import { kitWalletSigner } from '@/services/wallet/wallet-signer';

/** Every service the UI uses, injected through `ServicesProvider`. */
export interface Services {
  /** Where profile and activity read from. Circles always come from the backend. */
  dataSource: DataSource;
  circles: CirclesService;
  members: MembersService;
  activity: ActivityService;
  /** The signed-in wallet's own profile (display name, avatar). */
  profile: ProfileService;
  contracts: SusuContractService;
  /** Live updates from the backend's event stream. */
  live: { subscribe: SubscribeToLiveEvents };
}

export interface CreateServicesOptions {
  dataSource?: DataSource;
  http?: HttpWriteClient;
}

/**
 * Sends contract calls with the generated clients, signed by the connected
 * wallet. The clients (and the Stellar SDK) load on the first call.
 */
export function createContractService(): SusuContractService {
  let clients: Promise<SusuClients> | null = null;
  return new SorobanSusuContractService({
    clients: () => {
      clients ??= Promise.resolve()
        .then(() => createSusuClients(getContractsConfig()))
        .catch((error: unknown) => {
          clients = null;
          throw error;
        });
      return clients;
    },
    signer: kitWalletSigner,
    networkPassphrase: NETWORK_PASSPHRASES[getStellarNetworkName()],
    getAddress: getConnectedAddress,
  });
}

/**
 * Builds the services. Circles are read from the backend mirror and written
 * through the contracts. Profiles and activity still have a sample-data mode
 * (NEXT_PUBLIC_DATA_SOURCE=mock) until they move to the backend too.
 */
export function createServices({
  dataSource = getDataSource(),
  http,
}: CreateServicesOptions = {}): Services {
  const client = http ?? createHttpClient({ baseUrl: getApiBaseUrl() });
  const shared = {
    dataSource,
    circles: new ApiCirclesService(client),
    contracts: createContractService(),
    live: { subscribe: subscribeToLiveEvents },
    // Profile writes need a real session, so they always go to the backend.
    profile: new ApiProfileService(client),
  };
  if (dataSource === 'api') {
    return {
      ...shared,
      members: new ApiMembersService(client),
      activity: new ApiActivityService(client),
    };
  }
  // One sample data set for wallets and activity, so they agree.
  const data = buildSampleData();
  return {
    ...shared,
    ...sampleWalletServices(data),
  };
}

export type {
  ActivityService,
  CirclesService,
  MembersService,
  ProfileService,
  SusuContractService,
};
