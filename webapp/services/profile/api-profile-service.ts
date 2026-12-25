import { ApiError } from '@/lib/api/errors';
import { readJson, toApiError, type HttpWriteClient } from '@/lib/api/http-client';
import type { UserProfile, WalletOverview } from '@/lib/domain/types';
import { validateAvatarFile } from '@/lib/profile/rules';
import type { AvatarUploadTicket, ProfileService } from '@/services/profile/profile-service';

/**
 * Profile writes through the backend. Avatars go straight from the browser to
 * Supabase Storage: the backend signs an upload URL for a path under the
 * wallet's own folder, the browser PUTs the file there, and then the backend
 * records the path. Image bytes never pass through the API.
 */
export class ApiProfileService implements ProfileService {
  private readonly fetch: typeof fetch;

  constructor(
    private readonly http: HttpWriteClient,
    /** Injected for tests. Used only for the upload to storage. */
    fetchImpl?: typeof fetch,
  ) {
    this.fetch = fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  }

  getMe() {
    return this.http.get<WalletOverview>('/me');
  }

  updateDisplayName(displayName: string | null) {
    return this.http.patch<UserProfile>('/me/profile', { displayName });
  }

  async uploadAvatar(file: File) {
    const invalid = validateAvatarFile(file);
    if (invalid) throw new ApiError(invalid, 400);

    const ticket = await this.http.post<AvatarUploadTicket>('/me/avatar/upload-url', {
      contentType: file.type,
      size: file.size,
    });

    let response: Response;
    try {
      response = await this.fetch(ticket.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
    } catch {
      throw new ApiError('Network error: could not upload the image.', 0);
    }
    if (!response.ok) throw toApiError(response, await readJson(response));

    return this.http.post<UserProfile>('/me/avatar', { path: ticket.path });
  }

  removeAvatar() {
    return this.http.delete<UserProfile>('/me/avatar');
  }
}
