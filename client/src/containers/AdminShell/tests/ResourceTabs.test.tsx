import { cleanup, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, expect, test } from 'vitest';
import { MENU, ROUTER_BASE } from '../../../esm/tests/shellHarness';
import { ResourceTabs } from '../ResourceTabs';

const SECURITY = MENU.items.find((item) => item.title === 'Security');
if (!SECURITY?.resources) {
  throw new Error('The menu fixture has no Security entry with resources');
}
const RESOURCES = SECURITY.resources;

afterEach(cleanup);

const renderTabs = (resources: typeof RESOURCES, current: string) =>
  render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            path: '*',
            element: <ResourceTabs section="security" resources={resources} current={current} />,
          },
        ],
        {
          basename: ROUTER_BASE,
          initialEntries: [`${ROUTER_BASE}/security/${current}`],
          future: {
            v7_relativeSplatPath: true,
            v7_fetcherPersist: true,
            v7_normalizeFormMethod: true,
            v7_partialHydration: true,
            v7_skipActionErrorRevalidation: true,
          },
        },
      )}
      future={{ v7_startTransition: true }}
    />,
  );

test('three resources give three links in a navigation named Resources, the current one marked', () => {
  renderTabs(RESOURCES, 'groups');
  const navigation = screen.getByRole('navigation', { name: 'Resources' });
  const links = within(navigation).getAllByRole('link');
  expect(links.map((link) => link.textContent)).toEqual(RESOURCES.map((entry) => entry.title));
  expect(links.map((link) => link.getAttribute('href'))).toEqual(
    RESOURCES.map((entry) => `${ROUTER_BASE}/security/${entry.name}`),
  );
  expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([null, 'page', null]);
  expect(links.map((link) => link.hasAttribute('aria-current'))).toEqual([false, true, false]);
});

test.each([
  { label: 'one resource', resources: RESOURCES.slice(0, 1) },
  { label: 'no resources', resources: [] },
])('$label render no navigation', ({ resources }) => {
  renderTabs(resources, 'members');
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.queryAllByRole('link')).toHaveLength(0);
});
