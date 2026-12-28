import { act, cleanup, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { PagedList } from '../../../../contract/types';
import { ApiError } from '../../../../lib/api/api';
import {
  answerRoutes,
  childrenRequest,
  createDeferred,
  createList,
  findRow,
  readInvalidPagingErrors,
  readRequests,
  renderTreeData,
  rootRequest,
  rowIds,
} from './treeHarness';

vi.mock('../../../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../lib/api/api')>()),
  callApi: vi.fn(),
}));

afterEach(cleanup);

type Result = ReturnType<typeof renderTreeData>['result'];

const settle = (run: () => void = () => {}) =>
  act(() => {
    run();
    return Promise.resolve();
  });

const waitForRows = (result: Result, rows: Array<number | string>) =>
  waitFor(() => expect(rowIds(result.current.nodes)).toEqual(rows));

const expand = (result: Result, id: number) =>
  act(() => {
    result.current.expand(id);
  });

const collapse = (result: Result, id: number) =>
  act(() => {
    result.current.collapse(id);
  });

const loadMore = (result: Result, parentId: number) =>
  act(() => {
    result.current.loadMore(parentId);
  });

const createError = (status: number, code: string) =>
  new ApiError(status, [{ ...readInvalidPagingErrors()[0], code, value: 'No.' }]);

test('useTreeData reads the root once and gives the nodes of the root items', async () => {
  const root = createDeferred<PagedList>();
  const answer = createList([1, 2, 3], { parents: [2] });
  answerRoutes([[rootRequest(), () => root.promise]]);
  const { result } = renderTreeData();
  expect(result.current.isLoading).toBe(true);
  expect(result.current.nodes).toEqual([]);
  expect(result.current.error).toBeNull();
  await settle(() => root.resolve(answer));
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.nodes).toHaveLength(3);
  expect(result.current.nodes[1]).toStrictEqual({
    id: 2,
    title: 'Page 2',
    level: 1,
    hasChildren: true,
    isExpanded: false,
    isLoading: false,
    posInSet: 2,
    setSize: 3,
    parentId: 0,
    item: answer.items[1],
  });
  expect(findRow(result.current.nodes, 1)?.hasChildren).toBe(false);
  await settle();
  expect(readRequests()).toEqual([rootRequest()]);
});

test.each([
  {
    name: 'the default prefix',
    queryKeyPrefix: undefined,
    prefix: ['tree', '/admin/api/cms/pages'],
  },
  { name: 'a given prefix', queryKeyPrefix: ['pagetree'], prefix: ['pagetree'] },
])('useTreeData starts every query key with $name', async ({ queryKeyPrefix, prefix }) => {
  answerRoutes([
    [rootRequest(), () => createList([1, 2], { parents: [2] })],
    [childrenRequest(2), () => createList([21])],
  ]);
  const { result, queryClient } = renderTreeData({ queryKeyPrefix });
  await waitForRows(result, [1, 2]);
  expand(result, 2);
  await waitForRows(result, [1, 2, 21]);
  const keys = queryClient
    .getQueryCache()
    .getAll()
    .map((query) => query.queryKey);
  expect(keys).toHaveLength(2);
  expect(keys).toEqual(
    expect.arrayContaining([
      [...prefix, 'root'],
      [...prefix, 'children', 2],
    ]),
  );
});

test('useTreeData reads an expanded branch once, and reopening it reads nothing more', async () => {
  const branch = createDeferred<PagedList>();
  answerRoutes([
    [rootRequest(), () => createList([1, 2], { parents: [2] })],
    [childrenRequest(2), () => branch.promise],
  ]);
  const { result } = renderTreeData();
  await waitForRows(result, [1, 2]);
  expand(result, 2);
  await waitFor(() => expect(findRow(result.current.nodes, 2)?.isLoading).toBe(true));
  expect(findRow(result.current.nodes, 2)?.isExpanded).toBe(true);
  expect(result.current.isLoading).toBe(false);
  await settle(() => branch.resolve(createList([21])));
  await waitForRows(result, [1, 2, 21]);
  expect(findRow(result.current.nodes, 2)?.isLoading).toBe(false);
  expect(findRow(result.current.nodes, 21)).toMatchObject({
    level: 2,
    parentId: 2,
    posInSet: 1,
    setSize: 1,
  });
  collapse(result, 2);
  expect(rowIds(result.current.nodes)).toEqual([1, 2]);
  expect(findRow(result.current.nodes, 2)?.isExpanded).toBe(false);
  expand(result, 2);
  await waitForRows(result, [1, 2, 21]);
  await settle();
  expect(readRequests()).toEqual([rootRequest(), childrenRequest(2)]);
});

