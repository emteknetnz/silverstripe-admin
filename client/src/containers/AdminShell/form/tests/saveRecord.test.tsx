import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type {
  ApiRecord,
  ErrorEnvelope,
  FormSchemaAnswer,
  PagedList,
} from '../../../../contract/types';
import { flush, json } from '../../../../esm/tests/shellHarness';
import ApiTreePicker from '../../../../fields/ApiTreePicker';
import { loadModule } from '../../../../lib/modules/moduleLoader';
import {
  inTurn,
  makeClient,
  renderHeld,
  stubUrls,
  withEtag,
} from '../../tests/recordActionsHarness';
import {
  answer,
  collectFiles,
  findField,
  makeListProbe,
  type Answers,
} from '../../tests/recordHarness';
import { createList, mockSize, restoreProperties } from '../../tree/tests/treeHarness';
import { fieldImporter } from './formHarness';

const LIST = '/admin/api/cms/pages';
const RECORD_URL = `${LIST}/15`;
const RECORD = `${RECORD_URL}?variant=settings`;
const SCHEMA = `${RECORD_URL}/schema?variant=settings`;
const MOVE = `${RECORD_URL}:move`;
const TREE = `${LIST}?filter[ParentID]=0&limit=100`;
const REDIRECTOR = 'SilverStripe\\CMS\\Model\\RedirectorPage';
const REFUSAL = 'A page cannot be moved below itself.';
const CONFLICT_TEXT = 'This record changed since you opened it.';
const REFUSED = readFixture<ErrorEnvelope>('error.pages-move-refused');
const CONFLICT = readFixture<ErrorEnvelope>('error.edit-conflict');
const TYPE_MESSAGE = 'This type is not allowed here.';
const TYPE_REFUSED = {
  status: 'error',
  errors: [{ type: 'error', code: 'value_not_allowed', field: 'ClassName', value: TYPE_MESSAGE }],
};

beforeEach(() => mockSize(20000));

afterEach(() => {
  cleanup();
  restoreProperties();
  vi.unstubAllGlobals();
});

const setState = (schema: FormSchemaAnswer, name: string, value: unknown) => {
  const entry = schema.state.fields.find((item) => item.name === name);
  if (!entry) {
    throw new Error(`The fixture has no ${name} state`);
  }
  entry.value = value;
};

const getField = (schema: FormSchemaAnswer, name: string) => {
  const field = findField(schema.schema.fields, name);
  if (!field) {
    throw new Error(`The fixture has no ${name} field`);
  }
  return field;
};

const makeSchema = (etag: string, parent = { ID: 6, Title: 'Old parent' }): FormSchemaAnswer => {
  const schema = structuredClone(readFixture<FormSchemaAnswer>('form-schema.page-settings'));
  schema.etag = etag;
  const field = getField(schema, 'ParentID');
  field.readOnly = false;
  field.data = {
    ...field.data,
    picker: {
      kind: 'tree',
      list: LIST,
      multiple: false,
      operation: 'move',
      selected: parent.ID === 0 ? [] : [parent],
    },
  };
  setState(schema, 'ParentID', parent.ID);
  return schema;
};

const makeRecord = (etag: string, changes: Record<string, unknown> = {}): ApiRecord => {
  const recorded = readFixture<ApiRecord>('record.page-settings');
  return withEtag(
    { ...recorded, ID: 15, ParentID: 6, ...changes, meta: { ...recorded.meta, extensions: [] } },
    etag,
  );
};

const makeRedirector = (etag: string): ApiRecord => {
  const record = makeRecord(etag, { ClassName: REDIRECTOR });
  return { ...record, meta: { ...record.meta, className: REDIRECTOR } };
};

const seedModules = async (schema: FormSchemaAnswer) => {
  const emptyImporter = () => Promise.resolve({ default: () => null });
  await Promise.all(
    collectFiles(schema.schema.fields).map((url) =>
      loadModule(
        url,
        url.includes('/fields/ApiTreePicker.js')
          ? () => Promise.resolve({ default: ApiTreePicker })
          : fieldImporter,
      ),
    ),
  );
  const slots = [schema.meta?.slots, makeRecord('"s1"').meta.slots].flatMap((item) =>
    Object.values(item ?? {}).flat(),
  );
  await Promise.all(slots.map((url) => loadModule(url, emptyImporter)));
};

