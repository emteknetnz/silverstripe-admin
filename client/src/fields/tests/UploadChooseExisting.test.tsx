/* eslint-disable max-lines -- every case of choosing an existing file, which one command runs */
/* eslint-disable react/jsx-no-literals, no-restricted-syntax -- test text, not user-facing strings */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { ModalHost } from '../../containers/AdminShell/ModalHost';
import {
  clickOpen,
  mountShell,
  noDialog,
  pressEscape,
  waitForFocusIn,
} from '../../containers/AdminShell/tests/modalHostHarness';
import { setUpApi } from '../../containers/AdminShell/tests/recordActionsHarness';
import { answer, answerKey, defer, stubApi } from '../../containers/AdminShell/tests/recordHarness';
import { readFixture } from '../../contract/tests/readFixture';
import type { ApiRecord } from '../../contract/types';
import { flush, json } from '../../esm/tests/shellHarness';
import { DirtyRegistryProvider } from '../../lib/form/dirty';
import type { MarkSaved, Submission, SubmitResult } from '../../lib/form/context';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import { useField, useFormState } from '../../lib/form/hooks';
import { loadModule } from '../../lib/modules/moduleLoader';
import ApiUploadPicker from '../ApiUploadPicker';
import type { FieldProps } from '../types';
import { getFixtureField } from './fixtureField';

afterEach(() => {
  cleanup();
  document.getElementById('ss-boot')?.remove();
  vi.unstubAllGlobals();
});

const CHOOSER = 'SilverStripe\\AssetAdmin\\Api\\FileUploader';
const FILES_URL = '/admin/api/assets/files';
const RECORDED = getFixtureField('ImageID').field;
const LABEL = 'Image';
const SEND = 'Send';
const UNDO = 'Undo';
const NOTE_LABEL = 'Note';
const BUTTON = /^Choose existing/;
const DIALOG_TITLE = 'Choose existing';
const REFUSAL = 'Extension is not allowed';
const NOT_ALLOWED = 'This file is not allowed';

type Ancestor = { ID: number; Title: string };

const createRecord = (id: number, title: string, ancestors: Ancestor[]): ApiRecord => {
  const record = readFixture<ApiRecord>('record.files-image');
  return {
    ...record,
    ID: id,
    Title: title,
    ParentID: ancestors.at(-1)?.ID ?? 0,
    meta: { ...record.meta, title, thumbnail: `/thumb-${id}.png`, ancestors },
  };
};

const PHOTOS = [{ ID: 4, Title: 'Photos' }];
const POSTERS = [{ ID: 6, Title: 'Posters' }];
const FIELDS_IMAGE = createRecord(2, 'Fields image', PHOTOS);
const POSTER = createRecord(9, 'Poster', POSTERS);
const BANNER = createRecord(10, 'Banner', POSTERS);
const OTHER_IMAGE = createRecord(5, 'Other image', PHOTOS);

const getFileAnswers = (): Record<string, () => Response | Promise<Response>> =>
  Object.fromEntries(
    [FIELDS_IMAGE, POSTER, BANNER, OTHER_IMAGE].map((record) => [
      answerKey('GET', `${FILES_URL}/${record.ID}`),
      answer(record),
    ]),
  );

type DialogProps = {
  folderId: number;
  isMultiple: boolean;
  extensions: string[];
  chosenIds: number[];
  onChoose: (files: { ID: number; Title: string }[]) => void;
  onClose: () => void;
};

type Registry = 'chooser' | 'other class' | 'no boot';

const setBoot = (registry: Record<string, string>) => {
  document.getElementById('ss-boot')?.remove();
  const payload = document.createElement('script');
  payload.type = 'application/json';
  payload.id = 'ss-boot';
  payload.textContent = JSON.stringify({ apiUrl: '/admin/api', routerBase: '/admin', registry });
  document.head.append(payload);
};

