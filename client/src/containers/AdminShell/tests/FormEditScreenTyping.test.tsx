/* eslint-disable max-lines -- the edit form's rule for typing during a save is one behaviour, tested in one file */
import { cleanup, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ApiRecord } from '../../../contract/types';
import { flush } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import {
  CLASS_NAME,
  CREATE_URL,
  EDIT,
  NEW,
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
  seedFieldFiles,
  stubApi,
  type Answers,
} from './recordHarness';
import {
  inTurn,
  makeClient,
  makeSaveAction,
  renderHeld,
  withEtag,
  withTitle,
} from './recordActionsHarness';
import {
  CONFLICT,
  CONFLICT_TEXT,
  FAILED_TEXT,
  GET_RECORD,
  GET_SCHEMA,
  PATCH_RECORD,
  RefreshRunAction,
  S1,
  STOCK,
  alertWith,
  cannotSave,
  changedSchema,
  click,
  descriptionBox,
  failed,
  findAlertWith,
  findDescriptionBox,
  findTitleBox,
  patched,
  release,
  reply,
  saveButton,
  stored,
  titleBox,
  tokenAnswers,
  type,
  waitNotBusy,
  withClassName,
} from './formEditTypingHarness';
import type { FormEditScreenProps } from '../FormEditScreen';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type OpenOptions = {
  props?: Partial<FormEditScreenProps>;
  extra?: ReactNode;
};

const open = async (overrides: Answers, { props = {}, extra }: OpenOptions = {}) => {
  await seedFieldFiles(EDIT, withClassName(EDIT), changedSchema('One', '"t3"'));
  const api = stubApi({ ...editAnswers(), ...overrides });
  const view = renderHeld({ recordUrl: RECORD_URL, ...props }, { extra });
  await findTitleBox();
  await findDescriptionBox();
  return { api, ...view };
};

const schemaReads = (api: ReturnType<typeof stubApi>) => api.callsTo('GET', SCHEMA_URL);
const patches = (api: ReturnType<typeof stubApi>) => api.callsTo('PATCH', RECORD_URL);
const waitPatches = (api: ReturnType<typeof stubApi>, count: number) =>
  waitFor(() => expect(patches(api)).toHaveLength(count));
const waitSchemaReads = (api: ReturnType<typeof stubApi>, count: number) =>
  waitFor(() => expect(schemaReads(api)).toHaveLength(count));

test('text typed during the PATCH and during the schema read stays, and the next save sends it with the new token', async () => {
  const patch = defer();
  const schema = defer();
  const { api } = await open(
    {
      [GET_SCHEMA]: inTurn(answer(S1), () => schema.pending, answer(stored('One two', '"t5"'))),
      [PATCH_RECORD]: inTurn(() => patch.pending, answer(patched('One two', '"t4"'))),
    },
    { extra: <RegistryProbe /> },
  );
  type(titleBox(), 'One');
  click('Save');
  await waitPatches(api, 1);
  type(titleBox(), 'One two');
  await release(patch, reply(patched('One', '"t2"')));
  await waitSchemaReads(api, 2);
  expect(saveButton().getAttribute('aria-busy')).toBe('true');
  type(descriptionBox(), 'Typed later');
  await release(schema, reply(stored('One', '"t3"')));
  await waitNotBusy();
  expect(titleBox().value).toBe('One two');
  expect(descriptionBox().value).toBe('Typed later');
  expect(saveButton().getAttribute('aria-disabled')).toBeNull();
  expect(screen.getByText('registry dirty')).toBeTruthy();
  expect(screen.getByText('Saved')).toBeTruthy();
  click('Save');
  await waitPatches(api, 2);
  const second = patches(api)[1];
  expect(second.body).toEqual({ Title: 'One two', Description: 'Typed later' });
  expect(second.headers.get('If-Match')).toBe('"t3"');
  await waitNotBusy();
});

