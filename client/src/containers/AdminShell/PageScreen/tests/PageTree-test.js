/* global jest, test, expect, window, global, beforeEach, afterEach, document */

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import PageTree from '../PageTree';
import { buildMoveRequest } from '../moveRequest';

let mockTreeProps = null;

// A plain function, not jest.fn, so jest.restoreAllMocks() cannot strip it
jest.mock('../../tree/HeadlessTree', () => {
  const mockReact = jest.requireActual('react');
  const Real = jest.requireActual('../../tree/HeadlessTree').default;
  return {
    __esModule: true,
    default: (props) => {
      mockTreeProps = props;
      return mockReact.createElement(Real, props);
    },
  };
});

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

let moveAnswer = null;

const teamPage = () => ({
  ...makePage(3, 'Team', 1, 'draft', false),
  meta: { className: 'Page', status: 'draft', hasChildren: false, ancestors: [{ ID: 1, Title: 'Home' }] },
});

const mockFetch = () => {
  global.fetch = jest.fn((url, options = {}) => {
    const decoded = decodeURIComponent(url);
    const path = decoded.split('?')[0];
    const method = options.method || 'GET';
    if (method === 'POST' && /^\/admin\/api\/cms\/pages\/\d+:move$/.test(path)) {
      return respond(moveAnswer.status, moveAnswer.body);
    }
    if (method === 'GET' && path === '/admin/api/cms/pages' && decoded.includes('filter[ParentID]=0')) {
      return respond(200, {
        items: [makePage(1, 'Home', 0, 'published', true), makePage(2, 'About us', 0, 'draft', false)],
        total: 2,
        limit: 100,
        offset: 0,
        can: { view: true, create: true },
      });
    }
    if (method === 'GET' && path === '/admin/api/cms/pages/1/children') {
      return respond(200, {
        items: [makePage(3, 'Team', 1, 'draft', false)],
        total: 1,
        limit: 100,
        offset: 0,
        meta: { ancestors: [{ ID: 1, Title: 'Home' }] },
      });
    }
    if (method === 'GET' && path === '/admin/api/cms/pages/3') {
      return respond(200, teamPage());
    }
    return respond(404, notFound);
  });
};

const rectangle = {
  x: 0, y: 0, top: 0, left: 0, bottom: 20000, right: 800, width: 800, height: 20000,
};

const mockSizes = () => {
  jest.spyOn(window.HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20000);
  jest.spyOn(window.HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800);
  jest.spyOn(window.HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(20000);
  jest.spyOn(window.HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  jest.spyOn(window.HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rectangle);
};

const Location = () => <p>{`Location: ${useLocation().pathname}`}</p>;

const renderTree = ({ activeId, queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }) } = {}) => render(
  <QueryClientProvider client={queryClient}>
    <MemoryRouter initialEntries={['/pages']}>
      <PageTree sectionPath="/pages" activeId={activeId} />
      <Location />
    </MemoryRouter>
  </QueryClientProvider>
);

const getCalls = () => global.fetch.mock.calls.map(([url, options = {}]) => ({
  path: decodeURIComponent(url).split('?')[0],
  url: decodeURIComponent(url),
  method: options.method || 'GET',
  options,
}));

const getCount = (pathname, method = 'GET') => getCalls().filter((call) => call.path === pathname && call.method === method).length;

const page = (ID, Title, ParentID, status, hasChildren) => makePage(ID, Title, ParentID, status, hasChildren);

const team = { id: 3, parentId: 1, title: 'Team', level: 2, hasChildren: false, item: page(3, 'Team', 1, 'draft', false) };
const about = { id: 2, parentId: 0, title: 'About us', level: 1, hasChildren: false, item: page(2, 'About us', 0, 'draft', false) };
const home = { id: 1, parentId: 0, title: 'Home', level: 1, hasChildren: true, item: page(1, 'Home', 0, 'published', true) };

beforeEach(() => {
  mockTreeProps = null;
  moveAnswer = null;
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
  window.localStorage.setItem('ss-tree-view', 'aria');
  mockSizes();
  mockFetch();
});

afterEach(() => {
  jest.restoreAllMocks();
  window.localStorage.removeItem('ss-tree-view');
});

test('buildMoveRequest sends the target as the previous sibling for after', () => {
  expect(buildMoveRequest({ target: { id: 5, parentId: 2 }, position: 'after' })).toEqual({ ParentID: 2, After: 5 });
});

test('buildMoveRequest sends the previous sibling for before', () => {
  expect(buildMoveRequest({ target: { id: 5, parentId: 2 }, position: 'before', previousSiblingId: 4 }))
    .toEqual({ ParentID: 2, After: 4 });
});

test.each([
  ['undefined', undefined],
  ['null', null],
])('buildMoveRequest sends After 0 for before the first item when the previous sibling is %s', (name, previousSiblingId) => {
  expect(buildMoveRequest({ target: { id: 5, parentId: 2 }, position: 'before', previousSiblingId }))
    .toEqual({ ParentID: 2, After: 0 });
});

