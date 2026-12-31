/* eslint-disable max-lines -- the token rule of a record form is one behaviour, tested in one file */
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ApiRecord, FormSchemaAnswer } from '../../../contract/types';
import { flush } from '../../../esm/tests/shellHarness';
import {
  EDIT,
  RECORD,
  RECORD_URL,
  SCHEMA_URL,
  VALIDATION,
  answer,
  defer,
  seedFieldFiles,
  stubApi,
  withExtraField,
  type Answers,
} from './recordHarness';
import { inTurn, makeClient, renderHeld, withEtag } from './recordActionsHarness';
import {
  CONFLICT,
  CONFLICT_TEXT,
  GET_RECORD,
  GET_SCHEMA,
  PATCH_RECORD,
  RefreshRunAction,
  S1,
  alertWith,
  changedSchema,
  click,
  descriptionBox,
  findAlertWith,
  findDescriptionBox,
  findTitleBox,
  patched,
  release,
  reply,
  saveButton,
  stored,
  titleBox,
  type,
  waitNotBusy,
} from './formEditTypingHarness';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const STORED_TITLE = 'First record';
const STORED_DESCRIPTION = 'The first record';
const FIRST_RECORD = withEtag(RECORD, '"t1"');

/** What a schema read and a record read answer once the stored record holds these values */
const version = (title: string, etag: string, description: string | null = STORED_DESCRIPTION) => {
  const schema = stored(title, etag);
  const state = schema.state.fields.find((entry) => entry.name === 'Description');
  if (!state) {
    throw new Error('The fixture has no Description state');
  }
  state.value = description;
  const record = withEtag({ ...RECORD, Title: title, Description: description }, etag);
  return { schema, record };
};

type Version = ReturnType<typeof version>;

/** The opening reads, then one version for each later read */
const reads = (...versions: Version[]): Answers => ({
  [GET_SCHEMA]: inTurn(answer(S1), ...versions.map((next) => answer(next.schema))),
  [GET_RECORD]: inTurn(answer(FIRST_RECORD), ...versions.map((next) => answer(next.record))),
});

const open = async (overrides: Answers) => {
  await seedFieldFiles(EDIT, changedSchema('One', '"t3"'));
  const api = stubApi({ ...reads(), ...overrides });
  const view = renderHeld({ recordUrl: RECORD_URL, recordActions: RefreshRunAction });
  await findTitleBox();
  await findDescriptionBox();
  return { api, ...view };
};

type Api = ReturnType<typeof stubApi>;

const patches = (api: Api) => api.callsTo('PATCH', RECORD_URL);
const tokens = (api: Api) => patches(api).map((call) => call.headers.get('If-Match'));
const lastBody = (api: Api) => patches(api).at(-1)?.body;
const waitPatches = (api: Api, count: number) =>
  waitFor(() => expect(patches(api)).toHaveLength(count));
const waitCached = (client: QueryClient, etag: string) =>
  waitFor(() =>
    expect(client.getQueryData<FormSchemaAnswer>(['schema', SCHEMA_URL])?.etag).toBe(etag),
  );

const refresh = async (client: QueryClient, etag: string) => {
  click('Refresh');
  await waitCached(client, etag);
  await flush();
  await waitNotBusy();
};

const cacheSchema = async (client: QueryClient, schema: FormSchemaAnswer) => {
  act(() => {
    client.setQueryData(['schema', SCHEMA_URL], schema);
  });
  await flush();
};

const conflictOnSave = { [PATCH_RECORD]: answer(CONFLICT, 412) };

const saveIntoConflict = async (api: Api, count = 1) => {
  click('Save');
  await waitPatches(api, count);
  await findAlertWith(CONFLICT_TEXT);
  await waitNotBusy();
};

test('a refresh that finds another stored value under an edit keeps the old token, and the save is a conflict', async () => {
  const { api, client } = await open({
    ...reads(version('Elsewhere', '"t2"')),
    ...conflictOnSave,
  });
  type(titleBox(), 'Typed title');
  await refresh(client, '"t2"');
  expect(titleBox().value).toBe('Typed title');
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
  await saveIntoConflict(api);
  expect(tokens(api)).toEqual(['"t1"']);
  expect(lastBody(api)).toEqual({ Title: 'Typed title' });
  expect(titleBox().value).toBe('Typed title');
  expect(screen.queryByText('Saved')).toBeNull();
});

