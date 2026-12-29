import { act, cleanup, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  answerRoutes,
  childrenRequest,
  createList,
  findRow,
  renderTreeData,
  rootRequest,
  rowIds,
} from './treeHarness';

vi.mock('../../../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../lib/api/api')>()),
  callApi: vi.fn(),
}));

afterEach(cleanup);

test('useTreeData gives one row to an item that two branches hold, as in a reload after a move', async () => {
  answerRoutes([
    [rootRequest(), () => createList([1, 25], { parents: [1] })],
    [childrenRequest(1), () => createList([25])],
  ]);
  const { result } = renderTreeData();
  await waitFor(() => expect(rowIds(result.current.nodes)).toEqual([1, 25]));
  act(() => {
    result.current.expand(1);
  });
  await waitFor(() => expect(findRow(result.current.nodes, 25)?.parentId).toBe(1));
  expect(rowIds(result.current.nodes)).toEqual([1, 25]);
});
