import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ErrorEnvelope, FormSchemaAnswer, PagedList } from '../../../contract/types';
import {
  API_URL,
  FIELDS,
  LAYOUTS,
  MENU,
  MENU_URL,
  NOT_FOUND,
  PAGES,
  RECORDS,
  ROOT,
  ROUTER_BASE,
  SCREEN_NOT_YET,
  SECTION_NOT_YET,
  addressOf,
  flush,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../esm/tests/shellHarness';
import {
  EDIT,
  NEW,
  RECORD,
  answer,
  answerKey,
  seedFreshFieldFiles,
  type Answers,
} from './recordFixtures';

const LAYOUT = readFixture<FormSchemaAnswer>('form-schema.fields-record-layout');

beforeEach(resetShellDom);

afterEach(restoreShell);

const boot = async (path: string) => {
  const shell = installShell(path);
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return shell;
};

const MODEL_RESOURCES = [FIELDS.url, `${FIELDS.url}${RECORDS}/`, `${FIELDS.url}${LAYOUTS}/`];

test('the menu lists every entry in order, as links to their url', async () => {
  await boot(PAGES.url);
  const navigation = await screen.findByRole('navigation');
  expect(within(navigation).getAllByRole('listitem')).toHaveLength(MENU.items.length);
  const links = within(navigation).getAllByRole('link');
  expect(links.map((link) => link.textContent)).toEqual(MENU.items.map((item) => item.title));
  expect(links.map((link) => link.getAttribute('href'))).toEqual(
    MENU.items.map((item) => item.url),
  );
});

test.each([
  { path: `${PAGES.url}edit/3`, active: PAGES.title },
  { path: `${FIELDS.url}${RECORDS}/`, active: FIELDS.title },
])('the menu link for $active carries aria-current at $path', async ({ path, active }) => {
  await boot(path);
  const main = await screen.findByRole('main');
  const navigation = await waitFor(() => {
    const menu = screen.getAllByRole('navigation').find((element) => !main.contains(element));
    if (!menu) {
      throw new Error('The menu navigation is not shown yet');
    }
    return menu;
  });
  await waitFor(() =>
    expect(
      within(navigation).getByRole('link', { name: active }).getAttribute('aria-current'),
    ).toBe('page'),
  );
  for (const { title } of MENU.items.filter((item) => item.title !== active)) {
    expect(within(navigation).getByRole('link', { name: title }).hasAttribute('aria-current')).toBe(
      false,
    );
  }
});

test.each([PAGES.url.slice(0, -1), PAGES.url, `${PAGES.url}edit/12`, `${PAGES.url}a/b/c`])(
  'a placeholder section shows its message at %s',
  async (path) => {
    await boot(path);
    const main = await screen.findByRole('main');
    expect(await within(main).findByText(SECTION_NOT_YET)).toBeTruthy();
    expect(screen.queryByText(NOT_FOUND)).toBeNull();
  },
);

test.each(MODEL_RESOURCES)('a model section shows its list, not a message, at %s', async (path) => {
  const shell = installShell(path);
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation((input, init) =>
    [addressOf(RECORDS), addressOf(LAYOUTS)].includes(new URL(urlOf(input), 'http://x').pathname)
      ? Promise.resolve(json(200, readFixture('paged-list.fields-records')))
      : original!(input, init),
  );
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  await waitFor(() =>
    expect(screen.getByRole('link', { name: FIELDS.title }).getAttribute('aria-current')).toBe(
      'page',
    ),
  );
  await shell.waitForReady();
  expect(screen.getAllByRole('main')).toHaveLength(1);
  expect(screen.queryByText(NOT_FOUND)).toBeNull();
  expect(screen.queryByText(SECTION_NOT_YET)).toBeNull();
  expect(screen.queryByText(SCREEN_NOT_YET)).toBeNull();
});

test.each([
  { path: `${FIELDS.url}${RECORDS}/5`, resource: RECORDS, id: '5', schema: EDIT },
  { path: `${FIELDS.url}${RECORDS}/new`, resource: RECORDS, id: 'new', schema: NEW },
  { path: `${FIELDS.url}${LAYOUTS}/7`, resource: LAYOUTS, id: '7', schema: LAYOUT },
])('a model section shows the record screen at $path', async ({ path, resource, id, schema }) => {
  const shell = installShell(path);
  const original = shell.fetchMock.getMockImplementation();
  const base = addressOf(resource);
  const answers: Answers = {
    [answerKey('GET', `${base}/${id}`)]: answer(RECORD),
    [answerKey('GET', `${base}/${id}/schema`)]: answer(schema),
  };
  shell.fetchMock.mockImplementation((input, init) => {
    const reply = answers[answerKey(init?.method ?? 'GET', urlOf(input))];
    return reply ? Promise.resolve(reply()) : original!(input, init);
  });
  await seedFreshFieldFiles(schema);
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  const main = await screen.findByRole('main');
  const title = FIELDS.resources?.find((entry) => entry.name === resource)?.title ?? '';
  await waitFor(() => {
    const tabs = within(main).queryByRole('navigation', { name: 'Resources' });
    const crumbs = within(main)
      .queryAllByRole('link', { name: title })
      .filter((link) => !tabs?.contains(link));
    expect(crumbs).toHaveLength(1);
  });
  expect(screen.queryByText(NOT_FOUND)).toBeNull();
  expect(screen.queryByText(SCREEN_NOT_YET)).toBeNull();
  await shell.waitForReady();
});

test.each([
  `${FIELDS.url}widgets/`,
  `${FIELDS.url}widgets/5`,
  `${FIELDS.url}${RECORDS}/5/extra`,
  `${ROUTER_BASE}/nonsense/`,
  `${ROUTER_BASE}/nonsense/1/2`,
])('any other URL shows the not-found message beside the menu at %s', async (path) => {
  const shell = await boot(path);
  const main = await screen.findByRole('main');
  expect(await within(main).findByText(NOT_FOUND)).toBeTruthy();
  expect(screen.queryByText(SCREEN_NOT_YET)).toBeNull();
  expect(screen.queryByText(SECTION_NOT_YET)).toBeNull();
  expect(
    within(screen.getByRole('navigation')).getByRole('link', {
      name: PAGES.title,
    }),
  ).toBeTruthy();
  await shell.waitForReady();
});

test('the shell layout holds the notice area', async () => {
  const shell = await boot(PAGES.url);
  await shell.waitForReady();
  const region = shell.root.querySelector('[aria-live="polite"]');
  expect(region).not.toBeNull();
  expect(shell.root.contains(region)).toBe(true);
});

test('the ready signal waits for the API root and then for the menu', async () => {
  const shell = installShell(PAGES.url);
  const releaseRoot = shell.defer(API_URL);
  const releaseMenu = shell.defer(MENU_URL);
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  await flush();
  expect(shell.root.hasAttribute('data-ss-ready')).toBe(false);
  await act(() => Promise.resolve(releaseRoot(200, ROOT)));
  await waitFor(() => expect(shell.menuCalls()).toBe(1));
  await flush();
  expect(shell.root.hasAttribute('data-ss-ready')).toBe(false);
  await act(() => Promise.resolve(releaseMenu(200, MENU)));
  await shell.waitForReady();
});

test('the ready signal is set only once the first screen is in the DOM', async () => {
  const shell = installShell(PAGES.url);
  let hasScreenAtReady: boolean | undefined;
  const observer = new MutationObserver(() => {
    if (hasScreenAtReady === undefined && shell.root.getAttribute('data-ss-ready') === 'true') {
      hasScreenAtReady = (shell.root.textContent ?? '').includes(SECTION_NOT_YET);
    }
  });
  observer.observe(shell.root, {
    attributes: true,
    attributeFilter: ['data-ss-ready'],
  });
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  observer.disconnect();
  expect(hasScreenAtReady).toBe(true);
});

test('a pending screen load, such as a slow dynamic import(), delays the ready signal', async () => {
  const shell = installShell(PAGES.url);
  const { screenLoadStarted, screenLoadFinished } = await import('../../../lib/probe');
  const { bootShell } = await import('../../../esm/bootShell');
  screenLoadStarted();
  act(() => {
    bootShell();
  });
  await screen.findByText(SECTION_NOT_YET);
  await flush();
  expect(shell.root.hasAttribute('data-ss-ready')).toBe(false);
  act(() => {
    screenLoadFinished();
  });
  await shell.waitForReady();
});

const WIDGET_URL = `${API_URL}/app/widgets/1`;

const bootRefusingDelete = async () => {
  const shell = await boot(PAGES.url);
  await shell.waitForReady();
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation((input, init) =>
    init?.method === 'DELETE' && urlOf(input) === WIDGET_URL
      ? Promise.resolve(json(403, readFixture<ErrorEnvelope>('error.sudo-required')))
      : original!(input, init),
  );
  const { callApi, ApiError } = await import('../../../lib/api/api');
  const pending = callApi('DELETE', WIDGET_URL).catch((caught: unknown) => caught);
  return { shell, pending, ApiError };
};

const expectDeclined = async (
  shell: Awaited<ReturnType<typeof boot>>,
  pending: Promise<unknown>,
  ApiError: new (...args: never[]) => Error,
) => {
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const error = await pending;
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 403, code: 'sudo_required' });
  const urls = shell.fetchMock.mock.calls.map(([input]) => urlOf(input));
  expect(urls.filter((url) => url === WIDGET_URL)).toHaveLength(1);
  expect(urls.filter((url) => url.endsWith('/framework/sudo-mode'))).toEqual([]);
};