test('useTreeData appends the next page on loadMore and drops the load-more node on the last', async () => {
  answerRoutes([
    [rootRequest(), () => createList([1, 2], { total: 5, parents: [2] })],
    [rootRequest({ offset: '2' }), () => createList([3, 4], { offset: 2, total: 5 })],
    [rootRequest({ offset: '4' }), () => createList([5], { offset: 4, total: 5 })],
    [childrenRequest(2), () => createList([21])],
  ]);
  const { result } = renderTreeData();
  await waitForRows(result, [1, 2, 'more:0']);
  expand(result, 2);
  await waitForRows(result, [1, 2, 21, 'more:0']);
  expect(result.current.nodes.at(-1)).toStrictEqual({ type: 'loadMore', parentId: 0, level: 1 });
  loadMore(result, 0);
  await waitForRows(result, [1, 2, 21, 3, 4, 'more:0']);
  expect(findRow(result.current.nodes, 3)).toMatchObject({ posInSet: 3, setSize: 5 });
  loadMore(result, 0);
  await waitForRows(result, [1, 2, 21, 3, 4, 5]);
  expect(findRow(result.current.nodes, 5)?.posInSet).toBe(5);
  await settle();
  expect(readRequests()).toEqual([
    rootRequest(),
    childrenRequest(2),
    rootRequest({ offset: '2' }),
    rootRequest({ offset: '4' }),
  ]);
});

test('useTreeData sends one request for two quick loadMore calls', async () => {
  const next = createDeferred<PagedList>();
  answerRoutes([
    [rootRequest(), () => createList([1, 2], { total: 4 })],
    [rootRequest({ offset: '2' }), () => next.promise],
  ]);
  const { result } = renderTreeData();
  await waitForRows(result, [1, 2, 'more:0']);
  act(() => {
    result.current.loadMore(0);
    result.current.loadMore(0);
  });
  await settle();
  loadMore(result, 0);
  await settle();
  await settle(() => next.resolve(createList([3, 4], { offset: 2, total: 4 })));
  await waitForRows(result, [1, 2, 3, 4]);
  await settle();
  expect(readRequests()).toEqual([rootRequest(), rootRequest({ offset: '2' })]);
});

test('useTreeData loads the page after the last loaded one in a branch opened with at', async () => {
  answerRoutes([
    [rootRequest({ at: '4' }), () => createList([3, 4], { offset: 2, total: 6 })],
    [rootRequest({ offset: '4' }), () => createList([5, 6], { offset: 4, total: 6 })],
  ]);
  const { result } = renderTreeData({ activeId: 4, ancestors: [] });
  await waitForRows(result, [3, 4, 'more:0']);
  expect(findRow(result.current.nodes, 3)).toMatchObject({ posInSet: 3, setSize: 6 });
  expect(findRow(result.current.nodes, 4)).toMatchObject({ posInSet: 4, setSize: 6 });
  loadMore(result, 0);
  await waitForRows(result, [3, 4, 5, 6]);
  expect(findRow(result.current.nodes, 6)?.posInSet).toBe(6);
  await settle();
  expect(readRequests()).toEqual([rootRequest({ at: '4' }), rootRequest({ offset: '4' })]);
});

test('useTreeData gives no load-more node to a branch opened with at on its last page', async () => {
  answerRoutes([[rootRequest({ at: '5' }), () => createList([5], { offset: 4, total: 5 })]]);
  const { result } = renderTreeData({ activeId: 5, ancestors: [] });
  await waitForRows(result, [5]);
  expect(findRow(result.current.nodes, 5)).toMatchObject({ posInSet: 5, setSize: 5 });
});

