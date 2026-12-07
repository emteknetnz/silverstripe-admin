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

const titleField = schema.fields.find(({ name }) => name === 'Title');
const titleState = state.fields.find(({ name }) => name === 'Title');
const schemaBody = {
  schema: { ...schema, fields: [titleField] },
  state: { ...state, fields: [titleState] },
};

const makeRecord = (title) => ({
  ID: 1,
  Title: title,
  meta: { className: 'Page', extensions: [], slots: {}, can: { edit: true } },
  links: {},
});

const mockFetch = () => {
  global.fetch = jest.fn((url, options) => {
    const decoded = decodeURIComponent(url);
    let body = null;
    if (decoded === '/admin/api/cms/pages/1/schema' && options.method === 'GET') {
      body = schemaBody;
    } else if (decoded === '/admin/api/cms/pages/1') {
      body = makeRecord(options.method === 'PATCH' ? 'Server Title' : 'Hello');
    }
    return Promise.resolve({ ok: body !== null, status: body ? 200 : 404, json: () => Promise.resolve(body) });
  });
};

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
});

test('after a save the form shows the PATCH response value, is clean, and the schema is not refetched', async () => {
  mockFetch();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FormEditScreen recordUrl="/admin/api/cms/pages/1" />
    </QueryClientProvider>
  );
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Title' }).value).toBe('Hello'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: 'Typed title' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Saved'));
  expect(screen.getByRole('textbox', { name: 'Title' }).value).toBe('Server Title');
  expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
  const schemaCalls = global.fetch.mock.calls.filter(
    ([url, options]) => options.method === 'GET' && decodeURIComponent(url).endsWith('/cms/pages/1/schema')
  );
  expect(schemaCalls).toHaveLength(1);
  expect(schemaCalls[0][1].headers).not.toHaveProperty('X-Formschema-Request');
  const patchCall = global.fetch.mock.calls.find(([, options]) => options.method === 'PATCH');
  expect(JSON.parse(patchCall[1].body)).toEqual({ Title: 'Typed title' });
});
