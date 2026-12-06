/* global jest, test, expect, window, global, beforeEach */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import PageActions from '../PageActions';

const notFound = { status: 'error', errors: [{ type: 'error', code: 'not_found', value: 'Not found' }] };

const makeRecord = (status, can) => ({
  ID: 5,
  Title: 'About us',
  meta: { className: 'Page', status, can },
});

const mockFetch = (handler) => {
  global.fetch = jest.fn((url, options) => {
    const answer = handler(decodeURIComponent(url), options);
    const { ok = true, status = 200, body = notFound } = answer || { ok: false, status: 404 };
    return Promise.resolve({ ok, status, json: () => Promise.resolve(body) });
  });
};

const renderActions = (record, onChanged) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      <PageActions record={record} onChanged={onChanged} />
    </MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
});

test('PageActions shows Publish when meta.can.publish is true', () => {
  mockFetch(() => null);
  const record = makeRecord('modified', { edit: true, delete: true, publish: true, unpublish: true });
  renderActions(record, jest.fn());
  expect(screen.getByRole('button', { name: 'Publish' })).toBeTruthy();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('PageActions hides Publish when meta.can.publish is false', () => {
  mockFetch(() => null);
  const record = makeRecord('published', { edit: true, delete: true, publish: false, unpublish: true });
  renderActions(record, jest.fn());
  expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Unpublish' })).toBeTruthy();
});

test('PageActions posts :publish with the CSRF header and then calls onChanged', async () => {
  const published = makeRecord('published', { edit: true, delete: true, publish: true, unpublish: true });
  mockFetch((url) => (url === '/admin/api/cms/pages/5:publish' ? { body: published } : null));
  const onChanged = jest.fn();
  renderActions(makeRecord('modified', { edit: true, delete: true, publish: true, unpublish: true }), onChanged);
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
  expect(global.fetch).toHaveBeenCalledTimes(1);
  const [url, options] = global.fetch.mock.calls[0];
  expect(decodeURIComponent(url)).toBe('/admin/api/cms/pages/5:publish');
  expect(options.method).toBe('POST');
  expect(options.headers['X-SecurityID']).toBe('abc123');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('PageActions shows the error of a refused publish and does not call onChanged', async () => {
  const refusal = {
    status: 'error',
    errors: [{ type: 'error', code: 'forbidden', value: 'You cannot run this action on this record.' }],
  };
  mockFetch((url) => (url === '/admin/api/cms/pages/5:publish' ? { ok: false, status: 403, body: refusal } : null));
  const onChanged = jest.fn();
  renderActions(makeRecord('modified', { edit: true, delete: true, publish: true, unpublish: true }), onChanged);
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('You cannot run this action on this record.');
  expect(onChanged).not.toHaveBeenCalled();
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
