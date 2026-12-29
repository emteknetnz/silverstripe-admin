import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { flush, json } from '../../../esm/tests/shellHarness';
import { answerKey, defer } from './recordHarness';
import {
  EMAIL,
  EMAIL_ANSWERS,
  EXTERNAL,
  SCHEMA,
  button,
  createClient,
  externalAnswers,
  findUrl,
  postsOf,
  readsOf,
  refusal,
  renderForm,
  stubForm,
  textbox,
  valid,
} from './recordlessHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test.each([
  { name: 'accepted', reply: () => json(200, { values: {} }) },
  { name: 'refused', reply: () => refusal({ field: 'Link', value: 'Bad address' }) },
])('an answer $name after the unmount calls nothing', async ({ reply }) => {
  const deferred = defer();
  const api = await stubForm(externalAnswers(() => deferred.pending));
  const { onSubmit, onCancel, unmount } = renderForm();
  await findUrl();
  await userEvent.click(button('Insert link'));
  await waitFor(() => expect(postsOf(api)).toHaveLength(1));
  unmount();
  deferred.release(reply());
  await flush();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(onCancel).not.toHaveBeenCalled();
});

test('a schema that arrives after the unmount calls nothing', async () => {
  const deferred = defer();
  const api = await stubForm({
    [answerKey('GET', SCHEMA('editor-external-link'))]: () => deferred.pending,
  });
  const { onSubmit, onCancel, unmount } = renderForm();
  await waitFor(() => expect(api.calls).toHaveLength(1));
  unmount();
  deferred.release(json(200, EXTERNAL));
  await flush();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(onCancel).not.toHaveBeenCalled();
});

test('another name is another form', async () => {
  await stubForm(
    {
      ...externalAnswers(() => refusal({ field: 'Link', value: 'Bad address' })),
      ...EMAIL_ANSWERS,
    },
    EXTERNAL,
    EMAIL,
  );
  const { rerender } = renderForm();
  await findUrl();
  await userEvent.type(textbox('Link description'), 'Docs');
  await userEvent.click(button('Insert link'));
  await screen.findByText('Bad address');
  rerender({ name: 'editor-email-link' });
  const email = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Email address' });
  expect(email.value).toBe('');
  expect(textbox('Link description').value).toBe('');
  expect(screen.queryByRole('textbox', { name: 'URL' })).toBeNull();
  expect(screen.queryByText('Bad address')).toBeNull();
});

test('another context is another form', async () => {
  const api = await stubForm(externalAnswers(valid({})));
  const { rerender } = renderForm({ context: { itemID: '6' } });
  await findUrl();
  await userEvent.type(textbox('Link description'), 'Docs');
  rerender({ context: { itemID: '7' } });
  await waitFor(() => expect(readsOf(api)).toHaveLength(2));
  const reads = readsOf(api);
  expect(new URL(reads[1].url, 'http://x').searchParams.get('context[itemID]')).toBe('7');
  await waitFor(() => expect(textbox('Link description').value).toBe(''));
});

test('an answer for the form of an earlier name calls nothing', async () => {
  const deferred = defer();
  const api = await stubForm(
    { ...externalAnswers(() => deferred.pending), ...EMAIL_ANSWERS },
    EXTERNAL,
    EMAIL,
  );
  const { onSubmit, rerender } = renderForm();
  await findUrl();
  await userEvent.click(button('Insert link'));
  await waitFor(() => expect(postsOf(api)).toHaveLength(1));
  rerender({ name: 'editor-email-link' });
  await screen.findByRole('textbox', { name: 'Email address' });
  deferred.release(json(200, { values: {} }));
  await flush();
  expect(onSubmit).not.toHaveBeenCalled();
});

test('no schema answer is kept after the unmount', async () => {
  const later = structuredClone(EXTERNAL);
  later.state.fields.find((field) => field.name === 'Description')!.value = 'Second';
  const deferred = defer();
  let reads = 0;
  const api = await stubForm({
    [answerKey('GET', SCHEMA('editor-external-link'))]: () => {
      reads += 1;
      return reads === 1 ? json(200, EXTERNAL) : deferred.pending;
    },
  });
  const client = createClient();
  const first = renderForm({}, client);
  await findUrl();
  first.unmount();
  await flush();
  renderForm({}, client);
  await waitFor(() => expect(readsOf(api)).toHaveLength(2));
  expect(screen.queryByRole('textbox', { name: 'URL' })).toBeNull();
  await act(async () => {
    deferred.release(json(200, later));
    await flush();
  });
  await findUrl();
  expect(textbox('Link description').value).toBe('Second');
});

test('a schema read that fails shows an alert', async () => {
  await stubForm({
    [answerKey('GET', SCHEMA('editor-external-link'))]: () =>
      refusal({ code: 'not_found', value: 'Not found here.' }, 404),
  });
  renderForm();
  expect((await screen.findByRole('alert')).textContent).toContain('Not found here.');
  expect(screen.queryByRole('textbox')).toBeNull();
});
