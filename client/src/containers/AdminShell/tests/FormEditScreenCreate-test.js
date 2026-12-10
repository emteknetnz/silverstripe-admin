/* global jest, test, expect, window, global, beforeEach */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RecordStatus from 'esm/slots/RecordStatus';
import FormEditScreen from '../FormEditScreen';
import { loadModule } from '../moduleLoader';

jest.mock('lib/Injector', () => ({
  __esModule: true,
  default: { component: { get: () => jest.requireActual('components/TextField/TextField').default } },
}));

const SCHEMA_PATH = '/admin/api/userforms/email-recipients/new/schema';
const CREATE_PATH = '/admin/api/cms/pages/12/email-recipients';
const SCHEMA_URL = `${SCHEMA_PATH}?context%5Bclass%5D=App%5CRecipient`;
const CLASS_NAME = 'App\\Recipient';
const CONFLICT_TEXT = 'This record changed since you opened it.';

const defaultMeta = { extensions: [], slots: { 'form-top': [], 'form-bottom': [], actions: [] } };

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

const makeStateField = (name) => ({ id: `Form_${name}`, name, value: '', message: null, data: {} });

const newSchemaBody = (meta, actions = []) => ({
  schema: {
    id: 'ApiForm_new',
    name: 'ApiForm_new',
    fields: [makeSchemaField('EmailAddress', 'Email address'), makeSchemaField('EmailSubject', 'Email subject')],
    actions,
  },
  state: {
    id: 'ApiForm_new',
    fields: [makeStateField('EmailAddress'), makeStateField('EmailSubject')],
    messages: [],
  },
  etag: '"new1"',
  meta,
});

const createdBody = {
  ID: 9,
  EmailAddress: 'new@example.com',
  EmailSubject: '',
  meta: { className: CLASS_NAME },
  links: {},
};

const createdAnswer = { ok: true, status: 201, body: createdBody };

const invalidAnswer = {
  ok: false,
  status: 422,
  body: { status: 'error', errors: [{ type: 'error', code: 'validation_failed', value: 'Email address is not valid.' }] },
};

const mockFetch = (schemaBody, postAnswer = createdAnswer) => {
  global.fetch = jest.fn((url, options) => {
    let answer = { ok: false, status: 404, body: { status: 'error', errors: [] } };
    if (options.method === 'GET' && decodeURIComponent(url) === decodeURIComponent(SCHEMA_URL)) {
      answer = { ok: true, status: 200, body: schemaBody };
    } else if (options.method === 'POST' && decodeURIComponent(url) === CREATE_PATH) {
      answer = postAnswer;
    }
    return Promise.resolve({ ok: answer.ok, status: answer.status, json: () => Promise.resolve(answer.body) });
  });
};

const renderCreate = (onSaved) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <FormEditScreen
      schemaUrl="/admin/api/userforms/email-recipients/new/schema?context%5Bclass%5D=App%5CRecipient"
      createUrl="/admin/api/cms/pages/12/email-recipients"
      className={CLASS_NAME}
      onSaved={onSaved}
    />
  </QueryClientProvider>
);

const findEmailAddress = () => screen.findByRole('textbox', { name: 'Email address' });

const getCalls = (method) => global.fetch.mock.calls.filter(([, options]) => options.method === method);

const typeEmailAddress = async (value) => {
  fireEvent.change(await findEmailAddress(), { target: { value } });
};

const clickSave = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

const seed = (url, component) => loadModule(url, () => Promise.resolve({ default: component }));

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
});

test('create mode posts ClassName and only the changed fields, with no If-Match', async () => {
  mockFetch(newSchemaBody(defaultMeta));
  renderCreate(jest.fn());
  await typeEmailAddress('new@example.com');
  clickSave();
  await waitFor(() => expect(getCalls('POST')).toHaveLength(1));
  const [[url, options]] = getCalls('POST');
  expect(decodeURIComponent(url)).toBe(CREATE_PATH);
  expect(JSON.parse(options.body)).toEqual({ ClassName: CLASS_NAME, EmailAddress: 'new@example.com' });
  expect(options.headers).not.toHaveProperty('If-Match');
  expect(options.headers['X-SecurityID']).toBe('abc123');
  expect(getCalls('PATCH')).toHaveLength(0);
});

