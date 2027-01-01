import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PagedList } from '../../../../contract/types';
import { Tree } from '../Tree';
import {
  answerRoutes,
  childrenRequest,
  createList,
  findItem,
  LIST_URL,
  mockSize,
  renderTree,
  restoreProperties,
  rootRequest,
} from './treeHarness';

vi.mock('../../../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../lib/api/api')>()),
  callApi: vi.fn(),
}));

beforeEach(() => mockSize(20000));

afterEach(() => {
  cleanup();
  restoreProperties();
});

test('Tree does not show the late failure of a next page under its old filter', async () => {
  const old = { 'filter[ClassName]': 'Old' };
  let fail: (error: Error) => void = () => {};
  const late = new Promise<PagedList>((_resolve, reject) => {
    fail = reject;
  });
  answerRoutes([
    [rootRequest(old), () => createList([1], { parents: [1] })],
    [childrenRequest(1, old), () => createList([11], { total: 2 })],
    [childrenRequest(1, { ...old, offset: '1' }), () => late],
    [rootRequest({ 'filter[ClassName]': 'New' }), () => createList([5])],
    [childrenRequest(1, { 'filter[ClassName]': 'New' }), () => createList([])],
  ]);
  const view = renderTree({ filter: { ClassName: 'Old' } });
  await findItem('Page 1');
  fireEvent.click(screen.getByRole('button', { name: 'Expand Page 1' }));
  await findItem('Page 11');
  fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
  view.rerender(<Tree listUrl={LIST_URL} label="Pages" filter={{ ClassName: 'New' }} />);
  await findItem('Page 5');
  await act(() => Promise.resolve(fail(new Error('The old request failed'))));
  expect(screen.queryByRole('alert')).toBeNull();
});