/** Registers a dialog of the test, and returns the props it got, in order */
const registerDialog = (registry: Registry): DialogProps[] => {
  const given: DialogProps[] = [];
  const StubDialog = (props: Record<string, unknown>) => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the picker gives these
    const dialog = props as unknown as DialogProps;
    given.push(dialog);
    const choose = (ID: number, Title: string) => {
      dialog.onChoose([{ ID, Title }]);
      dialog.onClose();
    };
    return (
      <>
        <button type="button" onClick={() => choose(9, 'Poster')}>
          Choose poster
        </button>
        <button type="button" onClick={() => choose(10, 'Banner')}>
          Choose banner
        </button>
        <button type="button" onClick={dialog.onClose}>
          Cancel
        </button>
      </>
    );
  };
  if (registry === 'no boot') {
    return given;
  }
  // A URL of its own, because the loader keeps each file it has loaded
  const url = `/_resources/test/chooser-${crypto.randomUUID()}.js`;
  setBoot({ [registry === 'chooser' ? CHOOSER : 'App\\Dialogs\\OtherDialog']: url });
  void loadModule(url, () => Promise.resolve({ default: StubDialog }));
  return given;
};

type PickerOptions = {
  /** Overrides keys of `data.picker` */
  picker?: Record<string, unknown>;
  hasChooser?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  describedBy?: string;
  /** What the button "Undo" gives the form and the host */
  undo?: { selected: { ID: number; Title: string }[]; values: Record<string, unknown> };
};

const createData = (
  overrides: Record<string, unknown>,
  hasChooser: boolean,
): FieldProps['data'] => {
  const picker: Record<string, unknown> = {
    ...RECORDED.data.picker,
    list: FILES_URL,
    upload: FILES_URL,
    folder: 3,
    extensions: ['png', 'pdf'],
    ...overrides,
  };
  if (!hasChooser) {
    delete picker.chooser;
  }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the overrides can leave out keys
  return { ...RECORDED.data, picker: picker as FieldProps['data']['picker'] };
};

const PickerHost = ({
  picker = {},
  hasChooser = true,
  readOnly = false,
  disabled = false,
  describedBy,
  undo,
}: PickerOptions) => {
  const image = useField('ImageID');
  const note = useField('Note');
  const { submit, reset } = useFormState();
  const [isUndone, setIsUndone] = useState(false);
  const data = createData(
    isUndone && undo ? { ...picker, selected: undo.selected } : picker,
    hasChooser,
  );
  return (
    <>
      <label htmlFor={RECORDED.id}>{LABEL}</label>
      <section aria-label="Picker">
        <ApiUploadPicker
          {...RECORDED}
          data={data}
          disabled={disabled}
          value={image.value}
          onChange={image.onChange}
          onBlur={image.onBlur}
          message={image.error}
          readOnly={readOnly}
          describedBy={describedBy}
        />
      </section>
      <input
        aria-label={NOTE_LABEL}
        value={typeof note.value === 'string' ? note.value : ''}
        onChange={(event) => note.onChange(event.target.value)}
      />
      {image.error !== null && <p>{image.error}</p>}
      <button type="button" onClick={() => void submit()}>
        {SEND}
      </button>
      {undo && (
        <button
          type="button"
          onClick={() => {
            setIsUndone(true);
            reset(undo.values);
          }}
        >
          {UNDO}
        </button>
      )}
    </>
  );
};

type OnSubmit = (submission: Submission, markSaved: MarkSaved) => Promise<SubmitResult>;

type Options = PickerOptions & {
  value?: number;
  registry?: Registry;
  answers?: Record<string, () => Response | Promise<Response>>;
  onSubmit?: OnSubmit;
};

const prepare = ({ value = 2, registry = 'chooser', answers = {}, onSubmit }: Options) => {
  const given = registerDialog(registry);
  setUpApi();
  const api = stubApi({ ...getFileAnswers(), ...answers });
  const submit = vi.fn<OnSubmit>(onSubmit ?? (() => Promise.resolve(undefined)));
  const Form = (props: PickerOptions) => (
    <FormStateProvider defaultValues={{ ImageID: value, Note: '' }} onSubmit={submit}>
      <PickerHost {...props} />
    </FormStateProvider>
  );
  return { given, api, submit, Form };
};

