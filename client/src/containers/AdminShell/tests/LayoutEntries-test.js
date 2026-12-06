/* global jest, test, expect */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LayoutEntries from '../LayoutEntries';
import { callApi } from '../api';

jest.mock('lib/Config', () => ({ get: () => '/admin/api' }));
jest.mock('../api', () => ({ callApi: jest.fn() }));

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
