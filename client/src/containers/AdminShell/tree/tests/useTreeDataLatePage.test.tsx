import { act, cleanup, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { PagedList } from '../../../../contract/types';
import {
  answerRoutes,
  childrenRequest,
  createDeferred,
  createList,
  renderTreeData,
  rootRequest,
  rowIds,
} from './treeHarness';

vi.mock('../../../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../lib/api/api')>()),
  callApi: vi.fn(),
}));

afterEach(cleanup);

test('useTreeData drops a loadMore page that arrives after a reread', async () => {
  const next = createDeferred<PagedList>();
  answerRoutes([
    [rootRequest(), () => createList([1, 2], { total: 4 })],
    [rootRequest({ offset: '2' }), () => next.promise],
  ]);
  const { result, queryClient } = renderTreeData({ queryKeyPrefix: ['pagetree'] });
  await waitFor(() => expect(rowIds(result.current.nodes)).toEqual([1, 2, 'more:0']));
  act(() => {
    result.current.loadMore(0);
  });
  answerRoutes([[rootRequest(), () => createList([2, 1], { total: 4 })]]);
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: ['pagetree'] });
  });
  await waitFor(() => expect(rowIds(result.current.nodes)).toEqual([2, 1, 'more:0']));
  await act(() => {
    next.resolve(createList([3, 4], { offset: 2, total: 4 }));
    return Promise.resolve();
  });
  // TanStack Query notifies in a timeout, set only once the page is handled, so wait past it
  await act(() => new Promise((done) => setTimeout(done, 20)));
  expect(rowIds(result.current.nodes)).toEqual([2, 1, 'more:0']);
});

test('useTreeData drops a loadMore page of a branch closed and invalidated meanwhile', async () => {
  const next = createDeferred<PagedList>();
  const root = () => createList([1, 2], { parents: [2] });
  answerRoutes([
    [rootRequest(), root],
    [childrenRequest(2), () => createList([21], { total: 2 })],
    [childrenRequest(2, { offset: '1' }), () => next.promise],
  ]);
  const { result, queryClient } = renderTreeData({ queryKeyPrefix: ['pagetree'] });
  await waitFor(() => expect(rowIds(result.current.nodes)).toEqual([1, 2]));
  act(() => {
    result.current.expand(2);
  });
  await waitFor(() => expect(rowIds(result.current.nodes)).toEqual([1, 2, 21, 'more:2']));
  act(() => {
    result.current.loadMore(2);
  });
  act(() => {
    result.current.collapse(2);
  });
  answerRoutes([
    [rootRequest(), root],
    [childrenRequest(2), () => createList([29])],
  ]);
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: ['pagetree'] });
  });
  await act(() => {
    next.resolve(createList([22], { offset: 1, total: 2 }));
    return Promise.resolve();
  });
  act(() => {
    result.current.expand(2);
  });
  await waitFor(() => expect(rowIds(result.current.nodes)).toEqual([1, 2, 29]));
});