test('the shell sudo dialog closes on Cancel, and the call throws', async () => {
  const { shell, pending, ApiError } = await bootRefusingDelete();
  const dialog = await screen.findByRole('dialog');
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(within(dialog).getByLabelText('Password')).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeTruthy();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await expectDeclined(shell, pending, ApiError);
});

test('the shell sudo dialog closes on Escape, and the call throws', async () => {
  const { shell, pending, ApiError } = await bootRefusingDelete();
  const dialog = await screen.findByRole('dialog');
  const password = within(dialog).getByLabelText('Password');
  await userEvent.click(password);
  // A browser sends both events. user-event sends keyCode 0 on keyup, and reactstrap closes on keyCode 27
  fireEvent.keyDown(password, { key: 'Escape', code: 'Escape', keyCode: 27 });
  fireEvent.keyUp(password, { key: 'Escape', code: 'Escape', keyCode: 27 });
  await expectDeclined(shell, pending, ApiError);
});

const SCREEN_ERROR = 'This screen could not be shown.';

/** Boots a list screen whose first row has no meta, so the screen throws while it renders */
const bootThrowingList = async () => {
  expectConsole('error', /The above error occurred/);
  expectConsole('error', 'React Router caught the following error during render');
  const shell = installShell(`${FIELDS.url}${RECORDS}/`);
  const original = shell.fetchMock.getMockImplementation();
  const list = readFixture<PagedList>('paged-list.fields-records');
  const [first, second] = list.items;
  const withoutMeta: Partial<typeof first> = { ...first };
  delete withoutMeta.meta;
  shell.fetchMock.mockImplementation((input, init) =>
    new URL(urlOf(input), 'http://x').pathname === addressOf(RECORDS)
      ? Promise.resolve(json(200, { ...list, items: [withoutMeta, second] }))
      : original!(input, init),
  );
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return screen.findByText(SCREEN_ERROR);
};

