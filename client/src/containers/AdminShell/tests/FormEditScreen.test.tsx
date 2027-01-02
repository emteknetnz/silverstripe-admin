/* eslint-disable max-lines -- the edit form's save, error and focus behaviour is one screen, tested in one file */
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import type { ApiRecord, FormSchemaAnswer } from '../../../contract/types';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import { readFixture } from '../../../contract/tests/readFixture';
import { ROOT, flush } from '../../../esm/tests/shellHarness';
import {
  CLASS_NAME,
  CREATE_URL,
  EDIT,
  PATCHED,
  RECORD,
  RECORD_URL,
  RegistryProbe,
  SCHEMA_URL,
  VALIDATION,
  answer,
  answerKey,
  defer,
  editAnswers,
  findField,
  makeListProbe,
  renderEdit,
  seedExtension,
  seedFieldFiles,
  stubApi,
  withExtraField,
  withIds,
  type Answers,
} from './recordHarness';
import { inTurn, withTitle } from './recordActionsHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TITLE = getFixtureField('Title');
const DESCRIPTION = getFixtureField('Description');
const AVAILABLE = getFixtureField('IsAvailable');
const CATEGORY = getFixtureField('Category');
const STOCK = getFixtureField('Stock');

const GET_RECORD = answerKey('GET', RECORD_URL);
const GET_SCHEMA = answerKey('GET', SCHEMA_URL);
const PATCH_RECORD = answerKey('PATCH', RECORD_URL);

type Action = { name: string; label: string; onClick: () => void };