test('a new schema that makes an edited field read-only, adds a field and drops one keeps the other edits', async () => {
  const patch = defer();
  const { api } = await open(
    {
      [GET_SCHEMA]: inTurn(
        answer(S1),
        answer(changedSchema('One', '"t3"')),
        answer(changedSchema('Newer', '"t5"')),
      ),
      [PATCH_RECORD]: inTurn(() => patch.pending, answer(patched('Newer', '"t4"'))),
    },
    { extra: <RegistryProbe /> },
  );
  type(titleBox(), 'One');
  click('Save');
  await waitPatches(api, 1);
  type(titleBox(), 'Newer');
  type(descriptionBox(), 'Typed text');
  type(screen.getByRole('spinbutton', { name: STOCK.title }), '9');
  await release(patch, reply(patched('One', '"t2"')));
  await screen.findByRole('textbox', { name: 'Extra field' });
  await waitNotBusy();
  expect(descriptionBox().value).toBe('Stored text');
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Extra field' }).value).toBe(
    'Extra value',
  );
  expect(screen.queryByRole('spinbutton', { name: STOCK.title })).toBeNull();
  expect(titleBox().value).toBe('Newer');
  click('Save');
  await waitPatches(api, 2);
  expect(patches(api)[1].body).toStrictEqual({ Title: 'Newer' });
  await waitNotBusy();
  expect(await screen.findByText('registry clean')).toBeTruthy();
});

test.each([
  {
    outcome: 'succeeds',
    secondRead: answer(stored('One', '"t3"')),
    token: '"t3"',
    isFailed: false,
  },
  { outcome: 'fails', secondRead: failed, token: '"t2"', isFailed: true },
])(
  'save() is true when the user typed during the save and the schema read after it $outcome',
  async ({ secondRead, token, isFailed }) => {
    const report = vi.fn();
    const onSaved = vi.fn();
    const patch = defer();
    const { api } = await open(
      {
        [GET_SCHEMA]: inTurn(answer(S1), secondRead, answer(stored('Two', '"t5"'))),
        [PATCH_RECORD]: inTurn(() => patch.pending, answer(patched('Two', '"t4"'))),
      },
      { props: { recordActions: makeSaveAction(report), onSaved } },
    );
    const box = titleBox();
    type(box, 'One');
    click('Run save');
    await waitPatches(api, 1);
    type(box, 'Two');
    box.focus();
    await release(patch, reply(patched('One', '"t2"')));
    await waitFor(() => expect(report).toHaveBeenCalled());
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(true);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(document.body.contains(box)).toBe(true);
    expect(box.value).toBe('Two');
    expect(document.activeElement).toBe(box);
    if (isFailed) {
      expect(alertWith(FAILED_TEXT)).not.toBeNull();
    } else {
      expect(alertWith(FAILED_TEXT)).toBeNull();
    }
    click('Save');
    await waitPatches(api, 2);
    const second = patches(api)[1];
    expect(second.body).toEqual({ Title: 'Two' });
    expect(second.headers.get('If-Match')).toBe(token);
    await waitNotBusy();
    await waitFor(() => expect(screen.queryByText(FAILED_TEXT)).toBeNull());
    expect(cannotSave()).toBe(true);
  },
);

test('a sent key that the answer lacks does not stay dirty', async () => {
  const { Description: removed, ...answered } = PATCHED;
  expect(removed).toBeDefined();
  const after = withTitle(EDIT, String(PATCHED.Title));
  const description = after.state.fields.find((entry) => entry.name === 'Description');
  if (!description) {
    throw new Error('The fixture has no Description state');
  }
  description.value = null;
  const { api } = await open(
    {
      [GET_SCHEMA]: inTurn(answer(S1), answer({ ...after, etag: '"t3"' })),
      [PATCH_RECORD]: answer(answered),
    },
    { extra: <RegistryProbe /> },
  );
  type(titleBox(), 'Typed title');
  type(descriptionBox(), 'Written only');
  click('Save');
  await waitPatches(api, 1);
  await waitNotBusy();
  expect(patches(api)[0].body).toEqual({ Title: 'Typed title', Description: 'Written only' });
  await waitFor(() => expect(descriptionBox().value).toBe(''));
  expect(titleBox().value).toBe(PATCHED.Title);
  expect(cannotSave()).toBe(true);
  expect(screen.getByText('registry clean')).toBeTruthy();
});

