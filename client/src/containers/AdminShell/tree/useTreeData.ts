import { useCallback, useMemo, useRef, useState } from 'react';
import { hashKey, useQueries, useQueryClient } from '@tanstack/react-query';
import type { QueryKey, UseQueryResult } from '@tanstack/react-query';
import type { PagedList } from '../../../contract/types';
import { ApiError, callApi } from '../../../lib/api/api';

/** A list item of any hierarchy resource, as the API sent it */
export type TreeItem = {
  ID: number;
  Title: string;
  meta: { hasChildren: boolean; status?: string | null } & Record<string, unknown>;
} & Record<string, unknown>;

export type TreeItemNode = {
  id: number;
  title: string;
  level: number;
  hasChildren: boolean;
  isExpanded: boolean;
  isLoading: boolean;
  posInSet: number;
  setSize: number;
  parentId: number;
  item: TreeItem;
};

export type LoadMoreNode = { type: 'loadMore'; parentId: number; level: number };

export type TreeRow = TreeItemNode | LoadMoreNode;

export type UseTreeDataOptions = {
  listUrl: string;
  queryKeyPrefix?: string[];
  /** Filter name to value, sent with every read */
  filter?: Record<string, string>;
  activeId?: number | null;
  /** The IDs from the root down to the parent of `activeId` */
  ancestors?: number[];
};

type TreePage = Omit<PagedList, 'items'> & { items: TreeItem[] };

type Branch = { pages: TreePage[] };

const PAGE_SIZE = 100;
const ROOT_ID = 0;

const getPageEnd = (page: TreePage): number => page.offset + page.items.length;

const fetchPage = async (
  listUrl: string,
  parentId: number,
  filter: Record<string, string> | undefined,
  paging: { at?: number; offset?: number } = {},
): Promise<TreePage> => {
  const base =
    parentId === ROOT_ID
      ? `${listUrl}?filter[ParentID]=0&limit=${PAGE_SIZE}`
      : `${listUrl}/${parentId}/children?limit=${PAGE_SIZE}`;
  const narrowed = Object.entries(filter ?? {})
    .map(([name, value]) => `&filter[${encodeURIComponent(name)}]=${encodeURIComponent(value)}`)
    .join('');
  const at = paging.at === undefined ? '' : `&at=${paging.at}`;
  const offset = paging.offset ? `&offset=${paging.offset}` : '';
  const page = await callApi<TreePage>('GET', `${base}${narrowed}${at}${offset}`);
  if (page === null) {
    throw new Error(`The API sent no body for ${base}`);
  }
  return page;
};

const readFirstTime = async (
  listUrl: string,
  parentId: number,
  filter: Record<string, string> | undefined,
  at: number | undefined,
): Promise<TreePage> => {
  try {
    return await fetchPage(listUrl, parentId, filter, { at });
  } catch (error) {
    // The chain has a gap when the user cannot view an ancestor, so `at` is not in this list
    if (at !== undefined && error instanceof ApiError && error.code === 'invalid_paging') {
      return fetchPage(listUrl, parentId, filter);
    }
    throw error;
  }
};

// Never sends `at`: after a move the active item may have left the branch
const reread = async (
  listUrl: string,
  parentId: number,
  filter: Record<string, string> | undefined,
  offset: number,
): Promise<TreePage> => {
  const page = await fetchPage(listUrl, parentId, filter, { offset });
  return offset > 0 && page.items.length === 0 ? fetchPage(listUrl, parentId, filter) : page;
};

// Must be a stable reference, so that useQueries keeps the combined result between renders
const combineBranches = (results: UseQueryResult<Branch>[]) =>
  results.map(({ data, error, isPending }) => ({ data, error, isPending }));

