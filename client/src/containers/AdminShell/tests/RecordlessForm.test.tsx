import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { flush, json } from '../../../esm/tests/shellHarness';
import { loadModule } from '../../../lib/modules/moduleLoader';
import { answerKey, defer } from './recordHarness';
import {
  EMAIL,
  EMAIL_ANSWERS,
  EXTERNAL,
  EXTERNAL_TEXT,
  SCHEMA,
  VALIDATE,
  button,
  checkbox,
  expectClosed,
  externalAnswers,
  findUrl,
  openLinkDialog,
  postsOf,
  readsOf,
  refusal,
  renderForm,
  stubForm,
  textbox,
  valid,
} from './recordlessHarness';

const PROBE_LABEL = 'Probe data';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('the form shows the initial values of the schema and its two buttons', async () => {
  const api = await stubForm(externalAnswers(valid({})));
  renderForm();
  await findUrl();
  expect(textbox('URL').value).toBe('http://');
  expect(textbox('Link description').value).toBe('');
  expect(textbox('Anchor').value).toBe('');
  expect(checkbox().checked).toBe(false);
  expect(button('Insert link')).toBeTruthy();
  expect(button('Cancel')).toBeTruthy();
  const reads = readsOf(api);
  expect(reads.map((call) => call.url)).toEqual([SCHEMA('editor-external-link')]);
  expect(api.calls.filter((call) => call.method === 'POST')).toEqual([]);
});

test('values win over the schema values, and submit sends every field', async () => {
  const sent = {
    Link: 'https://example.com/',
    Description: '',
    Anchor: '',
    TargetBlank: true,
  };
  const api = await stubForm(externalAnswers(valid(sent)));
  const { onSubmit, onCancel } = renderForm({
    values: { Link: 'https://example.com', TargetBlank: true, Nope: 'x' },
  });
  await findUrl();
  expect(textbox('URL').value).toBe('https://example.com');
  expect(checkbox().checked).toBe(true);
  await userEvent.click(button('Insert link'));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const posts = postsOf(api);
  expect(posts).toHaveLength(1);
  expect(posts[0].body).toEqual({
    Link: 'https://example.com',
    Description: '',
    Anchor: '',
    TargetBlank: true,
  });
  expect(onSubmit.mock.calls[0]).toEqual([sent, {}]);
  expect(onCancel).not.toHaveBeenCalled();
});

test('a read-only or disabled field is not sent', async () => {
  const schema = structuredClone(EXTERNAL);
  const fieldNamed = (name: string) => schema.schema.fields.find((field) => field.name === name)!;
  fieldNamed('Description').readOnly = true;
  fieldNamed('Anchor').disabled = true;
  const api = await stubForm(externalAnswers(valid({ Link: 'http://' }), schema), schema);
  const { onSubmit } = renderForm();
  await findUrl();
  await userEvent.click(button('Insert link'));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  expect(postsOf(api)[0].body).toEqual({
    Link: 'http://',
    TargetBlank: 0,
  });
});

test('the context goes to the schema route and the validate route', async () => {
  const api = await stubForm(
    externalAnswers(valid({ Link: 'http://' }), EXTERNAL_TEXT),
    EXTERNAL_TEXT,
  );
  const { onSubmit } = renderForm({ context: { requireLinkText: '1', itemID: '6' } });
  await screen.findByRole('textbox', { name: 'Link text' });
  await userEvent.click(button('Insert link'));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const calls = [...readsOf(api), ...postsOf(api)];
  expect(calls.map((call) => call.method)).toEqual(['GET', 'POST']);
  for (const call of calls) {
    const params = new URL(call.url, 'http://x').searchParams;
    expect(params.get('context[requireLinkText]')).toBe('1');
    expect(params.get('context[itemID]')).toBe('6');
    expect([...params.keys()]).toHaveLength(2);
  }
});

