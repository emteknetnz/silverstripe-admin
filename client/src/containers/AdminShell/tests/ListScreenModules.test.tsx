import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { PagedList } from '../../../contract/types';
import {
  API_URL,
  MENU,
  ROUTER_BASE,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../esm/tests/shellHarness';

beforeEach(resetShellDom);

afterEach(restoreShell);

const LIST = readFixture<PagedList>('paged-list.fields-records');

const textsOf = (elements: HTMLElement[]) => elements.map((element) => element.textContent);

test('the Security list screen shows the Users, Groups and Roles tabs with Users current', async () => {
  const security = MENU.items.find((item) => item.title === 'Security');
  if (!security?.resources)
    throw new Error('The menu fixture has no Security entry with resources');
  const shell = installShell(security.url);
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation((input, init) =>
    new URL(urlOf(input), 'http://x').pathname === `${API_URL}/framework/members`
      ? Promise.resolve(json(200, LIST))
      : original!(input, init),
  );
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  const main = await screen.findByRole('main');
  const navigation = await within(main).findByRole('navigation', { name: 'Resources' });
  const links = within(navigation).getAllByRole('link');
  expect(textsOf(links)).toEqual(['Users', 'Groups', 'Roles']);
  expect(links.map((link) => link.getAttribute('href'))).toEqual(
    security.resources.map((entry) => `${ROUTER_BASE}/security/${entry.name}`),
  );
  expect(links.map((link) => link.getAttribute('aria-current'))).toEqual(['page', null, null]);
});
