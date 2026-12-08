/* global jest, test, expect, window, global, beforeEach */

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RelationRows from '../RelationRows';

const LIST = '/admin/api/cms/pages/7/fields';
const TYPES = `${LIST}/types`;
const STEP = 'SilverStripe\\UserForms\\Model\\EditableFormStep';
const TEXT = 'SilverStripe\\UserForms\\Model\\EditableFormField\\EditableTextField';
const EMAIL = 'SilverStripe\\UserForms\\Model\\EditableFormField\\EditableEmailField';
const CHECK = 'SilverStripe\\UserForms\\Model\\EditableFormField\\EditableCheckbox';

const row = (ID, Title, className) => ({
  ID,
  Title,
  meta: { className, status: 'draft', can: { edit: true, delete: true } },
  links: { self: `${LIST}/${ID}` },
});

const fourRows = () => [
  row(11, 'Page one', STEP),
  row(12, 'Your name', TEXT),
  row(13, 'Your email', EMAIL),
  row(14, 'Subscribe', CHECK),
];

const types = {
  items: [
    { className: TEXT, title: 'Text Field' },
    { className: EMAIL, title: 'Email Field' },
    { className: CHECK, title: 'Checkbox Field' },
    { className: STEP, title: 'Page Break' },
  ],
  total: 4,
};

// patchAnswer is the fetch answer for PATCH LIST
const mockApi = (items, patchAnswer = { body: { items: [] } }) => {
  global.fetch = jest.fn((url, options) => {
    const decoded = decodeURIComponent(url);
    const method = (options && options.method) || 'GET';
    let answer = { ok: false, status: 404, body: { status: 'error', errors: [] } };
    if (method === 'GET' && decoded === LIST) {
      answer = { body: { items, total: items.length } };
    } else if (method === 'GET' && decoded === TYPES) {
      answer = { body: types };
    } else if (method === 'PATCH' && decoded === LIST) {
      answer = patchAnswer;
    } else if (method === 'DELETE' && decoded.startsWith(`${LIST}/`)) {
      answer = { status: 204, body: null };
    }
    const { ok = true, status = 200, body } = answer;
    return Promise.resolve({ ok, status, json: () => Promise.resolve(body) });
  });
};

const callsOf = (method) => global.fetch.mock.calls.filter(
  ([, options]) => ((options && options.method) || 'GET') === method
);

const getsOf = (url) => callsOf('GET').filter(([calledUrl]) => decodeURIComponent(calledUrl) === url);

const renderRows = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <RelationRows listUrl={LIST} />
  </QueryClientProvider>
);

const getRow = (number) => screen.getByRole('group', { name: `Row ${number}` });

const titleOf = (number) => within(getRow(number)).getByRole('textbox', { name: 'Title' });

const clickIn = (number, name) => fireEvent.click(within(getRow(number)).getByRole('button', { name }));

const clickSave = () => fireEvent.click(screen.getByRole('button', { name: 'Save rows' }));

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
});

test('RelationRows renders rows in list order, each with its class title from the types list', async () => {
  mockApi(fourRows());
  renderRows();
  await screen.findByRole('group', { name: 'Row 1' });
  const values = screen.getAllByRole('textbox', { name: 'Title' }).map((input) => input.value);
  expect(values).toEqual(['Page one', 'Your name', 'Your email', 'Subscribe']);
  expect(within(getRow(1)).getByText('Page Break')).toBeTruthy();
  expect(within(getRow(2)).getByText('Text Field')).toBeTruthy();
  expect(within(getRow(3)).getByText('Email Field')).toBeTruthy();
  expect(within(getRow(4)).getByText('Checkbox Field')).toBeTruthy();
  expect(screen.queryByRole('group', { name: 'Row 5' })).toBeNull();
  expect(getsOf(LIST)).toHaveLength(1);
  expect(getsOf(TYPES)).toHaveLength(1);
  expect(callsOf('PATCH')).toHaveLength(0);
  expect(callsOf('DELETE')).toHaveLength(0);
});

test('RelationRows shows the short class name of a row whose class is not in the types list', async () => {
  mockApi([row(11, 'Page one', STEP), row(15, 'Secret', 'App\\Model\\SecretField')]);
  renderRows();
  await screen.findByRole('group', { name: 'Row 2' });
  expect(within(getRow(2)).getByText('SecretField')).toBeTruthy();
  expect(within(getRow(1)).getByText('Page Break')).toBeTruthy();
});

