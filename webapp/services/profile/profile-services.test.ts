import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { AVATAR_MAX_BYTES } from '@/lib/profile/rules';
import { ApiProfileService } from '@/services/profile/api-profile-service';
import { fakeHttp, PROFILE_WALLET, profileFixture } from '@/test/fixtures/profile';

const ticket = {
  uploadUrl: 'https://storage.example/object/upload/sign/avatars/a.png?token=t',
  path: `avatars/${PROFILE_WALLET}/a.png`,
  token: 't',
  expiresAt: '2026-12-25T12:00:00.000Z',
};

const png = (size = 1024) => new File([new Uint8Array(size)], 'me.png', { type: 'image/png' });

describe('ApiProfileService', () => {
  it('reads GET /me', async () => {
    const http = fakeHttp({});
    await new ApiProfileService(http).getMe();
    expect(http.get).toHaveBeenCalledWith('/me');
  });

  it('sets or clears the display name with PATCH /me/profile', async () => {
    const http = fakeHttp(profileFixture());
    const service = new ApiProfileService(http);
    await service.updateDisplayName('Ada');
    await service.updateDisplayName(null);
    expect(http.patch).toHaveBeenNthCalledWith(1, '/me/profile', { displayName: 'Ada' });
    expect(http.patch).toHaveBeenNthCalledWith(2, '/me/profile', { displayName: null });
  });

  it('removes the avatar with DELETE /me/avatar', async () => {
    const http = fakeHttp(profileFixture());
    await new ApiProfileService(http).removeAvatar();
    expect(http.delete).toHaveBeenCalledWith('/me/avatar');
  });

  describe('uploadAvatar', () => {
    it('signs an upload URL, PUTs the file to storage, then saves the path', async () => {
      const http = fakeHttp();
      const saved = profileFixture({ avatarPath: ticket.path });
      http.post.mockResolvedValueOnce(ticket).mockResolvedValueOnce(saved);
      const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
      const file = png();

      await expect(new ApiProfileService(http, fetch).uploadAvatar(file)).resolves.toBe(saved);

      expect(http.post).toHaveBeenNthCalledWith(1, '/me/avatar/upload-url', {
        contentType: 'image/png',
        size: 1024,
      });
      expect(fetch).toHaveBeenCalledWith(ticket.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/png' },
        body: file,
      });
      expect(http.post).toHaveBeenNthCalledWith(2, '/me/avatar', { path: ticket.path });
    });

    it('checks type and size before asking for a URL', async () => {
      const http = fakeHttp();
      const service = new ApiProfileService(http, vi.fn());
      const gif = new File(['x'], 'me.gif', { type: 'image/gif' });

      await expect(service.uploadAvatar(gif)).rejects.toMatchObject({ status: 400 });
      await expect(service.uploadAvatar(png(AVATAR_MAX_BYTES + 1))).rejects.toThrow(/2 MB or less/);
      expect(http.post).not.toHaveBeenCalled();
    });

    it("doesn't save the path when storage rejects the upload", async () => {
      const http = fakeHttp();
      http.post.mockResolvedValueOnce(ticket);
      const fetch = vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ message: 'The signature has expired' }), { status: 400 }),
        );

      const error = await new ApiProfileService(http, fetch)
        .uploadAvatar(png())
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).message).toBe('The signature has expired');
      expect(http.post).toHaveBeenCalledTimes(1);
    });

    it('reports a network failure during the upload', async () => {
      const http = fakeHttp();
      http.post.mockResolvedValueOnce(ticket);
      const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

      await expect(new ApiProfileService(http, fetch).uploadAvatar(png())).rejects.toMatchObject({
        status: 0,
      });
    });
  });
});
