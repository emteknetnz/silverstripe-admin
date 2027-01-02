/* eslint-disable react/jsx-no-literals, no-restricted-syntax -- test text, not user-facing strings */
/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- the picker of many files is not in the contract type yet */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import { ModalHost } from '../../containers/AdminShell/ModalHost';
import { setUpApi } from '../../containers/AdminShell/tests/recordActionsHarness';
import { answerKey, pathOf } from '../../containers/AdminShell/tests/recordFixtures';
import { readFixture } from '../../contract/tests/readFixture';
import type { ApiRecord, FormField } from '../../contract/types';
import { flush, json, urlOf } from '../../esm/tests/shellHarness';
import { DirtyRegistryProvider } from '../../lib/form/dirty';
import type { FormValues, MarkSaved, Submission, SubmitResult } from '../../lib/form/context';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import { useField, useFormState } from '../../lib/form/hooks';
import { createRecord, recordOf } from '../../lib/upload/tests/uploadHarness';
import { loadModule } from '../../lib/modules/moduleLoader';
import ApiUploadPicker from '../ApiUploadPicker';
import type { FieldProps } from '../types';
import { getFixtureField } from './fixtureField';

const CHOOSER = 'SilverStripe\\AssetAdmin\\Api\\FileUploader';
export const FILES_URL = '/admin/api/assets/files';
export const UPLOAD_URL =
  '/admin/api/assets/files?context%5Brecord%5D=admin%2Ffields-records%2F1&context%5Brelation%5D=Files';
export const FIELD_ID = 'Form_ApiForm_fields-records_1_Files';
export const LABEL = 'Files';
export const CHOOSE = 'Choose existing: Files';
const DIALOG_TITLE = 'Choose existing';
export const NOT_ALLOWED = 'This file is not allowed';

const TITLES: Record<number, string> = {
  2: 'First',
  5: 'Second',
  9: 'Poster',
  10: 'Banner',
  11: 'Title A',
  12: 'Title B',
  13: 'Title C',
  14: 'Title D',
};

export const selectedOf = (ids: number[]) => ids.map((ID) => ({ ID, Title: TITLES[ID] ?? '' }));

const fileRecord = (id: number): ApiRecord => {
  const record = createRecord(id, TITLES[id] ?? '');
  return { ...record, meta: { ...record.meta, thumbnail: `/thumb-${id}.png` } };
};

const uploadRecord = (name: string): ApiRecord => {
  const record = recordOf(name);
  return { ...record, meta: { ...record.meta, thumbnail: `/thumb-${record.ID}.png` } };
};

type Reply = (body: unknown) => Response | Promise<Response>;
type Held = { name: string; isEnded: boolean; resolve: (response: Response) => void };
export type Call = { method: string; url: string; path: string; body: unknown };

const readName = (body: FormData): string => {
  const file = body.get('file');
  if (!(file instanceof File)) {
    throw new Error('An upload has no file in the part "file" of its body');
  }
  return file.name;
};

/**
 * Answers a read of a file record at once and holds each upload until the test ends it. An abort does
 * not end it. `answers` are keyed by method and path, and win over both.
 */
