import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord, ErrorEnvelope } from '../../../contract/types';
import { flush } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import {
  EDIT,
  PATCHED,
  RECORD,
  RECORD_URL,
  RegistryProbe,
  SCHEMA_URL,
  VALIDATION,
  answer,
  answerKey,
  editAnswers,
  renderEdit,
  seedFieldFiles,
  stubApi,
  type Answers,
} from './recordHarness';
import { withTitle } from './recordActionsHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const CONFLICT = readFixture<ErrorEnvelope>('error.edit-conflict');
const CONFLICT_TEXT = 'This record changed since you opened it.';
const TITLE = getFixtureField('Title');

const GET_RECORD = answerKey('GET', RECORD_URL);
const GET_SCHEMA = answerKey('GET', SCHEMA_URL);
const PATCH_RECORD = answerKey('PATCH', RECORD_URL);

const withMeta = (meta: Partial<ApiRecord['meta']>): ApiRecord => ({
  ...RECORD,
  meta: { ...RECORD.meta, ...meta },
});

const withEtag = (record: ApiRecord, etag: string): ApiRecord => ({
  ...record,
  meta: { ...record.meta, etag },
});

/** An answer that gives each reply in turn, and the last one for every later call */
const inTurn = (...replies: (() => Response | Promise<Response>)[]) => {
  let calls = 0;
  return () => replies[Math.min(calls++, replies.length - 1)]();
};

const tokenAnswers = (): Answers => ({
  [GET_SCHEMA]: answer({ ...EDIT, etag: '"t1"' }),
  [GET_RECORD]: answer(withMeta({ etag: '"t1"' })),
});

const open = async (overrides: Answers = {}, extra?: Parameters<typeof renderEdit>[1]) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({ ...editAnswers(), ...overrides });
  const onSaved = vi.fn();
  renderEdit({ recordUrl: RECORD_URL, onSaved }, extra);
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  return { api, onSaved, titleBox };
};

const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
const cannotSave = (button: HTMLElement) => button.getAttribute('aria-disabled') === 'true';

const type = (box: HTMLElement, value: string) => fireEvent.change(box, { target: { value } });

const conflictAlert = () =>
  screen.queryAllByRole('alert').find((alert) => alert.textContent?.includes(CONFLICT_TEXT)) ??
  null;

const findConflictAlert = async () => {
  await waitFor(() => expect(conflictAlert()).not.toBeNull());
  const alert = conflictAlert();
  if (alert === null) {
    throw new Error('The conflict alert is gone');
  }
  return alert;
};

test('a 412 shows the conflict alert with Reload and Overwrite and keeps the edits', async () => {
  const { api, onSaved, titleBox } = await open(
    { ...tokenAnswers(), [PATCH_RECORD]: answer(CONFLICT, 412) },
    <RegistryProbe />,
  );
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  const alert = await findConflictAlert();
  expect(within(alert).getByRole('button', { name: 'Reload' })).toBeTruthy();
  expect(within(alert).getByRole('button', { name: 'Overwrite' })).toBeTruthy();
  expect(titleBox.value).toBe('Typed title');
  expect(cannotSave(saveButton())).toBe(false);
  expect(screen.getByText('registry dirty')).toBeTruthy();
  expect(screen.queryByText('Saved')).toBeNull();
  expect(onSaved).not.toHaveBeenCalled();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
  expect(api.calls[api.calls.length - 1].method).toBe('PATCH');
});

test('a later Save that succeeds clears the conflict alert', async () => {
  const { api, titleBox } = await open({
    ...tokenAnswers(),
    [PATCH_RECORD]: inTurn(answer(CONFLICT, 412), answer(PATCHED)),
  });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await findConflictAlert();
  fireEvent.click(saveButton());
  await screen.findByText('Saved');
  expect(conflictAlert()).toBeNull();
  const patches = api.callsTo('PATCH', RECORD_URL);
  expect(patches).toHaveLength(2);
  expect(patches.map((patch) => patch.headers.get('If-Match'))).toEqual(['"t1"', '"t1"']);
  expect(patches[1].body).toEqual({ Title: 'Typed title' });
});

test('a second 412 after Overwrite shows the alert again, and a later success clears it', async () => {
  const { api, titleBox } = await open({
    ...tokenAnswers(),
    [PATCH_RECORD]: inTurn(answer(CONFLICT, 412), answer(CONFLICT, 412), answer(PATCHED)),
  });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  const alert = await findConflictAlert();
  fireEvent.click(within(alert).getByRole('button', { name: 'Overwrite' }));
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(2));
  await flush();
  const again = await findConflictAlert();
  expect(within(again).getByRole('button', { name: 'Reload' })).toBeTruthy();
  expect(titleBox.value).toBe('Typed title');
  expect(screen.queryByText('Saved')).toBeNull();
  fireEvent.click(within(again).getByRole('button', { name: 'Overwrite' }));
  await screen.findByText('Saved');
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(3);
  expect(conflictAlert()).toBeNull();
});

