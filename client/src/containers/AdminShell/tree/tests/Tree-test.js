/* global jest, test, expect, window, beforeEach, afterEach, document */

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axe from 'axe-core';
import HeadlessTree from '../HeadlessTree';
import AriaTree from '../AriaTree';
import { mockFetch, fetchedUrls, hasUrlFor } from './fixtures';

const views = [
  ['HeadlessTree', HeadlessTree, 'treeitem', 'tree'],
  ['AriaTree', AriaTree, 'row', 'treegrid'],
];

const rectangle = {
  x: 0, y: 0, top: 0, left: 0, bottom: 20000, right: 800, width: 800, height: 20000,
};

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
  jest.spyOn(window.HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20000);
  jest.spyOn(window.HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800);
  jest.spyOn(window.HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(20000);
  jest.spyOn(window.HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  jest.spyOn(window.HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rectangle);
  // react-aria reads two browser APIs that jsdom lacks, and sizes its Virtualizer by window.innerHeight; every view gets them
  window.IntersectionObserver = class {
    observe() {}

    unobserve() {}

    disconnect() {}
  };
  window.innerHeight = 20000;
  window.CSS = { escape: (value) => String(value), supports: () => false };
  mockFetch();
});

afterEach(() => {
  jest.restoreAllMocks();
});

const renderTree = (Component, props = {}) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <Component listUrl="/admin/api/cms/pages" label="Pages" {...props} />
  </QueryClientProvider>
);

const focusFirstItem = async (itemRole) => {
  const alpha = await screen.findByRole(itemRole, { name: 'Alpha' });
  act(() => alpha.focus());
  expect(document.activeElement).toBe(alpha);
};

const pressKey = (key) => fireEvent.keyDown(document.activeElement, { key });

const expectFocus = (itemRole, name) => waitFor(
  () => expect(document.activeElement).toBe(screen.getByRole(itemRole, { name }))
);

