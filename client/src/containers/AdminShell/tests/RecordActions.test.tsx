import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ErrorEnvelope } from '../../../contract/types';
import type { RecordActionsProps } from '../../../esm/library';
import { flush } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import { ApiError } from '../../../lib/api/api';
import type { FormEditScreenProps } from '../FormEditScreen';
import {
  ContextAction,
  PlainAction,
  RefreshAction,
  ReloadAction,
  VARIANT_RECORD_URL,
  VARIANT_SCHEMA_URL,
  inTurn,
  makeClient,
  makeRunAction,
  makeRunTwiceAction,
  makeSaveAction,
  makeSaveAndRefreshAction,
  makeToolAction,
  renderHeld,
  renderRouted,
  settingsAnswers,
  stubUrls,
  withEtag,
  withTitle,
} from './recordActionsHarness';
import {
  CLASS_NAME,
  CREATE_URL,
  EDIT,
  NEW,
  PATCHED,
  RECORD,
  RECORD_URL,
  SCHEMA_URL,
  VALIDATION,
  answer,
  answerKey,
  createAnswers,
  defer,
  editAnswers,
  renderEdit,
  seedExtension,
  seedFieldFiles,
  stubApi,
  type Answers,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const CONFLICT = readFixture<ErrorEnvelope>('error.edit-conflict');
const TITLE = getFixtureField('Title');
const DESCRIPTION = getFixtureField('Description');
const GET_RECORD = answerKey('GET', RECORD_URL);
const GET_SCHEMA = answerKey('GET', SCHEMA_URL);
const PATCH_RECORD = answerKey('PATCH', RECORD_URL);

const titleBox = () => screen.getByRole<HTMLInputElement>('textbox', { name: TITLE.title });
const type = (value: string) => fireEvent.change(titleBox(), { target: { value } });
const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => fireEvent.click(button(name));
const cannotSave = () => button('Save').getAttribute('aria-disabled') === 'true';

const open = async (
  recordActions: ComponentType<RecordActionsProps>,
  overrides: Answers = {},
  props: Partial<FormEditScreenProps> = {},
) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({ ...editAnswers(), ...overrides });
  renderEdit({ recordUrl: RECORD_URL, recordActions, ...props });
  await screen.findByRole('textbox', { name: TITLE.title });
  return api;
};