test('RelationRows sends one PATCH with every row\'s final Sort after a move and a title edit', async () => {
  mockApi(fourRows());
  renderRows();
  await screen.findByRole('group', { name: 'Row 1' });
  clickIn(3, 'Move up');
  fireEvent.change(titleOf(3), { target: { value: 'Full name' } });
  clickSave();
  await waitFor(() => expect(getsOf(LIST).length).toBeGreaterThanOrEqual(2));
  const patches = callsOf('PATCH');
  expect(patches).toHaveLength(1);
  const [url, options] = patches[0];
  expect(decodeURIComponent(url)).toBe(LIST);
  expect(options.headers['X-SecurityID']).toBe('abc123');
  expect(JSON.parse(options.body)).toEqual({
    items: [
      { ID: 11, Sort: 1 },
      { ID: 13, Sort: 2 },
      { ID: 12, Title: 'Full name', Sort: 3 },
      { ID: 14, Sort: 4 },
    ],
  });
  expect(callsOf('DELETE')).toHaveLength(0);
});

test('RelationRows sends ClassName and no ID for a row added from the types', async () => {
  mockApi(fourRows());
  renderRows();
  await screen.findByRole('group', { name: 'Row 1' });
  const callsBeforeAdd = global.fetch.mock.calls.length;
  fireEvent.change(screen.getByRole('combobox', { name: 'Row type' }), { target: { value: TEXT } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(global.fetch.mock.calls.length).toBe(callsBeforeAdd);
  expect(within(getRow(5)).getByText('Text Field')).toBeTruthy();
  expect(titleOf(5).value).toBe('');
  fireEvent.change(titleOf(5), { target: { value: 'Phone' } });
  clickSave();
  await waitFor(() => expect(callsOf('PATCH')).toHaveLength(1));
  expect(JSON.parse(callsOf('PATCH')[0][1].body)).toEqual({
    items: [
      { ID: 11, Sort: 1 },
      { ID: 12, Sort: 2 },
      { ID: 13, Sort: 3 },
      { ID: 14, Sort: 4 },
      { ClassName: TEXT, Title: 'Phone', Sort: 5 },
    ],
  });
});

test('RelationRows sends a removed row as its own DELETE and leaves it out of the batch', async () => {
  mockApi(fourRows());
  renderRows();
  await screen.findByRole('group', { name: 'Row 1' });
  clickIn(4, 'Remove');
  expect(screen.queryByRole('group', { name: 'Row 4' })).toBeNull();
  clickSave();
  await waitFor(() => {
    expect(callsOf('PATCH')).toHaveLength(1);
    expect(callsOf('DELETE')).toHaveLength(1);
  });
  const [deleteUrl, deleteOptions] = callsOf('DELETE')[0];
  expect(decodeURIComponent(deleteUrl)).toBe(`${LIST}/14`);
  expect(deleteOptions.headers['X-SecurityID']).toBe('abc123');
  expect(JSON.parse(callsOf('PATCH')[0][1].body)).toEqual({
    items: [{ ID: 11, Sort: 1 }, { ID: 12, Sort: 2 }, { ID: 13, Sort: 3 }],
  });
});

test('RelationRows sends no PATCH when the last row is removed', async () => {
  mockApi([row(11, 'Page one', STEP)]);
  renderRows();
  await screen.findByRole('group', { name: 'Row 1' });
  clickIn(1, 'Remove');
  clickSave();
  await waitFor(() => expect(callsOf('DELETE')).toHaveLength(1));
  expect(decodeURIComponent(callsOf('DELETE')[0][0])).toBe(`${LIST}/11`);
  expect(callsOf('PATCH')).toHaveLength(0);
});

test('RelationRows shows an error with index 1 on row 2 and keeps the edits', async () => {
  mockApi(fourRows(), {
    ok: false,
    status: 422,
    body: {
      status: 'error',
      errors: [{
        index: 1, id: 12, type: 'error', code: 'validation_failed', value: 'Title is too long', field: 'Title',
      }],
    },
  });
  renderRows();
  await screen.findByRole('group', { name: 'Row 1' });
  fireEvent.change(titleOf(2), { target: { value: 'Your full name please' } });
  clickSave();
  const alert = await within(getRow(2)).findByRole('alert');
  expect(alert.textContent).toContain('Title is too long');
  [1, 3, 4].forEach((number) => {
    expect(within(getRow(number)).queryByRole('alert')).toBeNull();
  });
  expect(titleOf(2).value).toBe('Your full name please');
  expect(callsOf('DELETE')).toHaveLength(0);
});

test('RelationRows shows an error with no index outside every row', async () => {
  mockApi(fourRows(), {
    ok: false,
    status: 403,
    body: { status: 'error', errors: [{ type: 'error', code: 'forbidden', value: 'You cannot edit this page.' }] },
  });
  renderRows();
  await screen.findByRole('group', { name: 'Row 1' });
  fireEvent.change(titleOf(1), { target: { value: 'Step one' } });
  clickSave();
  const alert = await screen.findByRole('alert');
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect(alert.textContent).toContain('You cannot edit this page.');
  [1, 2, 3, 4].forEach((number) => {
    expect(getRow(number).contains(alert)).toBe(false);
  });
  expect(titleOf(1).value).toBe('Step one');
});
