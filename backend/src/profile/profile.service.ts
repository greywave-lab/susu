import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { apiErrorBody } from '../common/http/api-error.js';
import { UserRepository } from '../repositories/user.repository.js';
import { StorageGateway } from '../storage/storage-gateway.js';
import { type ProfileView, ProfileViews } from './profile-views.js';

/** Image types an avatar may have, with the file extension each is stored under. */
export const AVATAR_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const;

export type AvatarContentType = keyof typeof AVATAR_TYPES;

/** Largest avatar, in bytes (2 MiB). Also set it as the bucket's file size limit. */
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export interface AvatarUpload {
  uploadUrl: string;
  /** Where the file will be stored; send it to POST /me/avatar once uploaded. */
  path: string;
  token: string;
  expiresAt: Date;
}

const NOT_CONFIGURED = 'Avatar uploads are not configured';

/** The avatar folder of a wallet: `avatars/<wallet>/`. */
const avatarFolder = (walletAddress: string) => `avatars/${walletAddress}/`;

/** Changes to the signed-in wallet's own profile. */
@Injectable()
export class ProfileService {
  private readonly logger = new Logger(ProfileService.name);

  constructor(
    private readonly users: UserRepository,
    private readonly storage: StorageGateway,
    private readonly views: ProfileViews,
  ) {}

  /** Sets (or, with null, clears) the display name. */
  async updateDisplayName(walletAddress: string, displayName: string | null): Promise<ProfileView> {
    return this.views.present(await this.users.upsert({ walletAddress, displayName }));
  }

  /**
   * Step 1 of an avatar change: a signed URL to upload the image to, in the
   * wallet's own folder. The image isn't used until step 2 (setAvatar).
   */
  async createAvatarUpload(
    walletAddress: string,
    contentType: AvatarContentType,
  ): Promise<AvatarUpload> {
    this.requireStorage();
    const path = `${avatarFolder(walletAddress)}${randomUUID()}.${AVATAR_TYPES[contentType]}`;
    try {
      const upload = await this.storage.createSignedUpload(path);
      return { ...upload, path };
    } catch (error) {
      this.logger.error(`Could not sign an avatar upload: ${String(error)}`);
      throw new BadGatewayException('Could not prepare the avatar upload');
    }
  }

  /** Step 2: makes an uploaded image the avatar. Only paths in the wallet's own folder. */
  async setAvatar(walletAddress: string, path: string): Promise<ProfileView> {
    this.requireStorage();
    if (!isAvatarPathOf(walletAddress, path)) {
      throw new BadRequestException(
        apiErrorBody(400, 'Invalid body', [
          { path: 'path', message: 'must be a path from POST /me/avatar/upload-url' },
        ]),
      );
    }
    const previous = (await this.users.findByWallet(walletAddress))?.avatarPath ?? null;
    const user = await this.users.upsert({ walletAddress, avatarPath: path });
    if (previous && previous !== path) await this.removeQuietly(previous);
    return this.views.present(user);
  }

  /** Removes the avatar. */
  async clearAvatar(walletAddress: string): Promise<ProfileView> {
    this.requireStorage();
    const previous = (await this.users.findByWallet(walletAddress))?.avatarPath ?? null;
    const user = await this.users.upsert({ walletAddress, avatarPath: null });
    if (previous) await this.removeQuietly(previous);
    return this.views.present(user);
  }

  private requireStorage() {
    if (!this.storage.configured) throw new ServiceUnavailableException(NOT_CONFIGURED);
  }

  /** The old file is only clutter once replaced, so failing to delete it isn't an error. */
  private async removeQuietly(path: string) {
    try {
      await this.storage.remove(path);
    } catch (error) {
      this.logger.warn(`Could not delete old avatar ${path}: ${String(error)}`);
    }
  }
}

/** Whether `path` is one createAvatarUpload could have issued to this wallet. */
export function isAvatarPathOf(walletAddress: string, path: string): boolean {
  const folder = avatarFolder(walletAddress);
  if (!path.startsWith(folder)) return false;
  const extensions = Object.values(AVATAR_TYPES).join('|');
  return new RegExp(
    `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(?:${extensions})$`,
  ).test(path.slice(folder.length));
}