test("recordActions renders after the form actions with the record, the extensions and the form's context", async () => {
  const url = '/record-actions-ext.js';
  await seedExtension(url, {
    updateFormActions: (actions: unknown[]) => [
      ...actions,
      { name: 'probe', label: 'Probe', onClick: () => undefined },
    ],
  });
  await open(ContextAction, {
    [GET_RECORD]: answer({ ...RECORD, meta: { ...RECORD.meta, extensions: [url] } }),
  });
  const mine = await screen.findByRole('button', { name: `Record action ${RECORD.ID}` });
  const probe = await screen.findByRole('button', { name: 'Probe' });
  expect(button('Save').compareDocumentPosition(mine)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(probe.compareDocumentPosition(mine)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(screen.getByText('extensions 1')).toBeTruthy();
  expect(screen.getByText('updates function')).toBeTruthy();
  expect(screen.getByText('dirty false')).toBeTruthy();
  type('Typed title');
  expect(await screen.findByText('dirty true')).toBeTruthy();
});

test.each([
  {
    mode: 'create mode',
    seed: NEW,
    answers: createAnswers(),
    props: { recordUrl: null, createUrl: CREATE_URL, className: CLASS_NAME },
    fixture: 'form-schema.fields-record-new',
  },
  {
    mode: 'a read-only form',
    seed: EDIT,
    answers: editAnswers(),
    props: { recordUrl: RECORD_URL, isReadOnly: true },
    fixture: 'form-schema.fields-record-edit',
  },
])('no record actions in $mode', async ({ seed, answers, props, fixture }) => {
  await seedFieldFiles(seed);
  stubApi(answers);
  renderEdit({ ...props, recordActions: PlainAction });
  await screen.findByRole('textbox', { name: getFixtureField('Title', fixture).title });
  await flush();
  expect(screen.queryByRole('button', { name: 'Record action' })).toBeNull();
});

test('record actions show when the user may not edit the record', async () => {
  const locked = { ...RECORD, meta: { ...RECORD.meta, can: { edit: false, delete: true } } };
  await open(PlainAction, { [GET_RECORD]: answer(locked) });
  expect(await screen.findByRole('button', { name: 'Record action' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
});

test('save() of a clean form is true and sends nothing', async () => {
  const report = vi.fn();
  const api = await open(makeSaveAction(report));
  click('Run save');
  await waitFor(() => expect(report).toHaveBeenCalledWith(true));
  await flush();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(0);
  expect(screen.queryByText('Saved')).toBeNull();
});

test('save() is true after a good save', async () => {
  const report = vi.fn();
  const onSaved = vi.fn();
  const api = await open(
    makeSaveAction(report),
    {
      [GET_SCHEMA]: inTurn(answer(EDIT), answer(withTitle(EDIT, String(PATCHED.Title)))),
      [PATCH_RECORD]: answer(PATCHED),
    },
    { onSaved },
  );
  type('Typed title');
  click('Run save');
  await waitFor(() => expect(report).toHaveBeenCalledWith(true));
  const patches = api.callsTo('PATCH', RECORD_URL);
  expect(patches.map((call) => call.body)).toEqual([{ Title: 'Typed title' }]);
  expect(await screen.findByText('Saved')).toBeTruthy();
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledWith(PATCHED, {});
  await waitFor(() => expect(titleBox().value).toBe(PATCHED.Title));
  expect(cannotSave()).toBe(true);
});

test('save() is false after a 422, and reports it as Save does', async () => {
  const report = vi.fn();
  await open(makeSaveAction(report), { [PATCH_RECORD]: answer(VALIDATION, 422) });
  type('Typed title');
  click('Run save');
  await waitFor(() => expect(report).toHaveBeenCalledWith(false));
  await waitFor(() => expect(document.activeElement).toBe(titleBox()));
  expect(titleBox().getAttribute('aria-invalid')).toBe('true');
  expect(titleBox().value).toBe('Typed title');
  const announced = await screen.findByText('Some fields need attention.');
  expect(announced.closest('[role="status"]')).not.toBeNull();
  expect(screen.queryByText('Saved')).toBeNull();
});

test('save() is false after a 412, and the conflict alert shows', async () => {
  const report = vi.fn();
  await open(makeSaveAction(report), { [PATCH_RECORD]: answer(CONFLICT, 412) });
  type('Typed title');
  click('Run save');
  await waitFor(() => expect(report).toHaveBeenCalledWith(false));
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByText('This record changed since you opened it.')).toBeTruthy();
  expect(titleBox().value).toBe('Typed title');
});

test.each([
  { outcome: 'succeeds', reply: answer(PATCHED), result: true },
  { outcome: 'is refused', reply: answer(VALIDATION, 422), result: false },
])('save() while a Save that $outcome is in flight waits for it', async ({ reply, result }) => {
  const report = vi.fn();
  const held = defer();
  const api = await open(makeSaveAction(report), { [PATCH_RECORD]: () => held.pending });
  type('Typed title');
  click('Save');
  click('Run save');
  await flush();
  expect(report).not.toHaveBeenCalled();
  await act(async () => {
    held.release(await reply());
  });
  await waitFor(() => expect(report).toHaveBeenCalledWith(result));
  await flush();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
  expect(screen.queryByText('This record changed since you opened it.')).toBeNull();
});

test('refreshRecord() keeps a typed value, and the next PATCH sends the new token', async () => {
  const refreshed = {
    ...withEtag(RECORD, '"t9"'),
    Title: 'Changed elsewhere',
    Description: 'Changed elsewhere',
    meta: { ...RECORD.meta, etag: '"t9"', title: 'Refreshed' },
  };
  const stored = { ...structuredClone(EDIT), etag: '"t9"' };
  stored.state.fields.forEach((entry) => {
    if (entry.name === 'Description') {
      entry.value = 'Changed elsewhere';
    }
  });
  const api = await open(RefreshAction, {
    [GET_SCHEMA]: inTurn(answer({ ...EDIT, etag: '"t1"' }), answer(stored)),
    [GET_RECORD]: inTurn(answer(withEtag(RECORD, '"t1"')), answer(refreshed)),
    [PATCH_RECORD]: answer(PATCHED),
  });
  type('Typed title');
  click('Refresh record');
  await screen.findByText('record title Refreshed');
  expect(titleBox().value).toBe('Typed title');
  await waitFor(() =>
    expect(
      screen.getByRole<HTMLTextAreaElement>('textbox', { name: DESCRIPTION.title }).value,
    ).toBe('Changed elsewhere'),
  );
  expect(button('Save').getAttribute('aria-disabled')).toBeNull();
  expect(api.callsTo('GET', RECORD_URL)).toHaveLength(2);
  expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(2);
  click('Save');
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  const [patch] = api.callsTo('PATCH', RECORD_URL);
  expect(patch.headers.get('If-Match')).toBe('"t9"');
  expect(patch.body).toEqual({ Title: 'Typed title' });
});

test('one click that saves and then refreshes leaves the refreshed token', async () => {
  const done = vi.fn();
  const api = await open(makeSaveAndRefreshAction(done), {
    [GET_SCHEMA]: inTurn(
      answer({ ...EDIT, etag: '"t1"' }),
      answer({ ...withTitle(EDIT, String(PATCHED.Title)), etag: '"t2"' }),
      answer({ ...withTitle(EDIT, String(PATCHED.Title)), etag: '"t3"' }),
    ),
    [GET_RECORD]: inTurn(answer(withEtag(RECORD, '"t1"')), answer(withEtag(PATCHED, '"t3"'))),
    [PATCH_RECORD]: answer(withEtag(PATCHED, '"t2"')),
  });
  type('One');
  click('Save and refresh');
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  type('Two');
  click('Save');
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(2));
  const patches = api.callsTo('PATCH', RECORD_URL);
  expect(patches.map((call) => call.headers.get('If-Match'))).toEqual(['"t1"', '"t3"']);
  expect(patches[1].body).toEqual({ Title: 'Two' });
});

test('reload() drops a typed value and takes the token of the new schema', async () => {
  const api = await open(ReloadAction, {
    [GET_SCHEMA]: inTurn(
      answer({ ...EDIT, etag: '"t1"' }),
      answer({ ...withTitle(EDIT, 'Changed elsewhere'), etag: '"t5"' }),
    ),
    [GET_RECORD]: inTurn(
      answer(withEtag(RECORD, '"t1"')),
      answer(withEtag({ ...RECORD, Title: 'Changed elsewhere' }, '"t5"')),
    ),
    [PATCH_RECORD]: answer(PATCHED),
  });
  type('Typed title');
  click('Reload record');
  await waitFor(() => expect(titleBox().value).toBe('Changed elsewhere'));
  expect(cannotSave()).toBe(true);
  expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(2);
  expect(api.callsTo('GET', RECORD_URL)).toHaveLength(2);
  type('After reload');
  click('Save');
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  const [patch] = api.callsTo('PATCH', RECORD_URL);
  expect(patch.headers.get('If-Match')).toBe('"t5"');
  expect(patch.body).toEqual({ Title: 'After reload' });
});

test('discardChanges() lets the host leave without the unsaved-changes dialog', async () => {
  await seedFieldFiles(EDIT);
  stubApi(editAnswers());
  renderRouted(RECORD_URL);
  await screen.findByRole('textbox', { name: TITLE.title });
  await screen.findByRole('button', { name: 'Leave dirty' });
  type('Typed title');
  await act(async () => {
    click('Leave dirty');
    await Promise.resolve();
  });
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('You have unsaved changes. Leave this page?')).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Stay' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await act(async () => {
    click('Discard and leave');
    await Promise.resolve();
  });
  expect(await screen.findByText('screen B')).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('run() is busy until its work settles and ignores a second run of the same name', async () => {
  const releases: (() => void)[] = [];
  const work = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        releases.push(resolve);
      }),
  );
  await open(makeRunTwiceAction(work));
  expect(screen.getByText('probe busy false')).toBeTruthy();
  expect(screen.getByText('other busy false')).toBeTruthy();
  click('Run twice');
  click('Run twice');
  expect(work).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('probe busy true')).toBeTruthy();
  expect(screen.getByText('other busy false')).toBeTruthy();
  await act(async () => {
    releases[0]();
    await Promise.resolve();
  });
  expect(await screen.findByText('probe busy false')).toBeTruthy();
  click('Run twice');
  expect(work).toHaveBeenCalledTimes(2);
  await act(async () => {
    releases[1]();
    await Promise.resolve();
  });
  expect(await screen.findByText('probe busy false')).toBeTruthy();
});

