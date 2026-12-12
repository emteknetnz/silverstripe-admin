/* global jest, test, expect, window, beforeEach, afterEach, document */

import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TreePicker from '../TreePicker';

const rectangle = {
  x: 0, y: 0, top: 0, left: 0, bottom: 20000, right: 800, width: 800, height: 20000,
};

const items = ['Home', 'About', 'Contact'].map((Title, index) => ({
  ID: index + 1,
  Title,
  ParentID: 0,
  meta: { className: 'Page', status: 'published', hasChildren: false },
}));

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
  jest.spyOn(window.HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20000);
  jest.spyOn(window.HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800);
  jest.spyOn(window.HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(20000);
  jest.spyOn(window.HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  jest.spyOn(window.HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rectangle);
  global.fetch = jest.fn((url) => {
    const { pathname } = new URL(decodeURIComponent(url), 'http://localhost');
    const body = pathname === '/admin/api/cms/pages'
      ? { items, total: 3, limit: 100, offset: 0, can: {} }
      : { status: 'error', errors: [{ type: 'error', code: 'not_found', value: 'Not found' }] };
    return Promise.resolve({ ok: pathname === '/admin/api/cms/pages', status: 200, json: () => Promise.resolve(body) });
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

const renderPicker = (props, initialValue) => {
  const onChange = jest.fn();
  const Wrapper = () => {
    const [value, setValue] = useState(initialValue);
    return (
      <TreePicker
        {...props}
        value={value}
        onChange={(event, payload) => {
          onChange(event, payload);
          setValue(payload.value);
        }}
      />
    );
  };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Wrapper />
    </QueryClientProvider>
  );
  return onChange;
};

const singleProps = {
  id: 'Form_CopyContentFromID',
  name: 'CopyContentFromID',
  title: 'Copy content from',
  data: { picker: { kind: 'tree', list: '/admin/api/cms/pages' } },
};

const multipleProps = {
  id: 'Form_RelatedPages',
  name: 'RelatedPages',
  title: 'Related pages',
  data: { picker: { kind: 'tree', list: '/admin/api/cms/pages', multiple: true } },
};

test('single tree picker shows the selection and choosing an item sends one ID and closes', async () => {
  const onChange = renderPicker(singleProps, 2);
  fireEvent.click(screen.getByRole('button', { name: 'Choose' }));
  const contact = await screen.findByRole('treeitem', { name: 'Contact' });
  expect(screen.getByRole('treeitem', { name: 'About' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('treeitem', { name: 'Home' }).getAttribute('aria-selected')).toBe('false');
  fireEvent.click(contact);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(null, { id: 'Form_CopyContentFromID', value: 3 });
  expect(screen.queryByRole('tree')).toBeNull();
});

test('single tree picker keeps Top level, which sends 0 and closes', () => {
  const onChange = renderPicker(singleProps, 2);
  fireEvent.click(screen.getByRole('button', { name: 'Choose' }));
  fireEvent.click(screen.getByRole('button', { name: 'Top level' }));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(null, { id: 'Form_CopyContentFromID', value: 0 });
  expect(screen.queryByRole('tree')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Top level' })).toBeNull();
});

test('multi tree picker sends the whole list on each choice, stays open, and Done closes', async () => {
  const onChange = renderPicker(multipleProps, []);
  fireEvent.click(screen.getByRole('button', { name: 'Choose' }));
  const about = await screen.findByRole('treeitem', { name: 'About' });
  expect(screen.getByRole('tree').getAttribute('aria-multiselectable')).toBe('true');
  expect(screen.queryByRole('button', { name: 'Top level' })).toBeNull();
  fireEvent.click(about);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenLastCalledWith(null, { id: 'Form_RelatedPages', value: [2] });
  expect(screen.getByRole('tree')).toBeTruthy();
  const contact = screen.getByRole('treeitem', { name: 'Contact' });
  act(() => contact.focus());
  fireEvent.keyDown(document.activeElement, { key: 'Enter' });
  await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
  expect(onChange).toHaveBeenLastCalledWith(null, { id: 'Form_RelatedPages', value: [2, 3] });
  expect(screen.getByRole('tree')).toBeTruthy();
  await waitFor(() => expect(screen.getByRole('treeitem', { name: 'Contact' }).getAttribute('aria-selected')).toBe('true'));
  expect(screen.getByRole('treeitem', { name: 'About' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('treeitem', { name: 'Home' }).getAttribute('aria-selected')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('tree')).toBeNull();
  expect(onChange).toHaveBeenCalledTimes(2);
});