const renderPicker = (options: Options = {}) => {
  const { given, api, submit, Form } = prepare(options);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (props: PickerOptions) => (
    <QueryClientProvider client={client}>
      <Form {...props} />
      <DirtyRegistryProvider>
        <ModalHost />
      </DirtyRegistryProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(tree(options));
  const urls = () => api.calls.map((call) => `${call.method} ${call.path}`);
  return {
    given,
    api,
    submit,
    urls,
    renderAgain: (next: PickerOptions) => rerender(tree({ ...options, ...next })),
    submitted: () => submit.mock.calls.map(([submission]) => submission),
  };
};

const getButton = () => screen.getByRole<HTMLButtonElement>('button', { name: BUTTON });

const getFileInput = () => screen.getByLabelText<HTMLInputElement>(LABEL);

const getSrc = () => document.querySelector('img')?.getAttribute('src');

const waitForSrc = (src: string) => waitFor(() => expect(getSrc()).toBe(src));

const openDialog = async (button: HTMLElement = getButton()) => {
  await userEvent.click(button);
  const dialog = await screen.findByRole('dialog', { name: DIALOG_TITLE });
  await within(dialog).findByRole('button', { name: 'Choose poster' });
  return dialog;
};

const chooseInDialog = async (name: string) => {
  const dialog = await openDialog();
  await userEvent.click(within(dialog).getByRole('button', { name }));
  await noDialog();
};

const choosePoster = () => chooseInDialog('Choose poster');

const chooseBanner = () => chooseInDialog('Choose banner');

const send = async (submit: ReturnType<typeof renderPicker>['submit']) => {
  const before = submit.mock.calls.length;
  await userEvent.click(screen.getByRole('button', { name: SEND }));
  await waitFor(() => expect(submit.mock.calls.length).toBe(before + 1));
  await flush();
};

const uploadFile = () =>
  userEvent.upload(getFileInput(), new File(['png'], 'new-image.png', { type: 'image/png' }));

const refusedSave = (): SubmitResult => ({
  errors: [
    { type: 'error', code: 'value_not_allowed', field: 'ImageID', value: NOT_ALLOWED, id: 1 },
  ],
});

test('the button "Choose existing" shows with its texts, and the note is gone', () => {
  renderPicker();
  expect(getButton().textContent).toBe('Choose existing');
  expect(screen.getByRole('button', { name: 'Choose existing: Image' })).toBe(getButton());
  expect(screen.queryByText(/not supported yet/)).toBeNull();
  expect(getFileInput().type).toBe('file');
});

test('a chosen file takes the place of the current one, with its title at once', async () => {
  const held = defer();
  const { submit, urls, submitted } = renderPicker({
    answers: { [answerKey('GET', `${FILES_URL}/9`)]: () => held.pending },
  });
  await screen.findByText('Fields image');
  await waitForSrc('/thumb-2.png');
  await choosePoster();
  expect(screen.getByText('Poster')).toBeTruthy();
  expect(screen.queryByText('Fields image')).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  await act(() => {
    held.release(json(200, POSTER));
    return Promise.resolve();
  });
  await waitForSrc('/thumb-9.png');
  await send(submit);
  expect(urls().filter((url) => url === `GET ${FILES_URL}/9`)).toHaveLength(1);
  for (const url of urls()) {
    expect([`GET ${FILES_URL}/2`, `GET ${FILES_URL}/9`]).toContain(url);
  }
  expect(submitted().map(({ values }) => values.ImageID)).toStrictEqual([9]);
});

test('the title of a chosen file stays when its record cannot be read', async () => {
  const { submit, submitted } = renderPicker({
    answers: {
      [answerKey('GET', `${FILES_URL}/9`)]: answer(readFixture('error.files-not-found'), 404),
    },
  });
  await screen.findByText('Fields image');
  await choosePoster();
  await flush();
  expect(screen.getByText('Poster')).toBeTruthy();
  expect(document.querySelector('img')).toBeNull();
  await send(submit);
  expect(submitted().map(({ values }) => values.ImageID)).toStrictEqual([9]);
});

test.each<{ name: string; hasChooser: boolean; registry: Registry }>([
  { name: 'the picker has no chooser', hasChooser: false, registry: 'chooser' },
  { name: 'the registry holds another class', hasChooser: true, registry: 'other class' },
  { name: 'there is no boot payload', hasChooser: true, registry: 'no boot' },
])('no button shows when $name', async ({ hasChooser, registry }) => {
  renderPicker({ hasChooser, registry });
  await screen.findByText('Fields image');
  expect(getFileInput().type).toBe('file');
  expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: BUTTON })).toBeNull();
  expect(screen.queryByText(/existing/i)).toBeNull();
});