const withMeta = (meta: Partial<ApiRecord['meta']>): ApiRecord => ({
  ...RECORD,
  meta: { ...RECORD.meta, ...meta },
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

test('edit mode reads the record and its schema once each and shows the schema state values', async () => {
  const { api, titleBox } = await open();
  expect(titleBox.value).toBe('First record');
  const description = await screen.findByRole<HTMLTextAreaElement>('textbox', {
    name: DESCRIPTION.title,
  });
  expect(description.value).toBe(String(DESCRIPTION.state.value));
  const available = await screen.findByRole<HTMLInputElement>('checkbox', {
    name: AVAILABLE.title,
  });
  expect(available.checked).toBe(true);
  const category = await screen.findByRole<HTMLSelectElement>('combobox', {
    name: CATEGORY.title,
  });
  expect(category.value).toBe('Beta');
  const stock = await screen.findByRole<HTMLInputElement>('spinbutton', { name: STOCK.title });
  expect(stock.value).toBe('5');
  await waitFor(() => expect(api.calls).toHaveLength(3));
  expect(api.calls.every((call) => call.method === 'GET')).toBe(true);
  expect(api.calls.filter((call) => call.path.startsWith('/admin/api/assets/files/'))).toHaveLength(
    1,
  );
  expect(api.callsTo('GET', RECORD_URL)).toHaveLength(1);
  expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(1);
  expect(api.calls.some((call) => call.headers.has('X-Formschema-Request'))).toBe(false);
});

test('the first values come from the schema state, not the record', async () => {
  const { titleBox } = await open({
    [GET_RECORD]: answer({ ...RECORD, Title: 'Title from the record' }),
  });
  expect(titleBox.value).toBe('First record');
  expect(screen.queryByDisplayValue('Title from the record')).toBeNull();
});

test('Save cannot save while the form is clean and can once a field changes', async () => {
  const { titleBox } = await open();
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  expect(cannotSave(saveButton())).toBe(true);
  type(titleBox, 'Typed title');
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  expect(cannotSave(saveButton())).toBe(false);
});

test('a save sends PATCH with only the dirty fields and the schema etag in If-Match', async () => {
  const { api, titleBox } = await open({
    [GET_SCHEMA]: answer({ ...EDIT, etag: '"schema-etag"' }),
    [GET_RECORD]: answer(withMeta({ etag: '"record-etag"' })),
    [PATCH_RECORD]: answer(PATCHED),
  });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  const [patch] = api.callsTo('PATCH', RECORD_URL);
  expect(patch.body).toEqual({ Title: 'Typed title' });
  expect(patch.headers.get('If-Match')).toBe('"schema-etag"');
  expect(patch.headers.get('X-SecurityID')).toBe(ROOT.csrfToken);
  expect(api.calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  await screen.findByText('Saved');
});

test('the next save sends the etag of the last PATCH response', async () => {
  const { api, titleBox } = await open({
    [GET_SCHEMA]: inTurn(
      answer({ ...EDIT, etag: '"schema-etag"' }),
      answer({ ...withTitle(EDIT, String(PATCHED.Title)), etag: '"patched-etag"' }),
    ),
    [GET_RECORD]: answer(withMeta({ etag: '"record-etag"' })),
    [PATCH_RECORD]: answer({ ...PATCHED, meta: { ...PATCHED.meta, etag: '"patched-etag"' } }),
  });
  type(titleBox, 'One');
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  await waitFor(() => expect(saveButton().getAttribute('aria-busy')).toBeNull());
  await waitFor(() => expect(cannotSave(saveButton())).toBe(true));
  type(titleBox, 'Two');
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(2));
  const [first, second] = api.callsTo('PATCH', RECORD_URL);
  expect(first.headers.get('If-Match')).toBe('"schema-etag"');
  expect(second.headers.get('If-Match')).toBe('"patched-etag"');
  expect(second.body).toEqual({ Title: 'Two' });
  await waitFor(() => expect(cannotSave(saveButton())).toBe(true));
});

test('Save cannot save while a save is in flight', async () => {
  const { pending, release } = defer();
  const { api, titleBox } = await open({
    [GET_SCHEMA]: inTurn(answer(EDIT), answer(withTitle(EDIT, String(PATCHED.Title)))),
    [PATCH_RECORD]: () => pending,
  });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  expect(cannotSave(saveButton())).toBe(true);
  fireEvent.click(saveButton());
  await flush();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
  expect(titleBox.value).toBe('Typed title');
  await act(async () => {
    release(new Response(JSON.stringify(PATCHED), { status: 200 }));
    await Promise.resolve();
  });
  await screen.findByText('Saved');
  await waitFor(() => expect(titleBox.value).toBe(PATCHED.Title));
});

test('a save that changes ClassName refetches the schema', async () => {
  const schema = withExtraField(EDIT, {
    name: 'ClassName',
    title: 'Class name',
    value: CLASS_NAME,
  });
  await seedFieldFiles(schema);
  const { api } = await open({
    [GET_SCHEMA]: answer(schema),
    [PATCH_RECORD]: answer({
      ...PATCHED,
      ClassName: 'OtherClass',
      meta: { ...PATCHED.meta, className: 'OtherClass' },
    }),
  });
  fireEvent.change(await screen.findByRole('textbox', { name: 'Class name' }), {
    target: { value: 'OtherClass' },
  });
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  expect(api.callsTo('PATCH', RECORD_URL)[0].body).toEqual({ ClassName: 'OtherClass' });
  await waitFor(() => expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(2));
  await screen.findByText('Saved');
});

test('a 422 puts the field message on its field and the rest above the form, keeping the edits', async () => {
  const [fieldItem] = withIds(VALIDATION.errors);
  const { field: omitted, ...formItem } = {
    ...fieldItem,
    id: 2,
    value: 'The record could not be saved.',
  };
  expect(omitted).toBe('Title');
  const { api, onSaved, titleBox } = await open({
    [PATCH_RECORD]: answer({ ...VALIDATION, errors: [fieldItem, formItem] }, 422),
  });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await screen.findByText('The record could not be saved.');
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
  expect(
    document.getElementById(titleBox.getAttribute('aria-describedby') ?? '')?.textContent,
  ).toContain(fieldItem.value);
  const alert = screen.getByRole('alert');
  expect(alert.textContent).toContain('The record could not be saved.');
  expect(alert.contains(titleBox)).toBe(false);
  expect(titleBox.value).toBe('Typed title');
  expect(cannotSave(saveButton())).toBe(false);
  expect(screen.queryByText('Saved')).toBeNull();
  expect(onSaved).not.toHaveBeenCalled();
});

test('Save is left out when meta.can.edit is false', async () => {
  const { titleBox } = await open({
    [GET_RECORD]: answer(withMeta({ can: { ...RECORD.meta.can, edit: false } })),
  });
  expect(titleBox).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
});

test('Save comes from updateFormActions with the record, and an added action follows it', async () => {
  const probeClick = vi.fn();
  await seedExtension('/record-ext.js', {
    updateFormActions: (actions: Action[], record: ApiRecord | null): Action[] => [
      ...actions,
      {
        name: 'probe',
        label: record === null ? 'Record is null' : `Record ${record.ID}`,
        onClick: probeClick,
      },
    ],
  });
  await open({ [GET_RECORD]: answer(withMeta({ extensions: ['/record-ext.js'] })) });
  const probe = await screen.findByRole('button', { name: `Record ${RECORD.ID}` });
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  expect(
    saveButton().compareDocumentPosition(probe) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  fireEvent.click(probe);
  expect(probeClick).toHaveBeenCalledTimes(1);
});

test('a form extension that returns the wrong shape leaves Save and the next extension still applies', async () => {
  const wrong = vi.fn(() => undefined);
  await seedExtension('/wrong-shape-ext.js', { updateFormActions: wrong });
  await seedExtension('/after-wrong-ext.js', {
    updateFormActions: (actions: Action[]): Action[] => [
      ...actions,
      { name: 'probe', label: 'After wrong', onClick: () => {} },
    ],
  });
  await open({
    [GET_RECORD]: answer(withMeta({ extensions: ['/wrong-shape-ext.js', '/after-wrong-ext.js'] })),
  });
  const afterWrong = await screen.findByRole('button', { name: 'After wrong' });
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  expect(
    saveButton().compareDocumentPosition(afterWrong) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(wrong.mock.calls.length).toBeGreaterThanOrEqual(1);
  wrong.mock.calls.forEach(() => expectConsole('error', 'updateFormActions'));
});

test('edit mode takes extensions from the record meta, not the schema meta', async () => {
  await seedExtension('/schema-only-ext.js', {
    updateFormActions: (actions: Action[]): Action[] => [
      ...actions,
      { name: 'probe', label: 'From the schema meta', onClick: () => {} },
    ],
  });
  await open({
    [GET_SCHEMA]: answer({ ...EDIT, meta: { ...EDIT.meta, extensions: ['/schema-only-ext.js'] } }),
  });
  await screen.findByRole('button', { name: 'Save' });
  await flush();
  expect(screen.queryByRole('button', { name: 'From the schema meta' })).toBeNull();
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
});

test('an extension that removes save leaves no Save', async () => {
  await seedExtension('/no-save-ext.js', {
    updateFormActions: (actions: Action[]): Action[] =>
      actions.filter((action) => action.name !== 'save'),
  });
  await open({ [GET_RECORD]: answer(withMeta({ extensions: ['/no-save-ext.js'] })) });
  await flush();
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
});

test('the actions of the schema are ignored, so edit mode shows exactly one Save', async () => {
  const actions: FormSchemaAnswer['schema']['actions'] = [
    { ...TITLE.field, name: 'action_save', id: 'action_save', title: 'Save' },
  ];
  await open({ [GET_SCHEMA]: answer({ ...EDIT, schema: { ...EDIT.schema, actions } }) });
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
});

test('the form reports its dirty flag to the registry and a save clears it', async () => {
  const { titleBox } = await open({ [PATCH_RECORD]: answer(PATCHED) }, <RegistryProbe />);
  expect(await screen.findByText('registry clean')).toBeTruthy();
  type(titleBox, 'Typed title');
  expect(screen.getByText('registry dirty')).toBeTruthy();
  fireEvent.click(saveButton());
  await screen.findByText('Saved');
  expect(await screen.findByText('registry clean')).toBeTruthy();
});

test('window focus and reconnect do not refetch or reset the edit form', async () => {
  const { api, titleBox } = await open();
  type(titleBox, 'Typed title');
  await waitFor(() => expect(api.calls).toHaveLength(3));
  const before = api.calls.length;
  act(() => {
    window.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
  });
  await flush();
  expect(api.calls).toHaveLength(before);
  expect(titleBox.value).toBe('Typed title');
  expect(cannotSave(saveButton())).toBe(false);
});

test('a read-only field is never sent', async () => {
  const schema = structuredClone(EDIT);
  const description = findField(schema.schema.fields, 'Description');
  if (!description) {
    throw new Error('The fixture has no Description field');
  }
  description.readOnly = true;
  const { api, titleBox } = await open({
    [GET_SCHEMA]: answer(schema),
    [PATCH_RECORD]: answer(PATCHED),
  });
  const descriptionBox = await screen.findByRole('textbox', { name: DESCRIPTION.title });
  type(titleBox, 'Typed title');
  type(descriptionBox, 'Changed description');
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  expect(api.callsTo('PATCH', RECORD_URL)[0].body).toEqual({ Title: 'Typed title' });
  await screen.findByText('Saved');
});

test('an edit save invalidates the list queries of the record list', async () => {
  const ListProbe = makeListProbe(['list', CREATE_URL, 0]);
  const { titleBox } = await open({ [PATCH_RECORD]: answer(PATCHED) }, <ListProbe />);
  await screen.findByText('list reads 1');
  fireEvent.change(titleBox, { target: { value: 'Changed title' } });
  fireEvent.click(saveButton());
  await screen.findByText('Saved');
  await screen.findByText('list reads 2');
});

const NEEDS_ATTENTION = 'Some fields need attention.';

const fieldItem = (field: string, value: string) =>
  withIds([{ ...VALIDATION.errors[0], field, value }])[0];

const formItem = () => {
  const { field: omitted, ...item } = {
    ...withIds(VALIDATION.errors)[0],
    id: 2,
    value: 'The record could not be saved.',
  };
  expect(omitted).toBe('Title');
  return item;
};

test('a 422 with only a Title field error leaves focus on Title and announces it', async () => {
  const { api, titleBox } = await open({ [PATCH_RECORD]: answer(VALIDATION, 422) });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(document.activeElement).toBe(titleBox));
  expect(titleBox.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByText(NEEDS_ATTENTION).closest('[role="status"]')).not.toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
});

test('a 422 with only a form-level error focuses the error list', async () => {
  const { titleBox } = await open({
    [PATCH_RECORD]: answer({ ...VALIDATION, errors: [formItem()] }, 422),
  });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await screen.findByText('The record could not be saved.');
  const alert = screen.getByRole('alert');
  await waitFor(() => expect(document.activeElement).toBe(alert));
  expect(alert.getAttribute('tabindex')).toBe('-1');
  expect(alert.textContent).toContain('The record could not be saved.');
  expect(screen.queryByText(NEEDS_ATTENTION)).toBeNull();
  expect(titleBox.getAttribute('aria-invalid')).toBe('false');
});

test('after a successful save focus stays on Save, which cannot save', async () => {
  const { titleBox } = await open({ [PATCH_RECORD]: answer(PATCHED) });
  type(titleBox, 'Typed title');
  saveButton().focus();
  fireEvent.click(saveButton());
  await screen.findByText('Saved');
  await waitFor(() => expect(saveButton().getAttribute('aria-disabled')).toBe('true'));
  expect(document.activeElement).toBe(saveButton());
  expect(saveButton().hasAttribute('disabled')).toBe(false);
});

test('a click on Save while it cannot save sends nothing', async () => {
  const { api } = await open();
  expect(saveButton().getAttribute('aria-disabled')).toBe('true');
  expect(saveButton().hasAttribute('disabled')).toBe(false);
  fireEvent.click(saveButton());
  await flush();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(0);
  expect(screen.queryByText('Saved')).toBeNull();
});

test('a 422 with a field error and a form-level error focuses the field and leaves the live region empty', async () => {
  const { titleBox } = await open({
    [PATCH_RECORD]: answer(
      { ...VALIDATION, errors: [withIds(VALIDATION.errors)[0], formItem()] },
      422,
    ),
  });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await screen.findByText('The record could not be saved.');
  await waitFor(() => expect(document.activeElement).toBe(titleBox));
  expect(screen.queryByText(NEEDS_ATTENTION)).toBeNull();
});

test('with field errors on Description and Title, focus goes to the first invalid control in document order', async () => {
  const items = [fieldItem('Description', 'Description is wrong'), VALIDATION.errors[0]];
  const { titleBox } = await open({
    [PATCH_RECORD]: answer({ ...VALIDATION, errors: withIds(items) }, 422),
  });
  const descriptionBox = await screen.findByRole('textbox', { name: DESCRIPTION.title });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(document.activeElement).toBe(titleBox));
  expect(descriptionBox.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByText(NEEDS_ATTENTION).closest('[role="status"]')).not.toBeNull();
});

test('the live region is in the save bar and empty before any save, and the next submit empties it', async () => {
  let patches = 0;
  const { titleBox } = await open({
    [PATCH_RECORD]: () => (++patches === 1 ? answer(VALIDATION, 422)() : answer(PATCHED)()),
  });
  const region = saveButton().parentElement!.querySelector('[role="status"]');
  expect(region).not.toBeNull();
  expect(region!.textContent).toBe('');
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(region!.textContent).toBe(NEEDS_ATTENTION));
  type(titleBox, 'Fixed title');
  fireEvent.click(saveButton());
  await screen.findByText('Saved');
  expect(region!.textContent).toBe('');
  expect(region!.isConnected).toBe(true);
});

const describedText = (box: HTMLElement) =>
  (box.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');

const refuse = (...items: ReturnType<typeof fieldItem>[]) =>
  answer({ ...VALIDATION, errors: withIds(items) }, 422);

const TWO_FIELD_ERRORS = [
  fieldItem('Title', 'Title is wrong'),
  fieldItem('Description', 'Description is wrong'),
];

test('two field errors show on their two fields', async () => {
  const { titleBox } = await open({ [PATCH_RECORD]: refuse(...TWO_FIELD_ERRORS) });
  const descriptionBox = await screen.findByRole('textbox', { name: DESCRIPTION.title });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(titleBox.getAttribute('aria-invalid')).toBe('true'));
  await waitFor(() => expect(descriptionBox.getAttribute('aria-invalid')).toBe('true'));
  expect(describedText(titleBox)).toContain('Title is wrong');
  expect(describedText(titleBox)).not.toContain('Description is wrong');
  expect(describedText(descriptionBox)).toContain('Description is wrong');
  expect(describedText(descriptionBox)).not.toContain('Title is wrong');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(titleBox.value).toBe('Typed title');
});

test('a retry after two field errors leaves only the error that is still there', async () => {
  let patches = 0;
  const { api, titleBox } = await open({
    [PATCH_RECORD]: () =>
      ++patches === 1 ? refuse(...TWO_FIELD_ERRORS)() : refuse(TWO_FIELD_ERRORS[1])(),
  });
  const descriptionBox = await screen.findByRole('textbox', { name: DESCRIPTION.title });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(titleBox.getAttribute('aria-invalid')).toBe('true'));
  await waitFor(() => expect(descriptionBox.getAttribute('aria-invalid')).toBe('true'));
  type(titleBox, 'Another title');
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(2));
  await waitFor(() => expect(cannotSave(saveButton())).toBe(false));
  await waitFor(() => expect(titleBox.getAttribute('aria-invalid')).toBe('false'));
  expect(descriptionBox.getAttribute('aria-invalid')).toBe('true');
  expect(describedText(descriptionBox)).toContain('Description is wrong');
});