const open = async (answers: Answers, held: Parameters<typeof renderHeld>[1] = {}) => {
  await seedModules(makeSchema('"s1"'));
  const tree: PagedList = createList([7]);
  const api = stubUrls({
    [`GET ${SCHEMA}`]: answer(makeSchema('"s1"')),
    [`GET ${RECORD}`]: answer(makeRecord('"s1"')),
    [`GET ${TREE}`]: () => json(200, tree),
    [`POST ${MOVE}`]: answer(makeRecord('"content"')),
    ...answers,
  });
  const onSaved = vi.fn<(record: ApiRecord) => void>();
  const view = renderHeld({ recordUrl: RECORD_URL, variant: 'settings', onSaved }, held);
  await screen.findByRole('checkbox', { name: 'Show in menus?' });
  const writes = () => api.calls.filter((call) => call.method !== 'GET');
  return { api, onSaved, writes, ...view };
};

const button = (name: string) => screen.getByRole('button', { name });
const checkbox = (name: string) => screen.getByRole('checkbox', { name });
const typeBox = () => screen.getByRole('combobox', { name: 'Page type' });
const parentButton = () => button('Choose: Parent page');

const choosePage7 = async () => {
  fireEvent.click(parentButton());
  fireEvent.click(await screen.findByRole('treeitem', { name: 'Page 7' }));
};

const chooseRedirector = () => fireEvent.change(typeBox(), { target: { value: REDIRECTOR } });

const untickMenus = () => fireEvent.click(checkbox('Show in menus?'));

const save = () => fireEvent.click(button('Save'));

const waitForSaveEnabled = () =>
  waitFor(() => expect(button('Save').getAttribute('aria-disabled')).toBeNull());

test('a changed parent alone is one move, and then the record and the schema are read again', async () => {
  const { api, client, onSaved, writes } = await open({
    [`GET ${SCHEMA}`]: inTurn(
      answer(makeSchema('"s1"')),
      answer(makeSchema('"s3"', { ID: 7, Title: 'Page 7' })),
    ),
    [`GET ${RECORD}`]: inTurn(
      answer(makeRecord('"s1"')),
      answer(makeRecord('"s2"', { ParentID: 7 })),
    ),
    [`PATCH ${RECORD}`]: answer(makeRecord('"s4"', { ParentID: 7 })),
  });
  await choosePage7();
  save();
  await screen.findByText('Saved');
  await waitFor(() =>
    expect(client.getQueryData(['schema', SCHEMA])).toMatchObject({ etag: '"s3"' }),
  );
  await waitFor(() => expect(button('Save').getAttribute('aria-disabled')).toBe('true'));
  expect(writes().map(({ method, url, body }) => ({ method, url, body }))).toEqual([
    { method: 'POST', url: MOVE, body: { ParentID: 7 } },
  ]);
  expect(writes()[0].headers.get('If-Match')).toBeNull();
  const moved = api.calls.indexOf(writes()[0]);
  const reads = [api.callsTo('GET', RECORD), api.callsTo('GET', SCHEMA)];
  expect(reads.map((calls) => calls.length)).toEqual([2, 2]);
  reads.forEach((calls) => expect(api.calls.indexOf(calls[1])).toBeGreaterThan(moved));
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onSaved.mock.calls[0][0].meta.etag).toBe('"s2"');
  untickMenus();
  save();
  await waitFor(() => expect(writes()).toHaveLength(2));
  await flush();
  expect(writes()).toHaveLength(2);
  expect(writes()[1]).toMatchObject({ method: 'PATCH', url: RECORD });
  expect(writes()[1].body).toEqual({ ShowInMenus: false });
  expect(writes()[1].headers.get('If-Match')).toBe('"s3"');
});

test('a changed page type alone is one PATCH, and the new schema is read', async () => {
  const next = makeSchema('"s3"');
  setState(next, 'ClassName', REDIRECTOR);
  getField(next, 'ShowInMenus').title = 'Redirector menus';
  const { api, writes } = await open({
    [`GET ${SCHEMA}`]: inTurn(answer(makeSchema('"s1"')), answer(next)),
    [`PATCH ${RECORD}`]: answer(makeRedirector('"s2"')),
  });
  chooseRedirector();
  save();
  await screen.findByRole('checkbox', { name: 'Redirector menus' });
  await flush();
  fireEvent.click(checkbox('Redirector menus'));
  await waitForSaveEnabled();
  save();
  await waitFor(() => expect(writes()).toHaveLength(2));
  expect(writes().map((call) => call.method)).toEqual(['PATCH', 'PATCH']);
  expect(writes().map((call) => call.url)).toEqual([RECORD, RECORD]);
  expect(writes()[0].body).toEqual({ ClassName: REDIRECTOR });
  expect(writes()[0].headers.get('If-Match')).toBe('"s1"');
  expect(api.callsTo('GET', SCHEMA)).toHaveLength(3);
  expect(writes()[1].body).toEqual({ ShowInMenus: false });
  expect(writes()[1].headers.get('If-Match')).toBe('"s3"');
});

