import { PageNotice } from '@/components/susu/shared';

/** Shown while a screen's data loads. */
export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="page-wrap" role="status" aria-live="polite">
      <PageNotice text={label} />
    </div>
  );
}

/** Shown when a screen's data fails to load or doesn't exist. */
export function ErrorState({ message }: { message: string }) {
  return (
    <div className="page-wrap" role="alert">
      <PageNotice text={message} />
    </div>
  );
}
