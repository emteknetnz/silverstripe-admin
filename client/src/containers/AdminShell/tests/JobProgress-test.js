/* global jest, test, expect, window, global, beforeEach */

import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import JobProgress from '../JobProgress';

const notFound = { status: 'error', errors: [{ type: 'error', code: 'not_found', value: 'Not found' }] };
const SELF = '/admin/api/admin/jobs/12';
const RESULT = '/admin/api/admin/jobs/12/result';
const RUNNING = { id: 12, status: 'running', progress: { processed: 3, total: 10 }, links: { self: SELF } };
const COMPLETE = {
  id: 12,
  status: 'complete',
  progress: { processed: 10, total: 10 },
  links: { self: SELF, result: RESULT },
};
const FAILED = { id: 12, status: 'failed', progress: { processed: 2, total: 10 }, links: { self: SELF } };

const mockFetch = (handler) => {
  global.fetch = jest.fn((url, options) => {
    const answer = handler(decodeURIComponent(url), options);
    const { ok = true, status = 200, body = notFound } = answer || { ok: false, status: 404 };
    return Promise.resolve({ ok, status, json: () => Promise.resolve(body) });
  });
};

const renderProgress = (props, entries) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={entries}>
      <JobProgress {...props} />
    </MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
});

test('JobProgress polls from running to complete and shows the download link', async () => {
  let calls = 0;
  mockFetch((url) => {
    if (url !== SELF) {
      return null;
    }
    calls += 1;
    return { body: calls === 1 ? RUNNING : COMPLETE };
  });
  renderProgress({ job: RUNNING, interval: 20 });
  expect(screen.getByRole('status').textContent).toContain('running');
  expect(screen.getByRole('status').textContent).toContain('3 / 10');
  expect(screen.queryByRole('link', { name: 'Download' })).toBeNull();
  const link = await screen.findByRole('link', { name: 'Download' }, { timeout: 2000 });
  expect(link.getAttribute('href')).toBe(RESULT);
  expect(screen.getByRole('status').textContent).toContain('complete');
  expect(screen.getByRole('status').textContent).toContain('10 / 10');
  global.fetch.mock.calls.forEach(([url, options]) => {
    expect(decodeURIComponent(url)).toBe(SELF);
    expect(options.method).toBe('GET');
  });
});

test('JobProgress stops polling once the job is complete', async () => {
  mockFetch((url) => (url === SELF ? { body: COMPLETE } : null));
  renderProgress({ job: RUNNING, interval: 20 });
  await screen.findByRole('link', { name: 'Download' });
  const count = global.fetch.mock.calls.length;
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 200));
  });
  expect(global.fetch.mock.calls).toHaveLength(count);
});

test('JobProgress shows an error and no download for a failed job', async () => {
  mockFetch((url) => (url === SELF ? { body: FAILED } : null));
  renderProgress({ job: RUNNING, interval: 20 });
  const alert = await screen.findByRole('alert', {}, { timeout: 2000 });
  expect(alert.textContent).toContain('failed');
  expect(screen.queryByRole('link', { name: 'Download' })).toBeNull();
});

test('JobProgress reads the job id from the job search parameter when it has no job prop', async () => {
  mockFetch((url) => (url === SELF ? { body: COMPLETE } : null));
  renderProgress({ interval: 20 }, ['/pages?job=12']);
  const link = await screen.findByRole('link', { name: 'Download' });
  expect(link.getAttribute('href')).toBe(RESULT);
  expect(decodeURIComponent(global.fetch.mock.calls[0][0])).toBe(SELF);
});

test('JobProgress keeps the error and stops polling when the job request fails', async () => {
  mockFetch(() => null);
  renderProgress({ interval: 20 }, ['/pages?job=12']);
  const alert = await screen.findByRole('alert', {}, { timeout: 2000 });
  expect(alert.textContent).toContain('Not found');
  const count = global.fetch.mock.calls.length;
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 200));
  });
  expect(screen.getByRole('alert').textContent).toContain('Not found');
  expect(global.fetch.mock.calls).toHaveLength(count);
});
