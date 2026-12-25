import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { type SignedUpload, StorageGateway } from './storage-gateway.js';

/** Supabase signed upload URLs are valid for two hours. */
export const SIGNED_UPLOAD_TTL_MS = 2 * 60 * 60 * 1000;

/** Each path segment URL-encoded, the slashes kept. */
const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

/**
 * Supabase Storage over its REST API, with the service-role key (server
 * only). The bucket should be public, so avatars load from their public URL,
 * with a file size limit and image MIME types set in the dashboard.
 */
@Injectable()
export class SupabaseStorageGateway extends StorageGateway {
  private readonly baseUrl: string | undefined;
  private readonly serviceKey: string | undefined;
  private readonly bucket: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.baseUrl = config.get('SUPABASE_URL', { infer: true })?.replace(/\/+$/, '');
    this.serviceKey = config.get('SUPABASE_SERVICE_ROLE_KEY', { infer: true });
    this.bucket = config.get('SUPABASE_STORAGE_BUCKET', { infer: true });
  }

  get configured(): boolean {
    return Boolean(this.baseUrl && this.serviceKey);
  }

  async createSignedUpload(path: string): Promise<SignedUpload> {
    const response = await this.request(
      'POST',
      `/object/upload/sign/${this.bucket}/${encodePath(path)}`,
    );
    if (!response.ok) {
      throw new Error(`Supabase Storage refused the upload URL (${response.status})`);
    }
    // e.g. { "url": "/object/upload/sign/avatars/a/b.png?token=..." }
    const { url } = (await response.json()) as { url?: string };
    if (!url) throw new Error('Supabase Storage returned no upload URL');
    const uploadUrl = new URL(`${this.baseUrl}/storage/v1${url}`);
    const token = uploadUrl.searchParams.get('token');
    if (!token) throw new Error('Supabase Storage returned an upload URL without a token');
    return {
      uploadUrl: uploadUrl.toString(),
      token,
      expiresAt: new Date(Date.now() + SIGNED_UPLOAD_TTL_MS),
    };
  }

  publicUrl(path: string): string | null {
    if (!this.baseUrl) return null;
    return `${this.baseUrl}/storage/v1/object/public/${this.bucket}/${encodePath(path)}`;
  }

  async remove(path: string): Promise<void> {
    const response = await this.request('DELETE', `/object/${this.bucket}/${encodePath(path)}`);
    if (!response.ok && response.status !== 404 && response.status !== 400) {
      throw new Error(`Supabase Storage could not delete ${path} (${response.status})`);
    }
  }

  private request(method: string, path: string): Promise<Response> {
    if (!this.configured) throw new Error('Supabase Storage is not configured');
    return fetch(`${this.baseUrl}/storage/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey as string,
        'Content-Type': 'application/json',
      },
      body: method === 'POST' ? '{}' : undefined,
    });
  }
}
