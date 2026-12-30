import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ROOT } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import {
  CLASS_NAME,
  CREATED,
  CREATE_URL,
  NEW,
  NEW_SCHEMA_URL,
  pathOf,
  RECORD_URL,
  RegistryProbe,
  VALIDATION,
  answer,
  answerKey,
  createAnswers,
  defer,
  makeListProbe,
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

const NEW_FIXTURE = 'form-schema.fields-record-new';
const TITLE = getFixtureField('Title', NEW_FIXTURE);
const DESCRIPTION = getFixtureField('Description', NEW_FIXTURE);
const AVAILABLE = getFixtureField('IsAvailable', NEW_FIXTURE);
const STOCK = getFixtureField('Stock', NEW_FIXTURE);

const GET_NEW_SCHEMA = answerKey('GET', NEW_SCHEMA_URL);
const POST_CREATE = answerKey('POST', CREATE_URL);

type Action = { name: string; label: string; onClick: () => void };

const open = async (overrides: Answers = {}, extra?: Parameters<typeof renderEdit>[1]) => {
  await seedFieldFiles(NEW);
  const api = stubApi({ ...createAnswers(), ...overrides });
  const onSaved = vi.fn();
  renderEdit({ recordUrl: null, createUrl: CREATE_URL, className: CLASS_NAME, onSaved }, extra);
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  return { api, onSaved, titleBox };
};

const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
const cannotSave = (button: HTMLElement) => button.getAttribute('aria-disabled') === 'true';

test('create mode reads only the new-record schema and shows its defaults, null as empty', async () => {
  const { api, titleBox } = await open();
  expect(api.calls).toHaveLength(1);
  expect(api.calls[0].method).toBe('GET');
  expect(api.calls[0].path).toBe(NEW_SCHEMA_URL);
  expect(titleBox.value).toBe('');
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: DESCRIPTION.title }).value).toBe(
    '',
  );
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: AVAILABLE.title }).checked).toBe(
    false,
  );
  expect(screen.getByRole<HTMLInputElement>('spinbutton', { name: STOCK.title }).value).toBe('0');
});

test('create mode posts ClassName and only the changed fields, with no If-Match', async () => {
  const { api, onSaved, titleBox } = await open({ [POST_CREATE]: answer(CREATED, 201) });
  fireEvent.change(titleBox, { target: { value: 'New title' } });
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('POST', CREATE_URL)).toHaveLength(1));
  const [post] = api.callsTo('POST', CREATE_URL);
  expect(post.body).toEqual({ ClassName: CLASS_NAME, Title: 'New title' });
  expect(post.headers.get('If-Match')).toBeNull();
  expect(post.headers.get('X-SecurityID')).toBe(ROOT.csrfToken);
  expect(api.calls.filter((call) => call.method === 'PATCH')).toHaveLength(0);
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
});

test('create mode has Save enabled on a clean form, and a clean create sends ClassName alone', async () => {
  const { api, onSaved } = await open({ [POST_CREATE]: answer(CREATED, 201) });
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  expect(cannotSave(saveButton())).toBe(false);
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('POST', CREATE_URL)).toHaveLength(1));
  expect(api.callsTo('POST', CREATE_URL)[0].body).toEqual({ ClassName: CLASS_NAME });
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
});

test('create mode disables Save while the POST is in flight', async () => {
  const { pending, release } = defer();
  const { api, onSaved } = await open({ [POST_CREATE]: () => pending });
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('POST', CREATE_URL)).toHaveLength(1));
  expect(cannotSave(saveButton())).toBe(true);
  release(new Response(JSON.stringify(CREATED), { status: 201 }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
});

