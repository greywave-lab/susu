'use client';

import { AppShell } from '@/components/layout/app-shell';
import { ActivityFeed } from '@/components/susu/activity-feed';
import { PageNotice, SectionHeading } from '@/components/susu/shared';
import { EmptyState, ErrorState, LoadingState } from '@/components/susu/states';
import { useActivityFor } from '@/hooks/use-activity';
import { useWalletOverview } from '@/hooks/use-circles';
import { useViewerAddress } from '@/hooks/use-viewer';
import { describeEvent } from '@/lib/activity';
import { tokenSymbol } from '@/lib/circles/view';

export function ActivityScreen() {
  const viewer = useViewerAddress();
  const overview = useWalletOverview(viewer.address);
  const circles = overview.data?.circles;
  const activity = useActivityFor(circles?.map((c) => c.address));
  const symbolFor = new Map((circles ?? []).map((c) => [c.address, tokenSymbol(c)]));
  const loading = overview.status === 'loading' || (circles && activity.status === 'loading');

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
          {loading && <LoadingState label="Loading activity…" />}
          {(overview.status === 'error' || activity.status === 'error') && (
            <ErrorState message="We couldn't load activity." />
          )}
          {activity.status === 'success' &&
            overview.status === 'success' &&
            activity.data.length === 0 && <EmptyState message="No activity in your circles yet." />}
          {activity.status === 'success' &&
            overview.status === 'success' &&
            activity.data.length > 0 && (
              <ActivityFeed
                entries={activity.data.map((e) =>
                  describeEvent(e, {
                    symbol: (e.circleAddress && symbolFor.get(e.circleAddress)) || 'tokens',
                    viewer: viewer.address,
                  }),
                )}
              />
            )}
        </section>
      </div>
    </AppShell>
  );
}
