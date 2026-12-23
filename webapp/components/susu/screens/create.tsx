'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, CalendarDays, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useServices } from '@/components/providers/services-provider';
import { BackLink, CopyAddress, TxSheet } from '@/components/susu/shared';
import { useViewerAddress } from '@/hooks/use-viewer';
import {
  CADENCES,
  validateCreateForm,
  type Cadence,
  type CreateFormErrors,
  type CreateFormValues,
} from '@/lib/circles/create-form';
import { MAX_MEMBERS, MIN_MEMBERS } from '@/lib/circles/rules';
import { formatAmount } from '@/lib/format';
import { TOKENS } from '@/lib/stellar/tokens';
import type { CreateCircleInput } from '@/services/contracts/susu-contract-service';
import { getStellarNetworkName } from '@/services/wallet/wallet-service';

const MEMBER_OPTIONS = Array.from(
  { length: MAX_MEMBERS - MIN_MEMBERS + 1 },
  (_, i) => MIN_MEMBERS + i,
);

export function CreateGroupScreen() {
  const { contracts } = useServices();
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
  const [errors, setErrors] = useState<CreateFormErrors>({});
  const [pending, setPending] = useState<CreateCircleInput | null>(null);
  const [created, setCreated] = useState<string | null>(null);

  const set = <K extends keyof CreateFormValues>(key: K, value: CreateFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));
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
          <span className="eyebrow">START SOMETHING GOOD</span>
          <h1>Create a circle</h1>
          <p>Set the terms. The contract enforces them for everyone, you included.</p>
        </div>
        <div className="form-card">
          <div className="form-card-head">
            <span className="form-step">01</span>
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
                setErrors(result.errors);
                return;
              }
              setErrors({});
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
                    aria-invalid={!!errors.amount}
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
                <small>{errors.amount ?? 'Every member pays this each cycle.'}</small>
              </label>
              <label className="form-field">
                <span>Cycle length</span>
                <select
                  value={values.cadence}
                  onChange={(e) => set('cadence', e.target.value as Cadence)}
                >
                  {Object.entries(CADENCES).map(([key, cadence]) => (
                    <option key={key} value={key}>
                      {cadence.label}
                    </option>
                  ))}
                </select>
                <small>Each cycle has this long before its deadline.</small>
              </label>
            </div>
            <div className="field-row">
              <label className="form-field">
                <span>Maximum members</span>
                <select
                  value={values.maxMembers}
                  onChange={(e) => set('maxMembers', Number(e.target.value))}
                >
                  {MEMBER_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n} members
                    </option>
                  ))}
                </select>
                <small>
                  {errors.maxMembers ??
                    'Also the number of cycles. The circle starts automatically when full.'}
                </small>
              </label>
              <label className="form-field">
                <span>First contribution due (optional)</span>
                <div className="field-with-icon">
                  <input
                    type="datetime-local"
                    aria-label="First contribution due"
                    value={values.firstDue}
                    onChange={(e) => set('firstDue', e.target.value)}
                    aria-invalid={!!errors.firstDue}
                  />
                  <CalendarDays size={17} />
                </div>
                <small>
                  {errors.firstDue ??
                    'Cycle 1 is due then. If the circle isn’t full by this date, anyone can start it with 2+ members.'}
                </small>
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
            <div className="form-reassurance">
              <ShieldCheck size={17} />
              <span>
                Everyone contributes equally and receives the pot once, in sign-up order. You join
                first, so you&apos;re paid in cycle 1.
              </span>
            </div>
            <button className="primary-button full" type="submit">
              Create circle <ArrowRight size={17} />
            </button>
            <p className="form-terms">
              Creating a circle is a wallet transaction: it deploys the circle&apos;s contract and
              locks your stake of one contribution, refunded when the circle completes.
              {viewer.isDemo && ' (Sample mode: no wallet transaction is sent.)'}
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
        onConfirm={async () => {
          const result = await contracts.createCircle(pending!);
          setCreated(result.circleAddress);
          return result;
        }}
        onClose={() => setPending(null)}
      />
    </AppShell>
  );
}
