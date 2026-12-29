import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { expect, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ErrorItem, FormSchemaAnswer } from '../../../contract/types';
import { API_URL, ROOT, json } from '../../../esm/tests/shellHarness';
import { configureApi } from '../../../lib/api/api';
import { DirtyRegistryProvider } from '../../../lib/form/dirty';
import { ModalHost } from '../ModalHost';
import { RecordlessForm } from '../RecordlessForm';
import { openModal } from '../services';
import {
  RegistryProbe,
  answer,
  answerKey,
  seedFieldFiles,
  stubApi,
  type Answers,
} from './recordHarness';

// For a module's tests, which may not import TanStack Query
export { QueryClientProvider };

const readForm = (name: string) => readFixture<FormSchemaAnswer>(`form-schema.${name}`);

export const EXTERNAL = readForm('editor-external-link');
export const EMAIL = readForm('editor-email-link');
export const EXTERNAL_TEXT = readForm('editor-external-link-text');

export const SCHEMA = (name: string) => `${API_URL}/admin/forms/${name}/schema`;
export const VALIDATE = (name: string) => `${API_URL}/admin/forms/${name}:validate`;

export const valid = (values: Record<string, unknown>) => answer({ values });

export const refusal = (item: Partial<ErrorItem>, status = 422) =>
  json(status, {
    status: 'error',
    errors: [{ type: 'error', code: 'validation_failed', ...item }],
  });

/** The schema answer of the external link form, and the answer of its validation */
export const externalAnswers = (
  validation: Answers[string],
  schema: FormSchemaAnswer = EXTERNAL,
): Answers => ({
  [answerKey('GET', SCHEMA('editor-external-link'))]: answer(schema),
  [answerKey('POST', VALIDATE('editor-external-link'))]: validation,
});

export const stubForm = async (answers: Answers, ...schemas: FormSchemaAnswer[]) => {
  await seedFieldFiles(...(schemas.length ? schemas : [EXTERNAL]));
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
  return stubApi(answers);
};

type Api = ReturnType<typeof stubApi>;

/** The calls of one route of a record-less form */
export const readsOf = (api: Api, name = 'editor-external-link') =>
  api.callsTo('GET', SCHEMA(name));
export const postsOf = (api: Api, name = 'editor-external-link') =>
  api.callsTo('POST', VALIDATE(name));

export const createClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

type Props = ComponentProps<typeof RecordlessForm>;

export const renderForm = (props: Partial<Props> = {}, client = createClient()) => {
  const handlers = { onSubmit: vi.fn(), onCancel: vi.fn() };
  const element = (next: Partial<Props>) => (
    <QueryClientProvider client={client}>
      <RecordlessForm
        name="editor-external-link"
        submitLabel="Insert link"
        {...handlers}
        {...next}
      />
    </QueryClientProvider>
  );
  const view = render(element(props));
  return {
    ...handlers,
    unmount: view.unmount,
    rerender: (next: Partial<Props>) => view.rerender(element(next)),
  };
};

export const textbox = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
export const button = (name: string) => screen.getByRole('button', { name });

export const findUrl = () => screen.findByRole('textbox', { name: 'URL' });
export const checkbox = () =>
  screen.getByRole<HTMLInputElement>('checkbox', { name: 'Open in new window/tab' });
export const EMAIL_ANSWERS = {
  [answerKey('GET', SCHEMA('editor-email-link'))]: answer(EMAIL),
};

type LinkDialogProps = {
  onClose: () => void;
  onLink: (values: Record<string, unknown>) => void;
};

const LinkDialog = ({ onClose, onLink }: LinkDialogProps) => (
  <RecordlessForm
    name="editor-external-link"
    submitLabel="Insert link"
    onCancel={onClose}
    onSubmit={(values) => {
      onLink(values);
      onClose();
    }}
  />
);

export const openLinkDialog = async () => {
  render(
    <QueryClientProvider client={createClient()}>
      <DirtyRegistryProvider>
        <ModalHost />
        <RegistryProbe />
      </DirtyRegistryProvider>
    </QueryClientProvider>,
  );
  const onLink = vi.fn();
  let closed!: Promise<void>;
  act(() => {
    closed = openModal(LinkDialog, { onLink }, { title: 'Link to external URL' });
  });
  const dialog = await screen.findByRole('dialog', { name: 'Link to external URL' });
  const inside = within(dialog);
  await inside.findByRole('textbox', { name: 'URL' });
  expect(inside.getByRole('textbox', { name: 'Link description' })).toBeTruthy();
  expect(inside.getByRole('textbox', { name: 'Anchor' })).toBeTruthy();
  expect(inside.getByRole('checkbox', { name: 'Open in new window/tab' })).toBeTruthy();
  expect(inside.getByRole('button', { name: 'Insert link' })).toBeTruthy();
  expect(inside.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  return { closed, onLink };
};

export const expectClosed = async (closed: Promise<void>) => {
  await expect(closed).resolves.toBeUndefined();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
};
