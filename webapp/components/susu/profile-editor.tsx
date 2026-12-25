'use client';

import { useRef, useState, type FormEvent } from 'react';
import { ImageUp, Trash2 } from 'lucide-react';
import { useServices } from '@/components/providers/services-provider';
import styles from '@/components/susu/profile.module.css';
import { ErrorState, LoadingState } from '@/components/susu/states';
import { useMyProfile } from '@/hooks/use-profile';
import { ApiError } from '@/lib/api/errors';
import type { UserProfile } from '@/lib/domain/types';
import {
  AVATAR_CONTENT_TYPES,
  DISPLAY_NAME_MAX_LENGTH,
  normalizeDisplayName,
  validateAvatarFile,
  validateDisplayName,
} from '@/lib/profile/rules';
import { shortAddress } from '@/lib/stellar/address';

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.isUnauthorized) return 'Your session ended. Sign in again to edit your profile.';
    return error.fieldErrors[0]?.message ?? error.message;
  }
  return fallback;
}

/**
 * Edits the signed-in wallet's display name and avatar. Shows a sign-in
 * prompt instead when there's no session (GET /me answers 401), or when the
 * session belongs to another wallet. `onSaved` lets the page refresh what it shows.
 */
export function ProfileEditor({
  walletAddress,
  onSaved,
}: {
  walletAddress: string;
  onSaved: (profile: UserProfile) => void;
}) {
  const me = useMyProfile(walletAddress);

  if (me.status === 'idle' || me.status === 'loading') {
    return <LoadingState label="Checking your session…" />;
  }
  if (me.status === 'error') return <ErrorState message={me.message} />;
  if (me.status === 'signed-out') {
    return (
      <section className={styles.editor} aria-label="Edit profile">
        <p className={styles.notice}>Sign in to edit your profile.</p>
      </section>
    );
  }
  if (me.status === 'other-wallet') {
    return (
      <section className={styles.editor} aria-label="Edit profile">
        <p className={styles.notice}>
          You&apos;re signed in as {shortAddress(me.signedInAs)}. Sign in with this wallet to edit
          its profile.
        </p>
      </section>
    );
  }
  return <Editor initial={me.overview.profile} onSaved={onSaved} />;
}

function Editor({
  initial,
  onSaved,
}: {
  initial: UserProfile | null;
  onSaved: (profile: UserProfile) => void;
}) {
  const { profile: service } = useServices();
  const [current, setCurrent] = useState(initial);
  const [name, setName] = useState(initial?.displayName ?? '');
  const [nameStatus, setNameStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [nameError, setNameError] = useState<string | null>(null);
  const [avatarStatus, setAvatarStatus] = useState<'idle' | 'uploading' | 'removing' | 'saved'>(
    'idle',
  );
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const invalidName = validateDisplayName(name);
  const unchanged = normalizeDisplayName(name) === (current?.displayName ?? null);

  async function saveName(event: FormEvent) {
    event.preventDefault();
    if (invalidName || unchanged) return;
    setNameStatus('saving');
    setNameError(null);
    try {
      const saved = await service.updateDisplayName(normalizeDisplayName(name));
      setNameStatus('saved');
      setCurrent(saved);
      onSaved(saved);
    } catch (error) {
      setNameStatus('idle');
      setNameError(messageOf(error, "We couldn't save your name."));
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    const invalid = validateAvatarFile(file);
    if (invalid) {
      setAvatarError(invalid);
      return;
    }
    setAvatarStatus('uploading');
    setAvatarError(null);
    try {
      const saved = await service.uploadAvatar(file);
      setAvatarStatus('saved');
      setCurrent(saved);
      onSaved(saved);
    } catch (error) {
      setAvatarStatus('idle');
      setAvatarError(messageOf(error, "We couldn't upload that image."));
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function remove() {
    setAvatarStatus('removing');
    setAvatarError(null);
    try {
      const saved = await service.removeAvatar();
      setAvatarStatus('idle');
      setCurrent(saved);
      onSaved(saved);
    } catch (error) {
      setAvatarStatus('idle');
      setAvatarError(messageOf(error, "We couldn't remove your avatar."));
    }
  }

  const shownNameError = nameError ?? invalidName;
  const busy = avatarStatus === 'uploading' || avatarStatus === 'removing';

  return (
    <section className={styles.editor} aria-label="Edit profile">
      <div className={styles.editorHead}>
        <span className="eyebrow">OFF-CHAIN PROFILE</span>
        <h2>Edit profile</h2>
      </div>

      <form className={styles.editorRow} onSubmit={(e) => void saveName(e)} noValidate>
        <label className="form-field">
          <span>Display name</span>
          <input
            aria-label="Display name"
            value={name}
            maxLength={DISPLAY_NAME_MAX_LENGTH + 20}
            placeholder="Shown instead of your address"
            onChange={(e) => {
              setName(e.target.value);
              setNameStatus('idle');
              setNameError(null);
            }}
            aria-invalid={!!shownNameError}
            aria-describedby="display-name-hint"
          />
          {shownNameError ? (
            <small id="display-name-hint" className="field-error" role="alert">
              {shownNameError}
            </small>
          ) : (
            <small id="display-name-hint">
              Up to {DISPLAY_NAME_MAX_LENGTH} characters. Leave empty to show your address.
            </small>
          )}
        </label>
        <button
          className="primary-button"
          type="submit"
          disabled={!!invalidName || unchanged || nameStatus === 'saving'}
        >
          {nameStatus === 'saving' ? 'Saving…' : 'Save name'}
        </button>
      </form>
      {nameStatus === 'saved' && (
        <p className={styles.success} role="status">
          Name saved.
        </p>
      )}

      <div className={styles.avatarRow}>
        <input
          ref={fileInput}
          id="avatar-file"
          className={styles.fileInput}
          type="file"
          accept={AVATAR_CONTENT_TYPES.join(',')}
          aria-label="Avatar image"
          disabled={busy}
          onChange={(e) => void upload(e.target.files?.[0])}
        />
        <button
          className="ghost-button"
          type="button"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
        >
          <ImageUp size={14} />
          {avatarStatus === 'uploading'
            ? 'Uploading…'
            : current?.avatarUrl
              ? 'Change avatar'
              : 'Upload avatar'}
        </button>
        {current?.avatarUrl && (
          <button
            className="ghost-button"
            type="button"
            disabled={busy}
            onClick={() => void remove()}
          >
            <Trash2 size={14} />
            {avatarStatus === 'removing' ? 'Removing…' : 'Remove avatar'}
          </button>
        )}
        <p className={styles.notice}>PNG, JPEG or WebP, up to 2 MB.</p>
      </div>
      {avatarError && (
        <p className="form-error" role="alert">
          {avatarError}
        </p>
      )}
      {avatarStatus === 'saved' && (
        <p className={styles.success} role="status">
          Avatar updated.
        </p>
      )}
    </section>
  );
}
