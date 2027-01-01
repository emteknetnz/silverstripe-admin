import { onlineManager } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { flush, json } from '../../../../esm/tests/shellHarness';
import { ApiError } from '../../../../lib/api/api';
import ToastsContainer, { ToastsProvider } from '../../../ToastsContainer/ToastsContainer';
import { defer } from '../../tests/recordHarness';
import { sendBatch } from '../useBatchActions';
import {
  ANSWER,
  DEFAULT_ACTION,
  LIST,
  LIST_URL,
  REFUSED,
  answerDialog,
  answerFor,
  check,
  cleanUp,
  clickAction,
  expectNotices,
  holdPrompt,
  readChecked,
  readNotices,
  readQuestion,
  renderList,
  reply,
  runAction,
  stubFetch,
} from './batchActionsHarness';

afterEach(cleanUp);

const CONNECTION_FAILED = 'The server could not be reached. Try again.';
const PUBLISH_PATH = `${LIST_URL}:publish`;

test.each([
  { name: 'a dangerous action', isDangerous: true, confirmClass: 'btn-danger' },
  { name: 'an action', isDangerous: undefined, confirmClass: 'btn-primary' },
])('$name asks, sends the checked rows and reads the list again', async (row) => {
  const answer = answerFor([1, 3]);
  const server = stubFetch(reply(answer));
  const { onChanged } = await renderList({
    actions: [{ ...DEFAULT_ACTION, isDangerous: row.isDangerous }],
  });
  await check('News', 'About us');
  await clickAction();
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('heading', { name: 'Change' })).toBeTruthy();
  expect(await readQuestion()).toEqual(['You have 2 selected.', '', 'Go on?']);
  const confirm = within(dialog).getByRole('button', { name: 'Change' });
  expect(confirm.classList.contains(row.confirmClass)).toBe(true);
  expect(server.posts()).toEqual([]);
  await answerDialog();
  await expectNotices('Changed 2.');
  expect(server.posts()).toHaveLength(1);
  expect(server.posts()[0].path).toBe(PUBLISH_PATH);
  expect(server.posts()[0].body).toEqual({ ids: [1, 3] });
  expect(onChanged.mock.calls).toEqual([['publish', answer]]);
  await waitFor(() => expect(readChecked()).toEqual([]));
  expect(server.listReads()).toBe(2);
});

test('the notice counts removed records', async () => {
  stubFetch(reply(answerFor([1], { removed: [3] })));
  await renderList();
  await check('About us', 'News');
  await runAction();
  await expectNotices('Changed 2.');
});

test('rows that the action does not take are left out and named in the question', async () => {
  const server = stubFetch(reply(answerFor([1, 3])));
  await renderList({
    actions: [{ ...DEFAULT_ACTION, canApply: (row) => row.ID !== 2 && row.ID !== 4 }],
  });
  await check('About us', 'Contact us', 'News', 'Old address');
  await clickAction();
  expect(await readQuestion()).toEqual(['You have 4 selected.', '', 'Go on?', '', '2 left out.']);
  await answerDialog();
  await waitFor(() => expect(server.posts()).toHaveLength(1));
  await flush();
  expect(server.posts()[0].body).toEqual({ ids: [1, 3] });
});

test('an action that takes no checked row asks and sends nothing', async () => {
  const server = stubFetch(reply(answerFor([1])));
  const prompt = vi.fn(() => Promise.resolve('Sure?'));
  const { onChanged } = await renderList({
    actions: [{ ...DEFAULT_ACTION, canApply: () => false, prompt }],
  });
  await check('About us');
  await clickAction();
  await flush();
  expect(readNotices()).toEqual(['None of them.']);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(prompt).not.toHaveBeenCalled();
  expect(server.posts()).toEqual([]);
  expect(server.listReads()).toBe(1);
  expect(readChecked()).toEqual(['About us']);
  expect(onChanged).not.toHaveBeenCalled();
});

test('a promised question gets the rows taken and shows as it is', async () => {
  const server = stubFetch(reply(answerFor([1, 3])));
  const held = holdPrompt();
  await renderList({
    actions: [{ ...DEFAULT_ACTION, canApply: (row) => row.ID !== 2, prompt: held.prompt }],
  });
  await check('About us', 'Contact us', 'News');
  await clickAction();
  await flush();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(server.posts()).toEqual([]);
  expect(held.prompt).toHaveBeenCalledTimes(1);
  expect(held.prompt.mock.calls[0][0].map(({ ID }) => ID)).toEqual([1, 3]);
  held.resolve('Delete "{num} days"?');
  expect(await readQuestion()).toEqual(['Delete "{num} days"?', '', '1 left out.']);
  await answerDialog();
  await waitFor(() => expect(server.posts()).toHaveLength(1));
  await flush();
  expect(server.posts()[0].body).toEqual({ ids: [1, 3] });
});

