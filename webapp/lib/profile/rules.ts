/**
 * Profile input rules. They mirror the backend's validation of
 * `PATCH /v1/me/profile` and `POST /v1/me/avatar/upload-url`, so the forms
 * only send what the API accepts. Validators return an error message, or
 * null when the input is valid.
 */

/** Longest display name, after trimming. */
export const DISPLAY_NAME_MAX_LENGTH = 40;

/** Image types the avatar bucket accepts. */
export const AVATAR_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type AvatarContentType = (typeof AVATAR_CONTENT_TYPES)[number];

/** Largest avatar, in bytes (2 MiB). */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/**
 * The display name to send: trimmed, or null to clear it (an empty field).
 */
export function normalizeDisplayName(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

export function validateDisplayName(raw: string): string | null {
  const name = normalizeDisplayName(raw);
  if (name === null) return null;
  if (name.length > DISPLAY_NAME_MAX_LENGTH) {
    return `Use at most ${DISPLAY_NAME_MAX_LENGTH} characters.`;
  }
  if (CONTROL_CHARS.test(name)) return 'Remove line breaks and other control characters.';
  return null;
}

export function isAvatarContentType(type: string): type is AvatarContentType {
  return (AVATAR_CONTENT_TYPES as readonly string[]).includes(type);
}

/** Checks an avatar file's type and size before asking for an upload URL. */
export function validateAvatarFile(file: { type: string; size: number }): string | null {
  if (!isAvatarContentType(file.type)) return 'Choose a PNG, JPEG or WebP image.';
  if (file.size <= 0) return 'That file is empty.';
  if (file.size > AVATAR_MAX_BYTES) return 'Choose an image of 2 MB or less.';
  return null;
}
