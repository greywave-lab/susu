import { HttpException } from '@nestjs/common';
import { accountAddress } from '../../test/support/builders.js';
import { FakeStorageGateway } from '../../test/support/fake-storage.gateway.js';
import { InMemoryUserRepository } from '../../test/support/in-memory.repositories.js';
import { isAvatarPathOf, ProfileService } from './profile.service.js';
import { ProfileViews } from './profile-views.js';

describe('ProfileService', () => {
  let users: InMemoryUserRepository;
  let storage: FakeStorageGateway;
  let service: ProfileService;
  const wallet = accountAddress();

  beforeEach(() => {
    users = new InMemoryUserRepository();
    storage = new FakeStorageGateway();
    service = new ProfileService(users, storage, new ProfileViews(storage));
  });

  const statusOf = async (promise: Promise<unknown>) => {
    try {
      await promise;
    } catch (error) {
      if (error instanceof HttpException) return error.getStatus();
      throw error;
    }
    return 200;
  };

  describe('display name', () => {
    it('sets and clears it, keeping the avatar', async () => {
      await users.upsert({ walletAddress: wallet, avatarPath: 'avatars/x.png' });

      expect((await service.updateDisplayName(wallet, 'Ada')).displayName).toBe('Ada');
      const cleared = await service.updateDisplayName(wallet, null);

      expect(cleared.displayName).toBeNull();
      expect(cleared.avatarPath).toBe('avatars/x.png');
    });
  });

  describe('avatar upload URL', () => {
    it("issues a signed URL for a new file in the wallet's folder", async () => {
      const upload = await service.createAvatarUpload(wallet, 'image/webp');

      expect(upload.path).toMatch(new RegExp(`^avatars/${wallet}/[0-9a-f-]{36}\\.webp$`));
      expect(storage.signed).toEqual([upload.path]);
      expect(upload.uploadUrl).toContain(upload.path);
      expect(upload.token).toBe('tok');
    });

    it('uses the jpg extension for JPEGs', async () => {
      expect((await service.createAvatarUpload(wallet, 'image/jpeg')).path).toMatch(/\.jpg$/);
    });

    it('answers 503 when storage is not configured', async () => {
      storage.configured = false;
      expect(await statusOf(service.createAvatarUpload(wallet, 'image/png'))).toBe(503);
    });

    it('answers 502 when storage fails', async () => {
      storage.failing = true;
      expect(await statusOf(service.createAvatarUpload(wallet, 'image/png'))).toBe(502);
    });
  });

  describe('setting the avatar', () => {
    it('stores the path and returns its public URL', async () => {
      const { path } = await service.createAvatarUpload(wallet, 'image/png');

      const profile = await service.setAvatar(wallet, path);

      expect(profile.avatarPath).toBe(path);
      expect(profile.avatarUrl).toBe(`https://storage.test/public/${path}`);
    });

    it('deletes the avatar it replaces', async () => {
      const first = await service.createAvatarUpload(wallet, 'image/png');
      const second = await service.createAvatarUpload(wallet, 'image/png');
      await service.setAvatar(wallet, first.path);

      await service.setAvatar(wallet, second.path);

      expect(storage.removed).toEqual([first.path]);
    });

    it("still succeeds when the old file can't be deleted", async () => {
      const first = await service.createAvatarUpload(wallet, 'image/png');
      const second = await service.createAvatarUpload(wallet, 'image/png');
      await service.setAvatar(wallet, first.path);
      storage.failing = true;

      expect((await service.setAvatar(wallet, second.path)).avatarPath).toBe(second.path);
    });

    it("rejects paths outside the wallet's folder with 400", async () => {
      const other = await service.createAvatarUpload(accountAddress(), 'image/png');

      expect(await statusOf(service.setAvatar(wallet, other.path))).toBe(400);
      expect(await statusOf(service.setAvatar(wallet, `avatars/${wallet}/../x.png`))).toBe(400);
    });

    it('answers 503 when storage is not configured', async () => {
      storage.configured = false;
      expect(await statusOf(service.setAvatar(wallet, `avatars/${wallet}/x.png`))).toBe(503);
    });
  });

  describe('clearing the avatar', () => {
    it('removes the path and deletes the file', async () => {
      const { path } = await service.createAvatarUpload(wallet, 'image/png');
      await service.setAvatar(wallet, path);

      const profile = await service.clearAvatar(wallet);

      expect(profile.avatarPath).toBeNull();
      expect(profile.avatarUrl).toBeNull();
      expect(storage.removed).toEqual([path]);
    });
  });
});

describe('isAvatarPathOf', () => {
  const wallet = accountAddress();
  const id = '0f8fad5b-d9cb-469f-a165-70867728950e';

  it.each([
    `avatars/${wallet}/${id}.png`,
    `avatars/${wallet}/${id}.jpg`,
    `avatars/${wallet}/${id}.webp`,
  ])('accepts %s', (path) => expect(isAvatarPathOf(wallet, path)).toBe(true));

  it.each([
    `avatars/${accountAddress()}/${id}.png`,
    `avatars/${wallet}/${id}.gif`,
    `avatars/${wallet}/nested/${id}.png`,
    `avatars/${wallet}/../${id}.png`,
    `${wallet}/${id}.png`,
  ])('rejects %s', (path) => expect(isAvatarPathOf(wallet, path)).toBe(false));
});
