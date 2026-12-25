import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ErrorEnvelope, LightItem, PagedList } from '../../../../contract/types';
import {
  FIELDS,
  RECORDS,
  addressOf,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../../esm/tests/shellHarness';
import {
  EDIT,
  RECORD,
  answer,
  answerKey,
  seedFreshFieldFiles,
  type Answers,
} from '../../tests/recordFixtures';

beforeEach(resetShellDom);

afterEach(() => {
  vi.restoreAllMocks();
  restoreShell();
});

const RECORDS_PATH = addressOf(RECORDS);
const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
const RECORDS_TITLE = FIELDS.resources?.[0].title;
const LIST = readFixture<PagedList>('paged-list.fields-records');
const SUDO = readFixture<ErrorEnvelope>('error.sudo-required');
const FORBIDDEN = {
  ...SUDO,
  errors: SUDO.errors.map((item) => ({ ...item, code: 'forbidden' })),
};
const [FIRST, SECOND] = LIST.items;

type Deletion = { method: string; pathname: string };

type Options = {
  path?: string;
  list?: () => PagedList | Promise<PagedList>;
  deleteAnswer?: () => Response;
};

const boot = async (options: Options = {}) => {
  const shell = installShell(options.path ?? RECORDS_ROUTE);
  const listRequests: URL[] = [];
  const deletions: Deletion[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    if (init?.method === 'DELETE' && url.pathname.startsWith(`${RECORDS_PATH}/`)) {
      deletions.push({ method: init.method, pathname: url.pathname });
      return (options.deleteAnswer ?? (() => new Response(null, { status: 204 })))();
    }
    if (url.pathname !== RECORDS_PATH) {
      return original!(input, init);
    }
    listRequests.push(url);
    const body = await (options.list ?? (() => LIST))();
    return json(200, { ...body, offset: Number(url.searchParams.get('offset') ?? 0) });
  });
  const { bootShell } = await import('../../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { shell, listRequests, deletions };
};

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForBodyRows = (count = 2) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const actionsCell = (row: HTMLElement) => within(row).getAllByRole('cell').at(-1)!;

const buttonTexts = (row: HTMLElement) =>
  within(actionsCell(row))
    .queryAllByRole('button')
    .map((button) => button.textContent);

const caption = () => screen.getByRole('table', { name: RECORDS_TITLE }).querySelector('caption')!;

const withCan = (item: LightItem, can: Record<string, boolean>): LightItem => ({
  ...item,
  meta: { ...item.meta, can: { ...item.meta.can, ...can } },
});

test('"Add" is a router link to the new page when the list can create', async () => {
  await boot();
  await waitForBodyRows();
  expect(screen.getByRole('link', { name: 'Add' }).getAttribute('href')).toBe(
    `${RECORDS_ROUTE}new`,
  );
  expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
});

test.each([
  { scenario: 'can.create is false', list: { ...LIST, can: { view: true, create: false } } },
  { scenario: 'can is missing', list: { ...LIST, can: undefined } },
])('"Add" is absent when $scenario', async ({ list }) => {
  await boot({ list: () => list });
  await waitForBodyRows();
  expect(screen.queryByRole('link', { name: 'Add' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
  expect(screen.getByRole('link', { name: 'First record' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Second record' })).toBeTruthy();
});

test('each row actions cell holds Edit then Delete as type=button buttons', async () => {
  await boot();
  await waitForBodyRows();
  bodyRows().forEach((row) => {
    const buttons = within(actionsCell(row)).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual(['Edit', 'Delete']);
    buttons.forEach((button) => expect(button.getAttribute('type')).toBe('button'));
    expect(within(actionsCell(row)).queryAllByRole('link')).toEqual([]);
    within(row)
      .getAllByRole('cell')
      .slice(0, -1)
      .forEach((cell) => expect(within(cell).queryAllByRole('button')).toEqual([]));
  });
});

test.each([
  { flag: 'edit', first: ['View', 'Delete'] },
  { flag: 'delete', first: ['Edit'] },
])('"$flag" is hidden by meta.can.$flag false', async ({ flag, first }) => {
  await boot({
    list: () => ({ ...LIST, items: [withCan(FIRST, { [flag]: false }), SECOND] }),
  });
  await waitForBodyRows();
  const rows = bodyRows();
  expect(buttonTexts(rows[0])).toEqual(first);
  expect(buttonTexts(rows[1])).toEqual(['Edit', 'Delete']);
});

test('a row with neither flag shows only View', async () => {
  await boot({
    list: () => ({
      ...LIST,
      items: [withCan(FIRST, { edit: false, delete: false }), SECOND],
    }),
  });
  await waitForBodyRows();
  const rows = bodyRows();
  expect(buttonTexts(rows[0])).toEqual(['View']);
  expect(actionsCell(rows[0]).textContent).toBe('View');
  expect(buttonTexts(rows[1])).toEqual(['Edit', 'Delete']);
});

test('Edit navigates to the edit page without reloading', async () => {
  const { shell, deletions } = await boot();
  await waitForBodyRows();
  const answers: Answers = {
    [answerKey('GET', `${RECORDS_PATH}/${FIRST.ID}`)]: answer(RECORD),
    [answerKey('GET', `${RECORDS_PATH}/${FIRST.ID}/schema`)]: answer(EDIT),
  };
  const listing = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation((input, init) => {
    const reply = answers[answerKey(init?.method ?? 'GET', urlOf(input))];
    return reply ? Promise.resolve(reply()) : listing!(input, init);
  });
  await seedFreshFieldFiles(EDIT);
  await userEvent.click(within(actionsCell(bodyRows()[0])).getByRole('button', { name: 'Edit' }));
  await waitFor(() => expect(window.location.pathname).toBe(`${RECORDS_ROUTE}${FIRST.ID}`));
  expect(shell.rootCalls()).toBe(1);
  expect(deletions).toEqual([]);
});

test('Edit carries the list query string in the route state', async () => {
  const query = '?offset=20&sort=-Title&q=widget';
  const { shell } = await boot({
    path: `${RECORDS_ROUTE}${query}`,
    list: () => ({ ...LIST, total: 45 }),
  });
  await waitForBodyRows();
  const answers: Answers = {
    [answerKey('GET', `${RECORDS_PATH}/${FIRST.ID}`)]: answer(RECORD),
    [answerKey('GET', `${RECORDS_PATH}/${FIRST.ID}/schema`)]: answer(EDIT),
  };
  const listing = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation((input, init) => {
    const reply = answers[answerKey(init?.method ?? 'GET', urlOf(input))];
    return reply ? Promise.resolve(reply()) : listing!(input, init);
  });
  await seedFreshFieldFiles(EDIT);
  await userEvent.click(within(actionsCell(bodyRows()[0])).getByRole('button', { name: 'Edit' }));
  await waitFor(() => expect(window.location.pathname).toBe(`${RECORDS_ROUTE}${FIRST.ID}`));
  expect(window.history.state).toMatchObject({ usr: { listSearch: query } });
  const main = await screen.findByRole('main');
  const back = await within(main).findByRole('link', { name: 'Back' });
  expect(back.getAttribute('href')).toBe(`${FIELDS.url}${RECORDS}${query}`);
  expect(shell.rootCalls()).toBe(1);
});

test('View on a read-only row opens the record page with the list place', async () => {
  const query = '?offset=20&sort=-Title&q=widget';
  const { shell, deletions } = await boot({
    path: `${RECORDS_ROUTE}${query}`,
    list: () => ({ ...LIST, total: 45, items: [withCan(FIRST, { edit: false }), SECOND] }),
  });
  await waitForBodyRows();
  const answers: Answers = {
    [answerKey('GET', `${RECORDS_PATH}/${FIRST.ID}`)]: answer(RECORD),
    [answerKey('GET', `${RECORDS_PATH}/${FIRST.ID}/schema`)]: answer(EDIT),
  };
  const listing = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation((input, init) => {
    const reply = answers[answerKey(init?.method ?? 'GET', urlOf(input))];
    return reply ? Promise.resolve(reply()) : listing!(input, init);
  });
  await seedFreshFieldFiles(EDIT);
  const cell = actionsCell(bodyRows()[0]);
  const view = within(cell).getByRole('button', { name: 'View' });
  expect(view.getAttribute('type')).toBe('button');
  expect(within(cell).queryByRole('button', { name: 'Edit' })).toBeNull();
  await userEvent.click(view);
  await waitFor(() => expect(window.location.pathname).toBe(`${RECORDS_ROUTE}${FIRST.ID}`));
  expect(window.history.state).toMatchObject({ usr: { listSearch: query } });
  expect(shell.rootCalls()).toBe(1);
  expect(deletions).toEqual([]);
});

test('Delete asks in the row with focus on Cancel, and Cancel restores Delete with focus', async () => {
  const confirm = vi.spyOn(window, 'confirm');
  const { deletions } = await boot();
  await waitForBodyRows();
  const [row] = bodyRows();
  await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
  expect(within(row).queryByRole('button', { name: 'Delete' })).toBeNull();
  const confirmButton = within(row).getByRole('button', { name: 'Confirm delete' });
  const cancel = within(row).getByRole('button', { name: 'Cancel' });
  expect(confirmButton.getAttribute('type')).toBe('button');
  expect(cancel.getAttribute('type')).toBe('button');
  expect(document.activeElement).toBe(cancel);
  expect(buttonTexts(bodyRows()[1])).toEqual(['Edit', 'Delete']);
  expect(screen.getAllByRole('button', { name: 'Confirm delete' })).toHaveLength(1);
  expect(confirm).not.toHaveBeenCalled();
  expect(deletions).toEqual([]);
  await userEvent.click(cancel);
  expect(within(row).queryByRole('button', { name: 'Confirm delete' })).toBeNull();
  expect(within(row).queryByRole('button', { name: 'Cancel' })).toBeNull();
  const restored = within(row).getByRole('button', { name: 'Delete' });
  expect(document.activeElement).toBe(restored);
  expect(deletions).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe('');
});

test('a confirmed delete sends DELETE, re-reads the list, focuses the caption and announces the row', async () => {
  let isDeleted = false;
  const { listRequests, deletions } = await boot({
    list: () => (isDeleted ? { ...LIST, items: [SECOND], total: 1 } : LIST),
    deleteAnswer: () => {
      isDeleted = true;
      return new Response(null, { status: 204 });
    },
  });
  await waitForBodyRows();
  const before = listRequests.length;
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Delete' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
  await waitForBodyRows(1);
  expect(deletions).toEqual([{ method: 'DELETE', pathname: `${RECORDS_PATH}/${FIRST.ID}` }]);
  expect(listRequests.length).toBeGreaterThan(before);
  expect(screen.getByRole('link', { name: 'Second record' })).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(caption()));
  expect(caption().tabIndex).toBe(-1);
  expect(screen.getByRole('status').textContent).toBe('Deleted First record');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('the status element is present and empty from the first render', async () => {
  let release: (list: PagedList) => void = () => {};
  const pending = new Promise<PagedList>((resolveList) => {
    release = resolveList;
  });
  const { listRequests } = await boot({ list: () => pending });
  await waitFor(() => expect(listRequests).toHaveLength(1));
  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toBe('');
  act(() => {
    release(LIST);
  });
  await waitForBodyRows();
  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toBe('');
});

test.each([
  { scenario: 'an empty string', title: '' },
  { scenario: 'null', title: null },
])('the row label is "Item <ID>" when the first column is $scenario', async ({ title }) => {
  let isDeleted = false;
  const untitled = { ...SECOND, Title: title, meta: { ...SECOND.meta, title: '' } } as LightItem;
  const { deletions } = await boot({
    list: () => ({
      ...LIST,
      items: isDeleted ? [FIRST] : [FIRST, untitled],
      total: isDeleted ? 1 : 2,
    }),
    deleteAnswer: () => {
      isDeleted = true;
      return new Response(null, { status: 204 });
    },
  });
  await waitForBodyRows();
  await userEvent.click(within(bodyRows()[1]).getByRole('button', { name: 'Delete' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
  await waitForBodyRows(1);
  expect(deletions).toEqual([{ method: 'DELETE', pathname: `${RECORDS_PATH}/${SECOND.ID}` }]);
  expect(screen.getByRole('status').textContent).toBe(`Deleted Item ${SECOND.ID}`);
  await waitFor(() => expect(document.activeElement).toBe(caption()));
});

test('a failed delete shows an alert, keeps the status, moves no focus and keeps the rows', async () => {
  const { deletions } = await boot({ deleteAnswer: () => json(403, FORBIDDEN) });
  await waitForBodyRows();
  const [row] = bodyRows();
  await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
  await userEvent.click(within(row).getByRole('button', { name: 'Confirm delete' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('Confirm your password to make this change.');
  expect(deletions).toEqual([{ method: 'DELETE', pathname: `${RECORDS_PATH}/${FIRST.ID}` }]);
  expect(screen.getByRole('status').textContent).toBe('');
  const confirmButton = within(row).getByRole('button', { name: 'Confirm delete' });
  expect(within(row).getByRole('button', { name: 'Cancel' })).toBeTruthy();
  expect(document.activeElement).toBe(confirmButton);
  expect(document.activeElement).not.toBe(caption());
  expect(bodyRows()).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'First record' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Second record' })).toBeTruthy();
  expect(screen.getByRole('table', { name: RECORDS_TITLE })).toBeTruthy();
});

test('a row delete answered sudo_required shows the shell prompt and, after the password, deletes', async () => {
  let isDeleted = false;
  let deleteCalls = 0;
  const { shell, deletions } = await boot({
    list: () => (isDeleted ? { ...LIST, items: [SECOND], total: 1 } : LIST),
    deleteAnswer: () => {
      if (deleteCalls++ === 0) {
        return json(403, SUDO);
      }
      isDeleted = true;
      return new Response(null, { status: 204 });
    },
  });
  await waitForBodyRows();
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Delete' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
  const dialog = await screen.findByRole('dialog');
  expect(deletions).toHaveLength(1);
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  await userEvent.type(within(dialog).getByLabelText('Password'), 'secret-pass');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
  await waitForBodyRows(1);
  const deletion = { method: 'DELETE', pathname: `${RECORDS_PATH}/${FIRST.ID}` };
  expect(deletions).toEqual([deletion, deletion]);
  const sudoCalls = shell.fetchMock.mock.calls.filter(
    ([input, init]) =>
      init?.method === 'POST' &&
      new URL(urlOf(input), 'http://x').pathname.endsWith('/framework/sudo-mode'),
  );
  expect(sudoCalls).toHaveLength(1);
  expect(sudoCalls[0][1]?.body).toBe('{"password":"secret-pass"}');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('Deleted First record');
  expect(screen.queryByRole('alert')).toBeNull();
});
