/* global jest, test, expect, window, global, beforeEach */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FormEditScreen from '../FormEditScreen';
import { schema, state } from './fixtures';

jest.mock('lib/Injector', () => ({
  __esModule: true,
  default: { component: { get: () => jest.requireActual('components/TextField/TextField').default } },
}));

const CONFLICT_TEXT = 'This record changed since you opened it.';
const RECORD_URL = '/admin/api/cms/pages/1';
const SCHEMA_URL = `${RECORD_URL}/schema`;

const titleField = schema.fields.find(({ name }) => name === 'Title');
const titleState = state.fields.find(({ name }) => name === 'Title');

const makeSchemaBody = (title, etag) => {
  const body = {
    schema: { ...schema, fields: [titleField] },
    state: { ...state, fields: [{ ...titleState, value: title }] },
  };
  return etag === undefined ? body : { ...body, etag };
};

const makeRecord = (title, etag) => ({
  ID: 1,
  Title: title,
  meta: {
    className: 'Page',
    extensions: [],
    slots: {},
    can: { edit: true },
    ...(etag === undefined ? {} : { etag }),
  },
  links: {},
});

const conflictAnswer = {
  ok: false,
  status: 412,
  body: {
    status: 'error',
    errors: [{ type: 'error', code: 'edit_conflict', value: 'The record has changed since it was read.' }],
  },
};

const okAnswer = (body) => ({ ok: true, status: 200, body });

// The route function receives the decoded url, the method and the number of PATCH calls made so far
const mockFetch = (route) => {
  global.fetch = jest.fn((url, options) => {
    const patchCount = global.fetch.mock.calls.filter(([, call]) => call.method === 'PATCH').length;
    const answer = route(decodeURIComponent(url), options.method, options.method === 'PATCH' ? patchCount - 1 : patchCount);
    return Promise.resolve({
      ok: answer.ok,
      status: answer.status,
      json: () => Promise.resolve(answer.body),
    });
  });
};

const renderScreen = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <FormEditScreen recordUrl={RECORD_URL} />
  </QueryClientProvider>
);

const getTitle = () => screen.getByRole('textbox', { name: 'Title' });

const waitForTitle = (value) => waitFor(() => expect(getTitle().value).toBe(value));

const typeAndSave = async (initial = 'Hello', typed = 'Typed title') => {
  await waitForTitle(initial);
  fireEvent.change(getTitle(), { target: { value: typed } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
};

const findAlertWithText = (text) => waitFor(() => {
  const found = screen.queryAllByRole('alert').filter((element) => element.textContent.includes(text));
  expect(found.length).toBeGreaterThan(0);
});

const hasAlertWithText = (text) => screen.queryAllByRole('alert').some((element) => element.textContent.includes(text));

const getPatchCalls = () => global.fetch.mock.calls.filter(([, options]) => options.method === 'PATCH');

const getSchemaCalls = () => global.fetch.mock.calls.filter(
  ([url, options]) => options.method === 'GET' && decodeURIComponent(url) === SCHEMA_URL
);

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
});

test('the record PATCH sends If-Match with the etag of the schema answer', async () => {
  mockFetch((url, method) => {
    if (url === SCHEMA_URL) {
      return okAnswer(makeSchemaBody('Hello', '"t1"'));
    }
    if (method === 'PATCH') {
      return okAnswer(makeRecord('Typed title', '"t2"'));
    }
    return okAnswer(makeRecord('Hello', '"t1"'));
  });
  renderScreen();
  await typeAndSave();
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Saved'));
  const patchCalls = getPatchCalls();
  expect(patchCalls).toHaveLength(1);
  expect(decodeURIComponent(patchCalls[0][0])).toBe(RECORD_URL);
  expect(patchCalls[0][1].headers['If-Match']).toBe('"t1"');
  expect(patchCalls[0][1].headers['X-SecurityID']).toBe('abc123');
  expect(JSON.parse(patchCalls[0][1].body)).toEqual({ Title: 'Typed title' });
});