test('useTreeData opens the chain to the active item and reads each branch on it with at', async () => {
  answerRoutes([
    [rootRequest({ at: '2' }), () => createList([1, 2], { parents: [2] })],
    [childrenRequest(2, { at: '21' }), () => createList([21, 22], { parents: [21, 22] })],
    [childrenRequest(21, { at: '31' }), () => createList([31])],
    [childrenRequest(22), () => createList([41])],
  ]);
  const { result } = renderTreeData({ activeId: 31, ancestors: [2, 21] });
  await waitForRows(result, [1, 2, 21, 31, 22]);
  expect(findRow(result.current.nodes, 2)?.isExpanded).toBe(true);
  expect(findRow(result.current.nodes, 21)?.isExpanded).toBe(true);
  expect(findRow(result.current.nodes, 31)).toMatchObject({ level: 3, parentId: 21 });
  await settle();
  const chain = readRequests();
  expect(chain).toHaveLength(3);
  expect(chain).toEqual(
    expect.arrayContaining([
      rootRequest({ at: '2' }),
      childrenRequest(2, { at: '21' }),
      childrenRequest(21, { at: '31' }),
    ]),
  );
  expand(result, 22);
  await waitForRows(result, [1, 2, 21, 31, 22, 41]);
  await settle();
  expect(readRequests().slice(3)).toEqual([childrenRequest(22)]);
});

test('useTreeData reads the first page of a branch when at answers invalid_paging', async () => {
  answerRoutes([
    [rootRequest({ at: '2' }), () => createList([1, 2], { parents: [2] })],
    [
      childrenRequest(2, { at: '3' }),
      () => {
        throw new ApiError(400, readInvalidPagingErrors());
      },
    ],
    [childrenRequest(2), () => createList([21, 22])],
    [childrenRequest(3, { at: '31' }), () => createList([31])],
  ]);
  const { result } = renderTreeData({ activeId: 31, ancestors: [2, 3] });
  await waitForRows(result, [1, 2, 21, 22]);
  expect(result.current.error).toBeNull();
  await settle();
  expect(readRequests().filter(({ path }) => path === childrenRequest(2).path)).toEqual([
    childrenRequest(2, { at: '3' }),
    childrenRequest(2),
  ]);
});

test('useTreeData gives another error of a branch as its error, with no retry', async () => {
  const failure = createError(403, 'forbidden');
  answerRoutes([
    [rootRequest({ at: '2' }), () => createList([1, 2], { parents: [2] })],
    [
      childrenRequest(2, { at: '21' }),
      () => {
        throw failure;
      },
    ],
  ]);
  const { result } = renderTreeData({ activeId: 21, ancestors: [2] });
  await waitFor(() => expect(result.current.error).toBe(failure));
  expect(rowIds(result.current.nodes)).toEqual([1, 2]);
  expect(findRow(result.current.nodes, 2)?.isLoading).toBe(false);
  await settle();
  expect(readRequests().filter(({ path }) => path === childrenRequest(2).path)).toEqual([
    childrenRequest(2, { at: '21' }),
  ]);
});

test('useTreeData rereads each open branch at its own offset without at after a move', async () => {
  answerRoutes([
    [rootRequest({ at: '2' }), () => createList([1, 2, 3], { parents: [2, 3] })],
    [childrenRequest(2, { at: '24' }), () => createList([23, 24], { offset: 2, total: 6 })],
    [childrenRequest(2, { offset: '4' }), () => createList([25, 26], { offset: 4, total: 6 })],
    [childrenRequest(3), () => createList([31])],
  ]);
  const { result, queryClient } = renderTreeData({
    queryKeyPrefix: ['pagetree'],
    activeId: 24,
    ancestors: [2],
  });
  await waitForRows(result, [1, 2, 23, 24, 'more:2', 3]);
  loadMore(result, 2);
  await waitForRows(result, [1, 2, 23, 24, 25, 26, 3]);
  expand(result, 3);
  await waitForRows(result, [1, 2, 23, 24, 25, 26, 3, 31]);
  collapse(result, 3);
  expect(rowIds(result.current.nodes)).toEqual([1, 2, 23, 24, 25, 26, 3]);
  await settle();

  answerRoutes([
    [rootRequest(), () => createList([1, 2, 3, 24], { parents: [2, 3] })],
    [childrenRequest(2, { offset: '2' }), () => createList([23, 25], { offset: 2, total: 5 })],
  ]);
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: ['pagetree'] });
  });
  await waitForRows(result, [1, 2, 23, 25, 'more:2', 3, 24]);
  expect(findRow(result.current.nodes, 24)).toMatchObject({
    level: 1,
    parentId: 0,
    posInSet: 4,
    setSize: 4,
  });
  expect(findRow(result.current.nodes, 25)).toMatchObject({ posInSet: 4, setSize: 5 });
  expect(result.current.error).toBeNull();
  await settle();
  const reread = readRequests();
  expect(reread).toHaveLength(2);
  expect(reread).toEqual(
    expect.arrayContaining([rootRequest(), childrenRequest(2, { offset: '2' })]),
  );
});

