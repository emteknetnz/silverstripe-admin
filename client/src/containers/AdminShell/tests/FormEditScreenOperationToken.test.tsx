import type { QueryClient } from '@tanstack/react-query';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormSchemaAnswer } from '../../../contract/types';
import { flush } from '../../../esm/tests/shellHarness';
import { CLASS_NAME, SCHEMA_URL, answer, defer } from './recordHarness';
import { inTurn } from './recordActionsHarness';
import {
  CONFLICT_TEXT,
  alertWith,
  cannotSave,
  click,
  descriptionBox,
  findAlertWith,
  titleBox,
  type,
  waitNotBusy,
} from './formEditTypingHarness';
import {
  MOVE_URL,
  OTHER_CLASS,
  POST_MOVE,
  START,
  version,
  written,
  refused,
  MOVED,
  open,
  after,
  box,
  patchesOf,
  tokens,
  lastBody,
  writes,
  waitPatches,
  waitMoves,
  saveAndType,
  saveNext,
  saveIntoConflict,
  STORED_AFTER_MOVE,
  conflictAfterMove,
} from './operationTokenHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('a save keeps its token when the record read after an operation shows another change under an edit', async () => {
  const { api } = await conflictAfterMove();
  expect(tokens(api)).toEqual(['"t1"', '"t2"']);
  expect(lastBody(api)).toEqual({ Description: 'Typed text' });
  expect(alertWith(CONFLICT_TEXT)).not.toBeNull();
  expect(descriptionBox().value).toBe('Typed text');
  const moves = api.callsTo('POST', MOVE_URL);
  expect(moves.map((call) => call.body)).toEqual([{ ParentID: '7' }]);
  expect(moves[0].headers.has('If-Match')).toBe(false);
});

test('Reload ends the token kept after an operation', async () => {
  const { api } = await conflictAfterMove({
    records: [version('"t6"', STORED_AFTER_MOVE)],
    schemas: [
      version('"t6"', STORED_AFTER_MOVE),
      version('"t7"', { ...STORED_AFTER_MOVE, Description: 'After reload' }),
    ],
    patches: [written('"t7"', { ...STORED_AFTER_MOVE, Description: 'After reload' })],
  });
  click('Reload');
  await waitFor(() => expect(descriptionBox().value).toBe('Elsewhere'));
  await waitFor(() => expect(alertWith(CONFLICT_TEXT)).toBeNull());
  await waitNotBusy();
  type(descriptionBox(), 'After reload');
  await saveNext(api, 3);
  expect(tokens(api)).toEqual(['"t1"', '"t2"', '"t6"']);
  expect(lastBody(api)).toEqual({ Description: 'After reload' });
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
});

test('Overwrite ends the token kept after an operation', async () => {
  const overwritten = { ...STORED_AFTER_MOVE, Description: 'Typed text' };
  const later = { ...overwritten, Title: 'Later' };
  const { api } = await conflictAfterMove({
    records: [version('"t6"', STORED_AFTER_MOVE)],
    schemas: [version('"t8"', overwritten), version('"t10"', later)],
    patches: [written('"t7"', overwritten), written('"t9"', later)],
  });
  click('Overwrite');
  await waitPatches(api, 3);
  await waitFor(() => expect(alertWith(CONFLICT_TEXT)).toBeNull());
  await waitNotBusy();
  type(titleBox(), 'Later');
  await saveNext(api, 4);
  expect(tokens(api)).toEqual(['"t1"', '"t2"', '"t6"', '"t8"']);
  expect(patchesOf(api)[2].body).toEqual({ Description: 'Typed text' });
  expect(lastBody(api)).toEqual({ Title: 'Later' });
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
});

test('a save of the location alone keeps the token of the opened form', async () => {
  const { api, move } = await open(after({ ParentID: '7', Description: 'Elsewhere' }));
  type(box('Location'), '7');
  await saveAndType(api, move, { Description: 'Typed text' });
  expect(patchesOf(api)).toHaveLength(0);
  await saveIntoConflict(api, 1);
  expect(tokens(api)).toEqual(['"t1"']);
  expect(lastBody(api)).toEqual({ Description: 'Typed text' });
  expect(descriptionBox().value).toBe('Typed text');
});

test('a later PATCH of the same save is refused when the read after the operation kept the token', async () => {
  const classed = { ClassName: CLASS_NAME };
  const { api, move } = await open({
    opened: classed,
    ...after({ ...STORED_AFTER_MOVE, ...classed }),
    patches: [written('"t2"', { Title: 'One', ...classed }), refused],
  });
  type(titleBox(), 'One');
  type(box('Location'), '7');
  type(box('Class name'), OTHER_CLASS);
  await saveAndType(api, move, { Description: 'Typed text' });
  await findAlertWith(CONFLICT_TEXT);
  expect(writes(api)).toEqual([
    ['PATCH', { Title: 'One' }],
    ['POST', { ParentID: '7' }],
    ['PATCH', { ClassName: OTHER_CLASS }],
  ]);
  expect(tokens(api)).toEqual(['"t1"', '"t2"']);
  expect(screen.queryByText('Saved')).toBeNull();
  expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(1);
  expect(descriptionBox().value).toBe('Typed text');
  expect(box('Class name').value).toBe(OTHER_CLASS);
});

