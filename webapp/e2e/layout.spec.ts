import type { Page } from '@playwright/test';
import { expect, test } from './support/mock-api';
import { withSessionCookie } from './session';

/**
 * Layout checks run on every project (desktop 1280px, tablet 820px, mobile
 * 390px): the header stays put while scrolling, nothing overflows sideways,
 * and the right navigation shows for the screen width.
 */

/** Sample circles (see lib/sample-data.ts): an active one you belong to, and an open one. */
const ACTIVE = 'CALLKM364UICPA2XORWCF6Z76EBSSWB6C6RVAIYBG5DP2B5BRVF2XRAT';
const OPEN = 'CA3OVBLDQXNGEPWK7L43PB4DNZBZUPDUNTY3RP3ZACMCL2E5MOSTOWHI';

const ROUTES = [
  '/',
  '/groups',
  '/groups/new',
  `/groups/${ACTIVE}`,
  `/groups/${OPEN}/join`,
  '/activity',
  '/profile',
];

/** The bottom tab bar takes over at this width and below. */
const MOBILE_MAX_WIDTH = 760;

/** Fail fast on anything that tries to leave the machine (wallet relays, analytics, the RPC). */
async function blockExternalRequests(page: Page, baseURL: string | undefined) {
  await page.route(
    (url) => !!baseURL && !url.href.startsWith(baseURL),
    (route) => route.abort(),
  );
}

async function scrollToBottom(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
}

test.beforeEach(async ({ page, context, baseURL }) => {
  await blockExternalRequests(page, baseURL);
  // /profile and /groups/new need sign-in (proxy.ts); see sign-in.spec.ts.
  await withSessionCookie(context, baseURL);
});

for (const route of ROUTES) {
  test.describe(`${route}`, () => {
    test('keeps the header at the top while scrolling', async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole('banner')).toBeVisible();

      await scrollToBottom(page);

      const header = await page.getByRole('banner').boundingBox();
      expect(header).not.toBeNull();
      expect(Math.abs(header!.y)).toBeLessThanOrEqual(1);
    });

    test('does not scroll sideways', async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole('banner')).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test('shows the navigation for this screen width', async ({ page }) => {
      await page.goto(route);
      const width = page.viewportSize()!.width;
      const bottomBar = page.getByRole('navigation', { name: 'Primary' });
      const topNav = page.getByRole('navigation', { name: 'Main navigation' });

      if (width <= MOBILE_MAX_WIDTH) {
        await expect(bottomBar).toBeVisible();
        await expect(topNav).toBeHidden();
      } else {
        await expect(topNav).toBeVisible();
        await expect(bottomBar).toBeHidden();
      }
    });
  });
}

test('the header does not cover a section scrolled into view', async ({ page }) => {
  await page.goto(`/groups/${ACTIVE}`);
  const activity = page.getByRole('heading', { name: 'Recent activity' });
  await activity.scrollIntoViewIfNeeded();
  await page.evaluate(() =>
    document
      .querySelector('.activity-section')
      ?.scrollIntoView({ block: 'start', behavior: 'instant' }),
  );

  const header = await page.getByRole('banner').boundingBox();
  const heading = await activity.boundingBox();
  expect(header && heading).toBeTruthy();
  expect(heading!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1);
});

test('the wallet button opens the wallet picker', async ({ page }) => {
  await page.goto('/groups');
  const wallet = page.getByRole('button', { name: /connect wallet/i });
  await expect(wallet).toBeVisible();
  await expect(wallet).toBeEnabled();

  await wallet.click();

  // While the picker is open the button waits for the user.
  await expect(page.getByRole('button', { name: /connecting/i })).toBeVisible();
});

test('the contribute sheet opens and closes', async ({ page }) => {
  await page.goto(`/groups/${ACTIVE}`);

  await page.getByRole('button', { name: /contribute 50 xlm/i }).click();
  const sheet = page.getByRole('dialog', { name: 'Pay cycle 2' });
  await expect(sheet).toBeVisible();
  // The confirm button must be reachable, not hidden behind a nav bar.
  await expect(sheet.getByRole('button', { name: /confirm contribution/i })).toBeInViewport();

  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
});

test('joining without a connected wallet fails with a reason and a retry', async ({ page }) => {
  await page.goto(`/groups/${OPEN}/join`);
  await expect(page.getByText('Joining locks a stake of 25 XLM')).toBeVisible();

  const confirm = page.getByRole('button', { name: /confirm & join/i });
  await confirm.scrollIntoViewIfNeeded();
  await confirm.click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: /join circle/i }).click();

  // The sample wallet only stands in for viewing: signing needs a real wallet.
  await expect(sheet.getByRole('alert')).toHaveText('Connect a wallet to sign this transaction.');
  await expect(sheet.getByRole('button', { name: /try again/i })).toBeEnabled();
});

test('the create form renders its fields and submit button', async ({ page }) => {
  await page.goto('/groups/new');

  await expect(page.getByRole('heading', { name: 'Create a circle' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Asset type' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /invite-only/i })).toBeVisible();
  await expect(page.getByLabel('First contribution due')).toBeVisible();
  const submit = page.getByRole('main').locator('form button[type="submit"]');
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();
});

test('an invalid circle address in the URL shows the invalid state', async ({ page }) => {
  await page.goto('/groups/not-a-circle');
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    "That link doesn't point to a circle",
  );
  await expect(page.getByRole('link', { name: /back to circles/i })).toBeVisible();
});

test('the create form validates as you type', async ({ page }) => {
  await page.goto('/groups/new');
  const amount = page.getByRole('textbox', { name: 'Contribution amount' });
  const submit = page.getByRole('main').locator('form button[type="submit"]');

  await amount.fill('1.12345678');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('at most 7 decimals');
  await expect(submit).toBeDisabled();

  await amount.fill('25');
  await expect(submit).toBeEnabled();
});