test.each([
  { save: 'a plain save', isClassChange: false },
  { save: 'a save with a change of class', isClassChange: true },
])('$save sends one schema read and no read of the record', async ({ isClassChange }) => {
  const otherClass = (record: ApiRecord): ApiRecord => ({
    ...record,
    meta: { ...record.meta, className: 'OtherClass' },
  });
  const build = (title: string, etag: string, className?: string) =>
    isClassChange ? withClassName(stored(title, etag), className) : stored(title, etag);
  const first = patched('Typed title', '"t2"');
  const second = patched('Another title', '"t4"');
  const { api } = await open({
    [GET_SCHEMA]: inTurn(
      answer(build('First record', '"t1"', CLASS_NAME)),
      answer(build('Typed title', '"t3"', 'OtherClass')),
      answer(build('Another title', '"t5"', 'OtherClass')),
    ),
    [PATCH_RECORD]: isClassChange
      ? inTurn(answer(first), answer(otherClass(first)), answer(otherClass(second)))
      : inTurn(answer(first), answer(second)),
  });
  type(titleBox(), 'Typed title');
  if (isClassChange) {
    type(await screen.findByRole('textbox', { name: 'Class name' }), 'OtherClass');
  }
  click('Save');
  await waitPatches(api, isClassChange ? 2 : 1);
  await waitNotBusy();
  await flush();
  await findTitleBox();
  expect(schemaReads(api)).toHaveLength(2);
  type(titleBox(), 'Another title');
  click('Save');
  await waitPatches(api, isClassChange ? 3 : 2);
  await waitNotBusy();
  await flush();
  expect(schemaReads(api)).toHaveLength(3);
  expect(api.callsTo('GET', RECORD_URL)).toHaveLength(1);
});

test('refreshRecord() keeps what is typed during its reads, and clean fields follow', async () => {
  const schema = defer();
  const refreshed = withTitle(EDIT, 'Elsewhere');
  const description = refreshed.state.fields.find((entry) => entry.name === 'Description');
  if (!description) {
    throw new Error('The fixture has no Description state');
  }
  description.value = 'Changed elsewhere';
  const { api } = await open(
    {
      [GET_SCHEMA]: inTurn(answer(S1), () => schema.pending, answer(stored('During', '"t11"'))),
      [GET_RECORD]: inTurn(
        answer(withEtag(RECORD, '"t1"')),
        answer(withEtag({ ...RECORD, Title: 'Elsewhere' }, '"t9"')),
      ),
      [PATCH_RECORD]: answer(patched('During', '"t10"')),
    },
    { props: { recordActions: RefreshRunAction } },
  );
  type(titleBox(), 'Before');
  click('Refresh');
  await waitSchemaReads(api, 2);
  type(titleBox(), 'During');
  await release(schema, reply({ ...refreshed, etag: '"t9"' }));
  await waitFor(() => expect(descriptionBox().value).toBe('Changed elsewhere'));
  expect(titleBox().value).toBe('During');
  click('Save');
  await waitPatches(api, 1);
  expect(patches(api)[0].body).toEqual({ Title: 'During' });
  expect(patches(api)[0].headers.get('If-Match')).toBe('"t9"');
  await waitNotBusy();
});

test('a refresh that fails changes nothing', async () => {
  const { api } = await open(
    {
      [GET_SCHEMA]: inTurn(answer(S1), failed, answer(stored('Typed title', '"t3"'))),
      [GET_RECORD]: inTurn(answer(withEtag(RECORD, '"t1"')), answer(withEtag(RECORD, '"t9"'))),
      [PATCH_RECORD]: answer(patched('Typed title', '"t2"')),
    },
    { props: { recordActions: RefreshRunAction } },
  );
  type(titleBox(), 'Typed title');
  click('Refresh');
  await findAlertWith(FAILED_TEXT);
  expect(titleBox().value).toBe('Typed title');
  click('Save');
  await waitPatches(api, 1);
  expect(patches(api)[0].headers.get('If-Match')).toBe('"t1"');
  await waitNotBusy();
});