test('a screen that throws shows the message in role alert beside the menu and sends a probe event', async () => {
  const message = await bootThrowingList();
  const { getProbeEvents } = await import('../../../lib/probe');
  expect(message.closest('[role="alert"]')).not.toBeNull();
  expect(
    within(screen.getByRole('navigation'))
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(MENU.items.map((item) => item.title));
  const event = getProbeEvents().find((probeEvent) => probeEvent.type === 'error-boundary');
  expect(event?.type === 'error-boundary' ? event.message : '').toContain(
    'Cannot read properties of undefined',
  );
  expect(screen.queryByText(NOT_FOUND)).toBeNull();
});

test('after a screen error the menu still navigates to another section', async () => {
  await bootThrowingList();
  await userEvent.click(
    within(screen.getByRole('navigation')).getByRole('link', { name: PAGES.title }),
  );
  expect(await within(await screen.findByRole('main')).findByText(SECTION_NOT_YET)).toBeTruthy();
  expect(screen.queryByText(SCREEN_ERROR)).toBeNull();
  expect(window.location.pathname).toBe(PAGES.url);
});

test.each([ROUTER_BASE, `${ROUTER_BASE}/`])(
  'the router base at %s opens the first section with the location replaced',
  async (path) => {
    const shell = installShell(path);
    const { length } = window.history;
    const { bootShell } = await import('../../../esm/bootShell');
    act(() => {
      bootShell();
    });
    const main = await screen.findByRole('main');
    await waitFor(() => expect(window.location.pathname).toBe(PAGES.url));
    expect(await within(main).findByText(SECTION_NOT_YET)).toBeTruthy();
    expect(screen.queryByText(NOT_FOUND)).toBeNull();
    expect(window.history.length).toBe(length);
    expect(
      within(screen.getByRole('navigation'))
        .getByRole('link', { name: PAGES.title })
        .getAttribute('aria-current'),
    ).toBe('page');
    await shell.waitForReady();
  },
);

test('a link entry first in the menu is skipped when the router base opens a section', async () => {
  const shell = installShell(ROUTER_BASE);
  // The second entry gets no component file, so the shell has nothing to import for it
  shell.answerWith(MENU_URL, () =>
    json(200, {
      ...MENU,
      items: [
        { ...MENU.items[0], type: 'link' as const },
        { ...MENU.items[1], componentFile: undefined },
        ...MENU.items.slice(2),
      ],
    }),
  );
  const { length } = window.history;
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  const main = await screen.findByRole('main');
  await waitFor(() => expect(window.location.pathname).toBe(MENU.items[1].url));
  expect(await within(main).findByText(SECTION_NOT_YET)).toBeTruthy();
  expect(screen.queryByText(NOT_FOUND)).toBeNull();
  expect(window.history.length).toBe(length);
});

test('the router base shows the not-found message when every menu entry is a link', async () => {
  const shell = installShell(ROUTER_BASE);
  shell.answerWith(MENU_URL, () =>
    json(200, { ...MENU, items: MENU.items.map((item) => ({ ...item, type: 'link' as const })) }),
  );
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  const main = await screen.findByRole('main');
  expect(await within(main).findByText(NOT_FOUND)).toBeTruthy();
  expect(window.location.pathname).toBe(ROUTER_BASE);
  expect(screen.queryByText(SECTION_NOT_YET)).toBeNull();
  await shell.waitForReady();
});

test('the user area shows the member name and a plain log out link above the menu', async () => {
  const root = {
    ...ROOT,
    config: { ...ROOT.config, member: { ...ROOT.config.member, name: 'Jig Editor' } },
  };
  const shell = installShell(PAGES.url);
  shell.answerWith(API_URL, () => json(200, root));
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  const name = screen.getByText('Jig Editor');
  const logout = screen.getByRole('link', { name: 'Log out' });
  expect(logout.getAttribute('href')).toBe(ROOT.config.logoutUrl);
  const navigation = screen.getByRole('navigation');
  const main = screen.getByRole('main');
  for (const element of [name, logout]) {
    expect(navigation.contains(element)).toBe(false);
    expect(main.contains(element)).toBe(false);
  }
  expect(name.compareDocumentPosition(navigation) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
});
