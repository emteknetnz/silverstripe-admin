/* global jest, test, expect, window, global, beforeEach, afterEach */

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import RelationGrid from '../RelationGrid';
import { loadModule } from '../../moduleLoader';

jest.mock('lib/Injector', () => ({
  __esModule: true,
  default: { component: { get: () => jest.requireActual('components/TextField/TextField').default } },
}));

const className = 'SilverStripe\\UserForms\\Model\\Recipient\\EmailRecipient';
const listPath = '/admin/api/cms/pages/12/email-recipients';
const resourcePath = '/admin/api/userforms/email-recipients';

const baseRelation = {
  name: 'EmailRecipients',
  title: 'Recipients',
  kind: 'has_many',
  list: listPath,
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

const makeItem = (ID, EmailAddress, EmailSubject) => ({
  ID, EmailAddress, EmailSubject, EmailFrom: 'site@example.com', meta: { className },
});

const alphaItem = makeItem(1, 'alpha@example.com', 'First');
const betaItem = makeItem(2, 'beta@example.com', 'Second');
const gammaItem = makeItem(3, 'gamma@example.com', 'Third');

const makeList = (items) => ({ items, total: items.length, limit: 20, offset: 0, can });

const defaultList = makeList([alphaItem, betaItem, gammaItem]);

const noContent = { ok: true, status: 204 };

const makeSchemaField = (name, title) => ({
  name,
  id: `Form_${name}`,
  type: 'Text',
  schemaType: 'String',
  component: 'TextField',
  title,
  extraClass: 'text',
  attributes: {},
  data: {},
});

const makeStateField = (name, value) => ({ id: `Form_${name}`, name, value, message: null, data: {} });

const emptyMeta = { extensions: [], slots: { 'form-top': [], 'form-bottom': [], actions: [] } };

const makeChildSchema = (address, subject, meta) => ({
  body: {
    schema: {
      id: 'ApiForm_child',
      name: 'ApiForm_child',
      fields: [makeSchemaField('EmailAddress', 'Email address'), makeSchemaField('EmailSubject', 'Email subject')],
      actions: [],
    },
    state: {
      id: 'ApiForm_child',
      fields: [makeStateField('EmailAddress', address), makeStateField('EmailSubject', subject)],
      messages: [],
    },
    etag: '"e1"',
    ...(meta ? { meta } : {}),
  },
});

const makeChildRecord = (ID, EmailAddress, EmailSubject) => ({
  ID,
  EmailAddress,
  EmailSubject,
  meta: { className, extensions: [], slots: {}, can: { edit: true }, etag: '"e1"' },
  links: {},
});

const editRoutes = (parsed, method) => {
  if (method === 'GET' && parsed.pathname === `${resourcePath}/1/schema`) {
    return makeChildSchema('alpha@example.com', 'First');
  }
  if (method === 'GET' && parsed.pathname === `${resourcePath}/1`) {
    return { body: makeChildRecord(1, 'alpha@example.com', 'First') };
  }
  return undefined;
};

const dataOf = (parsed, method, options) => ({ parsed, method, options });

// The extra router answers first; anything it leaves undefined falls through to the list, 204 and 404 defaults
const mockApi = (extra = () => undefined) => {
  global.fetch = jest.fn((url, options) => {
    const parsed = new URL(url, 'http://localhost');
    const { method } = options;
    let answer = extra(parsed, method, options);
    if (!answer && method === 'GET' && parsed.pathname === listPath) {
      answer = { body: defaultList };
    } else if (!answer && (method === 'DELETE' || method === 'PUT')) {
      answer = noContent;
    } else if (!answer) {
      answer = { ok: false, status: 404, body: { status: 'error', errors: [] } };
    }
    const { ok = true, status = 200, body } = answer;
    return Promise.resolve({ ok, status, json: () => Promise.resolve(body) });
  });
};

const apiCalls = () => global.fetch.mock.calls.map(([url, options]) => (
  dataOf(new URL(url, 'http://localhost'), options.method, options)
));

const callsOf = (method, pathname) => apiCalls().filter((call) => call.method === method && call.parsed.pathname === pathname);

const listGets = () => callsOf('GET', listPath);

const writeCalls = () => apiCalls().filter((call) => call.method !== 'GET');

const bodyOf = (call) => JSON.parse(call.options.body);

const providers = (children) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      {children}
    </MemoryRouter>
  </QueryClientProvider>
);