test('Reload after a conflict drops every edit, also with text typed while it reads', async () => {
  const schema = defer();
  const { api } = await open({
    ...tokenAnswers(),
    [GET_SCHEMA]: inTurn(answer(S1), () => schema.pending, answer(stored('After', '"t7"'))),
    [PATCH_RECORD]: inTurn(answer(CONFLICT, 412), answer(patched('After', '"t6"'))),
  });
  type(titleBox(), 'Typed title');
  click('Save');
  await findAlertWith(CONFLICT_TEXT);
  click('Reload');
  await waitSchemaReads(api, 2);
  type(descriptionBox(), 'Typed while reading');
  await release(schema, reply({ ...EDIT, etag: '"t5"' }));
  await waitFor(() => expect(alertWith(CONFLICT_TEXT)).toBeNull());
  await waitFor(() => expect(titleBox().value).toBe('First record'));
  expect(descriptionBox().value).toBe('The first record');
  expect(cannotSave()).toBe(true);
  type(titleBox(), 'After');
  click('Save');
  await waitPatches(api, 2);
  expect(patches(api)[1].body).toEqual({ Title: 'After' });
  expect(patches(api)[1].headers.get('If-Match')).toBe('"t5"');
  await waitNotBusy();
});

const goodRecord = answer(withEtag(RECORD, '"t5"'));

test.each([
  {
    read: 'schema',
    schema: inTurn(answer(S1), failed, answer(stored('Elsewhere', '"t5"'))),
    record: inTurn(answer(withEtag(RECORD, '"t1"')), goodRecord),
  },
  {
    read: 'record',
    schema: inTurn(
      answer(S1),
      answer(stored('First record', '"t5"')),
      answer(stored('Elsewhere', '"t5"')),
    ),
    record: inTurn(answer(withEtag(RECORD, '"t1"')), failed, goodRecord),
  },
])(
  'a Reload whose $read read fails keeps the edit, the alert and the old token',
  async ({ schema, record }) => {
    const { api } = await open({
      [GET_SCHEMA]: schema,
      [GET_RECORD]: record,
      [PATCH_RECORD]: answer(CONFLICT, 412),
    });
    type(titleBox(), 'Typed title');
    click('Save');
    await findAlertWith(CONFLICT_TEXT);
    click('Reload');
    await screen.findByText(FAILED_TEXT);
    expect(screen.queryByRole<HTMLInputElement>('textbox', { name: 'Title' })?.value).toBe(
      'Typed title',
    );
    expect(alertWith(CONFLICT_TEXT)).not.toBeNull();
    await waitNotBusy();
    click('Save');
    await waitPatches(api, 2);
    await findAlertWith(CONFLICT_TEXT);
    expect(patches(api).map((call) => call.headers.get('If-Match'))).toEqual(['"t1"', '"t1"']);
    click('Reload');
    await waitFor(() => expect(titleBox().value).toBe('Elsewhere'));
    expect(alertWith(CONFLICT_TEXT)).toBeNull();
    expect(cannotSave()).toBe(true);
  },
);