test.each([{ moment: 'the PATCH' }, { moment: 'the schema read after it' }])(
  'the read after a save keeps the token of the save under text typed during $moment',
  async ({ moment }) => {
    const request = defer();
    const isPatchHeld = moment === 'the PATCH';
    const first = answer(patched('One', '"t2"'));
    const after = answer(stored('Elsewhere', '"t3"'));
    const { api } = await open({
      [GET_SCHEMA]: inTurn(answer(S1), isPatchHeld ? after : () => request.pending),
      [PATCH_RECORD]: inTurn(isPatchHeld ? () => request.pending : first, answer(CONFLICT, 412)),
    });
    type(titleBox(), 'One');
    click('Save');
    if (isPatchHeld) {
      await waitPatches(api, 1);
    } else {
      await waitFor(() => expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(2));
    }
    type(titleBox(), 'One two');
    await release(
      request,
      reply(isPatchHeld ? patched('One', '"t2"') : stored('Elsewhere', '"t3"')),
    );
    await waitNotBusy();
    await saveIntoConflict(api, 2);
    expect(tokens(api)).toEqual(['"t1"', '"t2"']);
    expect(lastBody(api)).toEqual({ Title: 'One two' });
    expect(titleBox().value).toBe('One two');
  },
);

test('a new schema in the cache with another stored value under an edit keeps the old token', async () => {
  const { api, client } = await open(conflictOnSave);
  type(titleBox(), 'Typed title');
  await cacheSchema(client, stored('Elsewhere', '"t2"'));
  await saveIntoConflict(api);
  expect(tokens(api)).toEqual(['"t1"']);
  expect(lastBody(api)).toEqual({ Title: 'Typed title' });
});

test.each([{ way: 'a refresh' }, { way: 'a new cached schema' }])(
  'a changed stored value in a clean field takes the new token and the save passes, by $way',
  async ({ way }) => {
    const changed = version(STORED_TITLE, '"t2"', 'Changed elsewhere');
    const after = version('Typed title', '"t3"', 'Changed elsewhere');
    const isRefresh = way === 'a refresh';
    const { api, client } = await open({
      ...reads(...(isRefresh ? [changed, after] : [after])),
      [PATCH_RECORD]: answer({
        ...patched('Typed title', '"t3"'),
        Description: 'Changed elsewhere',
      }),
    });
    type(titleBox(), 'Typed title');
    if (isRefresh) {
      await refresh(client, '"t2"');
    } else {
      await cacheSchema(client, changed.schema);
    }
    await waitFor(() => expect(descriptionBox().value).toBe('Changed elsewhere'));
    click('Save');
    await waitPatches(api, 1);
    await waitNotBusy();
    expect(tokens(api)).toEqual(['"t2"']);
    expect(lastBody(api)).toEqual({ Title: 'Typed title' });
    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(alertWith(CONFLICT_TEXT)).toBeNull();
  },
);

test.each([
  { second: 'an unchanged title', title: 'Elsewhere', token: '"t3"' },
  { second: 'a changed title', title: 'Changed again', token: '"t2"' },
])(
  'the values of a taken token are compared with the next read, which finds $second',
  async ({ title, token }) => {
    const { api, client } = await open({
      ...reads(version('Elsewhere', '"t2"'), version(title, '"t3"')),
      ...conflictOnSave,
    });
    type(descriptionBox(), 'Typed text');
    await refresh(client, '"t2"');
    type(titleBox(), 'Typed title');
    await refresh(client, '"t3"');
    await saveIntoConflict(api);
    expect(tokens(api)).toEqual([token]);
    expect(lastBody(api)).toEqual({ Title: 'Typed title', Description: 'Typed text' });
  },
);

test('a kept token stays through a second read', async () => {
  const { api, client } = await open({
    ...reads(version('Elsewhere', '"t2"'), version('Elsewhere', '"t3"')),
    ...conflictOnSave,
  });
  type(titleBox(), 'Typed title');
  await refresh(client, '"t2"');
  await refresh(client, '"t3"');
  await saveIntoConflict(api);
  expect(tokens(api)).toEqual(['"t1"']);
});

test.each([
  {
    putBack: 'the old stored value typed again',
    change: () => {
      type(titleBox(), STORED_TITLE);
      return Promise.resolve();
    },
    body: { Title: STORED_TITLE },
  },
  {
    putBack: 'the new stored value typed, then another field edited',
    change: () => {
      type(titleBox(), 'Elsewhere');
      type(descriptionBox(), 'Typed text');
      return Promise.resolve();
    },
    body: { Description: 'Typed text' },
  },
  {
    putBack: 'the stored value going back',
    change: (client: QueryClient) => refresh(client, '"t3"'),
    body: { Title: 'Typed title' },
  },
])('a kept token stays after $putBack', async ({ change, body }) => {
  const { api, client } = await open({
    ...reads(version('Elsewhere', '"t2"'), version(STORED_TITLE, '"t3"')),
    ...conflictOnSave,
  });
  type(titleBox(), 'Typed title');
  await refresh(client, '"t2"');
  await change(client);
  await saveIntoConflict(api);
  expect(tokens(api)).toEqual(['"t1"']);
  expect(lastBody(api)).toEqual(body);
});

