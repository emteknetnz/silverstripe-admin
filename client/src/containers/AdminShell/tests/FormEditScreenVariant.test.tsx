import { useQuery } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ErrorEnvelope } from '../../../contract/types';
import { API_URL } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import { loadModule } from '../../../lib/modules/moduleLoader';
import {
  SETTINGS_RECORD,
  SETTINGS_SCHEMA,
  SETTINGS_TITLE,
  VARIANT_RECORD_URL,
  VARIANT_SCHEMA_URL,
  contentAnswers,
  inTurn,
  makeClient,
  renderHeld,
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
  answer,
  createAnswers,
  findField,
  makeListProbe,
  renderEdit,
  seedFieldFiles,
  stubApi,
  withExtraField,
  type Answers,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const CONFLICT = readFixture<ErrorEnvelope>('error.edit-conflict');
const CONFLICT_TEXT = 'This record changed since you opened it.';
const TITLE = getFixtureField('Title');
const PATCH_VARIANT = `PATCH ${VARIANT_RECORD_URL}`;
const PATCH_CONTENT = `PATCH ${RECORD_URL}`;

const titleBox = () => screen.getByRole<HTMLInputElement>('textbox', { name: TITLE.title });
const findTitleBox = () => screen.findByRole('textbox', { name: TITLE.title });
const waitForTitle = (value: string) => waitFor(() => expect(titleBox().value).toBe(value));
const type = (value: string) => fireEvent.change(titleBox(), { target: { value } });
const button = (name: string) => screen.getByRole('button', { name });
const findNoButton = (name: string) => screen.queryByRole('button', { name });
const isUnable = (name: string) => button(name).getAttribute('aria-disabled') === 'true';

const open = async (answers: Answers, variant?: string) => {
  await seedFieldFiles(EDIT);
  const api = stubUrls(answers);
  const view = renderHeld({ recordUrl: RECORD_URL, variant });
  await findTitleBox();
  return { api, ...view };
};

/** What the settings schema answers once a save stored the title of the PATCH answer */
const storedSettings = () => ({
  ...withTitle(SETTINGS_SCHEMA, String(PATCHED.Title)),
  etag: '"s2"',
});

const seedOtherForms = () => {
  const client = makeClient();
  client.setQueryData(['record', RECORD_URL], RECORD);
  client.setQueryData(['schema', SCHEMA_URL], EDIT);
  return client;
};

test('a variant reads the record and the schema, and saves, at the addresses with ?variant=', async () => {
  const { api } = await open(
    {
      ...contentAnswers(),
      ...settingsAnswers(),
      [`GET ${VARIANT_SCHEMA_URL}`]: inTurn(answer(SETTINGS_SCHEMA), answer(storedSettings())),
      [PATCH_VARIANT]: answer(withEtag(PATCHED, '"s2"')),
    },
    'settings',
  );
  expect(titleBox().value).toBe(SETTINGS_TITLE);
  type('Typed title');
  fireEvent.click(button('Save'));
  await screen.findByText('Saved');
  await waitFor(() => expect(button('Save').getAttribute('aria-busy')).toBeNull());
  type('Second title');
  fireEvent.click(button('Save'));
  await waitFor(() => expect(api.callsTo('PATCH', VARIANT_RECORD_URL)).toHaveLength(2));
  await waitForTitle(String(PATCHED.Title));
  await waitFor(() => expect(api.callsTo('GET', VARIANT_SCHEMA_URL)).toHaveLength(3));
  expect(api.callsTo('GET', VARIANT_RECORD_URL)).toHaveLength(1);
  expect(api.callsTo('GET', RECORD_URL)).toHaveLength(0);
  expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(0);
  const patches = api.calls.filter((call) => call.method === 'PATCH');
  expect(patches.map((call) => call.url)).toEqual([VARIANT_RECORD_URL, VARIANT_RECORD_URL]);
  expect(patches.map((call) => call.headers.get('If-Match'))).toEqual(['"s1"', '"s2"']);
  expect(patches[0].body).toEqual({ Title: 'Typed title' });
});

test('Overwrite in a variant reads the token of that variant', async () => {
  const { api } = await open(
    {
      ...contentAnswers(),
      [`GET ${RECORD_URL}`]: answer(withEtag(RECORD, '"c9"')),
      ...settingsAnswers(),
      [`GET ${VARIANT_RECORD_URL}`]: inTurn(
        answer(SETTINGS_RECORD),
        answer(withEtag(SETTINGS_RECORD, '"s9"')),
      ),
      [PATCH_VARIANT]: inTurn(answer(CONFLICT, 412), answer(PATCHED)),
    },
    'settings',
  );
  type('Typed title');
  fireEvent.click(button('Save'));
  const alert = await screen.findByRole('alert');
  fireEvent.click(within(alert).getByRole('button', { name: 'Overwrite' }));
  await screen.findByText('Saved');
  const patches = api.calls.filter((call) => call.method === 'PATCH');
  expect(patches.map((call) => call.url)).toEqual([VARIANT_RECORD_URL, VARIANT_RECORD_URL]);
  expect(patches[1].headers.get('If-Match')).toBe('"s9"');
  expect(patches[1].body).toEqual({ Title: 'Typed title' });
  expect(api.callsTo('GET', RECORD_URL)).toHaveLength(0);
});

test("the list a variant's save invalidates has no variant", async () => {
  await seedFieldFiles(EDIT);
  const api = stubUrls({
    ...contentAnswers(),
    ...settingsAnswers(),
    [PATCH_VARIANT]: answer(PATCHED),
  });
  const ListProbe = makeListProbe(['list', CREATE_URL, 0]);
  renderHeld({ recordUrl: RECORD_URL, variant: 'settings' }, { extra: <ListProbe /> });
  await findTitleBox();
  await screen.findByText('list reads 1');
  type('Typed title');
  fireEvent.click(button('Save'));
  await waitFor(() => expect(api.callsTo('PATCH', VARIANT_RECORD_URL)).toHaveLength(1));
  expect(await screen.findByText('list reads 2')).toBeTruthy();
});

test("Delete and a field's record address have no variant", async () => {
  const probeUrl = '/record-prop-probe.js';
  const RecordPropProbe = ({ record }: { record?: string }) => <p>{record}</p>;
  const schema = withExtraField(SETTINGS_SCHEMA, { name: 'Probe', title: 'Probe', value: '' });
  const probeField = findField(schema.schema.fields, 'Probe');
  if (!probeField) {
    throw new Error('The schema has no Probe field');
  }
  probeField.componentFile = probeUrl;
  await loadModule(probeUrl, () => Promise.resolve({ default: RecordPropProbe }));
  await seedFieldFiles(schema);
  const api = stubUrls({
    ...settingsAnswers(),
    [`GET ${VARIANT_SCHEMA_URL}`]: answer(schema),
    [`DELETE ${RECORD_URL}`]: () => new Response(null, { status: 204 }),
  });
  const onDeleted = vi.fn();
  renderHeld({ recordUrl: RECORD_URL, variant: 'settings', onDeleted });
  expect(await screen.findByText(RECORD_URL.slice(API_URL.length + 1))).toBeTruthy();
  fireEvent.click(button('Delete'));
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }),
  );
  await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  const deletes = api.calls.filter((call) => call.method === 'DELETE');
  expect(deletes.map((call) => call.url)).toEqual([RECORD_URL]);
});