test("run() shows an ApiError as the form's error and is no longer busy", async () => {
  const resolved = vi.fn();
  const work = () =>
    Promise.reject(new ApiError(422, [{ id: 1, type: 'error', value: 'The probe failed' }]));
  await open(makeRunAction(work, resolved));
  type('Typed title');
  click('Run work');
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByText('The probe failed')).toBeTruthy();
  await waitFor(() => expect(resolved).toHaveBeenCalledTimes(1));
  expect(await screen.findByText('probe busy false')).toBeTruthy();
  expect(titleBox().value).toBe('Typed title');
});

test('run() logs a rejection that is no ApiError', async () => {
  const resolved = vi.fn();
  await open(makeRunAction(() => Promise.reject(new Error('Plain failure')), resolved));
  expectConsole('error', 'A record action failed');
  click('Run work');
  await waitFor(() => expect(resolved).toHaveBeenCalledTimes(1));
  expect(await screen.findByText('probe busy false')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

test.each([
  { tool: 'refreshRecord' as const, schemaReads: 2 },
  { tool: 'reload' as const, schemaReads: 2 },
])(
  '$tool() reads the open variant and removes the cached other forms',
  async ({ tool, schemaReads }) => {
    const done = vi.fn();
    const client = makeClient();
    client.setQueryData(['record', RECORD_URL], RECORD);
    client.setQueryData(['schema', SCHEMA_URL], EDIT);
    await seedFieldFiles(EDIT);
    const api = stubUrls(settingsAnswers());
    renderHeld(
      { recordUrl: RECORD_URL, variant: 'settings', recordActions: makeToolAction(tool, done) },
      { client },
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Run tool' }));
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(client.getQueryData(['record', RECORD_URL])).toBeUndefined();
    expect(client.getQueryData(['schema', SCHEMA_URL])).toBeUndefined();
    expect(client.getQueryData(['record', VARIANT_RECORD_URL])).toBeDefined();
    expect(client.getQueryData(['schema', VARIANT_SCHEMA_URL])).toBeDefined();
    expect(api.callsTo('GET', VARIANT_RECORD_URL)).toHaveLength(2);
    expect(api.callsTo('GET', VARIANT_SCHEMA_URL)).toHaveLength(schemaReads);
    const otherReads = api.calls.filter(
      (call) => call.url.startsWith(RECORD_URL) && !call.url.includes('variant=settings'),
    );
    expect(otherReads).toEqual([]);
  },
);