test('an edit put back before the read is no edit, so the form takes the new token', async () => {
  const { api, client } = await open({
    ...reads(version('Elsewhere', '"t2"')),
    ...conflictOnSave,
  });
  type(titleBox(), 'Typed title');
  type(titleBox(), STORED_TITLE);
  await refresh(client, '"t2"');
  expect(titleBox().value).toBe('Elsewhere');
  type(descriptionBox(), 'Typed text');
  await saveIntoConflict(api);
  expect(tokens(api)).toEqual(['"t2"']);
  expect(lastBody(api)).toEqual({ Description: 'Typed text' });
});

test('Reload ends a kept token', async () => {
  const { api, client } = await open({
    ...reads(
      version('Elsewhere', '"t2"'),
      version('Elsewhere', '"t3"'),
      version('Elsewhere', '"t4"'),
    ),
    ...conflictOnSave,
  });
  type(titleBox(), 'Typed title');
  await refresh(client, '"t2"');
  await saveIntoConflict(api);
  click('Reload');
  await waitFor(() => expect(titleBox().value).toBe('Elsewhere'));
  await waitFor(() => expect(alertWith(CONFLICT_TEXT)).toBeNull());
  await waitNotBusy();
  type(titleBox(), 'After reload');
  await refresh(client, '"t4"');
  await saveIntoConflict(api, 2);
  expect(tokens(api)).toEqual(['"t1"', '"t4"']);
  expect(lastBody(api)).toEqual({ Title: 'After reload' });
});

test('Overwrite ends a kept token, also when its own save is refused', async () => {
  const second = version('Elsewhere', '"t2"');
  const overwrite = version('Elsewhere', '"t3"');
  const fourth = version('Elsewhere', '"t4"');
  const { api, client } = await open({
    [GET_SCHEMA]: inTurn(answer(S1), answer(second.schema), answer(fourth.schema)),
    [GET_RECORD]: inTurn(
      answer(FIRST_RECORD),
      answer(second.record),
      answer(overwrite.record),
      answer(fourth.record),
    ),
    [PATCH_RECORD]: inTurn(answer(CONFLICT, 412), answer(VALIDATION, 422), answer(CONFLICT, 412)),
  });
  type(titleBox(), 'Typed title');
  await refresh(client, '"t2"');
  await saveIntoConflict(api);
  click('Overwrite');
  await waitPatches(api, 2);
  await waitNotBusy();
  await refresh(client, '"t4"');
  await saveIntoConflict(api, 3);
  expect(tokens(api)).toEqual(['"t1"', '"t3"', '"t4"']);
  expect(patches(api).map((call) => call.body)).toEqual([
    { Title: 'Typed title' },
    { Title: 'Typed title' },
    { Title: 'Typed title' },
  ]);
});

test('an accepted save ends a kept token', async () => {
  const second = version('Elsewhere', '"t2"');
  const fifth = version('Typed title', '"t5"');
  const { api, client } = await open({
    [GET_SCHEMA]: inTurn(
      answer(S1),
      answer(second.schema),
      answer(stored('Typed title', '"t4"')),
      answer(fifth.schema),
    ),
    [GET_RECORD]: inTurn(answer(FIRST_RECORD), answer(second.record), answer(fifth.record)),
    [PATCH_RECORD]: inTurn(answer(patched('Typed title', '"t3"')), answer(CONFLICT, 412)),
  });
  type(titleBox(), 'Typed title');
  await refresh(client, '"t2"');
  click('Save');
  await waitPatches(api, 1);
  expect(await screen.findByText('Saved')).toBeTruthy();
  await waitNotBusy();
  type(titleBox(), 'Again');
  await refresh(client, '"t5"');
  await saveIntoConflict(api, 2);
  expect(tokens(api)).toEqual(['"t1"', '"t5"']);
  expect(lastBody(api)).toEqual({ Title: 'Again' });
});

const listSchema = (etag: string): FormSchemaAnswer => ({
  ...withExtraField(S1, { name: 'Extra', title: 'Extra field', value: ['a', 'b'] }),
  etag,
});

