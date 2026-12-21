import { expect, test, type Page } from '@playwright/test';

/**
 * Layout checks run on every project (desktop 1280px, tablet 820px, mobile
 * 390px): the header stays put while scrolling, nothing overflows sideways,
 * and the right navigation shows for the screen width.
 */

const ROUTES = [
  '/',
  '/groups',
  '/groups/new',
  '/groups/circle-01',
  '/groups/circle-01/join',
  '/activity',
  '/profile',
];

/** The bottom tab bar takes over at this width and below. */
const MOBILE_MAX_WIDTH = 760;

/** Fail fast on anything that tries to leave the machine (wallet relays, analytics). */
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

test.beforeEach(async ({ page, baseURL }) => {
  await blockExternalRequests(page, baseURL);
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
  await page.goto('/groups/circle-01');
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
  await page.goto('/groups/circle-01');

  await page.getByRole('button', { name: /contribute 50 xlm/i }).click();
  const sheet = page.getByRole('dialog', { name: 'Your contribution' });
  await expect(sheet).toBeVisible();
  // The confirm button must be reachable, not hidden behind a nav bar.
  await expect(sheet.getByRole('button', { name: /confirm contribution/i })).toBeInViewport();

  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
});

test('the join flow can be confirmed', async ({ page }) => {
  await page.goto('/groups/circle-01/join');

  const confirm = page.getByRole('button', { name: /confirm & join/i });
  await confirm.scrollIntoViewIfNeeded();
  await confirm.click();

  await expect(page.getByRole('button', { name: /request sent/i })).toBeVisible();
});

test('the create form renders its fields and submit button', async ({ page }) => {
  await page.goto('/groups/new');

  await expect(page.getByRole('heading', { name: 'Create a circle' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Asset type' })).toBeVisible();
  const submit = page.getByRole('main').locator('form button[type="submit"]');
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();
});