const renderGrid = (overrides = {}) => render(providers(
  <RelationGrid name="EmailRecipients" data={{ relation: { ...baseRelation, ...overrides } }} />
));

const rowOf = (text) => screen.getByText(text).closest('tr');

const buttonIn = (row, name) => within(row).getByRole('button', { name });

const expectRefetchAfter = async (before) => {
  await waitFor(() => expect(listGets().length).toBeGreaterThan(before));
};

const openEditDialog = async () => {
  await screen.findByText('alpha@example.com');
  fireEvent.click(buttonIn(rowOf('alpha@example.com'), 'Edit'));
  const dialog = await screen.findByRole('dialog', { name: 'Edit alpha@example.com' });
  const input = await within(dialog).findByRole('textbox', { name: 'Email address' });
  await waitFor(() => expect(input.value).toBe('alpha@example.com'));
  return dialog;
};

const typesAnswer = (items) => ({ body: { items, total: items.length } });

const emailType = { className, title: 'Email recipient' };

const newSchemaRoutes = (types, meta = emptyMeta) => (parsed, method) => {
  if (method === 'GET' && parsed.pathname === `${listPath}/types`) {
    return typesAnswer(types);
  }
  if (method === 'GET' && parsed.pathname === `${resourcePath}/new/schema`) {
    return makeChildSchema('', '', meta);
  }
  return undefined;
};

const checkRows = (...addresses) => addresses.forEach((address) => {
  fireEvent.click(screen.getByRole('checkbox', { name: address }));
});

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('RelationGrid Delete then Confirm delete sends DELETE to the row URL and refetches', async () => {
  const confirmSpy = jest.spyOn(window, 'confirm');
  mockApi();
  renderGrid();
  await screen.findByText('alpha@example.com');
  const row = rowOf('alpha@example.com');
  fireEvent.click(buttonIn(row, 'Delete'));
  expect(writeCalls()).toHaveLength(0);
  expect(buttonIn(row, 'Confirm delete')).toBeTruthy();
  expect(buttonIn(row, 'Cancel')).toBeTruthy();
  expect(within(row).queryByRole('button', { name: 'Delete' })).toBeNull();
  const before = listGets().length;
  fireEvent.click(buttonIn(row, 'Confirm delete'));
  await waitFor(() => expect(callsOf('DELETE', `${listPath}/1`)).toHaveLength(1));
  const deletes = writeCalls();
  expect(deletes).toHaveLength(1);
  expect(deletes[0].method).toBe('DELETE');
  expect(deletes[0].options.headers['X-SecurityID']).toBe('abc123');
  await expectRefetchAfter(before);
  expect(confirmSpy).toHaveBeenCalledTimes(0);
});

test('RelationGrid Cancel sends nothing and gives focus back to Delete', async () => {
  mockApi();
  renderGrid();
  await screen.findByText('alpha@example.com');
  const row = rowOf('alpha@example.com');
  fireEvent.click(buttonIn(row, 'Delete'));
  const cancel = buttonIn(row, 'Cancel');
  await waitFor(() => expect(document.activeElement).toBe(cancel));
  fireEvent.click(cancel);
  expect(writeCalls()).toHaveLength(0);
  expect(within(row).queryByRole('button', { name: 'Confirm delete' })).toBeNull();
  const remove = buttonIn(row, 'Delete');
  await waitFor(() => expect(document.activeElement).toBe(remove));
});

test('RelationGrid remove unlink labels the row and bulk buttons Unlink', async () => {
  mockApi();
  renderGrid({ remove: 'unlink', kind: 'many_many' });
  await screen.findByText('alpha@example.com');
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Delete selected' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Unlink selected' })).toBeTruthy();
  const row = rowOf('alpha@example.com');
  fireEvent.click(buttonIn(row, 'Unlink'));
  fireEvent.click(buttonIn(row, 'Confirm unlink'));
  await waitFor(() => expect(callsOf('DELETE', `${listPath}/1`)).toHaveLength(1));
});

