'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useServices } from '@/components/providers/services-provider';
import { BackLink, CopyAddress, TxSheet } from '@/components/susu/shared';
import { useViewerAddress } from '@/hooks/use-viewer';
import {
  CADENCES,
  createFormErrors,
  validateCreateForm,
  type Cadence,
  type CreateFormValues,
} from '@/lib/circles/create-form';
import { waitUntil } from '@/lib/contracts/wait-for-indexer';
import { MAX_MEMBERS, MIN_MEMBERS } from '@/lib/validation/rules';
import { formatAmount } from '@/lib/format';
import { TOKENS } from '@/lib/stellar/tokens';
import type { CreateCircleInput } from '@/services/contracts/susu-contract-service';
import { getStellarNetworkName } from '@/services/wallet/wallet-service';

const MEMBER_OPTIONS = Array.from(
  { length: MAX_MEMBERS - MIN_MEMBERS + 1 },
  (_, i) => MIN_MEMBERS + i,
);

export function CreateGroupScreen() {
  const { contracts, circles } = useServices();
  const viewer = useViewerAddress();
  const tokens = TOKENS[getStellarNetworkName()];
  const [values, setValues] = useState<CreateFormValues>({
    tokenAddress: tokens[0].address,
    amount: '50',
    cadence: 'weekly',
    maxMembers: 6,
    firstDue: '',
    inviteOnly: false,
  });
  // Fields the user has edited: their errors show inline as they type.
  const [touched, setTouched] = useState<Partial<Record<keyof CreateFormValues, boolean>>>({});
  const [pending, setPending] = useState<CreateCircleInput | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  // The new circle's address, known once the transaction succeeds; the
  // "created" page shows after the sheet is dismissed.
  const createdAddress = useRef<string | null>(null);

  const set = <K extends keyof CreateFormValues>(key: K, value: CreateFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setTouched((current) => ({ ...current, [key]: true }));
  };
  const allErrors = createFormErrors(values, new Date());
  const valid = Object.keys(allErrors).length === 0;
  const errorFor = (key: keyof CreateFormValues) => (touched[key] ? allErrors[key] : undefined);
  const hint = (key: keyof CreateFormValues, text: string) => {
    const error = errorFor(key);
    return (
      <small
        id={`${key}-hint`}
        className={error ? 'field-error' : undefined}
        role={error ? 'alert' : undefined}
      >
        {error ?? text}
      </small>
    );
  };
  const token = tokens.find((t) => t.address === values.tokenAddress) ?? tokens[0];
  const stake = pending ? formatAmount(pending.contributionAmount.toString(), token.symbol) : '';

  if (created) {
    return (
      <AppShell>
        <div className="page-wrap form-page">
          <BackLink />
          <div className="form-intro">
            <span className="eyebrow">CIRCLE CREATED</span>
            <h1>Your circle is live</h1>
            <p>
              Share the invite link.
              {values.inviteOnly
                ? ' It’s invite-only, so add members’ wallet addresses from the circle page first.'
                : ' Anyone with it can join until the circle fills up.'}
            </p>
          </div>
          <div className="form-card created-card">
            <span className="eyebrow">CIRCLE ADDRESS</span>
            <CopyAddress address={created} label="Copy circle address" />
            <span className="eyebrow">INVITE LINK</span>
            <code className="invite-link">{`/groups/${created}/join`}</code>
            <Link className="primary-button full" href={`/groups/${created}`}>
              Open the circle <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="page-wrap form-page">
        <BackLink />
        <div className="form-intro">
          <span className="eyebrow">NEW CIRCLE</span>
          <h1>Create a circle</h1>
          <p>Set the terms. The contract enforces them for everyone, you included.</p>
        </div>
        <div className="form-card">
          <div className="form-card-head">
            <div>
              <h2>Circle terms</h2>
              <p>These are fixed once the circle is created.</p>
            </div>
          </div>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const result = validateCreateForm(values, new Date());
              if (!result.ok) {
                setTouched({ amount: true, firstDue: true, maxMembers: true, cadence: true });
                return;
              }
              setPending(result.input);
            }}
            className="create-form"
          >
            <div className="field-row">
              <label className="form-field">
                <span>Contribution per cycle</span>
                <div className="field-with-unit">
                  <input
                    required
                    inputMode="decimal"
                    aria-label="Contribution amount"
                    value={values.amount}
                    onChange={(e) => set('amount', e.target.value)}
                    aria-invalid={!!errorFor('amount')}
                    aria-describedby="amount-hint"
                  />
                  <select
                    aria-label="Asset type"
                    value={values.tokenAddress}
                    onChange={(e) => set('tokenAddress', e.target.value)}
                  >
                    {tokens.map((t) => (
                      <option key={t.address} value={t.address}>
                        {t.symbol}
                      </option>
                    ))}
                  </select>
                </div>
                {hint('amount', 'Above 0, up to 7 decimals. Every member pays this each cycle.')}
              </label>
              <label className="form-field">
                <span>Cycle length</span>
                <select
                  aria-describedby="cadence-hint"
                  value={values.cadence}
                  onChange={(e) => set('cadence', e.target.value as Cadence)}
                >
                  {Object.entries(CADENCES).map(([key, cadence]) => (
                    <option key={key} value={key}>
                      {cadence.label}
                    </option>
                  ))}
                </select>
                {hint('cadence', 'Each cycle has this long before its deadline.')}
              </label>
            </div>
            <div className="field-row">
              <label className="form-field">
                <span>Maximum members</span>
                <select
                  aria-describedby="maxMembers-hint"
                  value={values.maxMembers}
                  onChange={(e) => set('maxMembers', Number(e.target.value))}
                >
                  {MEMBER_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n} members
                    </option>
                  ))}
                </select>
                {hint(
                  'maxMembers',
                  `${MIN_MEMBERS} to ${MAX_MEMBERS}. Also the number of cycles; the circle starts when full.`,
                )}
              </label>
              <label className="form-field">
                <span>First contribution due (optional)</span>
                <div className="field-with-icon">
                  <input
                    type="datetime-local"
                    aria-label="First contribution due"
                    value={values.firstDue}
                    onChange={(e) => set('firstDue', e.target.value)}
                    aria-invalid={!!errorFor('firstDue')}
                    aria-describedby="firstDue-hint"
                  />
                  <CalendarDays size={17} />
                </div>
                {hint(
                  'firstDue',
                  'Within a year. If the circle isn’t full by then, anyone can start it with 2+ members.',
                )}
              </label>
            </div>
            <label className="form-toggle">
              <input
                type="checkbox"
                checked={values.inviteOnly}
                onChange={(e) => set('inviteOnly', e.target.checked)}
              />
              <span>
                <strong>Invite-only</strong>
                <small>
                  Only wallets you invite can join. Membership and amounts are still public
                  on-chain.
                </small>
              </span>
            </label>
            <p className="form-terms">
              Everyone receives the pot once, in sign-up order. You join first, so you&apos;re paid
              in cycle 1.
            </p>
            <button className="primary-button full" type="submit" disabled={!valid}>
              Create circle <ArrowRight size={17} />
            </button>
            <p className="form-terms">
              Creating a circle is a wallet transaction: it deploys the circle&apos;s contract and
              locks your stake of one contribution, refunded when the circle completes.
              {!viewer.address || viewer.isDemo ? ' Connect a wallet to sign it.' : ''}
            </p>
          </form>
        </div>
      </div>
      <TxSheet
        open={!!pending}
        eyebrow="NEW CIRCLE"
        title="Create and lock your stake"
        amount={stake}
        note="This deploys the circle and locks one contribution as your stake. It covers a missed payment, and is refunded when the circle completes."
        confirmLabel="Create circle"
        onConfirm={async (options) => {
          const result = await contracts.createCircle(pending!, options);
          createdAddress.current = result.circleAddress;
          return result;
        }}
        waitForIndexer={() =>
          waitUntil(async () => !!(await circles.getCircle(createdAddress.current!)))
        }
        onClose={() => setPending(null)}
        onDone={() => setCreated(createdAddress.current)}
      />
    </AppShell>
  );
}