const MEMBER = readFixture<FormSchemaAnswer>('form-schema.security-member');

const openMember = async () => {
  await seedFieldFiles(MEMBER);
  const api = stubApi({
    [GET_SCHEMA]: answer(MEMBER),
    [GET_RECORD]: answer(RECORD),
    [PATCH_RECORD]: answer(PATCHED),
  });
  renderEdit({ recordUrl: RECORD_URL, onSaved: vi.fn() });
  const groups = await screen.findByRole('combobox', { name: 'Groups' });
  return { api, groups };
};

test('a member save that did not touch Groups sends no Groups key', async () => {
  const { api } = await openMember();
  type(await screen.findByRole('textbox', { name: 'First Name' }), 'Pata');
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  const body = api.callsTo('PATCH', RECORD_URL)[0].body;
  expect(body).toMatchObject({ FirstName: 'Pata' });
  expect(body).not.toHaveProperty('Groups');
});

test('a member save after a group is chosen sends the Groups list', async () => {
  const { api, groups } = await openMember();
  fireEvent.keyDown(groups, { key: 'ArrowDown' });
  fireEvent.keyDown(groups, { key: 'Enter' });
  fireEvent.click(saveButton());
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  const body = api.callsTo('PATCH', RECORD_URL)[0].body;
  expect(body).toMatchObject({ Groups: [2, 6] });
  expect(body).not.toHaveProperty('FirstName');
});