views.forEach(([name, Component, itemRole, treeRole]) => {
  test(`${name} renders the labelled container and root items at level 1`, async () => {
    renderTree(Component);
    await screen.findByRole(itemRole, { name: 'Alpha' });
    expect(screen.getByRole(treeRole, { name: 'Pages' })).toBeTruthy();
    const items = screen.getAllByRole(itemRole);
    expect(items).toHaveLength(3);
    expect(items.map((item) => item.textContent.trim())).toEqual(['Alpha', 'Beta', 'Gamma']);
    ['Alpha', 'Beta', 'Gamma'].forEach((title, index) => {
      const item = screen.getByRole(itemRole, { name: title });
      expect(item).toBe(items[index]);
      expect(item.getAttribute('aria-level')).toBe('1');
      expect(item.getAttribute('aria-setsize')).toBe('3');
      expect(item.getAttribute('aria-posinset')).toBe(String(index + 1));
    });
    expect(screen.getByRole(itemRole, { name: 'Alpha' }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole(itemRole, { name: 'Gamma' }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole(itemRole, { name: 'Beta' }).hasAttribute('aria-expanded')).toBe(false);
    expect(hasUrlFor('/admin/api/cms/pages', 0)).toBe(true);
    expect(fetchedUrls().some(({ searchParams }) => searchParams.get('filter[ParentID]') === '0')).toBe(true);
    expect(fetchedUrls().some(({ pathname }) => pathname.endsWith('/children'))).toBe(false);
  });

  test(`${name} fetches and shows the branch when an item with children is clicked`, async () => {
    renderTree(Component);
    fireEvent.click(await screen.findByRole(itemRole, { name: 'Alpha' }));
    await screen.findByRole(itemRole, { name: 'Alpha one' });
    const one = screen.getByRole(itemRole, { name: 'Alpha one' });
    const two = screen.getByRole(itemRole, { name: 'Alpha two' });
    [[one, '1'], [two, '2']].forEach(([item, position]) => {
      expect(item.getAttribute('aria-level')).toBe('2');
      expect(item.getAttribute('aria-setsize')).toBe('2');
      expect(item.getAttribute('aria-posinset')).toBe(position);
    });
    expect(screen.getByRole(itemRole, { name: 'Alpha' }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole(itemRole).map((item) => item.textContent.trim()))
      .toEqual(['Alpha', 'Alpha one', 'Alpha two', 'Beta', 'Gamma']);
    const childCalls = fetchedUrls().filter(({ pathname }) => pathname === '/admin/api/cms/pages/1/children');
    expect(childCalls).toHaveLength(1);
    expect(hasUrlFor('/admin/api/cms/pages/1/children', 0)).toBe(true);
  });

  test(`${name} shows 100 items and a Load more button that fetches offset 100`, async () => {
    renderTree(Component);
    fireEvent.click(await screen.findByRole(itemRole, { name: 'Gamma' }));
    await screen.findByRole(itemRole, { name: 'Gamma child 1' });
    const gammaChildren = /^Gamma child \d+$/;
    expect(screen.getAllByRole(itemRole, { name: gammaChildren })).toHaveLength(100);
    const first = screen.getByRole(itemRole, { name: 'Gamma child 1' });
    expect(first.getAttribute('aria-level')).toBe('2');
    expect(first.getAttribute('aria-setsize')).toBe('250');
    expect(first.getAttribute('aria-posinset')).toBe('1');
    const last = screen.getByRole(itemRole, { name: 'Gamma child 100' });
    expect(last.getAttribute('aria-posinset')).toBe('100');
    expect(last.getAttribute('aria-setsize')).toBe('250');
    expect(screen.queryByRole(itemRole, { name: 'Gamma child 101' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Load more' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await screen.findByRole(itemRole, { name: 'Gamma child 101' });
    expect(hasUrlFor('/admin/api/cms/pages/3/children', 100)).toBe(true);
    expect(screen.getAllByRole(itemRole, { name: gammaChildren })).toHaveLength(200);
    const next = screen.getByRole(itemRole, { name: 'Gamma child 101' });
    expect(next.getAttribute('aria-posinset')).toBe('101');
    expect(next.getAttribute('aria-setsize')).toBe('250');
    expect(screen.getAllByRole('button', { name: 'Load more' })).toHaveLength(1);
  });

  test(`${name} moves focus with ArrowDown, ArrowUp, Home and End`, async () => {
    renderTree(Component);
    await focusFirstItem(itemRole);
    pressKey('ArrowDown');
    await expectFocus(itemRole, 'Beta');
    pressKey('ArrowDown');
    await expectFocus(itemRole, 'Gamma');
    pressKey('ArrowUp');
    await expectFocus(itemRole, 'Beta');
    pressKey('Home');
    await expectFocus(itemRole, 'Alpha');
    pressKey('End');
    await expectFocus(itemRole, 'Gamma');
  });

  test(`${name} expands then enters with ArrowRight and goes to the parent then collapses with ArrowLeft`, async () => {
    renderTree(Component);
    await focusFirstItem(itemRole);
    pressKey('ArrowRight');
    await screen.findByRole(itemRole, { name: 'Alpha one' });
    const alpha = screen.getByRole(itemRole, { name: 'Alpha' });
    expect(alpha.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(alpha);
    expect(fetchedUrls().filter(({ pathname }) => pathname === '/admin/api/cms/pages/1/children')).toHaveLength(1);
    expect(hasUrlFor('/admin/api/cms/pages/1/children', 0)).toBe(true);
    pressKey('ArrowRight');
    await expectFocus(itemRole, 'Alpha one');
    pressKey('ArrowLeft');
    await expectFocus(itemRole, 'Alpha');
    expect(screen.getByRole(itemRole, { name: 'Alpha' }).getAttribute('aria-expanded')).toBe('true');
    pressKey('ArrowLeft');
    await waitFor(() => expect(screen.getByRole(itemRole, { name: 'Alpha' }).getAttribute('aria-expanded')).toBe('false'));
    expect(screen.queryByRole(itemRole, { name: 'Alpha one' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole(itemRole, { name: 'Alpha' }));
  });

  test(`${name} keeps focus on a root item when ArrowLeft has no parent to move to`, async () => {
    renderTree(Component);
    await focusFirstItem(itemRole);
    pressKey('ArrowDown');
    await expectFocus(itemRole, 'Beta');
    pressKey('ArrowLeft');
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(document.activeElement).toBe(screen.getByRole(itemRole, { name: 'Beta' }));
  });

  test(`${name} calls onAction with the API item on Enter`, async () => {
    const onAction = jest.fn();
    renderTree(Component, { onAction });
    await focusFirstItem(itemRole);
    pressKey('ArrowDown');
    await expectFocus(itemRole, 'Beta');
    pressKey('Enter');
    await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
    expect(onAction.mock.calls[0][0]).toEqual(expect.objectContaining({ ID: 2, Title: 'Beta' }));
  });

  test(`${name} reveals the active item with at when ancestors are given`, async () => {
    renderTree(Component, { activeId: 2205, ancestors: [1, 12] });
    await screen.findByRole(itemRole, { name: 'Deep child 205' });
    const urls = fetchedUrls();
    expect(urls.some(({ pathname }) => pathname === '/admin/api/cms/pages/1/children')).toBe(true);
    expect(urls.some(({ pathname, searchParams }) => (
      pathname === '/admin/api/cms/pages/12/children'
      && searchParams.get('limit') === '100'
      && searchParams.get('at') === '2205'
      && !searchParams.has('offset')
    ))).toBe(true);
    expect(screen.getByRole(itemRole, { name: 'Alpha' }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole(itemRole, { name: 'Alpha two' }).getAttribute('aria-expanded')).toBe('true');
    const active = screen.getByRole(itemRole, { name: 'Deep child 205' });
    expect(active.getAttribute('aria-level')).toBe('3');
    expect(active.getAttribute('aria-posinset')).toBe('205');
    expect(active.getAttribute('aria-setsize')).toBe('250');
    expect(screen.getByRole(itemRole, { name: 'Deep child 201' })).toBeTruthy();
    expect(screen.getByRole(itemRole, { name: 'Deep child 250' })).toBeTruthy();
    expect(screen.queryByRole(itemRole, { name: 'Deep child 1' })).toBeNull();
    expect(screen.queryByRole(itemRole, { name: 'Deep child 200' })).toBeNull();
  });

  test(`${name} offers no drag and drop without onMove`, async () => {
    const { container } = renderTree(Component);
    fireEvent.click(await screen.findByRole(itemRole, { name: 'Alpha' }));
    await screen.findByRole(itemRole, { name: 'Alpha one' });
    expect(container.querySelectorAll('[draggable="true"]')).toHaveLength(0);
  });

  test(`${name} has no axe violations with an expanded branch and a load-more row`, async () => {
    const { container } = renderTree(Component);
    fireEvent.click(await screen.findByRole(itemRole, { name: 'Alpha' }));
    await screen.findByRole(itemRole, { name: 'Alpha one' });
    fireEvent.click(screen.getByRole(itemRole, { name: 'Gamma' }));
    await screen.findByRole(itemRole, { name: 'Gamma child 1' });
    await screen.findByRole('button', { name: 'Load more' });
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
});

test('HeadlessTree makes items draggable when onMove is given', async () => {
  const onMove = jest.fn();
  renderTree(HeadlessTree, { onMove });
  await screen.findByRole('treeitem', { name: 'Alpha' });
  ['Alpha', 'Beta', 'Gamma'].forEach((title) => {
    const item = screen.getByRole('treeitem', { name: title });
    expect(item.getAttribute('draggable') === 'true' || item.querySelector('[draggable="true"]') !== null).toBe(true);
  });
  expect(onMove).not.toHaveBeenCalled();
  expect(screen.getAllByRole('treeitem')).toHaveLength(3);
});
