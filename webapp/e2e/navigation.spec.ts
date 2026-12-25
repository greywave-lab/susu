import { expect, test } from './support/mock-api';
import { withSessionCookie } from './session';

/** The bottom bar on phones, the top bar on wider screens. */

test.beforeEach(async ({ context, baseURL }) => {
  // /profile and /groups/new need sign-in (proxy.ts); see sign-in.spec.ts.
  await withSessionCookie(context, baseURL);
});

test.describe('mobile', () => {
  test.skip(({ isMobile }) => !isMobile, 'mobile layout only');

  test('shows the bottom bar and hides the top nav', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeHidden();
  });

  test('moves between tabs and marks the active one', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Primary' });

    await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');

    await nav.getByRole('link', { name: 'Circles' }).click();
    await expect(page).toHaveURL(/\/groups$/);
    await expect(nav.getByRole('link', { name: 'Circles' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('heading', { name: '50 XLM · Weekly' })).toBeVisible();

    await nav.getByRole('link', { name: 'Activity' }).click();
    await expect(page).toHaveURL(/\/activity$/);
    await expect(page.getByText('You contributed').first()).toBeVisible();

    await nav.getByRole('link', { name: 'Profile' }).click();
    await expect(page).toHaveURL(/\/profile$/);
  });

  test('opens the create form from the centre action', async ({ page }) => {
    await page.goto('/groups');

    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Create' })
      .click();

    await expect(page).toHaveURL(/\/groups\/new$/);
    await expect(page.getByRole('heading', { name: 'Create a circle' })).toBeVisible();
  });

  test('keeps the last content clear of the bottom bar', async ({ page }) => {
    await page.goto('/groups');
    // Wait for the circles to load so the page has its full height before scrolling.
    await expect(page.getByRole('heading', { name: '25 XLM · Every 2 weeks' })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect
      .poll(() =>
        page.evaluate(
          () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1,
        ),
      )
      .toBe(true);

    const footer = await page.locator('footer.site-footer').boundingBox();
    const bar = await page.getByRole('navigation', { name: 'Primary' }).boundingBox();
    expect(footer && bar).toBeTruthy();
    expect(footer!.y + footer!.height).toBeLessThanOrEqual(bar!.y + 1);
  });
});

test.describe('desktop', () => {
  test.skip(({ isMobile }) => !!isMobile, 'desktop layout only');

  test('shows the top nav and hides the bottom bar', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();
  });

  test('navigates with the top nav', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main navigation' });

    await nav.getByRole('link', { name: 'My circles' }).click();
    await expect(page).toHaveURL(/\/groups$/);
    await expect(nav.getByRole('link', { name: 'My circles' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

test('opens a circle from the dashboard', async ({ page }) => {
  await page.goto('/groups');

  await page.getByRole('link', { name: /25 XLM · Every 2 weeks/ }).click();

  await expect(page).toHaveURL(
    /\/groups\/CA3OVBLDQXNGEPWK7L43PB4DNZBZUPDUNTY3RP3ZACMCL2E5MOSTOWHI$/,
  );
  await expect(page.getByRole('heading', { name: '25 XLM · Every 2 weeks' })).toBeVisible();
  await expect(page.getByRole('button', { name: /join · lock 25 xlm stake/i })).toBeVisible();
});
