import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import {
  EDIT,
  PATCHED,
  RECORD_URL,
  answer,
  answerKey,
  defer,
  editAnswers,
  renderEdit,
  seedFieldFiles,
  stubApi,
} from '../../containers/AdminShell/tests/recordHarness';
import {
  inTurn,
  makeSaveAction,
  setUpApi,
} from '../../containers/AdminShell/tests/recordActionsHarness';
import { flush, json } from '../../esm/tests/shellHarness';
import type { Submission } from '../../lib/form/context';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import { useField, useFormState } from '../../lib/form/hooks';
import ApiMultiPicker from '../ApiMultiPicker';
import { getFixtureField } from './fixtureField';
import { getInput, getMultiField, openMenu, removeLabels } from './pickerHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  // The record form writes its open tab to the URL, where the next test would find it
  window.history.replaceState(null, '', '/');
});

const FILES_URL = '/admin/api/assets/files';
const FILE = { ID: 2, Title: 'Fields image', meta: { thumbnail: '' } };
const UPLOADED = { ID: 9, Title: 'new-image', meta: { thumbnail: '' } };
const REFUSAL = 'Extension is not allowed';
const UPLOADING = 'Uploading...';
const TITLE = getFixtureField('Title').title;

const refuse = (value: string) =>
  json(422, {
    status: 'error',
    errors: [{ type: 'error', code: 'validation_failed', value, id: 0 }],
  });

const uploadAnswer = (isRefused: boolean) => (isRefused ? refuse(REFUSAL) : json(201, UPLOADED));

const release = (held: ReturnType<typeof defer>, response: Response) =>
  act(async () => {
    held.release(response);
    await Promise.resolve();
  });

const image = (name: string) => new File(['png'], name, { type: 'image/png' });

const getFileInput = () => screen.getByLabelText<HTMLInputElement>('Image');

const chooseFile = (name = 'new-image.png') => userEvent.upload(getFileInput(), image(name));

const getButton = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

const isButtonDisabled = (name: string) =>
  getButton(name).disabled || getButton(name).getAttribute('aria-disabled') === 'true';

const clickButton = (name: string) => fireEvent.click(getButton(name));

const showTab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));

/** Title is on the Main tab and the image on the Kinds tab, and a role query skips a hidden tab */
const getTitleInput = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: TITLE, hidden: true });

const changeTitle = (value: string) => {
  showTab('Main');
  fireEvent.change(getTitleInput(), { target: { value } });
  showTab('Kinds');
};

const openRecord = async (
  upload: () => Response | Promise<Response>,
  report?: (result: boolean) => void,
) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({
    ...editAnswers(),
    [answerKey('GET', `${FILES_URL}/2`)]: answer(FILE),
    [answerKey('GET', `${FILES_URL}/9`)]: answer(UPLOADED),
    [answerKey('POST', FILES_URL)]: upload,
    [answerKey('PATCH', RECORD_URL)]: answer(PATCHED),
  });
  const view = renderEdit({
    recordUrl: RECORD_URL,
    recordActions: report ? makeSaveAction(report) : undefined,
  });
  await screen.findByRole('textbox', { name: TITLE });
  fireEvent.click(await screen.findByRole('tab', { name: 'Kinds' }));
  await screen.findByRole('button', { name: 'Remove' });
  await screen.findByText('Fields image');
  return {
    view,
    uploads: () => api.callsTo('POST', FILES_URL),
    patches: () => api.callsTo('PATCH', RECORD_URL),
  };
};

test.each([
  { end: 'it succeeds', isRefused: false, title: 'new-image' },
  { end: 'it is refused', isRefused: true, title: 'Fields image' },
])(
  'the upload field says that it is busy and takes no other change until $end',
  async ({ isRefused, title }) => {
    const held = defer();
    const { uploads } = await openRecord(() => held.pending);
    await chooseFile();
    await flush();
    await chooseFile('second.png');
    await userEvent.click(getButton('Remove'));
    await flush();
    expect(screen.getByText(UPLOADING).closest('[role="status"]')).not.toBeNull();
    expect(uploads()).toHaveLength(1);
    expect(isButtonDisabled('Remove')).toBe(true);
    expect(screen.getByText('Fields image')).toBeTruthy();
    await release(held, uploadAnswer(isRefused));
    await waitFor(() => expect(screen.queryByText(UPLOADING)).toBeNull());
    expect(await screen.findByText(title)).toBeTruthy();
    expect(screen.queryAllByText(REFUSAL)).toHaveLength(isRefused ? 1 : 0);
    expect(isButtonDisabled('Remove')).toBe(false);
  },
);

