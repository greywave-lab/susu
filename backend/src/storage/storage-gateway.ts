/** A signed URL the browser can upload one file to, without credentials. */
export interface SignedUpload {
  /** PUT the file here, with its Content-Type. */
  uploadUrl: string;
  /** The token inside `uploadUrl`, for clients that upload with supabase-js. */
  token: string;
  expiresAt: Date;
}

/**
 * File storage for avatars (Supabase Storage in production, a fake in
 * tests). Services depend on this, never on Supabase directly.
 */
export abstract class StorageGateway {
  /** False when storage isn't set up (no Supabase URL or key): uploads are off. */
  abstract readonly configured: boolean;

  /** Signs an upload of one file to `path` in the avatars bucket. */
  abstract createSignedUpload(path: string): Promise<SignedUpload>;

  /** The public URL of a stored file, or null when storage isn't set up. */
  abstract publicUrl(path: string): string | null;

  /** Deletes a stored file. Deleting a missing file is not an error. */
  abstract remove(path: string): Promise<void>;
}
