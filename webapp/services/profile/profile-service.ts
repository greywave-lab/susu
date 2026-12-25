import type { UserProfile, WalletOverview } from '@/lib/domain/types';

/** `POST /v1/me/avatar/upload-url`: where to PUT the image, valid until `expiresAt`. */
export interface AvatarUploadTicket {
  uploadUrl: string;
  path: string;
  token: string;
  expiresAt: string;
}

/**
 * The signed-in wallet's own profile. Every call needs the session cookie;
 * without it the backend answers 401, which surfaces as an ApiError.
 */
export interface ProfileService {
  /** `GET /v1/me`: the signed-in wallet's overview. */
  getMe(): Promise<WalletOverview>;
  /** Sets the display name, or clears it with null. */
  updateDisplayName(displayName: string | null): Promise<UserProfile>;
  /** Asks for a signed upload URL, uploads the image to storage, then saves it as the avatar. */
  uploadAvatar(file: File): Promise<UserProfile>;
  removeAvatar(): Promise<UserProfile>;
}