test('fieldData reaches the field component, and a change of it keeps the typed text', async () => {
  const file = '/_resources/test/RecordlessDataProbe.js';
  const DataProbe = ({ data }: { data: unknown }) => (
    <output aria-label={PROBE_LABEL}>{JSON.stringify(data)}</output>
  );
  await loadModule(file, () => Promise.resolve({ default: DataProbe }));
  const schema = structuredClone(EXTERNAL);
  const anchor = schema.schema.fields.find((field) => field.name === 'Anchor')!;
  anchor.componentFile = file;
  anchor.data = { served: 1, both: 'schema' };
  const api = await stubForm(externalAnswers(valid({}), schema), EXTERNAL);
  const { rerender } = renderForm({ fieldData: { Anchor: { extra: 'a', both: 'caller' } } });
  const readProbe = async (): Promise<unknown> => {
    const output = await screen.findByRole('status', { name: 'Probe data' });
    return JSON.parse(output.textContent ?? '');
  };
  expect(await readProbe()).toEqual({ served: 1, both: 'caller', extra: 'a' });
  await userEvent.type(textbox('Link description'), 'Docs');
  rerender({ fieldData: { Anchor: { extra: 'b' } } });
  await waitFor(async () =>
    expect(await readProbe()).toEqual({ served: 1, both: 'schema', extra: 'b' }),
  );
  expect(textbox('Link description').value).toBe('Docs');
  expect(readsOf(api)).toHaveLength(1);
});

test('new objects with the same props and later values reset nothing', async () => {
  const api = await stubForm(externalAnswers(valid({})));
  const { rerender } = renderForm({
    values: { Description: 'First' },
    context: { itemID: '6' },
  });
  await findUrl();
  await userEvent.clear(textbox('Link description'));
  await userEvent.type(textbox('Link description'), 'Typed');
  rerender({ values: { Description: 'First' }, context: { itemID: '6' } });
  await flush();
  expect(textbox('Link description').value).toBe('Typed');
  rerender({ values: { Description: 'Second' }, context: { itemID: '6' } });
  await flush();
  expect(textbox('Link description').value).toBe('Typed');
  expect(readsOf(api)).toHaveLength(1);
});

test('a refusal shows on its field, and a corrected retry is accepted', async () => {
  const accepted = { Link: 'a@example.com', Subject: '', Description: '' };
  let posts = 0;
  const api = await stubForm(
    {
      ...EMAIL_ANSWERS,
      [answerKey('POST', VALIDATE('editor-email-link'))]: () => {
        posts += 1;
        return posts === 1
          ? refusal({ field: 'Link', value: 'Invalid email address' })
          : json(200, { values: accepted });
      },
    },
    EMAIL,
  );
  const { onSubmit } = renderForm({ name: 'editor-email-link' });
  const email = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Email address' });
  await userEvent.type(email, 'not-an-email');
  await userEvent.click(button('Insert link'));
  await screen.findByText('Invalid email address');
  const sent = () => postsOf(api, 'editor-email-link');
  expect(sent()).toHaveLength(1);
  expect(sent()[0].body).toMatchObject({ Link: 'not-an-email' });
  expect(email.getAttribute('aria-invalid')).toBe('true');
  expect(email.value).toBe('not-an-email');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(onSubmit).not.toHaveBeenCalled();
  await userEvent.clear(email);
  await userEvent.type(email, 'a@example.com');
  expect(email.getAttribute('aria-invalid')).toBe('false');
  expect(screen.queryByText('Invalid email address')).toBeNull();
  await userEvent.click(button('Insert link'));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  expect(sent()).toHaveLength(2);
  expect(sent()[1].body).toMatchObject({ Link: 'a@example.com' });
  expect(onSubmit.mock.calls[0]).toEqual([accepted, {}]);
});

test.each([
  {
    name: 'a field the form does not hold',
    status: 422,
    item: {
      code: 'field_not_writable',
      field: 'Nope',
      value: 'This field is not part of the form.',
    },
  },
  { name: 'no field', status: 422, item: { value: 'The form is wrong.' } },
  {
    name: 'an internal error',
    status: 500,
    item: { code: 'internal_error', value: 'Something broke.' },
  },
])('an error that names $name shows in the error list', async ({ status, item }) => {
  await stubForm(externalAnswers(() => refusal(item, status)));
  const { onSubmit } = renderForm();
  await findUrl();
  await userEvent.type(textbox('Link description'), 'Docs');
  await userEvent.click(button('Insert link'));
  expect((await screen.findByRole('alert')).textContent).toContain(item.value);
  expect(document.querySelector('[aria-invalid="true"]')).toBeNull();
  expect(textbox('Link description').value).toBe('Docs');
  expect(onSubmit).not.toHaveBeenCalled();
});