test.each([
  { name: 'read-only', readOnly: true, disabled: false },
  { name: 'disabled', readOnly: false, disabled: true },
])('a $name field offers no choice', async ({ readOnly, disabled }) => {
  renderPicker({ readOnly, disabled });
  expect(await screen.findByText('Fields image')).toBeTruthy();
  const picker = screen.getByRole('region', { name: 'Picker' });
  expect(within(picker).queryAllByRole('button')).toHaveLength(0);
  expect(picker.querySelector('input[type="file"]')).toBeNull();
});

type DialogRow = {
  name: string;
  value: number;
  record: 'read' | 'missing' | 'held' | 'top level' | 'none';
  folderId: number;
  chosenIds: number[];
};

test.each<DialogRow>([
  { name: 'the record was read', value: 2, record: 'read', folderId: 4, chosenIds: [2] },
  { name: 'the record is missing', value: 2, record: 'missing', folderId: 3, chosenIds: [2] },
  { name: 'the record is still held', value: 2, record: 'held', folderId: 3, chosenIds: [2] },
  { name: 'the field holds no file', value: 0, record: 'none', folderId: 3, chosenIds: [] },
  {
    name: 'the file is at the top level',
    value: 2,
    record: 'top level',
    folderId: 0,
    chosenIds: [2],
  },
])('the dialog gets its folder and files when $name', async (row) => {
  const held = defer();
  const key = answerKey('GET', `${FILES_URL}/2`);
  const answers = {
    read: {},
    none: {},
    missing: { [key]: answer(readFixture('error.files-not-found'), 404) },
    held: { [key]: () => held.pending },
    'top level': { [key]: answer(createRecord(2, 'Fields image', [])) },
  }[row.record];
  const { given } = renderPicker({ value: row.value, answers });
  if (row.record === 'read' || row.record === 'top level') {
    await waitForSrc('/thumb-2.png');
  } else {
    await flush();
  }
  const dialog = await openDialog();
  expect(given.at(-1)).toMatchObject({
    folderId: row.folderId,
    chosenIds: row.chosenIds,
    isMultiple: false,
    extensions: ['png', 'pdf'],
  });
  expect(dialog.classList.contains('modal-xl') || dialog.querySelector('.modal-xl')).toBeTruthy();
});

test('the next dialog follows the choice and new props', async () => {
  const { given, renderAgain } = renderPicker();
  await screen.findByText('Fields image');
  await choosePoster();
  await waitForSrc('/thumb-9.png');
  let dialog = await openDialog();
  expect(given.at(-1)).toMatchObject({ folderId: 6, chosenIds: [9] });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await noDialog();
  renderAgain({ picker: { extensions: ['gif'] } });
  dialog = await openDialog();
  expect(given.at(-1)).toMatchObject({ folderId: 6, chosenIds: [9], extensions: ['gif'] });
  expect(screen.getByText('Poster')).toBeTruthy();
});