test('a save in the settings form removes the cached content form and keeps its own', async () => {
  const client = seedOtherForms();
  client.setQueryData(['record', `${RECORD_URL}?variant=other`], RECORD);
  client.setQueryData(['schema', `${SCHEMA_URL}?variant=other`], EDIT);
  client.setQueryData(['record', `${RECORD_URL}0`], RECORD);
  client.setQueryData(['schema', `${RECORD_URL}0/schema`], EDIT);
  await seedFieldFiles(EDIT);
  stubUrls({
    ...settingsAnswers(),
    [`GET ${VARIANT_SCHEMA_URL}`]: inTurn(answer(SETTINGS_SCHEMA), answer(storedSettings())),
    [PATCH_VARIANT]: answer(PATCHED),
  });
  renderHeld({ recordUrl: RECORD_URL, variant: 'settings' }, { client });
  await findTitleBox();
  type('Typed title');
  fireEvent.click(button('Save'));
  await screen.findByText('Saved');
  expect(client.getQueryData(['record', RECORD_URL])).toBeUndefined();
  expect(client.getQueryData(['schema', SCHEMA_URL])).toBeUndefined();
  expect(client.getQueryData(['record', `${RECORD_URL}?variant=other`])).toBeUndefined();
  expect(client.getQueryData(['schema', `${SCHEMA_URL}?variant=other`])).toBeUndefined();
  expect(client.getQueryData(['record', `${RECORD_URL}0`])).toBeDefined();
  expect(client.getQueryData(['schema', `${RECORD_URL}0/schema`])).toBeDefined();
  expect(client.getQueryData(['schema', VARIANT_SCHEMA_URL])).toBeDefined();
  expect(client.getQueryData(['record', VARIANT_RECORD_URL])).toEqual(PATCHED);
  await waitForTitle(String(PATCHED.Title));
});

test('a save in the content form removes the cached settings form', async () => {
  const client = makeClient();
  client.setQueryData(['record', VARIANT_RECORD_URL], SETTINGS_RECORD);
  client.setQueryData(['schema', VARIANT_SCHEMA_URL], SETTINGS_SCHEMA);
  await seedFieldFiles(EDIT);
  stubUrls({ ...contentAnswers(), [PATCH_CONTENT]: answer(PATCHED) });
  renderHeld({ recordUrl: RECORD_URL }, { client });
  await findTitleBox();
  type('Typed title');
  fireEvent.click(button('Save'));
  await screen.findByText('Saved');
  expect(client.getQueryData(['record', VARIANT_RECORD_URL])).toBeUndefined();
  expect(client.getQueryData(['schema', VARIANT_SCHEMA_URL])).toBeUndefined();
  expect(client.getQueryData(['record', RECORD_URL])).toEqual(PATCHED);
  expect(client.getQueryData(['schema', SCHEMA_URL])).toBeDefined();
});