test('a question that rejects shows its message, and the next try works', async () => {
  const server = stubFetch(reply(answerFor([1])));
  const prompt = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(new Error('The question failed.'))
    .mockResolvedValue('Sure?');
  const { onChanged } = await renderList({ actions: [{ ...DEFAULT_ACTION, prompt }] });
  await check('About us');
  await clickAction();
  await expectNotices('The question failed.');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(server.posts()).toEqual([]);
  expect(server.listReads()).toBe(1);
  expect(readChecked()).toEqual(['About us']);
  expect(onChanged).not.toHaveBeenCalled();
  await clickAction();
  expect(await readQuestion()).toEqual(['Sure?']);
  await answerDialog();
  await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
  expect(server.posts()).toHaveLength(1);
});

test('a click while a question loads does nothing', async () => {
  const server = stubFetch(reply(answerFor([1])));
  const held = holdPrompt();
  await renderList({
    actions: [
      { ...DEFAULT_ACTION, name: 'archive', label: 'Remove', prompt: held.prompt },
      DEFAULT_ACTION,
    ],
  });
  await check('About us');
  await clickAction('Remove');
  await clickAction('Remove');
  await clickAction('Change');
  await flush();
  expect(held.prompt).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(readNotices()).toEqual([]);
  held.resolve('Sure?');
  await screen.findByRole('dialog');
  await flush();
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(within(screen.getByRole('dialog')).getByRole('heading', { name: 'Remove' })).toBeTruthy();
  expect(server.posts()).toEqual([]);
  await answerDialog('Cancel');
  await flush();
  expect(readChecked()).toEqual(['About us']);
  await clickAction('Change');
  expect(await readQuestion()).toEqual(['You have 1 selected.', '', 'Go on?']);
  expect(within(screen.getByRole('dialog')).getByRole('heading', { name: 'Change' })).toBeTruthy();
});

test.each([
  { name: 'resolves', isRejected: false },
  { name: 'rejects', isRejected: true },
])('a question that $name after the list left the screen is dropped', async ({ isRejected }) => {
  const server = stubFetch(reply(answerFor([1])));
  const held = holdPrompt();
  const { onChanged, update } = await renderList({
    actions: [{ ...DEFAULT_ACTION, prompt: held.prompt }],
  });
  await check('About us');
  await clickAction();
  update({ isShown: false });
  if (isRejected) {
    held.reject(new Error('The question failed.'));
  } else {
    held.resolve('Sure?');
  }
  await flush();
  expect(held.prompt).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(readNotices()).toEqual([]);
  expect(server.posts()).toEqual([]);
  expect(onChanged).not.toHaveBeenCalled();
});

test('Cancel sends nothing and keeps the rows checked', async () => {
  const server = stubFetch(reply(answerFor([1, 3])));
  const { onChanged } = await renderList();
  await check('About us', 'News');
  await clickAction();
  await answerDialog('Cancel');
  await flush();
  expect(server.posts()).toEqual([]);
  expect(readNotices()).toEqual([]);
  expect(server.listReads()).toBe(1);
  expect(readChecked()).toEqual(['About us', 'News']);
  expect(onChanged).not.toHaveBeenCalled();
});

test.each([
  {
    name: 'one item',
    answer: ANSWER,
    notice: 'Changed 1. Contact us: You cannot run this action.',
  },
  {
    name: 'all items',
    answer: answerFor([], {
      removed: [],
      errors: [
        { ...ANSWER.errors[0], id: 2, value: 'The action failed.' },
        { ...ANSWER.errors[0], id: 1, value: 'You cannot run this action.' },
      ],
    }),
    notice: 'Changed 0. Contact us: The action failed. About us: You cannot run this action.',
  },
])('a refusal of $name is named by the title of its row', async ({ answer, notice }) => {
  const server = stubFetch(reply(answer));
  const { onChanged } = await renderList();
  await check('About us', 'Contact us');
  await runAction();
  await expectNotices(notice);
  expect(onChanged).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(readChecked()).toEqual([]));
  expect(server.listReads()).toBe(2);
});