test('a list with the same content is no change', async () => {
  const { api, client } = await open({
    [GET_SCHEMA]: inTurn(answer(listSchema('"t1"')), answer(listSchema('"t2"'))),
    [GET_RECORD]: inTurn(answer(FIRST_RECORD), answer(withEtag(RECORD, '"t2"'))),
    ...conflictOnSave,
  });
  type(await screen.findByRole('textbox', { name: 'Extra field' }), 'x');
  await refresh(client, '"t2"');
  await saveIntoConflict(api);
  expect(tokens(api)).toEqual(['"t2"']);
  expect(lastBody(api)).toEqual({ Extra: 'x' });
});

const withoutDescription = (record: ApiRecord) => {
  const { Description: removed, ...rest } = record;
  expect(removed).toBeDefined();
  return rest;
};

test.each([
  {
    answered: 'null in the PATCH answer and in the schema',
    written: null,
    first: { ...patched('One', '"t2"'), Description: null },
  },
  {
    answered: 'a key that the PATCH answer lacks',
    written: 'Written only',
    first: withoutDescription(patched('One', '"t2"')),
  },
])('$answered is no change', async ({ written, first }) => {
  const patch = defer();
  const { api } = await open({
    [GET_SCHEMA]: inTurn(answer(S1), answer(version('One', '"t3"', null).schema)),
    [PATCH_RECORD]: inTurn(() => patch.pending, answer(CONFLICT, 412)),
  });
  type(titleBox(), 'One');
  if (written !== null) {
    type(descriptionBox(), written);
  }
  click('Save');
  await waitPatches(api, 1);
  type(descriptionBox(), 'Typed text');
  await release(patch, reply(first));
  await waitNotBusy();
  await saveIntoConflict(api, 2);
  expect(tokens(api).at(-1)).toBe('"t3"');
  expect(lastBody(api)).toEqual({ Description: 'Typed text' });
});

test('an edit that the new schema can no longer send does not keep the old token', async () => {
  const patch = defer();
  const { api } = await open({
    [GET_SCHEMA]: inTurn(answer(S1), answer(changedSchema('One', '"t3"'))),
    [PATCH_RECORD]: inTurn(() => patch.pending, answer(CONFLICT, 412)),
  });
  type(titleBox(), 'One');
  click('Save');
  await waitPatches(api, 1);
  type(descriptionBox(), 'Typed text');
  await release(patch, reply(patched('One', '"t2"')));
  await screen.findByRole('textbox', { name: 'Extra field' });
  await waitNotBusy();
  expect(descriptionBox().value).toBe('Stored text');
  type(titleBox(), 'Newer');
  await saveIntoConflict(api, 2);
  expect(tokens(api)).toEqual(['"t1"', '"t3"']);
  expect(lastBody(api)).toEqual({ Title: 'Newer' });
});

test.each([{ moment: 'while the refresh reads' }, { moment: 'after the refresh ended' }])(
  'a form that opens again takes the newest token, after an unmount $moment',
  async ({ moment }) => {
    const request = defer();
    const isHeld = moment === 'while the refresh reads';
    const next = version('Elsewhere', '"t2"');
    const errors = vi.spyOn(console, 'error');
    const client = makeClient();
    await seedFieldFiles(EDIT);
    const api = stubApi({
      [GET_SCHEMA]: inTurn(
        answer(S1),
        ...(isHeld ? [() => request.pending] : []),
        answer(next.schema),
      ),
      [GET_RECORD]: inTurn(answer(FIRST_RECORD), answer(next.record)),
      ...conflictOnSave,
    });
    const props = { recordUrl: RECORD_URL, recordActions: RefreshRunAction };
    renderHeld(props, { client });
    await findTitleBox();
    await findDescriptionBox();
    type(titleBox(), 'Typed title');
    if (isHeld) {
      click('Refresh');
      await waitFor(() => expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(2));
    } else {
      await refresh(client, '"t2"');
    }
    cleanup();
    if (isHeld) {
      await release(request, reply(next.schema));
    }
    await flush();
    expect(errors).not.toHaveBeenCalled();
    renderHeld(props, { client });
    await findTitleBox();
    await waitFor(() => expect(titleBox().value).toBe('Elsewhere'));
    await flush();
    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    type(titleBox(), 'After');
    await saveIntoConflict(api);
    expect(tokens(api)).toEqual(['"t2"']);
    expect(lastBody(api)).toEqual({ Title: 'After' });
  },
);
