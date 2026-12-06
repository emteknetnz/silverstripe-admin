/* global jest, test, expect, global */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import HistoryView from '../HistoryView';

const versions = {
  items: [
    { version: 2, title: 'Changed', lastEdited: '2026-01-02', published: false },
    { version: 1, title: 'Original', lastEdited: '2026-01-01', published: true },
  ],
};

test('HistoryView lists versions and asks for a compare against the version below', async () => {
  const urls = [];
  global.fetch = jest.fn((url) => {
    urls.push(url);
    const body = url.endsWith('/versions') ? versions : { schema: { fields: [] }, state: { fields: [] } };
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <HistoryView recordUrl="/admin/api/cms/pages/5" />
    </QueryClientProvider>
  );
  await screen.findByText(/Version 2: Changed/);
  expect(screen.getByText(/Version 1: Original/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Compare with version 1' }));
  await waitFor(() => expect(urls).toContain('/admin/api/cms/pages/5/versions/2?compareTo=1'));
});
