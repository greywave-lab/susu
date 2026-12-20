'use client';

import Link from 'next/link';
import { useState, type SVGProps } from 'react';
import { Check } from 'lucide-react';
import { Logo } from '@/components/susu/shared';

function GithubIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.04-.02-2.04-3.34.73-4.04-1.61-4.04-1.61-.55-1.38-1.33-1.75-1.33-1.75-1.09-.75.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.49 1 .11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.82 1.1.82 2.22 0 1.6-.02 2.9-.02 3.29 0 .32.22.69.83.58C20.56 21.79 24 17.3 24 12c0-6.63-5.37-12-12-12Z" />
    </svg>
  );
}

function XIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.22-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.82l4.71 6.23ZM17.08 19.77h1.83L7.08 4.13H5.12Z" />
    </svg>
  );
}

function DiscordIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.37-.44.86-.61 1.25a18.27 18.27 0 0 0-5.49 0 12.6 12.6 0 0 0-.62-1.25.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.88 1.52.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 6 3.03.08.08 0 0 0 .08-.03c.46-.63.88-1.3 1.23-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01c.12.1.25.2.37.3a.08.08 0 0 1-.01.12 12.3 12.3 0 0 1-1.87.9.08.08 0 0 0-.04.1c.36.7.78 1.37 1.23 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42s.96-2.42 2.16-2.42c1.21 0 2.18 1.1 2.16 2.42 0 1.33-.95 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.09-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.1 2.16 2.42 0 1.33-.95 2.42-2.16 2.42Z" />
    </svg>
  );
}

const productLinks = [
  { href: '/groups', label: 'My circles' },
  { href: '/groups/new', label: 'Start a circle' },
  { href: '/activity', label: 'Activity' },
  { href: '/profile', label: 'My profile' },
];

const resourceLinks = [
  { href: 'https://stellar.org', label: 'Built on Stellar' },
  { href: 'https://github.com/greywave-lab/susu', label: 'View source on GitHub' },
  { href: 'https://dorahacks.io', label: 'Stellar Hacks: Full Orbit' },
];

export function SiteFooter() {
  const [subscribed, setSubscribed] = useState(false);

  return (
    <footer className="site-footer">
      <div className="site-footer-top">
        <div className="footer-col footer-brand">
          <Logo inverse />
          <p>An age-old tradition of saving together, reimagined for a world without borders.</p>
          <div className="footer-socials">
            <a
              href="https://github.com/greywave-lab/susu"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Susu on GitHub"
            >
              <GithubIcon width={17} height={17} />
            </a>
            {/* TODO: point at the team's real X/Discord accounts once they exist. */}
            <a
              href="#"
              aria-disabled
              aria-label="X (coming soon)"
              title="Coming soon"
              onClick={(e) => e.preventDefault()}
            >
              <XIcon width={16} height={16} />
            </a>
            <a
              href="#"
              aria-disabled
              aria-label="Discord (coming soon)"
              title="Coming soon"
              onClick={(e) => e.preventDefault()}
            >
              <DiscordIcon width={17} height={17} />
            </a>
          </div>
        </div>

        <nav className="footer-col" aria-label="Product">
          <h3>Product</h3>
          {productLinks.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>

        <nav className="footer-col" aria-label="Resources">
          <h3>Resources</h3>
          {resourceLinks.map((link) => (
            <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="footer-col footer-newsletter">
          <h3>Get circle updates</h3>
          <p>News on new features and circle templates, every so often.</p>
          {subscribed ? (
            <div className="newsletter-done">
              <Check size={15} />
              <span>You&apos;re on the list.</span>
            </div>
          ) : (
            <form
              className="newsletter-form"
              onSubmit={(e) => {
                // Visual only for now — no newsletter backend is wired up yet.
                e.preventDefault();
                setSubscribed(true);
              }}
            >
              <div className="newsletter-input">
                <input
                  type="email"
                  required
                  placeholder="Your email here"
                  aria-label="Email address"
                />
                <button type="submit">Subscribe</button>
              </div>
              <label className="newsletter-consent">
                <input type="checkbox" required />
                <span>By subscribing, you agree to receive occasional product emails.</span>
              </label>
            </form>
          )}
        </div>
      </div>

      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} Susu. All rights reserved.</span>
        <span className="footer-disclaimer">
          Built independently for Stellar Hacks: Full Orbit. Not affiliated with the Stellar
          Development Foundation.
        </span>
      </div>
    </footer>
  );
}