test('the next save sends the etag of the previous PATCH response, not the schema etag', async () => {
  mockFetch((url, method, patchIndex) => {
    if (url === SCHEMA_URL) {
      return okAnswer(makeSchemaBody('Hello', '"t1"'));
    }
    if (method === 'PATCH') {
      return patchIndex === 0
        ? okAnswer(makeRecord('First save', '"t2"'))
        : okAnswer(makeRecord('Second save', '"t3"'));
    }
    return okAnswer(makeRecord('Hello', '"t1"'));
  });
  renderScreen();
  await typeAndSave();
  await waitForTitle('First save');
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Saved'));
  fireEvent.change(getTitle(), { target: { value: 'Typed again' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(getPatchCalls()).toHaveLength(2));
  await waitForTitle('Second save');
  const patchCalls = getPatchCalls();
  expect(patchCalls[0][1].headers['If-Match']).toBe('"t1"');
  expect(patchCalls[1][1].headers['If-Match']).toBe('"t2"');
  expect(JSON.parse(patchCalls[1][1].body)).toEqual({ Title: 'Typed again' });
  expect(getSchemaCalls()).toHaveLength(1);
});

test('a 412 shows the conflict alert with Reload and Overwrite and keeps the typed value', async () => {
  mockFetch((url, method) => {
    if (url === SCHEMA_URL) {
      return okAnswer(makeSchemaBody('Hello', '"t1"'));
    }
    if (method === 'PATCH') {
      return conflictAnswer;
    }
    return okAnswer(makeRecord('Hello', '"t1"'));
  });
  renderScreen();
  await typeAndSave();
  await findAlertWithText(CONFLICT_TEXT);
  expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Overwrite' })).toBeTruthy();
  expect(getTitle().value).toBe('Typed title');
  expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(false);
  expect(screen.queryByRole('status')).toBeNull();
  const calls = global.fetch.mock.calls;
  expect(getPatchCalls()).toHaveLength(1);
  expect(calls[calls.length - 1][1].method).toBe('PATCH');
});

test('Overwrite reads the record for a fresh etag and re-sends the edits with it', async () => {
  mockFetch((url, method, patchIndex) => {
    if (url === SCHEMA_URL) {
      return okAnswer(makeSchemaBody('Hello', '"t1"'));
    }
    if (method === 'PATCH') {
      return patchIndex === 0 ? conflictAnswer : okAnswer(makeRecord('Typed title', '"t10"'));
    }
    return getPatchCalls().length === 0
      ? okAnswer(makeRecord('Hello', '"t1"'))
      : okAnswer(makeRecord('Changed elsewhere', '"t9"'));
  });
  renderScreen();
  await typeAndSave();
  await findAlertWithText(CONFLICT_TEXT);
  fireEvent.click(screen.getByRole('button', { name: 'Overwrite' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Saved'));
  const patchCalls = getPatchCalls();
  expect(patchCalls).toHaveLength(2);
  expect(patchCalls[1][1].headers['If-Match']).toBe('"t9"');
  expect(JSON.parse(patchCalls[1][1].body)).toEqual({ Title: 'Typed title' });
  const calls = global.fetch.mock.calls;
  const firstPatchIndex = calls.findIndex(([, options]) => options.method === 'PATCH');
  const secondPatchIndex = calls.findIndex(([, options], index) => index > firstPatchIndex && options.method === 'PATCH');
  const readIndex = calls.findIndex(
    ([url, options], index) => index > firstPatchIndex && options.method === 'GET' && decodeURIComponent(url) === RECORD_URL
  );
  expect(readIndex).toBeGreaterThan(firstPatchIndex);
  expect(readIndex).toBeLessThan(secondPatchIndex);
  expect(hasAlertWithText(CONFLICT_TEXT)).toBe(false);
  expect(getTitle().value).toBe('Typed title');
  expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
});

test('Reload clears the alert, shows the server value and takes the etag of the new schema answer', async () => {
  mockFetch((url, method, patchIndex) => {
    const hasConflicted = getPatchCalls().length > 0;
    if (url === SCHEMA_URL) {
      return hasConflicted
        ? okAnswer(makeSchemaBody('Changed elsewhere', '"t5"'))
        : okAnswer(makeSchemaBody('Hello', '"t1"'));
    }
    if (method === 'PATCH') {
      return patchIndex === 0 ? conflictAnswer : okAnswer(makeRecord('After reload', '"t6"'));
    }
    return hasConflicted
      ? okAnswer(makeRecord('Changed elsewhere', '"t5"'))
      : okAnswer(makeRecord('Hello', '"t1"'));
  });
  renderScreen();
  await typeAndSave();
  await findAlertWithText(CONFLICT_TEXT);
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  await waitForTitle('Changed elsewhere');
  await waitFor(() => expect(hasAlertWithText(CONFLICT_TEXT)).toBe(false));
  expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
  expect(getSchemaCalls()).toHaveLength(2);
  expect(getPatchCalls()).toHaveLength(1);
  fireEvent.change(getTitle(), { target: { value: 'After reload' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Saved'));
  const patchCalls = getPatchCalls();
  expect(patchCalls).toHaveLength(2);
  expect(patchCalls[1][1].headers['If-Match']).toBe('"t5"');
  expect(JSON.parse(patchCalls[1][1].body)).toEqual({ Title: 'After reload' });
});

test('a schema answer with no etag sends no If-Match header', async () => {
  mockFetch((url, method) => {
    if (url === SCHEMA_URL) {
      return okAnswer(makeSchemaBody('Hello'));
    }
    if (method === 'PATCH') {
      return okAnswer(makeRecord('Typed title'));
    }
    return okAnswer(makeRecord('Hello'));
  });
  renderScreen();
  await typeAndSave();
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Saved'));
  const patchCalls = getPatchCalls();
  expect(patchCalls).toHaveLength(1);
  expect(patchCalls[0][1].headers).not.toHaveProperty('If-Match');
});

test('an error answer other than 412 shows as a form error with no conflict notice', async () => {
  mockFetch((url, method) => {
    if (url === SCHEMA_URL) {
      return okAnswer(makeSchemaBody('Hello', '"t1"'));
    }
    if (method === 'PATCH') {
      return {
        ok: false,
        status: 422,
        body: { status: 'error', errors: [{ type: 'error', code: 'validation_failed', value: 'Something is wrong.' }] },
      };
    }
    return okAnswer(makeRecord('Hello', '"t1"'));
  });
  renderScreen();
  await typeAndSave();
  await findAlertWithText('Something is wrong.');
  expect(hasAlertWithText(CONFLICT_TEXT)).toBe(false);
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Overwrite' })).toBeNull();
  expect(getTitle().value).toBe('Typed title');
});

test('edit mode shows exactly one Save even when the schema has actions', async () => {
  const body = makeSchemaBody('Hello', '"t1"');
  mockFetch((url) => (
    url === SCHEMA_URL
      ? okAnswer({ ...body, schema: { ...body.schema, actions: [{ name: 'action_save', title: 'Save' }] } })
      : okAnswer(makeRecord('Hello', '"t1"'))
  ));
  renderScreen();
  await waitForTitle('Hello');
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
});

test('edit mode calls onSaved with the PATCH response', async () => {
  const onSaved = jest.fn();
  mockFetch((url, method) => {
    if (url === SCHEMA_URL) {
      return okAnswer(makeSchemaBody('Hello', '"t1"'));
    }
    if (method === 'PATCH') {
      return okAnswer(makeRecord('Typed title', '"t2"'));
    }
    return okAnswer(makeRecord('Hello', '"t1"'));
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FormEditScreen recordUrl={RECORD_URL} onSaved={onSaved} />
    </QueryClientProvider>
  );
  await typeAndSave();
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Saved'));
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onSaved.mock.calls[0][0]).toEqual(makeRecord('Typed title', '"t2"'));
});
