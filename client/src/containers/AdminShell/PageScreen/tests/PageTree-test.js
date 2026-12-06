/* global jest, test, expect, window, global, beforeEach */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import PageTree from '../PageTree';

const makePage = (ID, Title, ParentID, status, hasChildren) => ({
  ID,
  Title,
  MenuTitle: Title,
  ParentID,
  meta: { className: 'Page', status, hasChildren },
  links: { self: `/admin/api/cms/pages/${ID}` },
});

const notFound = { status: 'error', errors: [{ type: 'error', code: 'not_found', value: 'Not found' }] };

const respond = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const mockFetch = () => {
  global.fetch = jest.fn((url) => {
    const decoded = decodeURIComponent(url);
    if (decoded.startsWith('/admin/api/cms/pages?') && decoded.includes('filter[ParentID]=0')) {
      return respond(200, {
        items: [makePage(1, 'Home', 0, 'published', true), makePage(2, 'About us', 0, 'draft', false)],
        total: 2,
        limit: 20,
        offset: 0,
        can: { view: true, create: true },
      });
    }
    if (decoded.split('?')[0] === '/admin/api/cms/pages/1/children') {
      return respond(200, {
        items: [makePage(3, 'Team', 1, 'draft', false)],
        total: 1,
        limit: 20,
        offset: 0,
        meta: { ancestors: [{ ID: 1, Title: 'Home' }] },
      });
    }
    return respond(404, notFound);
  });
};

const renderTree = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      <PageTree sectionPath="/pages" />
    </MemoryRouter>
  </QueryClientProvider>
);

const getDecodedUrls = () => global.fetch.mock.calls.map(([url]) => decodeURIComponent(url));

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
  mockFetch();
});

test('PageTree renders the root pages and loads no children before an expand', async () => {
  renderTree();
  const home = await screen.findByRole('link', { name: 'Home' });
  expect(home.getAttribute('href')).toBe('/pages/edit/1');
  expect(screen.getByRole('link', { name: 'About us' }).getAttribute('href')).toBe('/pages/edit/2');
  expect(screen.queryByRole('link', { name: 'Team' })).toBeNull();
  const urls = getDecodedUrls();
  expect(urls.some((url) => url.includes('/children'))).toBe(false);
  expect(urls.some((url) => url.includes('/admin/api/cms/pages?') && url.includes('filter[ParentID]=0'))).toBe(true);
});

test('PageTree loads and renders the children of an expanded page', async () => {
  renderTree();
  await screen.findByRole('link', { name: 'Home' });
  fireEvent.click(screen.getByRole('button', { name: 'Expand Home' }));
  const team = await screen.findByRole('link', { name: 'Team' });
  expect(team.getAttribute('href')).toBe('/pages/edit/3');
  const childCalls = getDecodedUrls().filter((url) => url.split('?')[0] === '/admin/api/cms/pages/1/children');
  expect(childCalls).toHaveLength(1);
  expect(screen.getByRole('link', { name: 'Home' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'About us' })).toBeTruthy();
});
