/* global jest, test, expect, window, global, beforeEach */

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import TextField from 'components/TextField/TextField';
import RhfAdapter from '../../RhfAdapter';
import SchemaForm from '../../SchemaForm';
import RelationGrid from '../RelationGrid';

const className = 'SilverStripe\\UserForms\\Model\\Recipient\\EmailRecipient';

const relation = {
  name: 'EmailRecipients',
  title: 'Recipients',
  kind: 'has_many',
  list: '/admin/api/cms/pages/12/email-recipients',
  resource: 'userforms/email-recipients',
  columns: [
    { name: 'EmailAddress', title: 'Email', sortable: true },
    { name: 'EmailSubject', title: 'Subject', sortable: true },
    { name: 'EmailFrom', title: 'From', sortable: false },
  ],
  sort: null,
  canCreate: false,
  canLink: false,
  remove: 'delete',
  readOnly: false,
  bulk: ['remove'],
};

const can = { view: true, create: false };

const defaultList = {
  items: [
    { ID: 1, EmailAddress: 'alpha@example.com', EmailSubject: 'First', EmailFrom: 'site@example.com', meta: { className } },
    { ID: 2, EmailAddress: 'beta@example.com', EmailSubject: 'Second', EmailFrom: 'site@example.com', meta: { className } },
    { ID: 3, EmailAddress: 'gamma@example.com', EmailSubject: 'Third', EmailFrom: null, meta: { className } },
  ],
  total: 3,
  limit: 20,
  offset: 0,
  can,
};

const mockFetch = (handler) => {
  global.fetch = jest.fn((url, options) => {
    const answer = handler(url, options);
    const { ok = true, status = 200, body } = answer;
    return Promise.resolve({ ok, status, json: () => Promise.resolve(body) });
  });
};

const mockDefaultList = () => mockFetch(() => ({ body: defaultList }));

const paramsOf = (url) => new URL(url, 'http://localhost');

const callsWith = (name, value) => global.fetch.mock.calls
  .map(([url]) => paramsOf(url))
  .filter((parsed) => parsed.searchParams.get(name) === value);

const providers = (children) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      {children}
    </MemoryRouter>
  </QueryClientProvider>
);

const renderGrid = () => render(providers(<RelationGrid name="EmailRecipients" data={{ relation }} />));

const headerOf = (name) => screen.getByRole('button', { name }).closest('th');

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
});

test('RelationGrid renders the caption, the headers and one row per item', async () => {
  mockDefaultList();
  renderGrid();
  await screen.findByText('alpha@example.com');
  const table = screen.getByRole('table', { name: 'Recipients' });
  expect(table.caption.textContent).toBe('Recipients');
  const headers = screen.getAllByRole('columnheader');
  headers.forEach((header) => {
    expect(header.getAttribute('scope')).toBe('col');
  });
  const titles = headers.map((header) => header.textContent);
  const columnIndexes = ['Email', 'Subject', 'From'].map((title) => titles.indexOf(title));
  expect(columnIndexes[1]).toBe(columnIndexes[0] + 1);
  expect(columnIndexes[2]).toBe(columnIndexes[1] + 1);
  expect(columnIndexes[0]).toBeGreaterThanOrEqual(0);
  expect(titles[titles.length - 1]).toBe('');
  expect(columnIndexes[2]).toBe(titles.length - 2);
  const rows = screen.getAllByRole('row');
  expect(rows).toHaveLength(4);
  const cellTexts = (row) => {
    const cells = within(row).getAllByRole('cell');
    expect(cells).toHaveLength(titles.length);
    return columnIndexes.map((index) => cells[index].textContent);
  };
  expect(cellTexts(rows[1])).toEqual(['alpha@example.com', 'First', 'site@example.com']);
  expect(cellTexts(rows[3])).toEqual(['gamma@example.com', 'Third', '']);
  expect(global.fetch).toHaveBeenCalledTimes(1);
  const [url, options] = global.fetch.mock.calls[0];
  const parsed = paramsOf(url);
  expect(parsed.pathname).toBe('/admin/api/cms/pages/12/email-recipients');
  expect(parsed.searchParams.get('limit')).toBe('20');
  expect(parsed.searchParams.get('offset')).toBe('0');
  expect(parsed.searchParams.get('sort')).toBeNull();
  expect(parsed.searchParams.get('q')).toBeNull();
  expect(options.method).toBe('GET');
});

test('RelationGrid sortable header is a button with aria-sort and clicks cycle ascending then descending', async () => {
  mockDefaultList();
  renderGrid();
  await screen.findByText('alpha@example.com');
  expect(headerOf('Email').getAttribute('aria-sort')).toBe('none');
  expect(headerOf('Subject').getAttribute('aria-sort')).toBe('none');
  fireEvent.click(screen.getByRole('button', { name: 'Email' }));
  await waitFor(() => {
    const sorted = callsWith('sort', 'EmailAddress');
    expect(sorted).toHaveLength(1);
    expect(sorted[0].searchParams.get('offset')).toBe('0');
  });
  await waitFor(() => expect(headerOf('Email').getAttribute('aria-sort')).toBe('ascending'));
  expect(headerOf('Subject').getAttribute('aria-sort')).toBe('none');
  fireEvent.click(screen.getByRole('button', { name: 'Email' }));
  await waitFor(() => expect(callsWith('sort', '-EmailAddress')).toHaveLength(1));
  await waitFor(() => expect(headerOf('Email').getAttribute('aria-sort')).toBe('descending'));
});

