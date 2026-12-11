/* global jest, test, expect */

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LayoutEntries from '../LayoutEntries';
import { callApi } from '../api';
import { loadModule } from '../moduleLoader';

jest.mock('lib/Config', () => ({ get: () => '/admin/api' }));
jest.mock('../api', () => ({ callApi: jest.fn() }));

const seed = (url, component) => loadModule(url, () => Promise.resolve({ default: component }));

const renderEntries = (entryFields) => render(
  <QueryClientProvider client={new QueryClient()}>
    <LayoutEntries fields={entryFields} />
  </QueryClientProvider>
);

const fields = [
  {
    id: 'LoginSessions',
    name: 'LoginSessions',
    title: 'Login sessions',
    component: 'SessionManagerField',
    schemaType: 'Structural',
    data: { layout: { member: 7 } },
  },
];

test('LayoutEntries lists the sessions and logs one out', async () => {
  callApi.mockImplementation((method) => Promise.resolve(
    method === 'GET'
      ? { items: [{ ID: 3, UserAgent: 'Firefox on Linux.', IPAddress: '192.0.2.1', LastAccessed: 'now', IsCurrent: false }] }
      : null
  ));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LayoutEntries fields={fields} />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Log out' }));
  await waitFor(() => expect(callApi).toHaveBeenCalledWith('DELETE', '/admin/api/session-manager/login-sessions/3'));
  expect(callApi).toHaveBeenCalledWith('GET', '/admin/api/session-manager/login-sessions?filter[MemberID]=7');
});

test('LayoutEntries renders the component file of an entry with the layout and field props', async () => {
  await seed('/le-1.js', ({ layout, field }) => <p>{`Area ${layout.area} of ${field.name}`}</p>);
  renderEntries([
    {
      id: 'Blocks',
      name: 'Blocks',
      title: 'Blocks',
      component: 'AcmeEntryField',
      schemaType: 'Structural',
      componentFile: '/le-1.js',
      data: { layout: { area: 5 } },
    },
  ]);
  expect(await screen.findByText('Area 5 of Blocks')).toBeTruthy();
});

test('LayoutEntries finds and renders an entry nested in a tab set', async () => {
  await seed('/le-2.js', ({ layout }) => <p>{`Nested area ${layout.area}`}</p>);
  renderEntries([
    {
      id: 'Root',
      name: 'Root',
      component: 'Tabs',
      schemaType: 'Structural',
      children: [
        {
          id: 'Root_Main',
          name: 'Main',
          component: 'Tab',
          schemaType: 'Structural',
          children: [
            {
              id: 'Blocks',
              name: 'Blocks',
              title: 'Blocks',
              component: 'AcmeEntryField',
              schemaType: 'Structural',
              componentFile: '/le-2.js',
              data: { layout: { area: 9 } },
            },
          ],
        },
      ],
    },
  ]);
  expect(await screen.findByText('Nested area 9')).toBeTruthy();
});

test('LayoutEntries renders nothing for a throwing component file, logs its URL and renders the other entry', async () => {
  await seed('/le-3-broken.js', () => {
    throw new Error('Boom');
  });
  await seed('/le-3-ok.js', () => <p>Entry still here</p>);
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    renderEntries([
      {
        id: 'Broken',
        name: 'Broken',
        title: 'Broken entry',
        component: 'AcmeEntryField',
        schemaType: 'Structural',
        componentFile: '/le-3-broken.js',
        data: { layout: { area: 1 } },
      },
      {
        id: 'Fine',
        name: 'Fine',
        title: 'Fine entry',
        component: 'AcmeEntryField',
        schemaType: 'Structural',
        componentFile: '/le-3-ok.js',
        data: { layout: { area: 2 } },
      },
    ]);
    expect(await screen.findByText('Entry still here')).toBeTruthy();
    expect(screen.queryByText('Boom')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/not supported/i)).toBeNull();
    const hasLoggedUrl = spy.mock.calls.some((args) => (
      args.some((arg) => typeof arg === 'string' && arg.includes('/le-3-broken.js'))
    ));
    expect(hasLoggedUrl).toBe(true);
  } finally {
    spy.mockRestore();
  }
});

test('LayoutEntries renders nothing for fields that are not layout entries', async () => {
  await seed('/le-4-leaf.js', () => <p>Should not render</p>);
  await seed('/le-4-bare.js', () => <p>Should not render</p>);
  const { container } = renderEntries([
    { id: 'Title', name: 'Title', title: 'Title', component: 'TextField', componentFile: '/le-4-leaf.js' },
    { id: 'Plain', name: 'Plain', title: 'Plain', component: 'TextField', schemaType: 'String', data: {} },
  ]);
  await act(async () => {});
  expect(screen.queryByText('Should not render')).toBeNull();
  expect(container.textContent).toBe('');
});