test('a Save during an upload sends the new file', async () => {
  const held = defer();
  const { patches } = await openRecord(() => held.pending);
  changeTitle('Typed title');
  await chooseFile();
  clickButton('Save');
  await flush();
  expect(patches()).toHaveLength(0);
  expect(getButton('Save').getAttribute('aria-disabled')).toBe('true');
  await release(held, uploadAnswer(false));
  expect(await screen.findByText('Saved')).toBeTruthy();
  expect(patches()).toHaveLength(1);
  expect(patches()[0].body).toEqual({ Title: 'Typed title', ImageID: 9 });
});

test.each([
  { end: 'succeeds', isRefused: false, bodies: [{ ImageID: 9 }], reported: true },
  { end: 'is refused', isRefused: true, bodies: [], reported: false },
])(
  'save() of an action on a clean form waits for an upload that $end',
  async ({ isRefused, bodies, reported }) => {
    const held = defer();
    const report = vi.fn();
    const { patches } = await openRecord(() => held.pending, report);
    await chooseFile();
    clickButton('Run save');
    await flush();
    expect(report).not.toHaveBeenCalled();
    expect(patches()).toHaveLength(0);
    await release(held, uploadAnswer(isRefused));
    await waitFor(() => expect(report).toHaveBeenCalled());
    await flush();
    expect(patches().map((call) => call.body)).toEqual(bodies);
    expect(report.mock.calls).toEqual([[reported]]);
    expect(screen.queryAllByText('Saved').length > 0).toBe(reported);
  },
);

test('a failed upload keeps the old file and a second Save sends the rest', async () => {
  const held = defer();
  const { patches } = await openRecord(() => held.pending);
  changeTitle('Typed title');
  await chooseFile();
  clickButton('Save');
  await release(held, uploadAnswer(true));
  await screen.findByText(REFUSAL);
  await waitFor(() => expect(getButton('Save').getAttribute('aria-disabled')).toBeNull());
  expect(patches()).toHaveLength(0);
  expect(screen.getByText('Fields image')).toBeTruthy();
  expect(getTitleInput().value).toBe('Typed title');
  expect(screen.queryByText('Saved')).toBeNull();
  clickButton('Save');
  await waitFor(() => expect(patches()).toHaveLength(1));
  await flush();
  expect(patches().map((call) => call.body)).toEqual([{ Title: 'Typed title' }]);
});

test('save() that waits for an upload sends no second save beside Save', async () => {
  const held = defer();
  const report = vi.fn();
  const { patches } = await openRecord(() => held.pending, report);
  await chooseFile();
  clickButton('Run save');
  changeTitle('Typed title');
  clickButton('Save');
  await flush();
  expect(patches()).toHaveLength(0);
  await release(held, uploadAnswer(false));
  await waitFor(() => expect(report).toHaveBeenCalled());
  await flush();
  expect(patches().map((call) => call.body)).toEqual([{ Title: 'Typed title', ImageID: 9 }]);
  expect(report.mock.calls).toEqual([[true]]);
});

test.each([
  { end: 'succeeds', isRefused: false },
  { end: 'is refused', isRefused: true },
])('an upload that $end after the form unmounted does nothing', async ({ isRefused }) => {
  const held = defer();
  const { view, uploads, patches } = await openRecord(() => held.pending);
  await chooseFile();
  expect(uploads()).toHaveLength(1);
  view.unmount();
  await release(held, uploadAnswer(isRefused));
  await flush();
  expect(patches()).toHaveLength(0);
});

test('a second upload after a finished one is taken', async () => {
  const { uploads, patches } = await openRecord(
    inTurn(
      () => uploadAnswer(true),
      () => uploadAnswer(false),
    ),
  );
  await chooseFile();
  await screen.findByText(REFUSAL);
  await chooseFile();
  await screen.findByText('new-image');
  clickButton('Save');
  await waitFor(() => expect(patches()).toHaveLength(1));
  await flush();
  expect(uploads()).toHaveLength(2);
  expect(screen.queryByText(REFUSAL)).toBeNull();
  expect(patches().map((call) => call.body)).toEqual([{ ImageID: 9 }]);
});

const TAGS_URL = '/admin/api/admin/fields-tags';
const TAGS_FIELD = getMultiField({ create: true });
const TAGS_TITLE = typeof TAGS_FIELD.title === 'string' ? TAGS_FIELD.title : '';
const TAG_VALUES = { Title: 'Old', Tags: [1] };
const CHOSEN = { items: [{ ID: 8, Title: 'Chosen record' }], total: 1, limit: 20, offset: 0 };
const NEW_TAG = 'Fresh tag';
const SEND = 'Send';