test('a refused request keeps the rows checked, and a second run succeeds', async () => {
  const server = stubFetch(reply(REFUSED, 422), reply(answerFor([1, 3])));
  const { onChanged } = await renderList();
  await check('About us', 'News');
  await runAction();
  await expectNotices('The batch was refused.');
  expect(server.listReads()).toBe(1);
  expect(readChecked()).toEqual(['About us', 'News']);
  expect(onChanged).not.toHaveBeenCalled();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Change' }).disabled).toBe(false);
  await runAction();
  await waitFor(() => expect(readNotices()).toContain('Changed 2.'));
  await waitFor(() => expect(readChecked()).toEqual([]));
  expect(server.posts().map(({ body }) => body)).toEqual([{ ids: [1, 3] }, { ids: [1, 3] }]);
  expect(onChanged).toHaveBeenCalledTimes(1);
  expect(server.listReads()).toBe(2);
});

test('a lost connection keeps the selection', async () => {
  const server = stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
  const { onChanged } = await renderList();
  await check('About us');
  onlineManager.setOnline(false);
  await runAction();
  await expectNotices(CONNECTION_FAILED);
  expect(server.posts()).toHaveLength(1);
  expect(readChecked()).toEqual(['About us']);
  expect(onChanged).not.toHaveBeenCalled();
  onlineManager.setOnline(true);
  await flush();
  expect(server.posts()).toHaveLength(1);
});

test('nothing is said or read before the answer comes', async () => {
  const held = defer();
  const server = stubFetch(() => held.pending);
  const { onChanged } = await renderList();
  await check('About us');
  await runAction();
  await flush();
  await check('News');
  expect(readNotices()).toEqual([]);
  expect(onChanged).not.toHaveBeenCalled();
  expect(server.listReads()).toBe(1);
  expect(server.posts().map(({ body }) => body)).toEqual([{ ids: [1] }]);
  held.release(json(200, answerFor([1])));
  await expectNotices('Changed 1.');
  expect(onChanged).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(readChecked()).toEqual([]));
  expect(server.listReads()).toBe(2);
});

test('an answer that comes after the list left the screen is still told', async () => {
  const held = defer();
  const server = stubFetch(() => held.pending);
  const { onChanged, update } = await renderList();
  await check('About us');
  await runAction();
  await waitFor(() => expect(server.posts()).toHaveLength(1));
  update({ isShown: false });
  const answer = answerFor([1]);
  held.release(json(200, answer));
  await expectNotices('Changed 1.');
  expect(onChanged.mock.calls).toEqual([['publish', answer]]);
});

test('the actions follow the newest props', async () => {
  stubFetch(reply(answerFor([1])));
  const { onChanged, update } = await renderList();
  const second = vi.fn();
  update({
    actions: [
      { ...DEFAULT_ACTION, label: 'Alter', prompt: 'Alter {num}?', result: 'Altered {num}.' },
    ],
    onChanged: second,
  });
  expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
  await check('About us');
  await clickAction('Alter');
  expect(await readQuestion()).toEqual(['Alter 1?']);
  await answerDialog('Alter');
  await expectNotices('Altered 1.');
  expect(second).toHaveBeenCalledTimes(1);
  expect(onChanged).not.toHaveBeenCalled();
});

const renderToasts = () =>
  render(
    <ToastsProvider>
      <ToastsContainer />
    </ToastsProvider>,
  );

const move = () =>
  sendBatch({
    listUrl: LIST_URL,
    name: 'move',
    rows: LIST.items.slice(0, 2),
    body: { ParentID: 7 },
    result: 'Moved {num}.',
  });

test('sendBatch sends the extra keys of its body, says the result and answers', async () => {
  const server = stubFetch(reply(ANSWER));
  renderToasts();
  await expect(move()).resolves.toEqual(ANSWER);
  await expectNotices('Moved 1. Contact us: You cannot run this action.');
  expect(server.posts().map(({ path, body }) => ({ path, body }))).toEqual([
    { path: `${LIST_URL}:move`, body: { ids: [1, 2], ParentID: 7 } },
  ]);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test.each([
  {
    name: 'a refused request',
    answer: reply(REFUSED, 422),
    message: 'The batch was refused.',
    status: 422,
  },
  {
    name: 'a lost connection',
    answer: () => Promise.reject(new TypeError('Failed to fetch')),
    message: CONNECTION_FAILED,
    status: 0,
  },
])('sendBatch rejects and shows nothing on $name', async ({ answer, message, status }) => {
  stubFetch(answer);
  renderToasts();
  const error: unknown = await move().then(
    () => undefined,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ message, status });
  await flush();
  expect(readNotices()).toEqual([]);
});