export const stubFiles = (answers: Record<string, Reply> = {}) => {
  const calls: Call[] = [];
  const held: Held[] = [];
  const names: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const method = init?.method ?? 'GET';
      const url = urlOf(input);
      const path = pathOf(url);
      const raw = init?.body;
      const body: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
      calls.push({ method, url, path, body });
      const answer = answers[answerKey(method, path)];
      if (answer) {
        return Promise.resolve(answer(body));
      }
      const id = method === 'GET' ? /\/assets\/files\/(\d+)$/.exec(path)?.[1] : undefined;
      if (id !== undefined) {
        return Promise.resolve(json(200, fileRecord(Number(id))));
      }
      if (method === 'POST' && raw instanceof FormData) {
        const name = readName(raw);
        names.push(name);
        return new Promise<Response>((resolve) => {
          held.push({ name, isEnded: false, resolve });
        });
      }
      return Promise.resolve(json(404, { status: 'error', errors: [] }));
    }),
  );
  /** Ends the oldest open upload of the name, and renders nothing by itself */
  const release = (name: string, response: Response = json(201, uploadRecord(name))) => {
    const upload = held.find((sent) => sent.name === name && !sent.isEnded);
    if (!upload) {
      throw new Error(`No upload of ${name} is open`);
    }
    upload.isEnded = true;
    upload.resolve(response);
  };
  const end = async (name: string, response?: Response) => {
    // A queue may send a file a tick after it is chosen
    await flush();
    await act(async () => {
      release(name, response);
      await Promise.resolve();
    });
    await flush();
  };
  return {
    calls,
    release,
    succeed: (name: string) => end(name),
    refuse: (name: string, message: string) =>
      end(
        name,
        json(422, {
          errors: [{ type: 'error', code: 'validation_failed', value: message, id: 0 }],
        }),
      ),
    /** The names of the files posted, in order */
    names: () => [...names],
    posts: () => calls.filter((call) => call.method === 'POST'),
    urls: () => calls.map((call) => `${call.method} ${call.path}`),
    isOpen: (name: string) => held.some((sent) => sent.name === name && !sent.isEnded),
  };
};

export type FilesStub = ReturnType<typeof stubFiles>;

export type DialogProps = {
  folderId: number;
  isMultiple: boolean;
  extensions: string[];
  maxFiles: number | null;
  chosenIds: number[];
  onChoose: (files: { ID: number; Title: string }[]) => void;
  onClose: () => void;
};

const setBoot = (registry: Record<string, string>) => {
  document.getElementById('ss-boot')?.remove();
  const payload = document.createElement('script');
  payload.type = 'application/json';
  payload.id = 'ss-boot';
  payload.textContent = JSON.stringify({ apiUrl: '/admin/api', routerBase: '/admin', registry });
  document.head.append(payload);
};

/** Registers the dialog of the test, and returns the props it got, in order */
export const registerDialog = (): DialogProps[] => {
  const given: DialogProps[] = [];
  const StubDialog = (props: Record<string, unknown>) => {
    const dialog = props as unknown as DialogProps;
    given.push(dialog);
    const choose = (...ids: number[]) => {
      dialog.onChoose(selectedOf(ids));
      dialog.onClose();
    };
    return (
      <>
        <button type="button" onClick={() => choose(9)}>
          Choose poster
        </button>
        <button type="button" onClick={() => choose(9, 10)}>
          Choose poster and banner
        </button>
        <button type="button" onClick={() => choose(5)}>
          Choose second
        </button>
        <button type="button" onClick={dialog.onClose}>
          Cancel
        </button>
      </>
    );
  };
  // A URL of its own, because the loader keeps each file it has loaded
  const url = `/_resources/test/chooser-${crypto.randomUUID()}.js`;
  setBoot({ [CHOOSER]: url });
  void loadModule(url, () => Promise.resolve({ default: StubDialog }));
  return given;
};

export const createPicker = (
  overrides: Record<string, unknown>,
  hasChooser: boolean,
): Record<string, unknown> => {
  const picker: Record<string, unknown> = {
    ...getFixtureField('ImageID').field.data.picker,
    multiple: true,
    list: FILES_URL,
    upload: UPLOAD_URL,
    folder: 3,
    extensions: ['png', 'txt'],
    maxFiles: null,
    canUpload: true,
    chooser: CHOOSER,
    selected: selectedOf([2, 5]),
    ...overrides,
  };
  if (!hasChooser) {
    delete picker.chooser;
  }
  return picker;
};

export const createField = (picker: Record<string, unknown>): FormField => {
  const recorded = getFixtureField('ImageID').field;
  return {
    ...recorded,
    name: 'Files',
    title: LABEL,
    id: FIELD_ID,
    data: { ...recorded.data, picker: picker as FieldProps['data']['picker'] },
  };
};

export type HostProps = {
  picker?: Record<string, unknown>;
  hasChooser?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  describedBy?: string;
};