test('a save of all three kinds sends the settings, then the move, then the type', async () => {
  const next = makeSchema('"s5"', { ID: 0, Title: '' });
  setState(next, 'ClassName', REDIRECTOR);
  setState(next, 'ShowInMenus', false);
  const { api, onSaved, writes } = await open({
    [`GET ${SCHEMA}`]: inTurn(answer(makeSchema('"s1"')), answer(next)),
    [`GET ${RECORD}`]: inTurn(
      answer(makeRecord('"s1"')),
      answer(makeRecord('"s3"', { ParentID: 0, ShowInMenus: false })),
    ),
    [`PATCH ${RECORD}`]: inTurn(
      answer(makeRecord('"s2"', { ShowInMenus: false })),
      answer(makeRedirector('"s4"')),
    ),
  });
  chooseRedirector();
  fireEvent.click(parentButton());
  fireEvent.click(button('Top level'));
  untickMenus();
  save();
  await waitFor(() => expect(api.callsTo('GET', SCHEMA)).toHaveLength(2));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  await screen.findByText('Saved');
  await flush();
  expect(writes().map(({ method, url, body }) => ({ method, url, body }))).toEqual([
    { method: 'PATCH', url: RECORD, body: { ShowInMenus: false } },
    { method: 'POST', url: MOVE, body: { ParentID: 0 } },
    { method: 'PATCH', url: RECORD, body: { ClassName: REDIRECTOR } },
  ]);
  expect(writes().map((call) => call.headers.get('If-Match'))).toEqual(['"s1"', null, '"s3"']);
  const secondRead = api.calls.indexOf(api.callsTo('GET', RECORD)[1]);
  expect(secondRead).toBeGreaterThan(api.calls.indexOf(writes()[1]));
  expect(secondRead).toBeLessThan(api.calls.indexOf(writes()[2]));
  expect(api.calls.map((call) => call.headers.get('If-Match'))).not.toContain('"content"');
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onSaved.mock.calls[0][0].meta.etag).toBe('"s4"');
  expect(screen.getAllByText('Saved')).toHaveLength(1);
});

test('a refused move shows on the parent field, and the next save sends the token of the good PATCH', async () => {
  const { api, onSaved, writes } = await open({
    [`PATCH ${RECORD}`]: inTurn(
      answer(makeRecord('"s2"', { ShowInMenus: false })),
      answer(makeRecord('"s5"', { ShowInMenus: false, ShowInSearch: false })),
    ),
    [`POST ${MOVE}`]: answer(REFUSED, 422),
  });
  untickMenus();
  await choosePage7();
  chooseRedirector();
  save();
  await screen.findByText(REFUSAL);
  await waitForSaveEnabled();
  await flush();
  expect(writes().map(({ method, url, body }) => ({ method, url, body }))).toEqual([
    { method: 'PATCH', url: RECORD, body: { ShowInMenus: false } },
    { method: 'POST', url: MOVE, body: { ParentID: 7 } },
  ]);
  expect(parentButton().getAttribute('aria-invalid')).toBe('true');
  const describedBy = parentButton().getAttribute('aria-describedby') ?? '';
  expect(describedBy.split(' ').map((id) => document.getElementById(id)?.textContent)).toContain(
    REFUSAL,
  );
  expect(document.activeElement).toBe(parentButton());
  expect(screen.getByRole('status', { name: 'Form messages' }).textContent).toBe(
    'Some fields need attention.',
  );
  screen
    .queryAllByRole('alert')
    .forEach((alert) => expect(within(alert).queryByText(REFUSAL)).toBeNull());
  expect(screen.queryByText('Saved')).toBeNull();
  expect(onSaved).not.toHaveBeenCalled();
  expect(screen.getByText('Page 7')).toBeTruthy();
  expect(api.callsTo('GET', SCHEMA)).toHaveLength(1);
  fireEvent.click(checkbox('Show in search?'));
  save();
  await waitFor(() => expect(writes().length).toBeGreaterThan(2));
  expect(writes()[2]).toMatchObject({
    method: 'PATCH',
    url: RECORD,
    body: { ShowInSearch: false },
  });
  expect(writes()[2].headers.get('If-Match')).toBe('"s2"');
});

test('after a refused move, putting the written setting back is a change that the next save sends', async () => {
  const { writes } = await open({
    [`PATCH ${RECORD}`]: inTurn(
      answer(makeRecord('"s2"', { ShowInMenus: false })),
      answer(makeRecord('"s3"')),
    ),
    [`POST ${MOVE}`]: answer(REFUSED, 422),
  });
  untickMenus();
  await choosePage7();
  save();
  await screen.findByText(REFUSAL);
  await waitForSaveEnabled();
  await flush();
  untickMenus();
  fireEvent.click(parentButton());
  fireEvent.click(await screen.findByRole('button', { name: 'Top level' }));
  await waitForSaveEnabled();
  save();
  await waitFor(() => expect(writes().length).toBeGreaterThan(2));
  expect(writes()[2]).toMatchObject({ method: 'PATCH', url: RECORD });
  expect(writes()[2].body).toEqual({ ShowInMenus: true });
  expect(writes()[2].headers.get('If-Match')).toBe('"s2"');
});

