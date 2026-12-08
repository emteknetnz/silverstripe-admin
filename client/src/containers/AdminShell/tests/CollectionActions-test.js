/* global jest, test, expect, window, global, beforeEach */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import CollectionActions from '../CollectionActions';

const notFound = { status: 'error', errors: [{ type: 'error', code: 'not_found', value: 'Not found' }] };
const SELF = '/admin/api/admin/jobs/12';
const RESULT = '/admin/api/admin/jobs/12/result';
const QUEUED = { id: 12, status: 'queued', progress: { processed: 0, total: 5 }, links: { self: SELF } };
const COMPLETE = {
  id: 12,
  status: 'complete',
  progress: { processed: 10, total: 10 },
  links: { self: SELF, result: RESULT },
};
const ROOT = {
  config: {},
  modules: {
    cms: {
      resources: {
        pages: {
          link: '/admin/api/cms/pages',
          can: { view: true, create: true },
          collectionActions: ['export', 'suggest-segment', 'import'],
        },
      },
    },
  },
};

const mockFetch = (handler) => {
  global.fetch = jest.fn((url, options) => {
    const answer = handler(decodeURIComponent(url), options);
    const { ok = true, status = 200, body = notFound } = answer || { ok: false, status: 404 };
    return Promise.resolve({ ok, status, json: () => Promise.resolve(body) });
  });
};

const renderActions = (props, entries) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={entries}>
      <CollectionActions {...props} />
    </MemoryRouter>
  </QueryClientProvider>
);

const pages = { module: 'cms', resource: 'pages' };

const answerExport = (url) => {
  if (url === '/admin/api/cms/pages:export') {
    return { ok: true, status: 202, body: QUEUED };
  }
  return url === SELF ? { body: QUEUED } : null;
};

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
    shell: { root: ROOT },
  };
});

test('CollectionActions offers only the allow-listed actions of the resource', () => {
  mockFetch(() => null);
  renderActions(pages);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Export' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /import/i })).toBeNull();
  expect(screen.queryByRole('button', { name: /suggest/i })).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('CollectionActions posts {} to the action with the CSRF header', async () => {
  mockFetch(answerExport);
  renderActions(pages);
  fireEvent.click(screen.getByRole('button', { name: 'Export' }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  const [url, options] = global.fetch.mock.calls[0];
  expect(decodeURIComponent(url)).toBe('/admin/api/cms/pages:export');
  expect(options.method).toBe('POST');
  expect(options.body).toBe('{}');
  expect(options.headers['X-SecurityID']).toBe('abc123');
  expect(options.headers['Content-Type']).toBe('application/json');
});

test('CollectionActions shows the job progress of a 202 job body', async () => {
  mockFetch(answerExport);
  renderActions(pages);
  fireEvent.click(screen.getByRole('button', { name: 'Export' }));
  const status = await screen.findByRole('status');
  expect(status.textContent).toContain('queued');
  expect(status.textContent).toContain('0 / 5');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('CollectionActions shows the error of a refused action and no progress', async () => {
  const refusal = {
    status: 'error',
    errors: [{ type: 'error', code: 'forbidden', value: 'You cannot run this action.' }],
  };
  mockFetch((url) => (url === '/admin/api/cms/pages:export' ? { ok: false, status: 403, body: refusal } : null));
  renderActions(pages);
  fireEvent.click(screen.getByRole('button', { name: 'Export' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('You cannot run this action.');
  expect(screen.queryByRole('status')).toBeNull();
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('CollectionActions renders no button for a resource or module missing from the root', () => {
  mockFetch(() => null);
  const { unmount } = renderActions({ module: 'cms', resource: 'unknown' });
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  unmount();
  renderActions({ module: 'nomodule', resource: 'pages' });
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  expect(global.fetch).not.toHaveBeenCalled();
});

test('CollectionActions shows the progress of the job in the URL without a click', async () => {
  mockFetch((url) => (url === SELF ? { body: COMPLETE } : null));
  renderActions(pages, ['/pages?job=12']);
  const link = await screen.findByRole('link', { name: 'Download' });
  expect(link.getAttribute('href')).toBe(RESULT);
  const urls = global.fetch.mock.calls.map(([url]) => decodeURIComponent(url));
  expect(urls).toContain(SELF);
  expect(urls).not.toContain('/admin/api/cms/pages:export');
  expect(screen.getByRole('button', { name: 'Export' })).toBeTruthy();
});