test('RelationGrid Edit opens a labelled modal dialog on the child record and Escape returns focus', async () => {
  mockApi(editRoutes);
  renderGrid();
  const dialog = await openEditDialog();
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  const heading = document.getElementById(dialog.getAttribute('aria-labelledby'));
  expect(heading).not.toBeNull();
  expect(within(dialog).getByRole('heading', { name: 'Edit alpha@example.com' })).toBe(heading);
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  expect(callsOf('GET', `${resourcePath}/1/schema`).length).toBeGreaterThan(0);
  expect(callsOf('GET', `${resourcePath}/1`).length).toBeGreaterThan(0);
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  const edit = buttonIn(rowOf('alpha@example.com'), 'Edit');
  await waitFor(() => expect(document.activeElement).toBe(edit));
});

test('RelationGrid saving the Edit dialog PATCHes the child, closes the dialog and refetches', async () => {
  mockApi((parsed, method) => {
    if (method === 'PATCH' && parsed.pathname === `${resourcePath}/1`) {
      return { body: makeChildRecord(1, 'new@example.com', 'First') };
    }
    return editRoutes(parsed, method);
  });
  renderGrid();
  const dialog = await openEditDialog();
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Email address' }), { target: { value: 'new@example.com' } });
  const before = listGets().length;
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(callsOf('PATCH', `${resourcePath}/1`)).toHaveLength(1));
  expect(bodyOf(callsOf('PATCH', `${resourcePath}/1`)[0])).toEqual({ EmailAddress: 'new@example.com' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await expectRefetchAfter(before);
  const edit = buttonIn(rowOf('alpha@example.com'), 'Edit');
  await waitFor(() => expect(document.activeElement).toBe(edit));
});

test('RelationGrid Add with one creatable class POSTs ClassName and the changed fields to the list', async () => {
  const routes = newSchemaRoutes([emailType]);
  mockApi((parsed, method) => {
    if (method === 'POST' && parsed.pathname === listPath) {
      return { ok: true, status: 201, body: makeChildRecord(4, 'new@example.com', '') };
    }
    return routes(parsed, method);
  });
  renderGrid({ canCreate: true });
  await screen.findByText('alpha@example.com');
  await waitFor(() => expect(callsOf('GET', `${listPath}/types`)).toHaveLength(1));
  const add = screen.getByRole('button', { name: 'Add' });
  fireEvent.click(add);
  const dialog = await screen.findByRole('dialog', { name: 'Add Email recipient' });
  expect(screen.queryByRole('combobox', { name: 'Type' })).toBeNull();
  const input = await within(dialog).findByRole('textbox', { name: 'Email address' });
  expect(callsOf('GET', `${resourcePath}/new/schema`)).toHaveLength(1);
  expect(within(dialog).getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  expect(apiCalls().filter((call) => call.method === 'GET' && call.parsed.pathname.startsWith(resourcePath))).toHaveLength(1);
  fireEvent.change(input, { target: { value: 'new@example.com' } });
  const before = listGets().length;
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(callsOf('POST', listPath)).toHaveLength(1));
  expect(bodyOf(callsOf('POST', listPath)[0])).toEqual({ ClassName: className, EmailAddress: 'new@example.com' });
  expect(callsOf('POST', listPath)[0].options.headers).not.toHaveProperty('If-Match');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await expectRefetchAfter(before);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add' })));
  expect(callsOf('GET', `${listPath}/types`)).toHaveLength(1);
});

test('RelationGrid several creatable classes show a Type select and the new schema names the class', async () => {
  mockApi(newSchemaRoutes([
    { className: 'App\\RecipientA', title: 'Recipient A' },
    { className: 'App\\RecipientB', title: 'Recipient B' },
  ]));
  renderGrid({ canCreate: true });
  const select = await screen.findByRole('combobox', { name: 'Type' });
  expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual(['Recipient A', 'Recipient B']);
  expect(select.value).toBe('App\\RecipientA');
  fireEvent.change(select, { target: { value: 'App\\RecipientB' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  await screen.findByRole('dialog', { name: 'Add Recipient B' });
  await waitFor(() => expect(callsOf('GET', `${resourcePath}/new/schema`)).toHaveLength(1));
  expect(callsOf('GET', `${resourcePath}/new/schema`)[0].parsed.searchParams.get('context[class]')).toBe('App\\RecipientB');
});

test('RelationGrid Add dialog renders the child class form-top slot with a null record', async () => {
  await loadModule('/grid-add-top.js', () => Promise.resolve({
    default: ({ record }) => <p>{record === null ? 'New recipient slot' : 'Saved recipient slot'}</p>,
  }));
  mockApi(newSchemaRoutes([emailType], {
    extensions: [],
    slots: { 'form-top': ['/grid-add-top.js'], 'form-bottom': [], actions: [] },
  }));
  renderGrid({ canCreate: true });
  await screen.findByText('alpha@example.com');
  await waitFor(() => expect(callsOf('GET', `${listPath}/types`)).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add Email recipient' });
  expect(await within(dialog).findByText('New recipient slot')).toBeTruthy();
});

test('RelationGrid Link in the link-existing results sends PUT and refetches', async () => {
  mockApi((parsed, method) => {
    if (method === 'GET' && parsed.pathname === resourcePath) {
      return { body: { ...makeList([makeItem(7, 'delta@example.com', 'Fourth')]), limit: 20, offset: 0 } };
    }
    return undefined;
  });
  renderGrid({ canLink: true });
  await screen.findByText('alpha@example.com');
  const find = screen.getByRole('button', { name: 'Find' });
  fireEvent.click(find);
  expect(callsOf('GET', resourcePath)).toHaveLength(0);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Link existing' }), { target: { value: 'delt' } });
  fireEvent.click(find);
  const found = await screen.findByText('delta@example.com');
  const searches = callsOf('GET', resourcePath);
  expect(searches).toHaveLength(1);
  expect(searches[0].parsed.searchParams.get('q')).toBe('delt');
  const before = listGets().length;
  fireEvent.click(within(found.closest('li')).getByRole('button', { name: 'Link' }));
  await waitFor(() => expect(callsOf('PUT', `${listPath}/7`)).toHaveLength(1));
  expect(writeCalls()).toHaveLength(1);
  await expectRefetchAfter(before);
});

test('RelationGrid Move down on row 1 sends one PATCH with the swapped positions and keeps focus', async () => {
  mockApi((parsed, method) => {
    if (method === 'GET' && parsed.pathname === listPath) {
      const moved = writeCalls().some((call) => call.method === 'PATCH');
      return { body: moved ? makeList([betaItem, alphaItem, gammaItem]) : defaultList };
    }
    if (method === 'PATCH' && parsed.pathname === listPath) {
      return { body: { items: [] } };
    }
    return undefined;
  });
  renderGrid({ sort: 'Sort' });
  await screen.findByText('alpha@example.com');
  const before = listGets().length;
  fireEvent.click(buttonIn(screen.getAllByRole('row')[1], 'Move down'));
  await waitFor(() => expect(callsOf('PATCH', listPath)).toHaveLength(1));
  expect(writeCalls()).toHaveLength(1);
  expect(bodyOf(callsOf('PATCH', listPath)[0])).toEqual({ items: [{ ID: 1, Sort: 2 }, { ID: 2, Sort: 1 }] });
  await expectRefetchAfter(before);
  await waitFor(() => expect(screen.getAllByRole('row')[2].textContent).toContain('alpha@example.com'));
  const moveDown = buttonIn(rowOf('alpha@example.com'), 'Move down');
  await waitFor(() => expect(document.activeElement).toBe(moveDown));
});

test('RelationGrid move buttons are disabled at the page edges and hidden while sorted', async () => {
  mockApi();
  renderGrid({ sort: 'Sort' });
  await screen.findByText('alpha@example.com');
  expect(screen.getAllByRole('button', { name: 'Move up' })).toHaveLength(3);
  expect(screen.getAllByRole('button', { name: 'Move down' })).toHaveLength(3);
  const rows = screen.getAllByRole('row');
  expect(buttonIn(rows[1], 'Move up').disabled).toBe(true);
  expect(buttonIn(rows[1], 'Move down').disabled).toBe(false);
  expect(buttonIn(rows[2], 'Move up').disabled).toBe(false);
  expect(buttonIn(rows[2], 'Move down').disabled).toBe(false);
  expect(buttonIn(rows[3], 'Move up').disabled).toBe(false);
  expect(buttonIn(rows[3], 'Move down').disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Email' }));
  await waitFor(() => expect(listGets().some((call) => call.parsed.searchParams.get('sort') === 'EmailAddress')).toBe(true));
  await waitFor(() => expect(screen.queryAllByRole('button', { name: 'Move up' })).toHaveLength(0));
  expect(screen.queryAllByRole('button', { name: 'Move down' })).toHaveLength(0);
});

test('RelationGrid row checkboxes are named by the row and Select all on this page checks them all', async () => {
  mockApi();
  renderGrid();
  await screen.findByText('alpha@example.com');
  const rowBoxes = ['alpha@example.com', 'beta@example.com', 'gamma@example.com']
    .map((address) => screen.getByRole('checkbox', { name: address }));
  const selectAll = screen.getByRole('checkbox', { name: 'Select all on this page' });
  expect(screen.getAllByRole('columnheader').some((header) => header.contains(selectAll))).toBe(true);
  expect(screen.getByRole('button', { name: 'Delete selected' }).disabled).toBe(true);
  fireEvent.click(selectAll);
  rowBoxes.forEach((box) => expect(box.checked).toBe(true));
  expect(screen.getByRole('button', { name: 'Delete selected' }).disabled).toBe(false);
});

test('RelationGrid bulk Delete selected with two rows sends two DELETEs and refetches', async () => {
  mockApi();
  renderGrid();
  await screen.findByText('alpha@example.com');
  checkRows('alpha@example.com', 'beta@example.com');
  const before = listGets().length;
  fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  await waitFor(() => expect(writeCalls()).toHaveLength(2));
  expect(writeCalls().every((call) => call.method === 'DELETE')).toBe(true);
  expect(writeCalls().map((call) => call.parsed.pathname).sort()).toEqual([`${listPath}/1`, `${listPath}/2`]);
  await expectRefetchAfter(before);
  await waitFor(() => {
    screen.getAllByRole('checkbox').forEach((box) => expect(box.checked).toBe(false));
  });
  expect(screen.queryByRole('alert')).toBeNull();
});

test('RelationGrid bulk failures are listed per row under the toolbar', async () => {
  mockApi((parsed, method) => {
    if (method === 'DELETE' && parsed.pathname === `${listPath}/2`) {
      return {
        ok: false,
        status: 403,
        body: { status: 'error', errors: [{ type: 'error', code: 'forbidden', value: 'You cannot delete this recipient.' }] },
      };
    }
    return undefined;
  });
  renderGrid();
  await screen.findByText('alpha@example.com');
  checkRows('alpha@example.com', 'beta@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('beta@example.com: You cannot delete this recipient.');
  expect(alert.textContent).not.toContain('alpha@example.com');
  expect(callsOf('DELETE', `${listPath}/1`)).toHaveLength(1);
  expect(callsOf('DELETE', `${listPath}/2`)).toHaveLength(1);
});

test('RelationGrid shows no Add and no link search when canCreate and canLink are false', async () => {
  mockApi();
  renderGrid();
  await screen.findByText('alpha@example.com');
  expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
  expect(screen.queryByRole('searchbox', { name: 'Link existing' })).toBeNull();
  expect(apiCalls().filter((call) => call.parsed.pathname.endsWith('/types'))).toHaveLength(0);
  expect(screen.queryByRole('button', { name: 'Move up' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Move down' })).toBeNull();
});

test('RelationGrid readOnly hides every action', async () => {
  mockApi();
  renderGrid({ readOnly: true, canCreate: true, canLink: true, sort: 'Sort', remove: 'delete', bulk: ['remove'] });
  await screen.findByText('alpha@example.com');
  [
    'Edit', 'Delete', 'Unlink', 'Add', 'Move up', 'Move down', 'Delete selected', 'Unlink selected', 'Find',
  ].forEach((name) => {
    expect(screen.queryByRole('button', { name })).toBeNull();
  });
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.getAllByRole('searchbox')).toHaveLength(1);
  expect(screen.getByRole('searchbox', { name: 'Search' })).toBeTruthy();
  expect(screen.getAllByRole('columnheader')).toHaveLength(4);
  screen.getAllByRole('row').slice(1).forEach((row) => {
    const cells = within(row).getAllByRole('cell');
    expect(cells[cells.length - 1].textContent).toBe('');
  });
  expect(apiCalls().filter((call) => call.parsed.pathname.endsWith('/types'))).toHaveLength(0);
});

const forbiddenAnswer = {
  ok: false,
  status: 403,
  body: { status: 'error', errors: [{ type: 'error', code: 'forbidden', value: 'You cannot delete this recipient.' }] },
};

const getCaption = () => screen.getByRole('table', { name: 'Recipients' }).caption;

test('RelationGrid a confirmed single delete moves focus to the caption and announces the row', async () => {
  mockApi();
  renderGrid();
  await screen.findByText('alpha@example.com');
  const row = rowOf('alpha@example.com');
  fireEvent.click(buttonIn(row, 'Delete'));
  fireEvent.click(buttonIn(row, 'Confirm delete'));
  await waitFor(() => expect(document.activeElement).toBe(getCaption()));
  expect(getCaption().tabIndex).toBe(-1);
  expect(screen.getByRole('status').textContent).toBe('Deleted alpha@example.com');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('RelationGrid a confirmed single unlink says Unlinked', async () => {
  mockApi();
  renderGrid({ remove: 'unlink', kind: 'many_many' });
  await screen.findByText('alpha@example.com');
  const row = rowOf('alpha@example.com');
  fireEvent.click(buttonIn(row, 'Unlink'));
  fireEvent.click(buttonIn(row, 'Confirm unlink'));
  await waitFor(() => expect(document.activeElement).toBe(getCaption()));
  expect(screen.getByRole('status').textContent).toBe('Unlinked alpha@example.com');
});

test('RelationGrid a failed single delete keeps the alert and does not move focus', async () => {
  mockApi((parsed, method) => (method === 'DELETE' && parsed.pathname === `${listPath}/1` ? forbiddenAnswer : undefined));
  renderGrid();
  await screen.findByText('alpha@example.com');
  const row = rowOf('alpha@example.com');
  fireEvent.click(buttonIn(row, 'Delete'));
  fireEvent.click(buttonIn(row, 'Confirm delete'));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('You cannot delete this recipient.');
  expect(document.activeElement).not.toBe(getCaption());
  expect(screen.getByRole('status').textContent).toBe('');
});

test('RelationGrid bulk delete of two rows moves focus to the caption and says Deleted 2 items', async () => {
  mockApi();
  renderGrid();
  await screen.findByText('alpha@example.com');
  checkRows('alpha@example.com', 'beta@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  await waitFor(() => expect(writeCalls().map((call) => call.parsed.pathname).sort()).toEqual([`${listPath}/1`, `${listPath}/2`]));
  await waitFor(() => expect(document.activeElement).toBe(getCaption()));
  expect(screen.getByRole('status').textContent).toBe('Deleted 2 items');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('RelationGrid bulk delete where one row fails says Deleted 1 items and lists the failed row', async () => {
  mockApi((parsed, method) => (method === 'DELETE' && parsed.pathname === `${listPath}/2` ? forbiddenAnswer : undefined));
  renderGrid();
  await screen.findByText('alpha@example.com');
  checkRows('alpha@example.com', 'beta@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('beta@example.com: You cannot delete this recipient.');
  expect(alert.textContent).not.toContain('alpha@example.com');
  await waitFor(() => expect(document.activeElement).toBe(getCaption()));
  expect(screen.getByRole('status').textContent).toBe('Deleted 1 items');
});

test('RelationGrid bulk delete where every row fails does not move focus', async () => {
  mockApi((parsed, method) => (method === 'DELETE' ? forbiddenAnswer : undefined));
  renderGrid();
  await screen.findByText('alpha@example.com');
  checkRows('alpha@example.com', 'beta@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('alpha@example.com: You cannot delete this recipient.');
  expect(alert.textContent).toContain('beta@example.com: You cannot delete this recipient.');
  expect(document.activeElement).not.toBe(getCaption());
  expect(screen.getByRole('status').textContent).toBe('');
});