test('after a refused type change, choosing the parent from before the move sends a move back', async () => {
  const { writes } = await open({
    [`GET ${RECORD}`]: inTurn(
      answer(makeRecord('"s1"', { ParentID: 0 })),
      answer(makeRecord('"s2"', { ParentID: 7 })),
    ),
    [`GET ${SCHEMA}`]: answer(makeSchema('"s1"', { ID: 0, Title: '' })),
    [`PATCH ${RECORD}`]: answer(TYPE_REFUSED, 422),
  });
  await choosePage7();
  chooseRedirector();
  save();
  await screen.findByText(TYPE_MESSAGE);
  await waitForSaveEnabled();
  await flush();
  fireEvent.click(parentButton());
  fireEvent.click(await screen.findByRole('button', { name: 'Top level' }));
  await waitForSaveEnabled();
  save();
  const moves = () => writes().filter((call) => call.method === 'POST');
  await waitFor(() => expect(moves()).toHaveLength(2));
  expect(moves()[1].body).toEqual({ ParentID: 0 });
});

test('an edit conflict sends no move', async () => {
  const { onSaved, writes } = await open({ [`PATCH ${RECORD}`]: answer(CONFLICT, 412) });
  untickMenus();
  await choosePage7();
  chooseRedirector();
  save();
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByText(CONFLICT_TEXT)).toBeTruthy();
  await flush();
  expect(writes().map(({ method, url, body }) => ({ method, url, body }))).toEqual([
    { method: 'PATCH', url: RECORD, body: { ShowInMenus: false } },
  ]);
  expect(writes()[0].headers.get('If-Match')).toBe('"s1"');
  expect(screen.getByText('Page 7')).toBeTruthy();
  expect(onSaved).not.toHaveBeenCalled();
});

test('a refused type change after a good move keeps the token that was read after the move', async () => {
  const { onSaved, writes } = await open({
    [`GET ${RECORD}`]: inTurn(
      answer(makeRecord('"s1"')),
      answer(makeRecord('"s2"', { ParentID: 7 })),
    ),
    [`PATCH ${RECORD}`]: inTurn(
      answer(TYPE_REFUSED, 422),
      answer(makeRecord('"s5"', { ParentID: 7 })),
    ),
  });
  await choosePage7();
  chooseRedirector();
  save();
  await screen.findByText(TYPE_MESSAGE);
  await waitForSaveEnabled();
  await flush();
  expect(writes().map(({ method, url, body }) => ({ method, url, body }))).toEqual([
    { method: 'POST', url: MOVE, body: { ParentID: 7 } },
    { method: 'PATCH', url: RECORD, body: { ClassName: REDIRECTOR } },
  ]);
  expect(writes()[1].headers.get('If-Match')).toBe('"s2"');
  expect(typeBox().getAttribute('aria-invalid')).toBe('true');
  expect(onSaved).not.toHaveBeenCalled();
  untickMenus();
  save();
  const patches = () => writes().filter((call) => call.method === 'PATCH');
  await waitFor(() => expect(patches().length).toBeGreaterThan(1));
  expect(patches()[1].body).toMatchObject({ ShowInMenus: false });
  expect(patches()[1].headers.get('If-Match')).toBe('"s2"');
});

test('a save that stops part of the way drops the other form of the record and reads the lists again', async () => {
  const client = makeClient();
  client.setQueryData(['record', RECORD_URL], makeRecord('"c1"'));
  client.setQueryData(['schema', `${RECORD_URL}/schema`], makeSchema('"c1"'));
  const ListProbe = makeListProbe(['list', LIST, 0]);
  const { writes } = await open(
    {
      [`PATCH ${RECORD}`]: answer(makeRecord('"s2"', { ShowInMenus: false })),
      [`POST ${MOVE}`]: answer(REFUSED, 422),
    },
    { client, extra: <ListProbe /> },
  );
  await screen.findByText('list reads 1');
  untickMenus();
  await choosePage7();
  save();
  await screen.findByText(REFUSAL);
  expect(writes().map((call) => `${call.method} ${call.url}`)).toContain(`POST ${MOVE}`);
  expect(client.getQueryData(['record', RECORD_URL])).toBeUndefined();
  expect(client.getQueryData(['schema', `${RECORD_URL}/schema`])).toBeUndefined();
  expect(await screen.findByText('list reads 2')).toBeTruthy();
});