test('a save leaves another variant that is on the screen in the cache', async () => {
  const ContentReader = () => {
    const { data } = useQuery({
      queryKey: ['record', RECORD_URL],
      queryFn: () => Promise.resolve(RECORD),
    });
    return <p>{['content reads', String(data?.Title)].join(' ')}</p>;
  };
  const client = seedOtherForms();
  await seedFieldFiles(EDIT);
  stubUrls({ ...settingsAnswers(), [PATCH_VARIANT]: answer(PATCHED) });
  renderHeld({ recordUrl: RECORD_URL, variant: 'settings' }, { client, extra: <ContentReader /> });
  await findTitleBox();
  type('Typed title');
  fireEvent.click(button('Save'));
  await screen.findByText('Saved');
  expect(client.getQueryData(['record', RECORD_URL])).toBeDefined();
  expect(screen.getByText('content reads First record')).toBeTruthy();
  expect(client.getQueryData(['schema', SCHEMA_URL])).toBeUndefined();
});

test('the form renders again with another variant and works on that one', async () => {
  const { api, rerender } = await open({
    ...contentAnswers(),
    ...settingsAnswers(),
    [PATCH_VARIANT]: answer(PATCHED),
  });
  await waitForTitle('First record');
  type('Typed title');
  rerender({ recordUrl: RECORD_URL, variant: 'settings' });
  await waitForTitle(SETTINGS_TITLE);
  expect(isUnable('Save')).toBe(true);
  type('After switch');
  fireEvent.click(button('Save'));
  await screen.findByText('Saved');
  const patches = api.calls.filter((call) => call.method === 'PATCH');
  expect(patches.map((call) => call.url)).toEqual([VARIANT_RECORD_URL]);
  expect(patches[0].headers.get('If-Match')).toBe('"s1"');
  expect(patches[0].body).toEqual({ Title: 'After switch' });
});

test('another variant that is cached starts with no edit and no conflict alert', async () => {
  const { rerender } = await open(
    { ...contentAnswers(), ...settingsAnswers(), [PATCH_CONTENT]: answer(CONFLICT, 412) },
    'settings',
  );
  await waitForTitle(SETTINGS_TITLE);
  rerender({ recordUrl: RECORD_URL });
  await waitForTitle('First record');
  type('Typed title');
  fireEvent.click(button('Save'));
  await screen.findByText(CONFLICT_TEXT);
  rerender({ recordUrl: RECORD_URL, variant: 'settings' });
  await waitForTitle(SETTINGS_TITLE);
  expect(screen.queryByText(CONFLICT_TEXT)).toBeNull();
  expect(isUnable('Save')).toBe(true);
  expect(screen.queryByDisplayValue('Typed title')).toBeNull();
});

test('with savedLabel Save reads "Saved" while clean and "Save" once edited', async () => {
  await seedFieldFiles(EDIT);
  stubUrls({
    ...contentAnswers(),
    [`GET ${SCHEMA_URL}`]: inTurn(
      answer({ ...EDIT, etag: '"c1"' }),
      answer(withTitle(EDIT, String(PATCHED.Title))),
    ),
    [PATCH_CONTENT]: answer(PATCHED),
  });
  renderHeld({ recordUrl: RECORD_URL, savedLabel: 'Saved' });
  await findTitleBox();
  expect(isUnable('Saved')).toBe(true);
  expect(findNoButton('Save')).toBeNull();
  type('Typed title');
  expect(button('Save').getAttribute('aria-disabled')).toBeNull();
  expect(findNoButton('Saved')).toBeNull();
  fireEvent.click(button('Save'));
  await waitForTitle(String(PATCHED.Title));
  expect(await screen.findByRole('button', { name: 'Saved' })).toBeTruthy();
  expect(findNoButton('Save')).toBeNull();
});

test('without savedLabel Save always reads "Save"', async () => {
  await open({ ...contentAnswers(), [PATCH_CONTENT]: answer(PATCHED) });
  const expectOnlySave = () => {
    expect(button('Save')).toBeTruthy();
    expect(findNoButton('Saved')).toBeNull();
  };
  expectOnlySave();
  type('Typed title');
  expectOnlySave();
  fireEvent.click(button('Save'));
  await screen.findByText('Saved');
  expectOnlySave();
});

test('create mode ignores savedLabel', async () => {
  await seedFieldFiles(NEW);
  stubApi(createAnswers());
  renderEdit({
    recordUrl: null,
    createUrl: CREATE_URL,
    className: CLASS_NAME,
    savedLabel: 'Saved',
  });
  await screen.findByRole('textbox', {
    name: getFixtureField('Title', 'form-schema.fields-record-new').title,
  });
  expect(button('Save')).toBeTruthy();
  expect(findNoButton('Saved')).toBeNull();
});
