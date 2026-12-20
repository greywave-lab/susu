'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Coins,
  Copy,
  Gift,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { ActivityFeed } from '@/components/susu/activity-feed';
import { ErrorState, LoadingState } from '@/components/susu/states';
import { useCircleActivity, useMyActivity } from '@/hooks/use-activity';
import { useCircle, useMyCircles } from '@/hooks/use-circles';
import { sampleMembers } from '@/lib/sample-data';
import {
  AvatarStack,
  BackLink,
  ContributionSheet,
  CopyAddress,
  GroupCard,
  PageNotice,
  SectionHeading,
  VerifyLink,
} from '@/components/susu/shared';

export function LandingScreen() {
  return (
    <AppShell>
      <section className="landing">
        <div className="landing-copy">
          <span className="hero-kicker">
            <span className="kicker-dot" />A better way to save, together
          </span>
          <h1>
            Good things
            <br />
            come <em>around.</em>
          </h1>
          <p>An age-old tradition of saving together, reimagined for a world without borders.</p>
          <div className="hero-actions">
            <Link className="primary-button" href="/groups">
              Explore your circles <ArrowRight size={17} />
            </Link>
            <a className="ghost-button" href="#how-it-works">
              See how it works
            </a>
            <span className="trusted-note">
              <ShieldCheck size={16} />
              Built on Stellar
            </span>
          </div>
          <div className="hero-proof">
            <div className="proof-avatars">
              {sampleMembers.slice(0, 4).map((m) => (
                <span key={m.initials} className={`avatar ${m.color}`}>
                  {m.initials}
                </span>
              ))}
            </div>
            <span>
              People grow further,
              <br />
              when they grow together.
            </span>
          </div>
        </div>
        <div className="landing-art">
          <div className="pattern-stamp" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="orbit-center">
            <div className="orbit-star">s</div>
            <span>SAVING IN CIRCLE</span>
          </div>
          <div className="orbit-person person-one">
            <b>AM</b>
            <span>Amara</span>
          </div>
          <div className="orbit-person person-two">
            <b>KO</b>
            <span>Kofi</span>
          </div>
          <div className="orbit-person person-three">
            <b>ZM</b>
            <span>Zuri</span>
          </div>
          <div className="orbit-person person-four">
            <b>LN</b>
            <span>Lena</span>
          </div>
          <div className="orbit-tag">
            <span className="kicker-dot" />
            Your circle is growing
          </div>
          <div className="cycle-note">
            <span>THIS CYCLE&apos;S POT</span>
            <strong>
              250 <small>XLM</small>
            </strong>
            <div className="note-footer">
              <div className="tiny-avatars">
                <i>AM</i>
                <i>KO</i>
                <i>AJ</i>
                <i>+3</i>
              </div>
              <span>6 people saving</span>
            </div>
          </div>
        </div>
        <div className="landing-bottom">
          <span>ROOTED IN COMMUNITY. READY FOR WHAT&apos;S NEXT.</span>
          <span>
            ONE CONTRIBUTION AT A TIME <ArrowDownLeft size={14} />
          </span>
        </div>
      </section>
      <section className="how-it-works" id="how-it-works">
        <div className="how-head">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2>Saving together, made simple.</h2>
          <p>Three steps, no middleman — just people, trust, and the chain to back it up.</p>
        </div>
        <div className="how-grid">
          <div className="how-step">
            <span className="how-icon indigo-soft">
              <Users size={19} />
            </span>
            <span className="how-number">01</span>
            <h3>Create or join a circle</h3>
            <p>Start a circle with your people, or join one with an invite link or code.</p>
          </div>
          <div className="how-step">
            <span className="how-icon terra-soft">
              <Coins size={19} />
            </span>
            <span className="how-number">02</span>
            <h3>Contribute each cycle</h3>
            <p>
              Everyone pays into the pot on schedule. Every contribution is verifiable on-chain.
            </p>
          </div>
          <div className="how-step">
            <span className="how-icon gold-soft">
              <Gift size={19} />
            </span>
            <span className="how-number">03</span>
            <h3>Take turns receiving the payout</h3>
            <p>Each cycle, the pot rotates to a different member — automatically, trustlessly.</p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}

export function GroupsScreen() {
  const [joinId, setJoinId] = useState('');
  const circles = useMyCircles();
  return (
    <AppShell>
      <div className="page-wrap">
        <SectionHeading
          eyebrow="YOUR COMMUNITY"
          title="My circles"
          description="A little consistency goes a long way."
          action={
            <Link href="/groups/new" className="primary-button">
              <span className="button-icon">
                <span>+</span>
              </span>
              Create a circle
            </Link>
          }
        />
        <div className="summary-strip">
          <div className="summary-item">
            <span className="summary-icon indigo-soft">
              <Users size={17} />
            </span>
            <span>
              <small>Active circles</small>
              <strong>03</strong>
            </span>
          </div>
          <div className="summary-divider" />
          <div className="summary-item">
            <span className="summary-icon terra-soft">
              <Coins size={17} />
            </span>
            <span>
              <small>Total saving</small>
              <strong>
                1,065 <em>XLM</em>
              </strong>
            </span>
          </div>
          <div className="summary-divider" />
          <div className="summary-item">
            <span className="summary-icon gold-soft">
              <Gift size={17} />
            </span>
            <span>
              <small>Next payout</small>
              <strong>In 2 days</strong>
            </span>
          </div>
          <div className="summary-decoration" />
        </div>
        <div className="list-heading">
          <div>
            <h2>
              Your circles <span>{circles.data?.length ?? 0}</span>
            </h2>
            <p>Keep showing up for each other.</p>
          </div>
          <button className="filter-button">
            All circles <ChevronDown size={15} />
          </button>
        </div>
        {circles.status === 'loading' && <LoadingState label="Loading your circles…" />}
        {circles.status === 'error' && <ErrorState message="We couldn't load your circles." />}
        {circles.status === 'success' && (
          <div className="group-grid">
            {circles.data.map((g) => (
              <GroupCard key={g.id} group={g} />
            ))}
          </div>
        )}
        <div className="join-strip">
          <div className="join-copy">
            <div className="join-symbol">
              <Users size={19} />
            </div>
            <div>
              <h3>Have an invite?</h3>
              <p>Paste a circle code or invite link to join.</p>
            </div>
          </div>
          <form
            className="join-input"
            onSubmit={(e) => {
              e.preventDefault();
              if (joinId.trim()) window.location.href = `/groups/${joinId.trim()}/join`;
            }}
          >
            <input
              aria-label="Circle ID or invite link"
              placeholder="Enter circle ID or invite link"
              value={joinId}
              onChange={(e) => setJoinId(e.target.value)}
            />
            <Link href={`/groups/${joinId || 'circle-01'}/join`} className="join-submit">
              Join <ArrowRight size={15} />
            </Link>
          </form>
        </div>
      </div>
    </AppShell>
  );
}

export function CreateGroupScreen() {
  const [created, setCreated] = useState(false);
  return (
    <AppShell>
      <div className="page-wrap form-page">
        <BackLink />
        <div className="form-intro">
          <span className="eyebrow">START SOMETHING GOOD</span>
          <h1>Create a circle</h1>
          <p>Bring your people together and make saving a shared habit.</p>
        </div>
        <div className="form-card">
          <div className="form-card-head">
            <span className="form-step">01</span>
            <div>
              <h2>Circle basics</h2>
              <p>You can fine-tune your circle before inviting members.</p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setCreated(true);
            }}
            className="create-form"
          >
            <label className="form-field">
              <span>Circle name</span>
              <input required placeholder="e.g. Sunday Best Circle" />
            </label>
            <div className="field-row">
              <label className="form-field">
                <span>Contribution amount</span>
                <div className="field-with-unit">
                  <input required type="number" min="1" defaultValue="50" />
                  <select aria-label="Asset type">
                    <option>XLM</option>
                    <option>USDC</option>
                  </select>
                </div>
                <small>Each member contributes this amount per cycle.</small>
              </label>
              <label className="form-field">
                <span>Cycle length</span>
                <select defaultValue="Weekly">
                  <option>Weekly</option>
                  <option>Biweekly</option>
                  <option>Monthly</option>
                </select>
              </label>
            </div>
            <div className="field-row">
              <label className="form-field">
                <span>Maximum members</span>
                <select defaultValue="6">
                  <option value="4">4 members</option>
                  <option value="6">6 members</option>
                  <option value="8">8 members</option>
                  <option value="10">10 members</option>
                  <option value="12">12 members</option>
                </select>
              </label>
              <label className="form-field">
                <span>First contribution due</span>
                <div className="field-with-icon">
                  <input type="date" />
                  <CalendarDays size={17} />
                </div>
              </label>
            </div>
            <div className="form-reassurance">
              <ShieldCheck size={17} />
              <span>Everyone contributes equally. The payout order is agreed by the group.</span>
            </div>
            <button className="primary-button full" type="submit">
              {created ? (
                <>
                  <Check size={17} />
                  Circle created
                </>
              ) : (
                <>
                  Create circle <ArrowRight size={17} />
                </>
              )}
            </button>
            <p className="form-terms">Creating a circle does not initiate a wallet transaction.</p>
          </form>
        </div>
        <div className="form-footnote">
          <span className="kicker-dot" />
          You&apos;ll invite members after your circle is ready.
        </div>
      </div>
    </AppShell>
  );
}