test('a removed file leaves room for the next choice', async () => {
  const { given, submit, submitted } = renderPicker();
  await screen.findByText('Fields image');
  await choosePoster();
  await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
  expect(screen.queryByText('Poster')).toBeNull();
  expect(screen.queryByText('Fields image')).toBeNull();
  await chooseBanner();
  expect(given.at(-1)).toMatchObject({ chosenIds: [], folderId: 3 });
  expect(screen.getByText('Banner')).toBeTruthy();
  await send(submit);
  expect(submitted().map(({ values }) => values.ImageID)).toStrictEqual([10]);
});

test.each([
  {
    name: 'a choice',
    isUnchanged: false,
    leave: (d: HTMLElement) =>
      userEvent.click(within(d).getByRole('button', { name: 'Choose poster' })),
  },
  {
    name: 'Cancel',
    isUnchanged: true,
    leave: (d: HTMLElement) => userEvent.click(within(d).getByRole('button', { name: 'Cancel' })),
  },
  { name: 'Escape', isUnchanged: true, leave: () => Promise.resolve(pressEscape()) },
])('the focus is on the button after the dialog, left by $name', async ({ isUnchanged, leave }) => {
  const { urls } = renderPicker();
  await screen.findByText('Fields image');
  const dialog = await openDialog();
  await waitForFocusIn(dialog);
  await leave(dialog);
  await noDialog();
  await waitFor(() => expect(document.activeElement).toBe(getButton()));
  if (isUnchanged) {
    expect(screen.getByText('Fields image')).toBeTruthy();
    for (const url of urls()) {
      expect(url).toBe(`GET ${FILES_URL}/2`);
    }
  }
});

test('Undo takes a choice back', async () => {
  const { given } = renderPicker({
    undo: { selected: [{ ID: 5, Title: 'Other image' }], values: { ImageID: 5 } },
  });
  await screen.findByText('Fields image');
  await choosePoster();
  await userEvent.click(screen.getByRole('button', { name: UNDO }));
  expect(await screen.findByText('Other image')).toBeTruthy();
  expect(screen.queryByText('Poster')).toBeNull();
  expect(screen.queryByText('Fields image')).toBeNull();
  await openDialog();
  expect(given.at(-1)).toMatchObject({ chosenIds: [5] });
});

test('a refused save keeps the choice, and the retry sends the next one', async () => {
  let calls = 0;
  const { submit, submitted } = renderPicker({
    onSubmit: () => Promise.resolve(calls++ === 0 ? refusedSave() : undefined),
  });
  await screen.findByText('Fields image');
  await choosePoster();
  await send(submit);
  await screen.findByText(NOT_ALLOWED);
  expect(screen.getByText('Poster')).toBeTruthy();
  expect(getFileInput().getAttribute('aria-invalid')).toBe('true');
  await chooseBanner();
  await send(submit);
  expect(submitted().map(({ values }) => values.ImageID)).toStrictEqual([9, 10]);
});

test('a second save sends the second choice only', async () => {
  const { submit, submitted } = renderPicker({
    onSubmit: (submission, markSaved) => {
      markSaved({ ImageID: submission.values.ImageID });
      return Promise.resolve(undefined);
    },
  });
  await screen.findByText('Fields image');
  await choosePoster();
  await send(submit);
  await chooseBanner();
  await send(submit);
  expect(submitted().map(({ values }) => values.ImageID)).toStrictEqual([9, 10]);
  expect(submitted().map(({ dirtyNames }) => dirtyNames)).toStrictEqual([['ImageID'], ['ImageID']]);
});

test('a choice made while the form saves is kept', async () => {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  const { submit, submitted } = renderPicker({
    onSubmit: async (_submission, markSaved) => {
      if (calls++ === 0) {
        await held;
        markSaved({ ImageID: 9 });
      }
    },
  });
  await screen.findByText('Fields image');
  await choosePoster();
  await userEvent.click(screen.getByRole('button', { name: SEND }));
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  await chooseBanner();
  const note = screen.getByRole('textbox', { name: NOTE_LABEL });
  act(() => note.focus());
  expect(screen.getByText('Banner')).toBeTruthy();
  await act(() => {
    release();
    return Promise.resolve();
  });
  await flush();
  expect(screen.getByText('Banner')).toBeTruthy();
  expect(document.activeElement).toBe(note);
  await send(submit);
  expect(submitted()[1]?.values.ImageID).toBe(10);
  expect(submitted()[1]?.dirtyNames).toStrictEqual(['ImageID']);
});