/** The one data layer of the tree: the visible rows of a hierarchy resource, read branch by branch */
export const useTreeData = ({
  listUrl,
  queryKeyPrefix = ['tree', listUrl],
  filter,
  activeId = null,
  ancestors = [],
}: UseTreeDataOptions) => {
  const queryClient = useQueryClient();
  const chain = activeId === null ? [] : ancestors;
  const revealKey = activeId === null ? '' : [...chain, activeId].join(',');
  const [state, setState] = useState(() => ({ revealKey, expanded: new Set(chain) }));
  if (state.revealKey !== revealKey) {
    setState({ revealKey, expanded: new Set([...state.expanded, ...chain]) });
  }
  const { expanded } = state;
  const [loadMoreError, setLoadMoreError] = useState<{ filterHash: string; error: Error } | null>(
    null,
  );
  const filterHash = hashKey([filter]);
  const loadingMore = useRef(new Set<string>());

  const getQueryKey = (parentId: number): QueryKey => {
    const start = filter ? [...queryKeyPrefix, filter] : queryKeyPrefix;
    return parentId === ROOT_ID ? [...start, 'root'] : [...start, 'children', parentId];
  };

  // The record to read each branch of the chain at: the next one down, ending with the active item
  const revealByParent = new Map<number, number>();
  if (activeId !== null) {
    const targets = [...chain, activeId];
    [ROOT_ID, ...chain].forEach((parentId, index) => revealByParent.set(parentId, targets[index]));
  }

  const branchIds = useMemo(() => [ROOT_ID, ...expanded], [expanded]);
  const branches = useQueries({
    queries: branchIds.map((parentId) => {
      const queryKey = getQueryKey(parentId);
      return {
        queryKey,
        queryFn: async (): Promise<Branch> => {
          const loaded = queryClient.getQueryData<Branch>(queryKey);
          const page = loaded
            ? await reread(listUrl, parentId, filter, loaded.pages[0].offset)
            : await readFirstTime(listUrl, parentId, filter, revealByParent.get(parentId));
          return { pages: [page] };
        },
        // A refetch drops the extra pages of a branch, so only an invalidation may cause one
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        staleTime: Infinity,
      };
    }),
    combine: combineBranches,
  });

  const nodes = useMemo(() => {
    const branchById = new Map(branchIds.map((parentId, index) => [parentId, branches[index]]));
    const rows: TreeRow[] = [];
    // While the branches are read again after a move, the old and the new branch can both hold the item
    const shown = new Set<number>();
    const addBranch = (parentId: number, level: number) => {
      const pages = branchById.get(parentId)?.data?.pages ?? [];
      const last = pages.at(-1);
      if (last === undefined) {
        return;
      }
      pages.forEach(({ items, offset }) => {
        items.forEach((item, index) => {
          if (shown.has(item.ID)) {
            return;
          }
          shown.add(item.ID);
          const { hasChildren } = item.meta;
          const isExpanded = hasChildren && expanded.has(item.ID);
          rows.push({
            id: item.ID,
            title: item.Title,
            level,
            hasChildren,
            isExpanded,
            isLoading: isExpanded && (branchById.get(item.ID)?.isPending ?? false),
            posInSet: offset + index + 1,
            setSize: last.total,
            parentId,
            item,
          });
          if (isExpanded) {
            addBranch(item.ID, level + 1);
          }
        });
      });
      if (getPageEnd(last) < last.total) {
        rows.push({ type: 'loadMore', parentId, level });
      }
    };
    addBranch(ROOT_ID, 1);
    return rows;
  }, [branches, branchIds, expanded]);

  const expand = useCallback((id: number) => {
    setState((previous) =>
      previous.expanded.has(id)
        ? previous
        : { ...previous, expanded: new Set([...previous.expanded, id]) },
    );
  }, []);

  const collapse = useCallback((id: number) => {
    setState((previous) => {
      const next = new Set(previous.expanded);
      next.delete(id);
      return { ...previous, expanded: next };
    });
  }, []);

  const loadMore = (parentId: number) => {
    const queryKey = getQueryKey(parentId);
    const hash = JSON.stringify(queryKey);
    const loaded = queryClient.getQueryData<Branch>(queryKey);
    const pages = loaded?.pages ?? [];
    const last = pages.at(-1);
    if (!last || getPageEnd(last) >= last.total || loadingMore.current.has(hash)) {
      return;
    }
    const isInvalidated = () => queryClient.getQueryState(queryKey)?.isInvalidated ?? false;
    const wasInvalidated = isInvalidated();
    loadingMore.current.add(hash);
    setLoadMoreError(null);
    fetchPage(listUrl, parentId, filter, { offset: getPageEnd(last) })
      .then((page) => {
        // A reread since the request began replaced the pages, so this one may no longer follow them.
        // A closed branch is not reread until it opens: setting its data would cancel that reread.
        const isOutdated = !wasInvalidated && isInvalidated();
        if (!isOutdated && queryClient.getQueryData(queryKey) === loaded) {
          queryClient.setQueryData<Branch>(queryKey, { pages: [...pages, page] });
        }
      })
      .catch((error: unknown) => {
        const failure = error instanceof Error ? error : new Error(String(error));
        setLoadMoreError({ filterHash, error: failure });
      })
      .finally(() => loadingMore.current.delete(hash));
  };

  // A branch whose item left the tree, such as below an archived record, has no error to show
  const shownIds = new Set([ROOT_ID]);
  nodes.forEach((node) => {
    if (!('type' in node) && node.isExpanded) {
      shownIds.add(node.id);
    }
  });
  const failed = branches.find((branch, index) => branch.error && shownIds.has(branchIds[index]));
  // The failure of a next page under an old filter says nothing about the rows on screen
  const pageError = loadMoreError?.filterHash === filterHash ? loadMoreError.error : null;
  const error = failed?.error ?? pageError;

  return {
    nodes,
    expand,
    collapse,
    loadMore,
    isLoading: branches[0].isPending,
    error,
  };
};
