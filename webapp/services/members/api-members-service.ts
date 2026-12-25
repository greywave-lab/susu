import type { HttpClient } from '@/lib/api/http-client';
import type { WalletOverview } from '@/lib/domain/types';
import type { MembersService } from '@/services/members/members-service';

/**
 * Reads `GET /members/:address`: circles, created circles, group contract IDs
 * and reputation. It's public, so it works for the connected wallet before
 * sign-in (`GET /me` needs the session cookie).
 */
export class ApiMembersService implements MembersService {
  constructor(private readonly http: HttpClient) {}

  getWallet(address: string) {
    return this.http.get<WalletOverview>(`/members/${encodeURIComponent(address)}`);
  }
}