test('a new name typed while the move renames the file keeps the token', async () => {
  const { api, move } = await open({
    ...after({ Name: 'new-v2.txt', ParentID: '7' }),
    patches: [written('"t2"', { Name: 'new.txt' }), refused],
  });
  type(box('File name'), 'new.txt');
  type(box('Location'), '7');
  await saveAndType(api, move, { 'File name': 'other.txt' });
  await saveIntoConflict(api, 2);
  expect(tokens(api)).toEqual(['"t1"', '"t2"']);
  expect(lastBody(api)).toEqual({ Name: 'other.txt' });
  expect(box('File name').value).toBe('other.txt');
});

const waitCached = (client: QueryClient, etag: string) =>
  waitFor(() =>
    expect(client.getQueryData<FormSchemaAnswer>(['schema', SCHEMA_URL])?.etag).toBe(etag),
  );

test('a token kept before the save stays kept through the operation', async () => {
  const refreshed = version('"t2"', { Description: 'Elsewhere' });
  const moved = { ParentID: '7', Description: 'Elsewhere' };
  const { api, client } = await open({
    records: [refreshed, version('"t3"', moved)],
    schemas: [refreshed, version('"t4"', moved)],
    overrides: { [POST_MOVE]: answer(MOVED) },
    isRefreshable: true,
  });
  type(descriptionBox(), 'Typed text');
  click('Refresh');
  await waitCached(client, '"t2"');
  await flush();
  await waitNotBusy();
  type(descriptionBox(), 'Elsewhere');
  type(box('Location'), '7');
  click('Save');
  await waitMoves(api, 1);
  await waitCached(client, '"t4"');
  await flush();
  await waitNotBusy();
  expect(patchesOf(api)).toHaveLength(0);
  type(titleBox(), 'One');
  await saveIntoConflict(api, 1);
  expect(tokens(api)).toEqual(['"t1"']);
  expect(lastBody(api)).toEqual({ Title: 'One' });
});

test.each([
  { saved: 'a title and a location', title: 'One' },
  { saved: 'the location alone', title: null },
])('with no change by another user the save after one of $saved passes', async ({ title }) => {
  const moved = { Title: title ?? START.Title, ParentID: '7' };
  const first = title === null ? [] : [written('"t2"', { Title: title })];
  const { api, move } = await open({
    ...after(moved),
    patches: [...first, written('"t5"', { ...moved, Description: 'Typed text' })],
  });
  if (title !== null) {
    type(titleBox(), title);
  }
  type(box('Location'), '7');
  await saveAndType(api, move, { Description: 'Typed text' });
  await saveNext(api, first.length + 1);
  expect(tokens(api).at(-1)).toBe('"t4"');
  expect(lastBody(api)).toEqual({ Description: 'Typed text' });
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
});

test('a field that the operation changed and nobody edits is no conflict', async () => {
  const moved = { ParentID: '7', Name: 'old-v2.txt' };
  const { api, move } = await open({
    ...after(moved),
    patches: [written('"t5"', { ...moved, Description: 'Typed text' })],
  });
  type(box('Location'), '7');
  await saveAndType(api, move, { Description: 'Typed text' });
  expect(box('File name').value).toBe('old-v2.txt');
  await saveNext(api, 1);
  expect(tokens(api)).toEqual(['"t4"']);
  expect(lastBody(api)).toEqual({ Description: 'Typed text' });
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
});

test('another location chosen while the operation runs is no conflict with the first one', async () => {
  const second = { Title: 'One', ParentID: '8' };
  const move = defer();
  const { api } = await open({
    records: [version('"t3"', { ParentID: '7' }), version('"t6"', second)],
    schemas: [version('"t4"', { ParentID: '7' }), version('"t7"', second)],
    patches: [written('"t5"', { Title: 'One', ParentID: '7' })],
    overrides: { [POST_MOVE]: inTurn(() => move.pending, answer(MOVED)) },
  });
  type(box('Location'), '7');
  await saveAndType(api, move, { Location: '8' });
  expect(box('Location').value).toBe('8');
  type(titleBox(), 'One');
  click('Save');
  await waitMoves(api, 2);
  await waitFor(() => expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(3));
  await waitNotBusy();
  expect(writes(api)).toEqual([
    ['POST', { ParentID: '7' }],
    ['PATCH', { Title: 'One' }],
    ['POST', { ParentID: '8' }],
  ]);
  expect(tokens(api)).toEqual(['"t4"']);
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
});

test('the new name that the move gives is no conflict with the name of the same save', async () => {
  const moved = { Name: 'new-v2.txt', ParentID: '7' };
  const { api, move } = await open({
    ...after(moved),
    patches: [
      written('"t2"', { Name: 'new.txt' }),
      written('"t5"', { ...moved, Description: 'Typed text' }),
    ],
  });
  type(box('File name'), 'new.txt');
  type(box('Location'), '7');
  await saveAndType(api, move, {});
  await waitFor(() => expect(box('File name').value).toBe('new-v2.txt'));
  expect(cannotSave()).toBe(true);
  type(descriptionBox(), 'Typed text');
  await saveNext(api, 2);
  expect(tokens(api)).toEqual(['"t1"', '"t4"']);
  expect(lastBody(api)).toEqual({ Description: 'Typed text' });
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
});

test('a stored null equals the empty value of the form in the read after an operation', async () => {
  const moved = { ParentID: '7', Description: null };
  const { api, move } = await open({
    opened: { Description: null },
    ...after(moved),
    patches: [written('"t5"', { ...moved, Description: 'Typed text' })],
  });
  type(box('Location'), '7');
  await saveAndType(api, move, { Description: 'Typed text' });
  await saveNext(api, 1);
  expect(tokens(api)).toEqual(['"t4"']);
  expect(lastBody(api)).toEqual({ Description: 'Typed text' });
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
});
