import { type SignedUpload, StorageGateway } from '../../src/storage/storage-gateway.js';

/** Storage that records what it was asked to do. `configured = false` turns uploads off. */
export class FakeStorageGateway extends StorageGateway {
  configured = true;
  readonly signed: string[] = [];
  readonly removed: string[] = [];
  /** Makes the next calls fail, like Storage being down. */
  failing = false;

  createSignedUpload(path: string): Promise<SignedUpload> {
    if (this.failing) return Promise.reject(new Error('storage down'));
    this.signed.push(path);
    return Promise.resolve({
      uploadUrl: `https://storage.test/upload/${path}?token=tok`,
      token: 'tok',
      expiresAt: new Date(Date.now() + 7_200_000),
    });
  }

  publicUrl(path: string): string | null {
    return this.configured ? `https://storage.test/public/${path}` : null;
  }

  remove(path: string): Promise<void> {
    if (this.failing) return Promise.reject(new Error('storage down'));
    this.removed.push(path);
    return Promise.resolve();
  }
}
