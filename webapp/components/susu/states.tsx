import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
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

/** Shown when a list has nothing in it. */
export function EmptyState({ message }: { message: string }) {
  return <p className="activity-empty">{message}</p>;
}

/**
 * Shown for a URL whose circle address isn't a valid contract address (C...),
 * without calling the API.
 */
export function InvalidCircleState() {
  return (
    <div className="page-wrap" role="alert">
      <PageNotice text="That link doesn't point to a circle: circle addresses start with C and are 56 characters long." />
      <Link className="text-link" href="/groups">
        Back to circles <ArrowRight size={15} />
      </Link>
    </div>
  );
}
