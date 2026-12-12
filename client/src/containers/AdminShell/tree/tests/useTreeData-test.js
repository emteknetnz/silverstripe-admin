/* global jest, test, expect, window, beforeEach */

import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useTreeData } from '../useTreeData';
import { mockFetch, hasUrlFor } from './fixtures';

beforeEach(() => {
  window.ss = {
    config: { apiUrl: '/admin/api', SecurityID: 'abc123', routerBase: '/admin', baseUrl: '/', adminUrl: 'admin/' },
  };
  mockFetch();
});

const renderTreeData = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  const hook = renderHook(
    () => useTreeData({ listUrl: '/admin/api/cms/pages', queryKeyPrefix: ['tree-test'] }),
    { wrapper }
  );
  return { queryClient, ...hook };
};

const expandGamma = async (result) => {
  await waitFor(() => expect(result.current.nodes).toHaveLength(3));
  act(() => result.current.expand(3));
  await waitFor(() => expect(result.current.nodes).toHaveLength(104));
};

test('useTreeData returns the nodes of one expanded branch with a load-more node', async () => {
  const { result, queryClient } = renderTreeData();
  await expandGamma(result);
  const { nodes } = result.current;
  expect(nodes[0]).toMatchObject({
    id: 1,
    title: 'Alpha',
    level: 1,
    hasChildren: true,
    isExpanded: false,
    isLoading: false,
    posInSet: 1,
    setSize: 3,
    parentId: 0,
  });
  expect(nodes[0].item.ID).toBe(1);
  expect(nodes[1]).toMatchObject({
    id: 2, title: 'Beta', level: 1, hasChildren: false, isExpanded: false, posInSet: 2, setSize: 3, parentId: 0,
  });
  expect(nodes[2]).toMatchObject({
    id: 3, title: 'Gamma', level: 1, hasChildren: true, isExpanded: true, isLoading: false, posInSet: 3, setSize: 3, parentId: 0,
  });
  expect(nodes[3]).toMatchObject({
    id: 1001, title: 'Gamma child 1', level: 2, posInSet: 1, setSize: 250, parentId: 3,
  });
  expect(nodes[102]).toMatchObject({
    id: 1100, title: 'Gamma child 100', level: 2, posInSet: 100, setSize: 250, parentId: 3,
  });
  expect(nodes[103]).toMatchObject({ type: 'loadMore', parentId: 3, level: 2 });
  expect(nodes.filter((node) => node.type === 'loadMore')).toHaveLength(1);
  const cache = queryClient.getQueryCache();
  expect(cache.find({ queryKey: ['tree-test', 'root'], exact: true })).toBeDefined();
  expect(cache.find({ queryKey: ['tree-test', 'children', 3], exact: true })).toBeDefined();
});

test('useTreeData loadMore appends the next page and drops the load-more node when the branch is complete', async () => {
  const { result } = renderTreeData();
  await expandGamma(result);
  act(() => result.current.loadMore(3));
  await waitFor(() => expect(result.current.nodes).toHaveLength(204));
  expect(hasUrlFor('/admin/api/cms/pages/3/children', 100)).toBe(true);
  expect(result.current.nodes[203]).toMatchObject({ type: 'loadMore', parentId: 3, level: 2 });
  expect(result.current.nodes[103]).toMatchObject({ id: 1101, posInSet: 101 });
  act(() => result.current.loadMore(3));
  await waitFor(() => expect(result.current.nodes).toHaveLength(253));
  expect(hasUrlFor('/admin/api/cms/pages/3/children', 200)).toBe(true);
  expect(result.current.nodes.some((node) => node.type === 'loadMore')).toBe(false);
  expect(result.current.nodes[252]).toMatchObject({ id: 1250, posInSet: 250, setSize: 250 });
});