test.each([{ held: 'PATCH' }, { held: 'schema read' }])(
  'an answer to the $held after the unmount reports the write and the form opens on the stored values',
  async ({ held }) => {
    const request = defer();
    const isPatchHeld = held === 'PATCH';
    const storedSchema = answer(stored('One', '"t3"'));
    const storedRecord = answer(patched('One', '"t2"'));
    const onWritten = vi.fn();
    await seedFieldFiles(EDIT);
    const api = stubApi({
      [GET_SCHEMA]: inTurn(
        answer(S1),
        ...(isPatchHeld ? [] : [() => request.pending]),
        storedSchema,
      ),
      [GET_RECORD]: inTurn(answer(withEtag(RECORD, '"t1"')), storedRecord),
      [PATCH_RECORD]: inTurn(
        isPatchHeld ? () => request.pending : storedRecord,
        answer(patched('Two', '"t4"')),
      ),
    });
    const client = makeClient();
    const props = { recordUrl: RECORD_URL, onWritten };
    renderHeld(props, { client });
    await findTitleBox();
    type(titleBox(), 'One');
    click('Save');
    if (isPatchHeld) {
      await waitPatches(api, 1);
    } else {
      await waitSchemaReads(api, 2);
    }
    cleanup();
    await release(request, reply(isPatchHeld ? patched('One', '"t2"') : stored('One', '"t3"')));
    await flush();
    expect(onWritten).toHaveBeenCalledTimes(1);
    renderHeld(props, { client });
    await findTitleBox();
    await waitFor(() => expect(titleBox().value).toBe('One'));
    await flush();
    expect(cannotSave()).toBe(true);
    type(titleBox(), 'Two');
    click('Save');
    await waitPatches(api, 2);
    expect(patches(api)[1].body).toEqual({ Title: 'Two' });
    expect(patches(api)[1].headers.get('If-Match')).toBe('"t3"');
    await waitNotBusy();
  },
);

const refusedClass = answer(
  {
    status: 'error',
    errors: [{ ...VALIDATION.errors[0], field: 'ClassName', value: 'Class is wrong' }],
  },
  422,
);

test.each([
  {
    steps: 'both good',
    first: answer(patched('One!', '"t2"')),
    second: answer({
      ...patched('One!', '"t3"'),
      meta: { ...PATCHED.meta, etag: '"t3"', className: 'OtherClass' },
    }),
    written: 1,
    saved: 1,
    isStopped: false,
  },
  {
    steps: 'the first one refused',
    first: answer(VALIDATION, 422),
    second: refusedClass,
    written: 0,
    saved: 0,
    isStopped: false,
  },
  {
    steps: 'the second one refused',
    first: answer(patched('One!', '"t2"')),
    second: refusedClass,
    written: 1,
    saved: 0,
    isStopped: true,
  },
])(
  'onWritten and onSaved follow the steps of a save with $steps',
  async ({ first, second, written, saved, isStopped }) => {
    const onWritten = vi.fn();
    const onSaved = vi.fn();
    const { api } = await open(
      {
        [GET_SCHEMA]: inTurn(
          answer(withClassName(S1)),
          answer(withClassName(stored('One!', '"t3"'), 'OtherClass')),
        ),
        [PATCH_RECORD]: inTurn(first, second, answer(patched('One!', '"t4"')), refusedClass),
      },
      { props: { onWritten, onSaved } },
    );
    type(titleBox(), 'One');
    type(await screen.findByRole('textbox', { name: 'Class name' }), 'OtherClass');
    click('Save');
    await waitNotBusy();
    await flush();
    expect(onWritten).toHaveBeenCalledTimes(written);
    expect(onSaved).toHaveBeenCalledTimes(saved);
    if (!isStopped) {
      return;
    }
    expect(titleBox().value).toBe('One!');
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Class name' }).value).toBe(
      'OtherClass',
    );
    type(descriptionBox(), 'More');
    click('Save');
    await waitFor(() => expect(patches(api).length).toBeGreaterThan(2));
    await waitNotBusy();
    expect(schemaReads(api)).toHaveLength(1);
    expect(patches(api)[2].body).toEqual({ Description: 'More' });
    expect(patches(api)[2].headers.get('If-Match')).toBe('"t2"');
  },
);

const OTHER_URL = `${CREATE_URL}/${RECORD.ID + 1}`;
const OTHER_SCHEMA_URL = `${OTHER_URL}/schema`;

