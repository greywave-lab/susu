import { expect, test } from '@playwright/test';
import { withSessionCookie } from './session';

/** proxy.ts: pages that need a signed-in wallet. */

test('sends signed-out visitors from /profile to sign in, remembering the page', async ({
  page,
}) => {
  await page.goto('/profile');

  await expect(page).toHaveURL(/\/\?signin=1&next=%2Fprofile$/);
  const prompt = page.getByRole('main').getByRole('status');
  await expect(prompt).toContainText('Sign in with your wallet to open that page.');
  await expect(prompt.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('protects the create-circle page too', async ({ page }) => {
  await page.goto('/groups/new');

  await expect(page).toHaveURL(/\/\?signin=1&next=%2Fgroups%2Fnew$/);
});

test('leaves public pages alone', async ({ page }) => {
  await page.goto('/groups');

  await expect(page).toHaveURL(/\/groups$/);
  await expect(page.getByRole('main').getByRole('status')).toHaveCount(0);
});

test('lets visitors with a session cookie through', async ({ page, context, baseURL }) => {
  await withSessionCookie(context, baseURL);

  await page.goto('/profile');

  await expect(page).toHaveURL(/\/profile$/);
});
