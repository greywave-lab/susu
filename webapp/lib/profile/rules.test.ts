import { describe, expect, it } from 'vitest';
import {
  AVATAR_MAX_BYTES,
  normalizeDisplayName,
  validateAvatarFile,
  validateDisplayName,
} from '@/lib/profile/rules';

describe('display name', () => {
  it('trims, and treats an empty field as clearing the name', () => {
    expect(normalizeDisplayName('  Ada  ')).toBe('Ada');
    expect(normalizeDisplayName('   ')).toBeNull();
    expect(validateDisplayName('')).toBeNull();
  });

  it('allows up to 40 characters after trimming', () => {
    expect(validateDisplayName(` ${'a'.repeat(40)} `)).toBeNull();
    expect(validateDisplayName('a'.repeat(41))).toBe('Use at most 40 characters.');
  });

  it('rejects control characters', () => {
    expect(validateDisplayName('Ada\nLovelace')).toMatch(/control characters/);
    expect(validateDisplayName('Ada\u0000')).toMatch(/control characters/);
  });
});

describe('avatar file', () => {
  it('accepts PNG, JPEG and WebP up to 2 MB', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
      expect(validateAvatarFile({ type, size: AVATAR_MAX_BYTES })).toBeNull();
    }
  });

  it('rejects other types, empty files and files over 2 MB', () => {
    expect(validateAvatarFile({ type: 'image/gif', size: 10 })).toMatch(/PNG, JPEG or WebP/);
    expect(validateAvatarFile({ type: 'image/png', size: 0 })).toBe('That file is empty.');
    expect(validateAvatarFile({ type: 'image/png', size: AVATAR_MAX_BYTES + 1 })).toMatch(
      /2 MB or less/,
    );
  });
});