test('create mode reads only the schema and never a record', async () => {
  mockFetch(newSchemaBody(defaultMeta));
  renderCreate(jest.fn());
  await findEmailAddress();
  const calls = global.fetch.mock.calls;
  expect(calls.every(([, options]) => options.method === 'GET')).toBe(true);
  expect(calls).toHaveLength(1);
  expect(decodeURIComponent(calls[0][0])).toBe(`${SCHEMA_PATH}?context[class]=App\\Recipient`);
});

test('Save is enabled on a clean create form and a clean create sends ClassName alone', async () => {
  mockFetch(newSchemaBody(defaultMeta));
  renderCreate(jest.fn());
  await findEmailAddress();
  expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(false);
  clickSave();
  await waitFor(() => expect(getCalls('POST')).toHaveLength(1));
  expect(JSON.parse(getCalls('POST')[0][1].body)).toEqual({ ClassName: CLASS_NAME });
});

test('a 422 on create shows its message, keeps the typed value and shows no conflict notice', async () => {
  const onSaved = jest.fn();
  mockFetch(newSchemaBody(defaultMeta), invalidAnswer);
  renderCreate(onSaved);
  await typeEmailAddress('bad');
  clickSave();
  await waitFor(() => {
    const found = screen.queryAllByRole('alert').filter((element) => element.textContent.includes('Email address is not valid.'));
    expect(found.length).toBeGreaterThan(0);
  });
  expect(screen.getByRole('textbox', { name: 'Email address' }).value).toBe('bad');
  expect(screen.queryByText(CONFLICT_TEXT)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Overwrite' })).toBeNull();
  expect(onSaved).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
});

test('a successful create calls onSaved with the 201 answer', async () => {
  const onSaved = jest.fn();
  mockFetch(newSchemaBody(defaultMeta));
  renderCreate(onSaved);
  await typeEmailAddress('new@example.com');
  clickSave();
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(onSaved.mock.calls[0][0]).toEqual(createdBody);
});

test('the create form shows exactly one Save even when the schema has actions', async () => {
  mockFetch(newSchemaBody(defaultMeta, [{ name: 'action_save', title: 'Save' }]));
  renderCreate(jest.fn());
  await findEmailAddress();
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
});

test('a form-top slot from the schema meta renders with a null record', async () => {
  const TopSlot = ({ record }) => <p>{record === null ? 'Top slot, record null' : 'Top slot, record set'}</p>;
  await seed('/create-top-slot.js', TopSlot);
  mockFetch(newSchemaBody({
    extensions: [],
    slots: { 'form-top': ['/create-top-slot.js'], 'form-bottom': [], actions: [] },
  }));
  renderCreate(jest.fn());
  await screen.findByText('Top slot, record null');
  expect(screen.queryByText('Top slot, record set')).toBeNull();
});

test('the save bar extension point gets null as the record in create mode', async () => {
  const extension = {
    updateRecordActions: (actions, record) => [
      ...actions,
      { name: 'probe', label: record === null ? 'Record is null' : 'Record is set', onClick: () => {} },
    ],
  };
  await seed('/create-ext.js', extension);
  mockFetch(newSchemaBody({
    extensions: ['/create-ext.js'],
    slots: { 'form-top': [], 'form-bottom': [], actions: [] },
  }));
  renderCreate(jest.fn());
  await screen.findByRole('button', { name: 'Record is null' });
  expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
});

test('RecordStatus renders nothing for a null record', () => {
  const { container } = render(<RecordStatus record={null} />);
  expect(container.innerHTML).toBe('');
});

test('RecordStatus still shows the status of a record', () => {
  const { unmount } = render(<RecordStatus record={{ meta: { status: 'draft', className: 'Page' } }} />);
  expect(screen.getByText('draft')).toBeTruthy();
  unmount();
  render(<RecordStatus record={{ meta: { className: 'SilverStripe\\UserForms\\Model\\Recipient\\EmailRecipient' } }} />);
  expect(screen.getByText('EmailRecipient')).toBeTruthy();
});