export function GroupDetailScreen({ id }: { id: string }) {
  const [contribute, setContribute] = useState(false);
  const [paid, setPaid] = useState(false);
  const circle = useCircle(id);
  const activity = useCircleActivity(id);
  const recipient = sampleMembers[2];
  if (circle.status === 'loading') {
    return (
      <AppShell>
        <LoadingState label="Loading circle…" />
      </AppShell>
    );
  }
  if (circle.status === 'error' || !circle.data) {
    return (
      <AppShell>
        <ErrorState message="We couldn't find that circle." />
      </AppShell>
    );
  }
  const group = circle.data;
  return (
    <AppShell>
      <div className="page-wrap detail-page">
        <BackLink />
        <div className="detail-title-row">
          <div>
            <div className="detail-kicker">
              <span className="group-symbol symbol-indigo">
                <Users size={16} />
              </span>
              <span>YOUR CIRCLE · EST. MAY 2026</span>
            </div>
            <h1>{group.name}</h1>
            <p className="detail-subtitle">A good thing we&apos;re building together.</p>
          </div>
          <button className="quiet-button">
            <Users size={16} />
            Invite members <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="detail-grid">
          <section className="rotation-card">
            <div className="card-eyebrow-row">
              <span className="eyebrow">THE ROTATION</span>
              <span className="cycle-pill">
                <span />
                CYCLE 04 OF 06
              </span>
            </div>
            <div className="rotation-stage">
              <div className="wheel-ring wheel-outer" />
              <div className="wheel-ring wheel-inner" />
              <div className="wheel-center">
                <span className="center-caption">UP NEXT</span>
                <div className="recipient-avatar">
                  {recipient.initials}
                  <i />
                </div>
                <strong>{recipient.name}</strong>
                <span className="recipient-sub">receives the pot</span>
              </div>
              {sampleMembers.slice(0, 6).map((m, i) => {
                const angles = [-90, -30, 30, 90, 150, 210];
                const rad = (angles[i] * Math.PI) / 180;
                const x = 50 + 42 * Math.cos(rad);
                const y = 50 + 42 * Math.sin(rad);
                return (
                  <div
                    key={m.initials}
                    className={`wheel-member ${i === 2 ? 'is-recipient' : ''}`}
                    style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * -0.65}s` }}
                  >
                    <span className={`avatar ${m.color}`}>{m.initials}</span>
                    <small>{m.name}</small>
                  </div>
                );
              })}
            </div>
            <div className="wheel-legend">
              <span>
                <i className="legend-gold" />
                Next recipient
              </span>
              <span>
                <i className="legend-slate" />
                Circle members
              </span>
            </div>
            <div className="rotation-footer">
              <div>
                <span className="eyebrow">POT THIS CYCLE</span>
                <strong>
                  250 <small>XLM</small>
                </strong>
              </div>
              <div className="rotation-footer-rule" />
              <div>
                <span className="eyebrow">PAYOUT DEADLINE</span>
                <strong>
                  <Clock3 size={15} />
                  2d 04h 18m
                </strong>
              </div>
            </div>
          </section>
          <section className="contribution-card">
            <div className="contribution-card-head">
              <span className="eyebrow">CYCLE 04 · YOUR CONTRIBUTION</span>
              <div className="contribution-amount">
                <strong>50</strong>
                <span>XLM</span>
              </div>
              <span className="usd-equivalent">≈ $62.50 USD</span>
            </div>
            <div className="progress-label">
              <span>Contributions received</span>
              <strong>{paid ? '5' : '4'} / 6</strong>
            </div>
            <div className="progress-track">
              <div style={{ width: paid ? '83%' : '67%' }} />
            </div>
            <div className="contribution-status">
              <span className={paid ? 'status-check done' : 'status-check'}>
                {paid && <Check size={12} />}
              </span>
              <span>{paid ? 'You contributed' : 'Your contribution is due'}</span>
              <span>{paid ? 'Just now' : 'in 2 days'}</span>
            </div>
            <button className="primary-button full" onClick={() => setContribute(true)}>
              {paid ? 'Contribute again' : 'Contribute 50 XLM'}
              <ArrowRight size={16} />
            </button>
            <div className="secured-note">
              <ShieldCheck size={15} />
              Held securely until payout
            </div>
          </section>
        </div>
        <section className="activity-section">
          <div className="activity-heading">
            <div>
              <span className="eyebrow">THE CIRCLE, IN MOTION</span>
              <h2>Recent activity</h2>
            </div>
            <button className="filter-button">
              All activity <ChevronDown size={15} />
            </button>
          </div>
          {activity.status === 'success' ? (
            <ActivityFeed entries={activity.data} />
          ) : (
            <LoadingState label="Loading activity…" />
          )}
          <Link className="activity-more" href="/activity">
            View all activity <ArrowRight size={15} />
          </Link>
        </section>
      </div>
      <ContributionSheet
        open={contribute}
        onClose={() => setContribute(false)}
        onSuccess={() => setPaid(true)}
        amount="50 XLM"
      />
    </AppShell>
  );
}

export function JoinGroupScreen({ id }: { id: string }) {
  const circle = useCircle(id);
  const [joined, setJoined] = useState(false);
  if (circle.status === 'loading') {
    return (
      <AppShell>
        <LoadingState label="Loading invite…" />
      </AppShell>
    );
  }
  if (circle.status === 'error' || !circle.data) {
    return (
      <AppShell>
        <ErrorState message="We couldn't find that circle." />
      </AppShell>
    );
  }
  const group = circle.data;
  return (
    <AppShell>
      <div className="page-wrap join-page">
        <BackLink href="/groups" />
        <div className="join-hero-icon">
          <Users size={23} />
        </div>
        <span className="eyebrow">YOU&apos;RE INVITED</span>
        <h1>
          Join a circle
          <br />
          of good people.
        </h1>
        <p className="join-description">
          You&apos;ve been invited to save together. Here&apos;s what to expect.
        </p>
        <div className="join-summary">
          <div className="join-summary-header">
            <div className="group-symbol symbol-indigo">
              <Users size={18} />
            </div>
            <div>
              <h2>{group.name}</h2>
              <p>Private savings circle</p>
            </div>
            <span className="active-dot-label">
              <i />
              Accepting members
            </span>
          </div>
          <div className="join-summary-stats">
            <div>
              <span className="eyebrow">CONTRIBUTION</span>
              <strong>{group.amountLabel}</strong>
              <small>per cycle</small>
            </div>
            <div>
              <span className="eyebrow">CYCLE LENGTH</span>
              <strong>Weekly</strong>
              <small>Every 7 days</small>
            </div>
            <div>
              <span className="eyebrow">MEMBERS</span>
              <strong>
                5 <small>/ 6</small>
              </strong>
              <small>one spot left</small>
            </div>
          </div>
          <div className="join-avatar-line">
            <AvatarStack count={group.memberCount} />
            <span>
              You&apos;ll join <b>{group.memberCount} members</b> saving toward a shared goal.
            </span>
          </div>
        </div>
        <div className="join-stake">
          <div>
            <ShieldCheck size={18} />
            <span>
              <strong>No upfront stake required</strong>
              <small>Contribute when your first cycle begins.</small>
            </span>
          </div>
          <ChevronRight size={17} />
        </div>
        <button className="primary-button full join-confirm" onClick={() => setJoined(true)}>
          {joined ? (
            <>
              <Check size={17} />
              Request sent
            </>
          ) : (
            <>
              Confirm & join <ArrowRight size={17} />
            </>
          )}
        </button>
        <p className="join-disclaimer">
          {joined
            ? 'Your wallet signature step will appear here.'
            : 'By joining, you agree to show up for your circle and contribute on time.'}
        </p>
        <PageNotice text="This preview uses sample details. Joining does not connect a wallet." />
      </div>
    </AppShell>
  );
}

export function ProfileScreen() {
  const circles = useMyCircles();
  return (
    <AppShell>
      <div className="page-wrap profile-page">
        <SectionHeading
          eyebrow="YOUR SUSU IDENTITY"
          title="My profile"
          description="Your wallet, your circles, your reputation."
        />
        <section className="profile-wallet">
          <div className="profile-avatar">
            A<span>•</span>
          </div>
          <div className="wallet-copy">
            <span className="eyebrow">CONNECTED WALLET</span>
            <h2>Amara Mensah</h2>
            <CopyAddress />
          </div>
          <span className="wallet-live">
            <i />
            Connected
          </span>
        </section>
        <section className="reputation-card">
          <div className="reputation-copy">
            <span className="eyebrow">BUILT ON SHOWING UP</span>
            <h2>Consistency looks good on you.</h2>
            <p>
              Your reputation reflects how you care for your circle — one completed cycle at a time.
            </p>
            <div className="reputation-progress">
              <div>
                <span>Next tier</span>
                <span>4 of 6 cycles</span>
              </div>
              <div className="progress-track">
                <div style={{ width: '67%' }} />
              </div>
            </div>
          </div>
          <div className="reputation-medal">
            <img src="/badge.svg" alt="" className="medal-badge-img" />
            <strong>Silver</strong>
            <small>Circle keeper</small>
          </div>
          <div className="rep-decor" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
        </section>
        <div className="profile-section-head">
          <div>
            <span className="eyebrow">YOUR COMMITMENTS</span>
            <h2>
              Circles you&apos;re in <span>{circles.data?.length ?? 0}</span>
            </h2>
          </div>
          <Link className="text-link" href="/groups">
            View all <ArrowRight size={15} />
          </Link>
        </div>
        <div className="profile-group-list">
          {(circles.data ?? []).map((g, i) => (
            <Link href={`/groups/${g.id}`} key={g.id} className="profile-group">
              <span className={`group-symbol symbol-${g.color}`}>
                <Users size={17} />
              </span>
              <span className="profile-group-copy">
                <strong>{g.name}</strong>
                <small>
                  {g.amountLabel} ·{' '}
                  {i === 0
                    ? '4 cycles completed'
                    : i === 1
                      ? '2 cycles completed'
                      : '1 cycle completed'}
                </small>
              </span>
              <span className={`profile-tier ${i === 0 ? 'tier-silver' : 'tier-bronze'}`}>
                {i === 0 ? 'Silver' : 'Bronze'}
              </span>
              <ChevronRight size={16} />
            </Link>
          ))}
        </div>
        <div className="profile-note">
          <ShieldCheck size={17} />
          <span>
            Your reputation is based on completed cycles without penalties, not how much you save.
          </span>
        </div>
      </div>
    </AppShell>
  );
}

export function ActivityScreen() {
  const activity = useMyActivity();
  return (
    <AppShell>
      <div className="page-wrap activity-page">
        <SectionHeading
          eyebrow="THE CIRCLE, IN MOTION"
          title="Activity"
          description="Every contribution and payout across your circles, verifiable on-chain."
        />
        <section className="activity-section">
          {activity.status === 'loading' && <LoadingState label="Loading activity…" />}
          {activity.status === 'error' && <ErrorState message="We couldn't load activity." />}
          {activity.status === 'success' && <ActivityFeed entries={activity.data} />}
        </section>
      </div>
    </AppShell>
  );
}