test('useTreeData reads the first page when a reread at an offset is empty', async () => {
  answerRoutes([[rootRequest({ at: '3' }), () => createList([3], { offset: 2, total: 3 })]]);
  const { result, queryClient } = renderTreeData({
    queryKeyPrefix: ['pagetree'],
    activeId: 3,
    ancestors: [],
  });
  await waitForRows(result, [3]);
  answerRoutes([
    [rootRequest({ offset: '2' }), () => createList([], { offset: 2, total: 2 })],
    [rootRequest(), () => createList([1, 2])],
  ]);
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: ['pagetree'] });
  });
  await waitForRows(result, [1, 2]);
  expect(findRow(result.current.nodes, 1)?.posInSet).toBe(1);
  expect(findRow(result.current.nodes, 2)?.posInSet).toBe(2);
  await settle();
  expect(readRequests()).toEqual([rootRequest({ offset: '2' }), rootRequest()]);
});

test('useTreeData takes an empty reread of the first page as the answer', async () => {
  answerRoutes([[rootRequest(), () => createList([1])]]);
  const { result, queryClient } = renderTreeData({ queryKeyPrefix: ['pagetree'] });
  await waitForRows(result, [1]);
  answerRoutes([[rootRequest(), () => createList([])]]);
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: ['pagetree'] });
  });
  await waitForRows(result, []);
  expect(result.current.nodes).toEqual([]);
  expect(result.current.error).toBeNull();
  await settle();
  expect(readRequests()).toEqual([rootRequest()]);
});

test('useTreeData keeps the nodes when loadMore fails, and the next loadMore clears the error', async () => {
  const failure = createError(500, 'server_error');
  const next = createDeferred<PagedList>();
  let attempts = 0;
  answerRoutes([
    [rootRequest(), () => createList([1, 2], { total: 3 })],
    [
      rootRequest({ offset: '2' }),
      () => {
        attempts += 1;
        if (attempts === 1) {
          throw failure;
        }
        return next.promise;
      },
    ],
  ]);
  const { result } = renderTreeData();
  await waitForRows(result, [1, 2, 'more:0']);
  loadMore(result, 0);
  await waitFor(() => expect(result.current.error).toBe(failure));
  expect(rowIds(result.current.nodes)).toEqual([1, 2, 'more:0']);
  loadMore(result, 0);
  await waitFor(() => expect(result.current.error).toBeNull());
  await settle(() => next.resolve(createList([3], { offset: 2, total: 3 })));
  await waitForRows(result, [1, 2, 3]);
  expect(result.current.error).toBeNull();
  await settle();
  expect(readRequests()).toEqual([
    rootRequest(),
    rootRequest({ offset: '2' }),
    rootRequest({ offset: '2' }),
  ]);
});

test('useTreeData opens the branches of new ancestors and closes none', async () => {
  answerRoutes([
    [rootRequest(), () => createList([1, 2, 3], { parents: [2, 3] })],
    [childrenRequest(2), () => createList([21])],
    [childrenRequest(3, { at: '31' }), () => createList([31])],
  ]);
  const { result, rerender } = renderTreeData({ activeId: null, ancestors: [] });
  await waitForRows(result, [1, 2, 3]);
  expand(result, 2);
  await waitForRows(result, [1, 2, 21, 3]);
  rerender({ activeId: 31, ancestors: [3] });
  await waitForRows(result, [1, 2, 21, 3, 31]);
  expect(findRow(result.current.nodes, 2)?.isExpanded).toBe(true);
  expect(findRow(result.current.nodes, 3)?.isExpanded).toBe(true);
  await settle();
  expect(readRequests()).toEqual([
    rootRequest(),
    childrenRequest(2),
    childrenRequest(3, { at: '31' }),
  ]);
});