test('a lost connection shows in the error list, and a retry works', async () => {
  let posts = 0;
  const api = await stubForm(
    externalAnswers(() => {
      posts += 1;
      return posts === 1
        ? Promise.reject(new TypeError('Failed to fetch'))
        : json(200, { values: {} });
    }),
  );
  const { onSubmit } = renderForm();
  await findUrl();
  await userEvent.type(textbox('Link description'), 'Docs');
  await userEvent.click(button('Insert link'));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('The server could not be reached. Try again.');
  expect(alert.textContent).not.toContain('Failed to fetch');
  expect(textbox('Link description').value).toBe('Docs');
  expect(onSubmit).not.toHaveBeenCalled();
  await userEvent.click(button('Insert link'));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  expect(postsOf(api)).toHaveLength(2);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('a second submit while one runs is ignored', async () => {
  const deferred = defer();
  const api = await stubForm(externalAnswers(() => deferred.pending));
  const { onSubmit } = renderForm();
  await findUrl();
  const form = textbox('URL').closest('form')!;
  act(() => {
    fireEvent.submit(form);
    fireEvent.submit(form);
  });
  await userEvent.click(button('Insert link'));
  await flush();
  const posts = () => postsOf(api);
  expect(posts()).toHaveLength(1);
  await act(async () => {
    deferred.release(json(200, { values: {} }));
    await flush();
  });
  expect(posts()).toHaveLength(1);
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

test('Enter in a text input submits', async () => {
  const api = await stubForm(externalAnswers(valid({})));
  const { onSubmit, onCancel } = renderForm();
  await findUrl();
  await userEvent.type(textbox('Link description'), 'Docs{Enter}');
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const posts = postsOf(api);
  expect(posts).toHaveLength(1);
  expect(posts[0].body).toMatchObject({ Description: 'Docs' });
  expect(onCancel).not.toHaveBeenCalled();
});

test('Cancel calls onCancel and sends nothing', async () => {
  const api = await stubForm(externalAnswers(valid({})));
  const { onSubmit, onCancel } = renderForm();
  await findUrl();
  await userEvent.type(textbox('Link description'), 'Docs');
  await userEvent.click(button('Cancel'));
  await flush();
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onSubmit).not.toHaveBeenCalled();
  expect(api.calls.filter((call) => call.method === 'POST')).toEqual([]);
});

test('a refusal that arrives after the user typed keeps the typed text', async () => {
  const deferred = defer();
  await stubForm(externalAnswers(() => deferred.pending));
  renderForm();
  await findUrl();
  await userEvent.click(button('Insert link'));
  await userEvent.type(textbox('Link description'), 'Later');
  await act(async () => {
    deferred.release(refusal({ field: 'Link', value: 'Bad address' }));
    await flush();
  });
  await screen.findByText('Bad address');
  expect(textbox('URL').getAttribute('aria-invalid')).toBe('true');
  expect(textbox('Link description').value).toBe('Later');
});

test('a form in openModal() reports no unsaved changes and closes after its submit', async () => {
  const values = { Link: 'http://', Description: 'Docs' };
  await stubForm(externalAnswers(valid(values)));
  const { closed, onLink } = await openLinkDialog();
  await userEvent.type(textbox('Link description'), 'Docs');
  expect(screen.getByText('registry clean')).toBeTruthy();
  await userEvent.click(button('Insert link'));
  await expectClosed(closed);
  expect(onLink.mock.calls).toEqual([[values]]);
});

test('Cancel closes the dialog of a form in openModal()', async () => {
  await stubForm(externalAnswers(valid({})));
  const { closed, onLink } = await openLinkDialog();
  await userEvent.click(button('Cancel'));
  await expectClosed(closed);
  expect(onLink).not.toHaveBeenCalled();
});

test('an answer after the dialog closed calls nothing', async () => {
  const deferred = defer();
  await stubForm(externalAnswers(() => deferred.pending));
  const { closed, onLink } = await openLinkDialog();
  await userEvent.click(button('Insert link'));
  await userEvent.click(button('Close'));
  await expectClosed(closed);
  deferred.release(json(200, { values: {} }));
  await flush();
  expect(onLink).not.toHaveBeenCalled();
});