test('an edit and a late answer of one record never reach another', async () => {
  const patch = defer();
  const otherRecord = withEtag({ ...RECORD, ID: RECORD.ID + 1, Title: 'Second' }, '"b1"');
  const otherSchema = stored('Second', '"b1"');
  await seedFieldFiles(EDIT);
  const api = stubApi({
    ...tokenAnswers(),
    [answerKey('GET', OTHER_URL)]: answer(otherRecord),
    [answerKey('GET', OTHER_SCHEMA_URL)]: answer(otherSchema),
    [PATCH_RECORD]: () => patch.pending,
    [answerKey('PATCH', OTHER_URL)]: answer(
      withEtag({ ...RECORD, ID: RECORD.ID + 1, Title: 'Second edited' }, '"b2"'),
    ),
  });
  const client = makeClient();
  client.setQueryData(['record', OTHER_URL], otherRecord);
  client.setQueryData(['schema', OTHER_SCHEMA_URL], otherSchema);
  const { rerender } = renderHeld({ recordUrl: RECORD_URL }, { client });
  await findTitleBox();
  await findDescriptionBox();
  type(titleBox(), 'One');
  click('Save');
  await waitPatches(api, 1);
  type(descriptionBox(), 'For record 1');
  rerender({ recordUrl: OTHER_URL });
  await waitFor(() => expect(titleBox().value).toBe('Second'));
  await findDescriptionBox();
  expect(descriptionBox().value).toBe('The first record');
  expect(cannotSave()).toBe(true);
  await release(patch, reply(patched('One', '"t2"')));
  await flush();
  expect(descriptionBox().value).toBe('The first record');
  expect(cannotSave()).toBe(true);
  type(titleBox(), 'Second edited');
  click('Save');
  await waitFor(() => expect(api.callsTo('PATCH', OTHER_URL)).toHaveLength(1));
  const [other] = api.callsTo('PATCH', OTHER_URL);
  expect(other.body).toEqual({ Title: 'Second edited' });
  expect(other.headers.get('If-Match')).toBe('"b1"');
});

test('another new-record schema address is another form', async () => {
  const first = `${CREATE_URL}/new/schema`;
  const second = `${CREATE_URL}/other/schema`;
  const title = getFixtureField('Title', 'form-schema.fields-record-new');
  const newTitle = NEW.state.fields.find((entry) => entry.name === 'Title')?.value ?? '';
  await seedFieldFiles(NEW);
  stubApi({
    [answerKey('GET', first)]: answer(NEW),
    [answerKey('GET', second)]: answer(NEW),
  });
  const client = makeClient();
  client.setQueryData(['schema', second], NEW);
  const props = { recordUrl: null, createUrl: CREATE_URL };
  const { rerender } = renderHeld({ ...props, schemaUrl: first }, { client });
  const box = await screen.findByRole<HTMLInputElement>('textbox', { name: title.title });
  type(box, 'Typed title');
  rerender({ ...props, schemaUrl: second });
  await waitFor(() =>
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: title.title }).value).toBe(
      newTitle,
    ),
  );
});

test('a refresh that answers after a later save changes nothing', async () => {
  const schema = defer();
  const { api } = await open(
    {
      ...tokenAnswers(),
      [GET_SCHEMA]: inTurn(answer(S1), () => schema.pending, answer(stored('One', '"t3"'))),
      [PATCH_RECORD]: inTurn(answer(patched('One', '"t2"')), answer(patched('One', '"t4"'))),
    },
    { props: { recordActions: RefreshRunAction } },
  );
  click('Refresh');
  await waitSchemaReads(api, 2);
  type(titleBox(), 'One');
  click('Save');
  await waitPatches(api, 1);
  await waitNotBusy();
  await release(schema, reply(stored('First record', '"t1"')));
  await flush();
  expect(titleBox().value).toBe('One');
  type(descriptionBox(), 'Later');
  click('Save');
  await waitPatches(api, 2);
  expect(patches(api)[1].body).toEqual({ Description: 'Later' });
  expect(patches(api)[1].headers.get('If-Match')).toBe('"t3"');
  await waitNotBusy();
});
