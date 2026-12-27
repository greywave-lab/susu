'use client';

import { useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { ActivityFeed } from '@/components/susu/activity-feed';
import styles from '@/components/susu/profile.module.css';
import { PageNotice, SectionHeading } from '@/components/susu/shared';
import { EmptyState, ErrorState, LoadingState } from '@/components/susu/states';
import { useCircleActivity, useWalletActivity } from '@/hooks/use-activity';
import { useWalletOverview } from '@/hooks/use-circles';
import { useViewerAddress } from '@/hooks/use-viewer';
import { describeEvent } from '@/lib/activity';
import { circleTitle, tokenSymbol } from '@/lib/circles/view';
import type { ChainEvent, Circle } from '@/lib/domain/types';
import { useLocalTimeZone } from '@/lib/hooks/use-local-timezone';

/**
 * The wallet's timeline: every join, contribution, payout and missed payment
 * across its circles, newest first, each with a "Verify on-chain" link. The
 * filter narrows it to one circle.
 */
export function ActivityScreen() {
  const viewer = useViewerAddress();
  const overview = useWalletOverview(viewer.address);
  const [selected, setSelected] = useState<string | null>(null);

  const circles: Circle[] = overview.data
    ? uniqueCircles([...overview.data.circles, ...overview.data.createdCircles])
    : [];
  const byAddress = new Map(circles.map((c) => [c.address, c]));
  const circle = selected ? byAddress.get(selected) : undefined;

  return (
    <AppShell>
      <div className="page-wrap activity-page">
        <SectionHeading
          eyebrow="YOUR CIRCLES"
          title="Activity"
          description="Every join, contribution, payout and missed payment across your circles, verifiable on-chain."
        />
        {viewer.isDemo && <PageNotice text="Showing a sample wallet's activity." />}
        <section className="activity-section">
          {!viewer.address && <EmptyState message="Connect a wallet to see activity." />}
          {viewer.address && circles.length > 1 && (
            <div className={styles.filters} role="group" aria-label="Filter by circle">
              <button
                type="button"
                className="ghost-button"
                aria-pressed={selected === null}
                onClick={() => setSelected(null)}
              >
                All circles
              </button>
              {circles.map((c) => (
                <button
                  type="button"
                  key={c.address}
                  className="ghost-button"
                  aria-pressed={selected === c.address}
                  onClick={() => setSelected(c.address)}
                >
                  {circleTitle(c)}
                </button>
              ))}
            </div>
          )}
          {viewer.address &&
            (circle ? (
              <CircleTimeline circle={circle} viewer={viewer.address} />
            ) : (
              <WalletTimeline wallet={viewer.address} circles={byAddress} />
            ))}
        </section>
      </div>
    </AppShell>
  );
}

function uniqueCircles(list: Circle[]): Circle[] {
  const seen = new Map<string, Circle>();
  for (const circle of list) if (!seen.has(circle.address)) seen.set(circle.address, circle);
  return [...seen.values()];
}

function entriesFor(
  events: ChainEvent[],
  circles: Map<string, Circle>,
  viewer: string,
  timeZone?: string,
) {
  return events.map((event) => {
    const circle = event.circleAddress ? circles.get(event.circleAddress) : undefined;
    return {
      ...describeEvent(event, {
        symbol: circle ? tokenSymbol(circle) : 'tokens',
        viewer,
        timeZone,
      }),
      circleLabel: circle ? circleTitle(circle) : undefined,
    };
  });
}

function WalletTimeline({ wallet, circles }: { wallet: string; circles: Map<string, Circle> }) {
  const activity = useWalletActivity(wallet);
  const timeZone = useLocalTimeZone();
  if (activity.status === 'idle' || activity.status === 'loading') {
    return <LoadingState label="Loading activity…" />;
  }
  if (activity.status === 'error') return <ErrorState message="We couldn't load activity." />;
  if (activity.events.length === 0)
    return <EmptyState message="No activity in your circles yet." />;
  return (
    <>
      <ActivityFeed entries={entriesFor(activity.events, circles, wallet, timeZone)} />
      {activity.loadMoreError && (
        <p className="form-error" role="alert">
          {activity.loadMoreError}
        </p>
      )}
      {activity.hasMore && (
        <button
          type="button"
          className="ghost-button activity-more"
          disabled={activity.loadingMore}
          onClick={activity.loadMore}
        >
          {activity.loadingMore ? 'Loading…' : 'Load older activity'}
        </button>
      )}
    </>
  );
}

function CircleTimeline({ circle, viewer }: { circle: Circle; viewer: string }) {
  const activity = useCircleActivity(circle.address);
  const timeZone = useLocalTimeZone();
  if (activity.status === 'loading') return <LoadingState label="Loading activity…" />;
  if (activity.status === 'error') return <ErrorState message="We couldn't load activity." />;
  if (activity.data.length === 0) return <EmptyState message="No activity in this circle yet." />;
  return (
    <ActivityFeed
      entries={entriesFor(activity.data, new Map([[circle.address, circle]]), viewer, timeZone)}
    />
  );
}
