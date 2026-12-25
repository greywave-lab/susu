import { test as base, type Page, type Route } from '@playwright/test';
import { buildSampleData, overviewFor } from '../../lib/sample-data';

/**
 * Serves the backend API (`/api/v1/...`) from the sample data, so e2e tests
 * run without a backend or chain. Circles always come from the API; the e2e
 * build also sets NEXT_PUBLIC_DATA_SOURCE=mock, so the sample wallet stands in
 * for "you" and profile and activity read the same sample data in the app.
 *
 * The live event stream answers 204, which makes the app fall back to polling.
 */
export async function mockBackend(page: Page) {
  const data = buildSampleData();
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  const notFound = (route: Route) =>
    json(route, { statusCode: 404, error: 'Not Found', message: 'No circle at that address' }, 404);

  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api\/v1\//, '').split('/');

    if (path[0] === 'events' && path[1] === 'stream') return route.fulfill({ status: 204 });

    if (path[0] === 'groups' && path.length === 1) {
      return json(
        route,
        data.groups
          .filter((group) => !group.inviteOnly)
          .map(({ members: _members, cycles: _cycles, ...circle }) => circle),
      );
    }
    if (path[0] === 'groups') {
      const group = data.groups.find((g) => g.address === path[1]);
      if (!group) return notFound(route);
      if (path[2] === 'activity') {
        return json(
          route,
          data.events
            .filter((e) => e.circleAddress === group.address)
            .sort((a, b) => b.ledger - a.ledger),
        );
      }
      if (path[2] === 'invites') return json(route, data.invites[group.address] ?? []);
      return json(route, group);
    }
    if (path[0] === 'members' && path[1]) return json(route, overviewFor(data.groups, path[1]));

    return notFound(route);
  });
}

/** `test` with the mocked backend installed on every page. */
export const test = base.extend<{ mockedBackend: void }>({
  mockedBackend: [
    async ({ page }, use) => {
      await mockBackend(page);
      await use();
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
