import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { PagedList } from '../../../contract/types';
import {
  API_URL,
  FIELDS,
  MENU_URL,
  NOT_FOUND,
  RECORDS,
  SCREEN_NOT_YET,
  addressOf,
  flush,
  installShell,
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

const boot = async (path: string, answers: Answers, ...schemas: (typeof EDIT)[]) => {
  const shell = installShell(path);
  const original = shell.fetchMock.getMockImplementation();
  const calls: { method: string; path: string; body: unknown }[] = [];
  shell.fetchMock.mockImplementation((input, init) => {
    const method = init?.method ?? 'GET';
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
  return { shell, calls };
};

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

test('the edit route shows the record screen with its breadcrumbs and form', async () => {
  const { main } = await openEdit();
  expect(within(main).getByRole('heading', { level: 2, name: String(RECORD.Title) })).toBeTruthy();
  expect(within(main).getByRole('link', { name: RESOURCE_TITLE })).toBeTruthy();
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
  fireEvent.click(within(main).getByRole('link', { name: RESOURCE_TITLE }));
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
    within(main).getByRole('heading', { level: 2, name: `New ${RESOURCE_TITLE}` }),
  ).toBeTruthy();
  expect(within(main).getByRole('link', { name: RESOURCE_TITLE })).toBeTruthy();
  expect(within(main).getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(
    false,
  );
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
      level: 2,
      name: String(CREATED.Title),
    }),
  ).toBeTruthy();
});
