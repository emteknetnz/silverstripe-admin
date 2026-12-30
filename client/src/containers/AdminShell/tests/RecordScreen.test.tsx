import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { PagedList } from '../../../contract/types';
import {
  API_URL,
  FIELDS,
  LAYOUTS,
  MENU,
  MENU_URL,
  NOT_FOUND,
  RECORDS,
  SCREEN_NOT_YET,
  addressOf,
  flush,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import {
  CREATED,
  CREATE_URL,
  EDIT,
  NEW,
  NEW_SCHEMA_URL,
  RECORD,
  RECORD_URL,
  RESOURCE_TITLE,
  SCHEMA_URL,
  answer,
  answerKey,
  createAnswers,
  editAnswers,
  pathOf,
  seedFreshFieldFiles,
  type Answers,
} from './recordFixtures';

beforeEach(resetShellDom);

afterEach(restoreShell);

const LIST = readFixture<PagedList>('paged-list.fields-records');
const TITLE = getFixtureField('Title');
const RECORD_PATH = `${FIELDS.url}${RECORDS}/${RECORD.ID}`;
const NEW_PATH = `${FIELDS.url}${RECORDS}/new`;
const NEW_TITLE = getFixtureField('Title', 'form-schema.fields-record-new');
const SHELL_PATHS = [API_URL, MENU_URL, NEW_SCHEMA_URL].map(pathOf);

const bootSeeded = async (
  path: string,
  answers: Answers,
  schemas: (typeof EDIT)[],
  seed?: () => void,
) => {
  const shell = installShell(path);
  seed?.();
  const original = shell.fetchMock.getMockImplementation();
  const calls: { method: string; path: string; body: unknown }[] = [];
  const urls: string[] = [];
  shell.fetchMock.mockImplementation((input, init) => {
    const method = init?.method ?? 'GET';
    urls.push(urlOf(input));
    calls.push({
      method,
      path: pathOf(urlOf(input)),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const reply = answers[answerKey(method, urlOf(input))];
    return reply ? Promise.resolve(reply()) : original!(input, init);
  });
  await seedFreshFieldFiles(...schemas);
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { shell, calls, urls };
};

const boot = (path: string, answers: Answers, ...schemas: (typeof EDIT)[]) =>
  bootSeeded(path, answers, schemas);

const openEdit = async (answers: Answers = {}) => {
  const booted = await boot(RECORD_PATH, { ...editAnswers(), ...answers }, EDIT);
  const main = await screen.findByRole('main');
  await within(main).findByRole('textbox', { name: TITLE.title });
  return { ...booted, main };
};

const openCreate = async (answers: Answers = {}, ...schemas: (typeof EDIT)[]) => {
  const booted = await boot(NEW_PATH, { ...createAnswers(), ...answers }, NEW, ...schemas);
  const main = await screen.findByRole('main');
  await within(main).findByRole('button', { name: 'Save' });
  await within(main).findByRole('textbox', { name: NEW_TITLE.title });
  return { ...booted, main };
};

const crumbOf = (main: HTMLElement) => {
  const tabs = within(main).queryByRole('navigation', { name: 'Resources' });
  const crumb = within(main)
    .getAllByRole('link', { name: RESOURCE_TITLE })
    .find((link) => !tabs?.contains(link));
  if (!crumb) {
    throw new Error(`The main region has no list crumb named ${RESOURCE_TITLE}`);
  }
  return crumb;
};

test('the edit route shows the record screen with its breadcrumbs and form', async () => {
  const { main } = await openEdit();
  expect(within(main).getByRole('heading', { level: 1, name: String(RECORD.Title) })).toBeTruthy();
  expect(crumbOf(main)).toBeTruthy();
  const back =
    within(main).queryByRole('link', { name: 'Back' }) ??
    within(main).queryByRole('button', { name: 'Back' });
  expect(back).not.toBeNull();
  expect(within(main).getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  expect(screen.queryByText(NOT_FOUND)).toBeNull();
  expect(screen.queryByText(SCREEN_NOT_YET)).toBeNull();
});

test('the list crumb goes back to the list without the unsaved-changes dialog', async () => {
  const { main } = await openEdit({ [answerKey('GET', addressOf(RECORDS))]: answer(LIST) });
  fireEvent.click(crumbOf(main));
  await waitFor(() =>
    expect(window.location.pathname).toMatch(new RegExp(`^${FIELDS.url}${RECORDS}/?$`)),
  );
  expect(await screen.findByRole('link', { name: String(LIST.items[0].Title) })).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the create route shows the create form with the New heading and reads no record', async () => {
  const { main, calls } = await openCreate();
  await flush();
  expect(
    within(main).getByRole('heading', {
      level: 1,
      name: `New ${FIELDS.resources?.[0].singular}`,
    }),
  ).toBeTruthy();
  expect(
    within(main).queryByRole('heading', { level: 1, name: `New ${RESOURCE_TITLE}` }),
  ).toBeNull();
  expect(crumbOf(main)).toBeTruthy();
  expect(
    within(main).getByRole('button', { name: 'Save' }).getAttribute('aria-disabled') === 'true',
  ).toBe(false);
  const reads = calls.filter((call) => call.method === 'GET').map((call) => call.path);
  expect(reads.filter((path) => !SHELL_PATHS.includes(path))).toEqual([]);
});

test('a create moves to the new record address without the unsaved-changes dialog', async () => {
  const { main, calls } = await openCreate(
    {
      [answerKey('POST', CREATE_URL)]: answer(CREATED, 201),
      [answerKey('GET', RECORD_URL)]: answer(CREATED),
      [answerKey('GET', SCHEMA_URL)]: answer(EDIT),
    },
    EDIT,
  );
  fireEvent.change(within(main).getByRole('textbox', { name: NEW_TITLE.title }), {
    target: { value: 'New title' },
  });
  fireEvent.click(within(main).getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(window.location.pathname).toBe(`${FIELDS.url}${RECORDS}/${CREATED.ID}`),
  );
  expect(screen.queryByText('You have unsaved changes. Leave this page?')).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  const posts = calls.filter((call) => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].path).toBe(pathOf(CREATE_URL));
  expect(posts[0].body).toMatchObject({ Title: 'New title' });
  expect(posts[0].body).not.toHaveProperty('ID');
  expect(
    await within(await screen.findByRole('main')).findByRole('heading', {
      level: 1,
      name: String(CREATED.Title),
    }),
  ).toBeTruthy();
});

test('the record is read at the menu resource module', async () => {
  const shell = installShell(RECORD_PATH);
  const menu = {
    ...MENU,
    items: MENU.items.map((item) =>
      item === FIELDS
        ? {
            ...item,
            resources: item.resources?.map((resource, index) =>
              index === 0 ? { ...resource, module: 'elsewhere' } : resource,
            ),
          }
        : item,
    ),
  };
  shell.answerWith(MENU_URL, () => json(200, menu));
  const elsewhere = `${API_URL}/elsewhere/${RECORDS}/${RECORD.ID}`;
  const answers: Answers = {
    [answerKey('GET', elsewhere)]: answer(RECORD),
    [answerKey('GET', `${elsewhere}/schema`)]: answer(EDIT),
  };
  const original = shell.fetchMock.getMockImplementation();
  const paths: string[] = [];
  shell.fetchMock.mockImplementation((input, init) => {
    paths.push(pathOf(urlOf(input)));
    const reply = answers[answerKey(init?.method ?? 'GET', urlOf(input))];
    return reply ? Promise.resolve(reply()) : original!(input, init);
  });
  await seedFreshFieldFiles(EDIT);
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  const main = await screen.findByRole('main');
  expect(
    await within(main).findByRole('heading', { level: 1, name: String(RECORD.Title) }),
  ).toBeTruthy();
  expect(paths).toContain(pathOf(elsewhere));
  expect(paths.some((path) => path.startsWith(pathOf(addressOf(RECORDS))))).toBe(false);
  expect(screen.queryByText(NOT_FOUND)).toBeNull();
});

test('the edit heading is the record meta title, not its Title', async () => {
  const titled = { ...RECORD, meta: { ...RECORD.meta, title: 'Heading from getTitle' } };
  const { main } = await openEdit({ [answerKey('GET', RECORD_URL)]: answer(titled) });
  expect(
    await within(main).findByRole('heading', { level: 1, name: 'Heading from getTitle' }),
  ).toBeTruthy();
  expect(within(main).queryByRole('heading', { level: 1, name: String(RECORD.Title) })).toBeNull();
});

test.each([
  { opener: 'the edit route', open: () => openEdit() },
  { opener: 'the create route', open: () => openCreate() },
])('$opener shows the resource tabs with its own resource current', async ({ open }) => {
  const { main } = await open();
  const links = within(within(main).getByRole('navigation', { name: 'Resources' })).getAllByRole(
    'link',
  );
  expect(links.map((link) => link.textContent)).toEqual(
    FIELDS.resources?.map((entry) => entry.title),
  );
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    `${FIELDS.url}${RECORDS}`,
    `${FIELDS.url}${LAYOUTS}`,
  ]);
  expect(links.map((link) => link.getAttribute('aria-current'))).toEqual(['page', null]);
});

const backLinkOf = (main: HTMLElement) => within(main).getByRole('link', { name: 'Back' });

test('the back link carries the listSearch it was given', async () => {
  await bootSeeded(RECORD_PATH, editAnswers(), [EDIT], () => {
    window.history.replaceState(
      { usr: { listSearch: '?offset=20&q=widget' }, key: 'seeded', idx: 0 },
      '',
      RECORD_PATH,
    );
  });
  const main = await screen.findByRole('main');
  await within(main).findByRole('textbox', { name: TITLE.title });
  expect(backLinkOf(main).getAttribute('href')).toBe(`${FIELDS.url}${RECORDS}?offset=20&q=widget`);
});

test('with no listSearch the back link goes to the bare list route', async () => {
  const { main } = await openEdit();
  expect(backLinkOf(main).getAttribute('href')).toBe(`${FIELDS.url}${RECORDS}`);
});

test('Back from a record opened from page 2 of a sorted search returns to that page', async () => {
  const query = '?offset=20&sort=-Title&q=widget';
  const { urls } = await boot(
    `${FIELDS.url}${RECORDS}${query}`,
    {
      ...editAnswers(),
      [answerKey('GET', addressOf(RECORDS))]: answer({ ...LIST, total: 45 }),
    },
    EDIT,
  );
  fireEvent.click(await screen.findByRole('link', { name: String(LIST.items[0].Title) }));
  const main = await screen.findByRole('main');
  await within(main).findByRole('textbox', { name: TITLE.title });
  expect(backLinkOf(main).getAttribute('href')).toBe(`${FIELDS.url}${RECORDS}${query}`);
  fireEvent.click(backLinkOf(main));
  await waitFor(() =>
    expect(window.location.pathname).toMatch(new RegExp(`^${FIELDS.url}${RECORDS}/?$`)),
  );
  expect(window.location.search).toBe(query);
  await screen.findByText('Showing 21 to 22 of 45');
  const lists = urls
    .map((url) => new URL(url, 'http://x'))
    .filter((url) => url.pathname === pathOf(addressOf(RECORDS)));
  const last = lists[lists.length - 1].searchParams;
  expect(last.get('offset')).toBe('20');
  expect(last.get('sort')).toBe('-Title');
  expect(last.get('q')).toBe('widget');
  expect(screen.queryByRole('dialog')).toBeNull();
});

const bootWithListSearch = async () => {
  await bootSeeded(RECORD_PATH, editAnswers(), [EDIT], () => {
    window.history.replaceState(
      { usr: { listSearch: '?offset=20&q=widget' }, key: 'seeded', idx: 0 },
      '',
      RECORD_PATH,
    );
  });
  const main = await screen.findByRole('main');
  await within(main).findByRole('textbox', { name: TITLE.title });
  return main;
};

test('the resource crumb carries the listSearch it was given', async () => {
  const main = await bootWithListSearch();
  expect(crumbOf(main).getAttribute('href')).toBe(`${FIELDS.url}${RECORDS}?offset=20&q=widget`);
});

test('with no listSearch the resource crumb goes to the bare list route', async () => {
  const { main } = await openEdit();
  expect(crumbOf(main).getAttribute('href')).toBe(`${FIELDS.url}${RECORDS}`);
});

test('the resource tabs stay bare when the record screen has a listSearch', async () => {
  const main = await bootWithListSearch();
  const tabs = within(within(main).getByRole('navigation', { name: 'Resources' })).getAllByRole(
    'link',
  );
  expect(tabs.map((link) => link.getAttribute('href'))).toEqual([
    `${FIELDS.url}${RECORDS}`,
    `${FIELDS.url}${LAYOUTS}`,
  ]);
});

test('the edit screen sets the browser title and holds one h1', async () => {
  document.title = 'Admin';
  await openEdit();
  await waitFor(() => expect(document.title).toBe('First record - Fields Records'));
  const headings = screen.getAllByRole('heading', { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe('First record');
});

test('the create screen sets the browser title and holds one h1', async () => {
  document.title = 'Admin';
  await openCreate();
  await waitFor(() => expect(document.title).toBe('New Fields Record - Fields Records'));
  const headings = screen.getAllByRole('heading', { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe('New Fields Record');
});

test('a Delete from the edit screen goes to the list and shows the delete toast', async () => {
  const { main, calls } = await openEdit({
    [answerKey('DELETE', RECORD_URL)]: () => new Response(null, { status: 204 }),
    [answerKey('GET', addressOf(RECORDS))]: answer(LIST),
  });
  fireEvent.click(within(main).getByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  await waitFor(() =>
    expect(window.location.pathname).toMatch(new RegExp(`^${FIELDS.url}${RECORDS}/?$`)),
  );
  expect(await screen.findByText('Deleted Fields Record "First record"')).toBeTruthy();
  const deletes = calls.filter((call) => call.method === 'DELETE');
  expect(deletes.map((call) => call.path)).toEqual([pathOf(RECORD_URL)]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByText('You have unsaved changes. Leave this page?')).toBeNull();
});

test('a save keeps the address and asks nothing about text typed during it', async () => {
  let release: (response: Response) => void = () => {};
  const held = new Promise<Response>((resolve) => {
    release = resolve;
  });
  const after = structuredClone(EDIT);
  after.state.fields.forEach((entry) => {
    if (entry.name === 'Title') {
      entry.value = 'One';
    }
  });
  let schemaReads = 0;
  await boot(
    `${RECORD_PATH}?tab=Root_Main`,
    {
      ...editAnswers(),
      [answerKey('GET', SCHEMA_URL)]: () => answer(schemaReads++ === 0 ? EDIT : after)(),
      [answerKey('PATCH', RECORD_URL)]: () => held,
    },
    EDIT,
  );
  const main = await screen.findByRole('main');
  const titleBox = await within(main).findByRole<HTMLInputElement>('textbox', {
    name: TITLE.title,
  });
  fireEvent.change(titleBox, { target: { value: 'One' } });
  fireEvent.click(within(main).getByRole('button', { name: 'Save' }));
  fireEvent.change(titleBox, { target: { value: 'Two' } });
  await act(async () => {
    release(await answer({ ...RECORD, Title: 'One' })());
  });
  await waitFor(() =>
    expect(within(main).getByRole('button', { name: 'Save' }).getAttribute('aria-busy')).toBeNull(),
  );
  await flush();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(within(main).getByRole<HTMLInputElement>('textbox', { name: TITLE.title }).value).toBe(
    'Two',
  );
  expect(window.location.search).toBe('?tab=Root_Main');
  expect(window.location.pathname).toBe(RECORD_PATH);
});