test('while an upload runs the button does nothing and keeps the focus', async () => {
  const held = defer();
  const { given } = renderPicker({
    answers: { [answerKey('POST', FILES_URL)]: () => held.pending },
  });
  await screen.findByText('Fields image');
  await uploadFile();
  const button = getButton();
  act(() => button.focus());
  await userEvent.click(button);
  await flush();
  expect(button.getAttribute('aria-disabled')).toBe('true');
  expect(button.disabled).toBe(false);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(given).toHaveLength(0);
  expect(document.activeElement).toBe(button);
  await act(() => {
    held.release(json(201, POSTER));
    return Promise.resolve();
  });
  await waitFor(() => expect(getButton().getAttribute('aria-disabled')).not.toBe('true'));
  await openDialog();
  expect(given.at(-1)).toMatchObject({ chosenIds: [9] });
});

test('a choice clears the message of a failed upload', async () => {
  renderPicker({
    answers: {
      [answerKey('POST', FILES_URL)]: answer(
        {
          status: 'error',
          errors: [{ type: 'error', code: 'validation_failed', value: REFUSAL, id: 0 }],
        },
        422,
      ),
    },
  });
  await screen.findByText('Fields image');
  await uploadFile();
  await screen.findByText(REFUSAL);
  await choosePoster();
  expect(screen.queryByText(REFUSAL)).toBeNull();
  expect(screen.getByText('Poster')).toBeTruthy();
  expect(getFileInput().getAttribute('aria-invalid')).toBe('false');
});

test('a field that takes no upload has the button as its control', async () => {
  const { submit, submitted } = renderPicker({
    picker: { canUpload: false },
    describedBy: 'extra-desc',
    onSubmit: () => Promise.resolve(refusedSave()),
  });
  await screen.findByText('Fields image');
  expect(document.querySelector('input[type="file"]')).toBeNull();
  const button = getButton();
  expect(button.id).toBe(RECORDED.id);
  expect(button.getAttribute('aria-describedby')).toContain('extra-desc');
  expect(screen.getByRole('button', { name: 'Choose existing: Image' })).toBe(button);
  await choosePoster();
  await send(submit);
  await screen.findByText(NOT_ALLOWED);
  expect(submitted().map(({ values }) => values.ImageID)).toStrictEqual([9]);
  expect(getButton().getAttribute('aria-invalid')).toBe('true');
});

test('a field that takes no upload and has no chooser shows its file alone', async () => {
  renderPicker({ picker: { canUpload: false }, hasChooser: false });
  expect(await screen.findByText('Fields image')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy();
  expect(document.querySelector('input[type="file"]')).toBeNull();
  expect(screen.queryByRole('button', { name: BUTTON })).toBeNull();
});

test('in a dialog, Escape closes the gallery alone', async () => {
  const { Form } = prepare({});
  const EditRow = () => <Form />;
  const shell = mountShell(EditRow, {}, { title: 'Edit row' });
  const editRow = await clickOpen(shell, 'Edit row');
  await within(editRow).findByText('Fields image');
  const button = within(editRow).getByRole('button', { name: BUTTON });
  const dialog = await openDialog(button);
  await waitForFocusIn(dialog);
  pressEscape();
  await waitFor(() => expect(screen.queryByRole('dialog', { name: DIALOG_TITLE })).toBeNull());
  expect(screen.getByRole('dialog', { name: 'Edit row' })).toBe(editRow);
  expect(within(editRow).getByText('Fields image')).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(button));
  const again = await openDialog(button);
  await userEvent.click(within(again).getByRole('button', { name: 'Choose poster' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: DIALOG_TITLE })).toBeNull());
  expect(screen.getByRole('dialog', { name: 'Edit row' })).toBe(editRow);
  expect(within(editRow).getByText('Poster')).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(button));
});