const TagsForm = () => {
  const { value, onChange, onBlur, error } = useField('Tags');
  const { submit } = useFormState();
  return (
    <>
      <label htmlFor={TAGS_FIELD.id}>{TAGS_TITLE}</label>
      <ApiMultiPicker
        {...TAGS_FIELD}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        message={error}
        readOnly={false}
        describedBy={undefined}
      />
      <button type="button" onClick={() => void submit()}>
        {SEND}
      </button>
    </>
  );
};

const created = () => json(201, { ID: 7, Title: NEW_TAG });

const renderTags = (post: () => Response | Promise<Response>) => {
  setUpApi();
  const api = stubApi({
    [answerKey('GET', TAGS_URL)]: answer(CHOSEN),
    [answerKey('POST', TAGS_URL)]: post,
  });
  const onSubmit = vi.fn<(submission: Submission) => Promise<undefined>>(() =>
    Promise.resolve(undefined),
  );
  const view = render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FormStateProvider defaultValues={TAG_VALUES} onSubmit={onSubmit}>
        <TagsForm />
      </FormStateProvider>
    </QueryClientProvider>,
  );
  return { view, onSubmit, posts: () => api.callsTo('POST', TAGS_URL) };
};

const startCreate = async () => {
  await userEvent.type(getInput(TAGS_TITLE), NEW_TAG);
  await userEvent.click(await screen.findByRole('option', { name: `Create "${NEW_TAG}"` }));
};

const chooseRecord = async () => {
  openMenu(TAGS_TITLE);
  await userEvent.click(await screen.findByRole('option', { name: 'Chosen record' }));
};

const removeAlpha = () => userEvent.click(getButton('Remove Alpha tag'));

test.each([
  { change: 'a record chosen', edit: chooseRecord, tags: [1, 8, 7] },
  { change: 'a record removed', edit: removeAlpha, tags: [7] },
])('a create adds its ID to the value of now, after $change', async ({ edit, tags }) => {
  const held = defer();
  const { onSubmit } = renderTags(() => held.pending);
  await startCreate();
  await edit();
  await release(held, created());
  await flush();
  clickButton(SEND);
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  await flush();
  expect(onSubmit.mock.calls.map(([submission]) => submission.values.Tags)).toEqual([tags]);
});

test('a submit waits for a running create', async () => {
  const held = defer();
  const { onSubmit } = renderTags(() => held.pending);
  await startCreate();
  clickButton(SEND);
  await flush();
  expect(onSubmit).not.toHaveBeenCalled();
  await release(held, created());
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  await flush();
  expect(onSubmit.mock.calls.map(([{ values, dirtyNames }]) => [values.Tags, dirtyNames])).toEqual([
    [[1, 7], ['Tags']],
  ]);
});

test.each([
  {
    body: 'a message',
    errors: [{ type: 'error', code: 'validation_failed', value: 'That title is taken', id: 0 }],
    text: 'That title is taken',
  },
  { body: 'no message', errors: [], text: 'The record could not be created' },
])(
  'a failed create with $body shows its message, refuses the waiting submit, and a retry works',
  async ({ errors, text }) => {
    const held = defer();
    const { onSubmit, posts } = renderTags(inTurn(() => held.pending, created));
    await startCreate();
    clickButton(SEND);
    await release(held, json(422, { status: 'error', errors }));
    expect((await screen.findByRole('alert')).textContent).toContain(text);
    await flush();
    expect(getInput(TAGS_TITLE).getAttribute('aria-invalid')).toBe('true');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(removeLabels()).toEqual(['Remove Alpha tag']);
    await startCreate();
    await screen.findByRole('button', { name: `Remove ${NEW_TAG}` });
    clickButton(SEND);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    await flush();
    expect(screen.queryByText(text)).toBeNull();
    expect(posts()).toHaveLength(2);
    expect(onSubmit.mock.calls.map(([submission]) => submission.values.Tags)).toEqual([[1, 7]]);
  },
);

test.each([
  { end: 'succeeds', response: created },
  { end: 'fails', response: () => refuse('That title is taken') },
])('a create that $end after the form unmounted does nothing', async ({ response }) => {
  const held = defer();
  const { view, onSubmit, posts } = renderTags(() => held.pending);
  await startCreate();
  expect(posts()).toHaveLength(1);
  view.unmount();
  await release(held, response());
  await flush();
  expect(onSubmit).not.toHaveBeenCalled();
});