test('a 422 on create shows its message on the field, keeps the typed value and shows no conflict alert', async () => {
  const { onSaved, titleBox } = await open({ [POST_CREATE]: answer(VALIDATION, 422) });
  fireEvent.change(titleBox, { target: { value: 'x' } });
  fireEvent.click(saveButton());
  const message = VALIDATION.errors[0].value ?? '';
  await screen.findByText(message);
  expect(
    document.getElementById(titleBox.getAttribute('aria-describedby') ?? '')?.textContent,
  ).toContain(message);
  expect(titleBox.value).toBe('x');
  expect(screen.queryByText('This record changed since you opened it.')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Overwrite' })).toBeNull();
  expect(onSaved).not.toHaveBeenCalled();
  expect(cannotSave(saveButton())).toBe(false);
});

test('a successful create clears the dirty flag and calls onSaved with the 201 answer', async () => {
  const { onSaved, titleBox } = await open(
    { [POST_CREATE]: answer(CREATED, 201) },
    <RegistryProbe />,
  );
  fireEvent.change(titleBox, { target: { value: 'New title' } });
  expect(screen.getByText('registry dirty')).toBeTruthy();
  fireEvent.click(saveButton());
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(onSaved).toHaveBeenCalledWith(CREATED, {});
  expect(screen.getByText('registry clean')).toBeTruthy();
});

test('the create form shows exactly one Save even when the schema has actions', async () => {
  const actions: typeof NEW.schema.actions = [
    { ...TITLE.field, name: 'action_save', id: 'action_save', title: 'Save' },
  ];
  await open({ [GET_NEW_SCHEMA]: answer({ ...NEW, schema: { ...NEW.schema, actions } }) });
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
});

test('create mode applies the extensions of the new schema with a null record', async () => {
  await seedExtension('/create-ext.js', {
    updateFormActions: (actions: Action[], record: { ID: number } | null): Action[] => [
      ...actions,
      {
        name: 'probe',
        label: record === null ? 'Record is null' : `Record ${record.ID}`,
        onClick: () => {},
      },
    ],
  });
  await open({
    [GET_NEW_SCHEMA]: answer({ ...NEW, meta: { ...NEW.meta, extensions: ['/create-ext.js'] } }),
  });
  expect(await screen.findByRole('button', { name: 'Record is null' })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
});

const RELATION_LIST = `${RECORD_URL}/Children`;

const openRelation = async (extra?: Parameters<typeof renderEdit>[1]) => {
  await seedFieldFiles(NEW);
  const api = stubApi({
    [GET_NEW_SCHEMA]: answer(NEW),
    [answerKey('POST', RELATION_LIST)]: answer(CREATED, 201),
  });
  const onSaved = vi.fn();
  renderEdit(
    {
      recordUrl: null,
      schemaUrl: NEW_SCHEMA_URL,
      createUrl: RELATION_LIST,
      className: CLASS_NAME,
      onSaved,
    },
    extra,
  );
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  return { api, onSaved, titleBox };
};

test('create mode reads the given schemaUrl with context[class] and posts to the given createUrl', async () => {
  const { api, onSaved, titleBox } = await openRelation();
  expect(api.calls).toHaveLength(1);
  expect(api.calls[0].method).toBe('GET');
  expect(api.calls[0].path).toBe(pathOf(NEW_SCHEMA_URL));
  expect(new URL(api.calls[0].url, 'http://x').searchParams.get('context[class]')).toBe(CLASS_NAME);
  fireEvent.change(titleBox, { target: { value: 'New title' } });
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('POST', RELATION_LIST)).toHaveLength(1));
  expect(api.callsTo('POST', RELATION_LIST)[0].body).toEqual({
    ClassName: CLASS_NAME,
    Title: 'New title',
  });
  expect(api.callsTo('POST', CREATE_URL)).toHaveLength(0);
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(onSaved).toHaveBeenCalledWith(CREATED, {});
});

test('create mode with no schemaUrl reads the new schema under createUrl, and no className sends no context[class]', async () => {
  await seedFieldFiles(NEW);
  const api = stubApi({ ...createAnswers(), [POST_CREATE]: answer(CREATED, 201) });
  const onSaved = vi.fn();
  renderEdit({ recordUrl: null, createUrl: CREATE_URL, onSaved });
  await screen.findByRole('textbox', { name: TITLE.title });
  expect(api.calls[0].method).toBe('GET');
  expect(api.calls[0].path).toBe(pathOf(NEW_SCHEMA_URL));
  expect(new URL(api.calls[0].url, 'http://x').searchParams.has('context[class]')).toBe(false);
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('POST', CREATE_URL)).toHaveLength(1));
  expect(api.callsTo('POST', CREATE_URL)[0].body).toEqual({});
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(onSaved).toHaveBeenCalledWith(CREATED, {});
});

test('a create invalidates the list queries of createUrl', async () => {
  const ListProbe = makeListProbe(['list', RELATION_LIST, 0]);
  const { onSaved } = await openRelation(<ListProbe />);
  await screen.findByText('list reads 1');
  fireEvent.click(saveButton());
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  await screen.findByText('list reads 2');
});
