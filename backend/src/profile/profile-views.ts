import { Injectable } from '@nestjs/common';
import type { User } from '../domain/user.js';
import { StorageGateway } from '../storage/storage-gateway.js';

/** A user as the API returns it: with the avatar's public URL. */
export interface ProfileView extends User {
  /** Public URL of the avatar, or null when there is none (or storage is off). */
  avatarUrl: string | null;
}

/** Turns stored users into API profiles. */
@Injectable()
export class ProfileViews {
  constructor(private readonly storage: StorageGateway) {}

  present(user: User): ProfileView {
    return {
      ...user,
      avatarUrl: user.avatarPath ? this.storage.publicUrl(user.avatarPath) : null,
    };
  }

  presentOrNull(user: User | null): ProfileView | null {
    return user ? this.present(user) : null;
  }
}