test('buildMoveRequest sends the target as the parent for inside and keeps a root parent 0', () => {
  expect(buildMoveRequest({ target: { id: 5, parentId: 2 }, position: 'inside' })).toEqual({ ParentID: 5, After: 0 });
  expect(buildMoveRequest({ target: { id: 7, parentId: 0 }, position: 'after' })).toEqual({ ParentID: 0, After: 7 });
});

test('PageTree renders the HeadlessTree view of the root whatever the old switch says', async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  renderTree({ queryClient });
  await screen.findByRole('treeitem', { name: 'Home' });
  expect(screen.getByRole('tree', { name: 'Page tree' })).toBeTruthy();
  expect(screen.queryByRole('treegrid')).toBeNull();
  expect(screen.queryByRole('link', { name: 'Home' })).toBeNull();
  expect(screen.getByRole('treeitem', { name: 'About us' })).toBeTruthy();
  expect(getCalls().some((call) => {
    const params = new URL(call.url, 'http://localhost').searchParams;
    return call.method === 'GET' && call.path === '/admin/api/cms/pages'
      && params.get('filter[ParentID]') === '0' && params.get('limit') === '100';
  })).toBe(true);
  expect(getCount('/admin/api/cms/pages/3')).toBe(0);
  expect(getCalls().some((call) => call.path.endsWith('/children'))).toBe(false);
  expect(queryClient.getQueryData(['pagetree', 'root'])).not.toBeUndefined();
});

test('PageTree opens to the edited page from the meta.ancestors of its record', async () => {
  renderTree({ activeId: '3' });
  await screen.findByRole('treeitem', { name: 'Team' });
  const teamItem = screen.getByRole('treeitem', { name: 'Team' });
  expect(teamItem.getAttribute('aria-current')).toBe('true');
  expect(teamItem.getAttribute('aria-level')).toBe('2');
  expect(screen.getByRole('treeitem', { name: 'Home' }).getAttribute('aria-expanded')).toBe('true');
  expect(getCount('/admin/api/cms/pages/3')).toBeGreaterThanOrEqual(1);
  expect(getCalls().some((call) => (
    call.method === 'GET'
    && call.path === '/admin/api/cms/pages/1/children'
    && new URL(call.url, 'http://localhost').searchParams.get('at') === '3'
  ))).toBe(true);
});

test('PageTree shows the message of a refused move in an alert and refetches both branches', async () => {
  const message = 'This page type cannot be at the top level.';
  moveAnswer = { status: 422, body: { status: 'error', errors: [{ type: 'error', code: 'invalid_parent', value: message }] } };
  renderTree({ activeId: '3' });
  await screen.findByRole('treeitem', { name: 'Team' });
  const rootBefore = getCount('/admin/api/cms/pages');
  const branchBefore = getCount('/admin/api/cms/pages/1/children');
  expect(typeof mockTreeProps.onMove).toBe('function');
  await act(async () => {
    await mockTreeProps.onMove(team, about, 'after');
  });
  const posts = getCalls().filter((call) => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].url).toBe('/admin/api/cms/pages/3:move');
  expect(JSON.parse(posts[0].options.body)).toEqual({ ParentID: 0, After: 2 });
  expect(posts[0].options.headers['X-SecurityID']).toBe('abc123');
  expect((await screen.findByRole('alert')).textContent).toContain(message);
  await waitFor(() => {
    expect(getCount('/admin/api/cms/pages')).toBeGreaterThan(rootBefore);
    expect(getCount('/admin/api/cms/pages/1/children')).toBeGreaterThan(branchBefore);
  });
  expect(screen.getByRole('alert').textContent).toContain(message);
  expect(screen.getByRole('treeitem', { name: 'Team' }).getAttribute('aria-level')).toBe('2');
});

test('PageTree posts After 0 for a move inside a page and refetches both branches', async () => {
  moveAnswer = { status: 200, body: page(2, 'About us', 1, 'draft', false) };
  renderTree({ activeId: '3' });
  await screen.findByRole('treeitem', { name: 'Team' });
  const rootBefore = getCount('/admin/api/cms/pages');
  const branchBefore = getCount('/admin/api/cms/pages/1/children');
  await act(async () => {
    await mockTreeProps.onMove(about, home, 'inside');
  });
  const posts = getCalls().filter((call) => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].url).toBe('/admin/api/cms/pages/2:move');
  expect(JSON.parse(posts[0].options.body)).toEqual({ ParentID: 1, After: 0 });
  await waitFor(() => {
    expect(getCount('/admin/api/cms/pages')).toBeGreaterThan(rootBefore);
    expect(getCount('/admin/api/cms/pages/1/children')).toBeGreaterThan(branchBefore);
  });
  expect(screen.queryByRole('alert')).toBeNull();
});

test('PageTree navigates to the edit route of an item on Enter', async () => {
  renderTree();
  expect(screen.getByText('Location: /pages')).toBeTruthy();
  const aboutItem = await screen.findByRole('treeitem', { name: 'About us' });
  act(() => aboutItem.focus());
  expect(document.activeElement).toBe(aboutItem);
  fireEvent.keyDown(document.activeElement, { key: 'Enter' });
  await screen.findByText('Location: /pages/edit/2');
  expect(getCalls().some((call) => call.method === 'POST')).toBe(false);
});
