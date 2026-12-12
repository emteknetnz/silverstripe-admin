import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { callApi } from '../api';

const PAGE_SIZE = 100;
const ROOT_ID = 0;

const getQueryKey = (queryKeyPrefix, parentId) => (
  parentId === ROOT_ID ? [...queryKeyPrefix, 'root'] : [...queryKeyPrefix, 'children', parentId]
);

const getUrl = (listUrl, parentId, paging = '') => {
  const base = parentId === ROOT_ID
    ? `${listUrl}?filter[ParentID]=0&limit=${PAGE_SIZE}`
    : `${listUrl}/${parentId}/children?limit=${PAGE_SIZE}`;
  return `${base}${paging}`;
};

const pickBranch = (results) => results.map(({ data, isPending, error }) => ({ data, isLoading: isPending, error }));

/**
 * The one data layer of the tree views. A branch is a plain query holding `{ pages }`, because a TanStack
 * infinite query cannot be created for a set of branches that changes as the user expands items.
 */
const useTreeData = ({ listUrl, queryKeyPrefix = ['tree', listUrl], activeId, ancestors = [] }) => {
  const queryClient = useQueryClient();
  const prefixHash = JSON.stringify(queryKeyPrefix);
  const prefix = useMemo(() => queryKeyPrefix, [prefixHash]);
  const ancestorsHash = ancestors.join(',');
  const [expanded, setExpanded] = useState(() => new Set(activeId ? ancestors : []));
  const [loadMoreError, setLoadMoreError] = useState(null);
  const loadingMore = useRef(new Set());

  useEffect(() => {
    if (activeId) {
      setExpanded((previous) => (ancestors.every((id) => previous.has(id)) ? previous : new Set([...previous, ...ancestors])));
    }
  }, [activeId, ancestorsHash]);

  // Each branch on the way to the active item loads the page that holds the next item of the chain
  const revealByParent = useMemo(() => {
    if (!activeId) {
      return {};
    }
    const targets = [...ancestors, activeId];
    return Object.fromEntries([ROOT_ID, ...ancestors].map((parentId, index) => [parentId, targets[index]]));
  }, [activeId, ancestorsHash]);

  const branchIds = useMemo(() => [ROOT_ID, ...expanded], [expanded]);
  const branches = useQueries({
    queries: branchIds.map((parentId) => ({
      queryKey: getQueryKey(prefix, parentId),
      queryFn: async () => {
        const at = revealByParent[parentId];
        return { pages: [await callApi('GET', getUrl(listUrl, parentId, at ? `&at=${at}` : ''))] };
      },
    })),
    combine: pickBranch,
  });

  const nodes = useMemo(() => {
    const branchById = new Map(branchIds.map((parentId, index) => [parentId, branches[index]]));
    const result = [];
    const addBranch = (parentId, level) => {
      const pages = (branchById.get(parentId)?.data?.pages) || [];
      pages.forEach(({ items, offset }) => {
        items.forEach((item, index) => {
          const hasChildren = Boolean(item.meta && item.meta.hasChildren);
          const isExpanded = hasChildren && expanded.has(item.ID);
          result.push({
            id: item.ID,
            title: item.Title,
            level,
            hasChildren,
            isExpanded,
            isLoading: isExpanded && Boolean(branchById.get(item.ID)?.isLoading),
            posInSet: offset + index + 1,
            setSize: pages[0].total,
            parentId,
            item,
          });
          if (isExpanded) {
            addBranch(item.ID, level + 1);
          }
        });
      });
      const last = pages[pages.length - 1];
      if (last && last.offset + last.items.length < last.total) {
        result.push({ type: 'loadMore', parentId, level });
      }
    };
    addBranch(ROOT_ID, 1);
    return result;
  }, [branches, branchIds, expanded]);

  const expand = useCallback((id) => {
    setExpanded((previous) => (previous.has(id) ? previous : new Set([...previous, id])));
  }, []);

  const collapse = useCallback((id) => {
    setExpanded((previous) => {
      const next = new Set(previous);
      next.delete(id);
      return next;
    });
  }, []);

  const loadMore = useCallback((parentId) => {
    const queryKey = getQueryKey(prefix, parentId);
    const data = queryClient.getQueryData(queryKey);
    if (!data || loadingMore.current.has(parentId)) {
      return;
    }
    const last = data.pages[data.pages.length - 1];
    loadingMore.current.add(parentId);
    callApi('GET', getUrl(listUrl, parentId, `&offset=${last.offset + last.items.length}`))
      .then((page) => queryClient.setQueryData(queryKey, (old) => ({ pages: [...old.pages, page] })))
      .catch(setLoadMoreError)
      .finally(() => loadingMore.current.delete(parentId));
  }, [queryClient, prefix, listUrl]);

  const error = loadMoreError || (branches.find((branch) => branch.error) || {}).error || null;

  return { nodes, expand, collapse, loadMore, isLoading: Boolean(branches[0].isLoading), error };
};

export { useTreeData, ROOT_ID };
