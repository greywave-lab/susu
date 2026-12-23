'use client';

import Link from 'next/link';
import { ArrowDownLeft, ArrowRight, Coins, Gift, ShieldCheck, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';

/** Decorative avatars for the hero illustration. */
const ILLUSTRATION = [
  { initials: 'AM', color: 'avatar-indigo' },
  { initials: 'KO', color: 'avatar-gold' },
  { initials: 'AJ', color: 'avatar-terra' },
  { initials: 'LN', color: 'avatar-slate' },
];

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
              {ILLUSTRATION.map((m) => (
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
            <span>EXAMPLE POT · 6 × 50 XLM</span>
            <strong>
              300 <small>XLM</small>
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
            <p>
              Start a circle or join one with its link. Joining locks a stake of one contribution,
              refunded at the end.
            </p>
          </div>
          <div className="how-step">
            <span className="how-icon terra-soft">
              <Coins size={19} />
            </span>
            <span className="how-number">02</span>
            <h3>Contribute each cycle</h3>
            <p>
              Everyone pays into the pot each cycle. A missed payment is covered from that
              member&apos;s stake.
            </p>
          </div>
          <div className="how-step">
            <span className="how-icon gold-soft">
              <Gift size={19} />
            </span>
            <span className="how-number">03</span>
            <h3>Take turns receiving the payout</h3>
            <p>
              Each cycle the pot goes to the next member in sign-up order, paid out by the contract.
            </p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