test('Overwrite reads the record for its current token and sends the edits again with it', async () => {
  const saved = withEtag(PATCHED, '"t10"');
  const { api, onSaved, titleBox } = await open({
    ...tokenAnswers(),
    [GET_SCHEMA]: inTurn(
      answer({ ...EDIT, etag: '"t1"' }),
      answer({ ...withTitle(EDIT, String(PATCHED.Title)), etag: '"t10"' }),
    ),
    [GET_RECORD]: inTurn(answer(withMeta({ etag: '"t1"' })), answer(withMeta({ etag: '"t9"' }))),
    [PATCH_RECORD]: inTurn(answer(CONFLICT, 412), answer(saved)),
  });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  const alert = await findConflictAlert();
  fireEvent.click(within(alert).getByRole('button', { name: 'Overwrite' }));
  await screen.findByText('Saved');
  const patches = api.callsTo('PATCH', RECORD_URL);
  expect(patches).toHaveLength(2);
  expect(patches[1].headers.get('If-Match')).toBe('"t9"');
  expect(patches[1].body).toEqual({ Title: 'Typed title' });
  const firstPatch = api.calls.findIndex((call) => call.method === 'PATCH');
  const secondPatch = api.calls.findIndex(
    (call, index) => index > firstPatch && call.method === 'PATCH',
  );
  const reads = api.calls
    .map((call, index) => ({ call, index }))
    .filter(
      ({ call, index }) =>
        call.method === 'GET' &&
        call.path === RECORD_URL &&
        index > firstPatch &&
        index < secondPatch,
    );
  expect(reads).toHaveLength(1);
  expect(conflictAlert()).toBeNull();
  await waitFor(() => expect(titleBox.value).toBe(PATCHED.Title));
  expect(cannotSave(saveButton())).toBe(true);
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledWith(saved, {});
});

test('Reload refetches the schema and the record, resets the form and takes the new token', async () => {
  const reloadedSchema = structuredClone(EDIT);
  const titleState = reloadedSchema.state.fields.find((entry) => entry.name === 'Title');
  if (!titleState) {
    throw new Error('The fixture has no Title state');
  }
  titleState.value = 'Changed elsewhere';
  const { api, titleBox } = await open(
    {
      [GET_SCHEMA]: inTurn(
        answer({ ...EDIT, etag: '"t1"' }),
        answer({ ...reloadedSchema, etag: '"t5"' }),
      ),
      [GET_RECORD]: inTurn(
        answer(withMeta({ etag: '"t1"' })),
        answer({ ...withMeta({ etag: '"t5"' }), Title: 'Changed elsewhere' }),
      ),
      [PATCH_RECORD]: inTurn(answer(CONFLICT, 412), answer(withEtag(PATCHED, '"t6"'))),
    },
    <RegistryProbe />,
  );
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  const alert = await findConflictAlert();
  fireEvent.click(within(alert).getByRole('button', { name: 'Reload' }));
  await waitFor(() =>
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: TITLE.title }).value).toBe(
      'Changed elsewhere',
    ),
  );
  expect(conflictAlert()).toBeNull();
  expect(cannotSave(saveButton())).toBe(true);
  expect(await screen.findByText('registry clean')).toBeTruthy();
  expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(2);
  expect(api.callsTo('GET', RECORD_URL)).toHaveLength(2);
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
  type(screen.getByRole('textbox', { name: TITLE.title }), 'After reload');
  fireEvent.click(saveButton());
  await screen.findByText('Saved');
  const patches = api.callsTo('PATCH', RECORD_URL);
  expect(patches).toHaveLength(2);
  expect(patches[1].headers.get('If-Match')).toBe('"t5"');
  expect(patches[1].body).toEqual({ Title: 'After reload' });
});

test('a 422 shows no conflict alert and no Reload or Overwrite', async () => {
  const { api, titleBox } = await open({ [PATCH_RECORD]: answer(VALIDATION, 422) });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  await flush();
  expect(screen.getByText(String(VALIDATION.errors[0].value))).toBeTruthy();
  expect(conflictAlert()).toBeNull();
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Overwrite' })).toBeNull();
  expect(titleBox.value).toBe('Typed title');
});

test('a schema answer with no etag sends no If-Match', async () => {
  const { etag: omitted, ...withoutEtag } = EDIT;
  expect(omitted).toBeDefined();
  const { api, titleBox } = await open({
    [GET_SCHEMA]: answer(withoutEtag),
    [PATCH_RECORD]: answer(PATCHED),
  });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await screen.findByText('Saved');
  const patches = api.callsTo('PATCH', RECORD_URL);
  expect(patches).toHaveLength(1);
  expect(patches[0].headers.has('If-Match')).toBe(false);
});
