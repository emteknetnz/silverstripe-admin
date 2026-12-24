import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import {
  API_URL,
  PAGES,
  ROOT,
  ROUTER_BASE,
  installShell,
  json,
  resetShellDom,
  restoreShell,
} from '../../../esm/tests/shellHarness';

beforeEach(resetShellDom);

afterEach(restoreShell);

const bootWith = async (config: { siteName?: string; name?: string } = {}) => {
  const shell = installShell(PAGES.url);
  const root = {
    ...ROOT,
    config: {
      ...ROOT.config,
      ...(config.siteName === undefined ? {} : { siteName: config.siteName }),
      member: { ...ROOT.config.member, name: config.name ?? 'Jig Editor' },
    },
  };
  shell.answerWith(API_URL, () => json(200, root));
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  return shell;
};

const isFollowing = (first: Element, second: Element) =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

test('the user area shows the site name, the profile link and Log out in that order', async () => {
  await bootWith({ siteName: 'Jig site', name: 'Jig Editor' });
  const site = screen.getByText('Jig site');
  expect(screen.queryByRole('heading', { name: 'Jig site' })).toBeNull();
  expect(site.closest('a')).toBeNull();
  const profile = screen.getByRole('link', { name: 'Jig Editor' });
  expect(profile.getAttribute('href')).toBe(`${ROUTER_BASE}/myprofile`);
  const logout = screen.getByRole('link', { name: 'Log out' });
  expect(logout.getAttribute('href')).toBe(ROOT.config.logoutUrl);
  const navigation = screen.getByRole('navigation');
  const main = screen.getByRole('main');
  for (const element of [site, profile, logout]) {
    expect(navigation.contains(element)).toBe(false);
    expect(main.contains(element)).toBe(false);
  }
  expect(isFollowing(site, profile)).toBe(true);
  expect(isFollowing(profile, logout)).toBe(true);
  expect(isFollowing(logout, navigation)).toBe(true);
});

test('a member with an empty name gets the link text My profile', async () => {
  await bootWith({ siteName: 'Jig site', name: '' });
  const link = screen.getByRole('link', { name: 'My profile' });
  expect(link.getAttribute('href')).toBe(`${ROUTER_BASE}/myprofile`);
  const navigation = screen.getByRole('navigation');
  const main = screen.getByRole('main');
  const userLinks = screen
    .getAllByRole('link')
    .filter((element) => !navigation.contains(element) && !main.contains(element));
  expect(userLinks.filter((element) => (element.textContent ?? '').trim() === '')).toEqual([]);
});

test('the site name is shown as plain text', async () => {
  const shell = await bootWith({ siteName: '<b>Jig</b> & Co' });
  expect(screen.getAllByText('<b>Jig</b> & Co')).toHaveLength(1);
  expect(shell.root.querySelector('b')).toBeNull();
});

test('the recorded API root site name shows in the header', async () => {
  const shell = installShell(PAGES.url);
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  const siteName = ROOT.config.siteName;
  expect(typeof siteName).toBe('string');
  expect(siteName).not.toBe('');
  const element = screen.getByText(siteName);
  expect(screen.getByRole('navigation').contains(element)).toBe(false);
  expect(screen.getByRole('main').contains(element)).toBe(false);
});