test('RelationGrid sorting a second column resets the first to none', async () => {
  mockDefaultList();
  renderGrid();
  await screen.findByText('alpha@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Email' }));
  await waitFor(() => expect(headerOf('Email').getAttribute('aria-sort')).toBe('ascending'));
  fireEvent.click(screen.getByRole('button', { name: 'Subject' }));
  await waitFor(() => expect(callsWith('sort', 'EmailSubject')).toHaveLength(1));
  await waitFor(() => expect(headerOf('Subject').getAttribute('aria-sort')).toBe('ascending'));
  expect(headerOf('Email').getAttribute('aria-sort')).toBe('none');
});

test('RelationGrid non-sortable header is plain text', async () => {
  mockDefaultList();
  renderGrid();
  await screen.findByText('alpha@example.com');
  const from = screen.getByRole('columnheader', { name: 'From' });
  expect(screen.queryByRole('button', { name: 'From' })).toBeNull();
  expect(from.hasAttribute('aria-sort')).toBe(false);
  const headers = screen.getAllByRole('columnheader');
  const actions = headers[headers.length - 1];
  expect(actions.hasAttribute('aria-sort')).toBe(false);
  expect(within(actions).queryByRole('button')).toBeNull();
});

test('RelationGrid search submits q and goes back to the first page', async () => {
  mockDefaultList();
  renderGrid();
  await screen.findByText('alpha@example.com');
  const input = screen.getByRole('searchbox', { name: 'Search' });
  expect(input.getAttribute('type')).toBe('search');
  fireEvent.change(input, { target: { value: 'alph' } });
  expect(global.fetch.mock.calls.filter(([url]) => paramsOf(url).searchParams.has('q'))).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => {
    const searched = callsWith('q', 'alph');
    expect(searched).toHaveLength(1);
    expect(searched[0].searchParams.get('offset')).toBe('0');
    expect(searched[0].searchParams.get('limit')).toBe('20');
  });
});

test('RelationGrid Next requests offset 20 and is disabled on the last page', async () => {
  mockFetch((url) => {
    const offset = paramsOf(url).searchParams.get('offset');
    const start = offset === '20' ? 21 : 1;
    const count = offset === '20' ? 5 : 20;
    const items = Array.from({ length: count }, (unused, index) => ({
      ID: start + index,
      EmailAddress: `user${start + index}@example.com`,
      EmailSubject: 'Subject',
      EmailFrom: 'site@example.com',
      meta: { className },
    }));
    return { body: { items, total: 25, limit: 20, offset: Number(offset), can } };
  });
  renderGrid();
  await screen.findByText('user1@example.com');
  expect(screen.getByText('Showing 1 to 20 of 25')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Previous' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('user21@example.com');
  const paged = callsWith('offset', '20');
  expect(paged.length).toBeGreaterThan(0);
  expect(paged[0].searchParams.get('limit')).toBe('20');
  expect(screen.getByText('Showing 21 to 25 of 25')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Previous' }).disabled).toBe(false);
  expect(screen.getAllByRole('row')).toHaveLength(6);
});

test('RelationGrid empty list shows one No items row', async () => {
  mockFetch(() => ({ body: { items: [], total: 0, limit: 20, offset: 0, can } }));
  renderGrid();
  const message = await screen.findByText('No items');
  const cell = message.closest('td');
  expect(cell).not.toBeNull();
  expect(cell.colSpan).toBe(screen.getAllByRole('columnheader').length);
  expect(screen.getAllByRole('row')).toHaveLength(2);
  expect(screen.queryByText(/Showing/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Previous' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(true);
});

test('RelationGrid failed list request shows the error in an alert', async () => {
  mockFetch(() => ({
    ok: false,
    status: 403,
    body: { status: 'error', errors: [{ type: 'error', code: 'forbidden', value: 'You cannot view this list.' }] },
  }));
  renderGrid();
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('You cannot view this list.');
  expect(screen.queryByText('alpha@example.com')).toBeNull();
});

test('SchemaForm renders a RelationGrid field inside its tab and hands it data.relation', async () => {
  mockDefaultList();
  const schema = {
    fields: [{
      id: 'Root',
      name: 'Root',
      component: 'Tabs',
      children: [
        {
          id: 'Root_Main',
          name: 'Main',
          title: 'Main',
          component: 'Tab',
          children: [
            { id: 'Form_Title', name: 'Title', title: 'Title', schemaType: 'String', component: 'TextField' },
          ],
        },
        {
          id: 'Root_EmailRecipients',
          name: 'EmailRecipients',
          title: 'Recipients',
          component: 'Tab',
          children: [
            {
              id: 'Form_EmailRecipients',
              name: 'EmailRecipients',
              title: 'Recipients',
              schemaType: 'Structural',
              component: 'RelationGrid',
              data: { relation },
            },
          ],
        },
      ],
    }],
    actions: [],
  };
  render(providers(
    <RhfAdapter defaultValues={{ Title: '' }} onSubmit={jest.fn()}>
      <SchemaForm
        schema={schema}
        state={{ fields: [] }}
        getFieldComponent={(name) => (name === 'RelationGrid' ? RelationGrid : TextField)}
      />
    </RhfAdapter>
  ));
  expect(screen.queryByRole('table')).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('tab', { name: 'Recipients' }));
  await screen.findByRole('table', { name: 'Recipients' });
  await screen.findByText('beta@example.com');
  expect(screen.getAllByRole('row')).toHaveLength(4);
});