const Host = ({
  picker = {},
  hasChooser = true,
  readOnly = false,
  disabled = false,
  describedBy,
}: HostProps) => {
  const files = useField('Files');
  const note = useField('Note');
  const { submit } = useFormState();
  return (
    <>
      <label htmlFor={FIELD_ID}>{LABEL}</label>
      <section aria-label="Picker">
        <ApiUploadPicker
          {...createField(createPicker(picker, hasChooser))}
          disabled={disabled}
          value={files.value}
          onChange={files.onChange}
          onBlur={files.onBlur}
          message={files.error}
          readOnly={readOnly}
          describedBy={describedBy}
        />
      </section>
      <input
        aria-label="Note"
        value={typeof note.value === 'string' ? note.value : ''}
        onChange={(event) => note.onChange(event.target.value)}
      />
      {files.error !== null && <p>{files.error}</p>}
      <button type="button" onClick={() => void submit()}>
        Send
      </button>
    </>
  );
};

export type OnSubmit = (submission: Submission, markSaved: MarkSaved) => Promise<SubmitResult>;

export type FilesOptions = HostProps & {
  values?: FormValues;
  onSubmit?: OnSubmit;
  /** A fetch stub of an earlier render, which a second form goes on with */
  files?: FilesStub;
  answers?: Record<string, Reply>;
};

export const prepareForm = ({
  values = { Files: [2, 5], Note: '' },
  onSubmit,
  files,
  answers,
}: FilesOptions = {}) => {
  const given = registerDialog();
  setUpApi();
  const stub = files ?? stubFiles(answers);
  const submit = vi.fn<OnSubmit>(onSubmit ?? (() => Promise.resolve(undefined)));
  const Form = (props: HostProps) => (
    <FormStateProvider defaultValues={values} onSubmit={submit}>
      <Host {...props} />
    </FormStateProvider>
  );
  return { given, stub, submit, Form };
};

export const renderFiles = (options: FilesOptions = {}) => {
  const { given, stub, submit, Form } = prepareForm(options);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (props: HostProps) => (
    <QueryClientProvider client={client}>
      <Form {...props} />
      <DirtyRegistryProvider>
        <ModalHost />
      </DirtyRegistryProvider>
    </QueryClientProvider>
  );
  const view = render(tree(options));
  /** Clicks Send and gives the submitted value of the field */
  const send = async () => {
    const before = submit.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(submit.mock.calls.length).toBe(before + 1));
    await flush();
    return submit.mock.calls.at(-1)?.[0].values.Files;
  };
  return {
    given,
    stub,
    submit,
    send,
    unmount: view.unmount,
    renderAgain: (next: HostProps) => view.rerender(tree({ ...options, ...next })),
    submitted: () => submit.mock.calls.map(([submission]) => submission),
  };
};

export const getFileInput = () => screen.getByLabelText<HTMLInputElement>(LABEL);

export const queryFileInput = () => document.querySelector<HTMLInputElement>('input[type="file"]');

export const textFile = (name: string) => new File(['text'], name, { type: 'text/plain' });

export const chooseFiles = (...names: string[]) =>
  userEvent.upload(getFileInput(), names.map(textFile));

export const picker = () => screen.getByRole('region', { name: 'Picker' });

export const rowsOf = (title: string, scope: HTMLElement = document.body) =>
  within(scope)
    .queryAllByRole('listitem')
    .filter((item) => within(item).queryByText(title) !== null);

export const rowOf = (title: string, scope?: HTMLElement) => {
  const rows = rowsOf(title, scope);
  expect(rows).toHaveLength(1);
  return rows[0];
};

export const getRemove = (title: string) =>
  screen.getByRole('button', { name: `Remove: ${title}` });

export const queryChoose = () => screen.queryByRole('button', { name: CHOOSE });

export const openDialog = async (
  button: HTMLElement = screen.getByRole('button', { name: CHOOSE }),
) => {
  await userEvent.click(button);
  const dialog = await screen.findByRole('dialog', { name: DIALOG_TITLE });
  await within(dialog).findByRole('button', { name: 'Choose poster' });
  return dialog;
};

export const clickInDialog = async (dialog: HTMLElement, name: string) => {
  await userEvent.click(within(dialog).getByRole('button', { name }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: DIALOG_TITLE })).toBeNull());
};

export const chooseInDialog = async (name: string) => clickInDialog(await openDialog(), name);

export const readError = () => readFixture('error.files-not-found');
