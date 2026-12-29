import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { PagedList } from '../../../contract/types';
import { callApi } from '../../../lib/api/api';

export type ListChanges = { offset?: number; sort?: string; q?: string };

export type ListState = {
  offset: number;
  /** A column name, with a leading `-` for descending; empty when unsorted */
  sort: string;
  q: string;
  setState: (changes: ListChanges) => void;
};

export type UseListOptions = {
  listUrl: string;
  state: ListState;
  pageSize: number;
  /** Sent as `filter[<name>]=<value>` with every read */
  filter?: Record<string, string>;
};

export const setFilterParams = (params: URLSearchParams, filter: Record<string, string> = {}) =>
  Object.entries(filter).forEach(([name, value]) => params.set(`filter[${name}]`, value));

/** The list state kept in the URL: a value at its default is left out, and a change replaces the history entry */
export const useUrlListState = (): ListState => {
  const [searchParams, setSearchParams] = useSearchParams();
  const parsedOffset = Number.parseInt(searchParams.get('offset') ?? '', 10);
  const setState = useCallback(
    (changes: ListChanges) =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          Object.entries(changes).forEach(([key, value]) => {
            if (value === '' || value === 0) {
              next.delete(key);
            } else {
              next.set(key, String(value));
            }
          });
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );
  return {
    offset: parsedOffset > 0 ? parsedOffset : 0,
    sort: searchParams.get('sort') ?? '',
    q: searchParams.get('q') ?? '',
    setState,
  };
};

/** The list state kept in the component, for a list inside a form: the URL is not touched */
export const useLocalListState = (): ListState => {
  const [values, setValues] = useState({ offset: 0, sort: '', q: '' });
  const setState = useCallback(
    (changes: ListChanges) => setValues((previous) => ({ ...previous, ...changes })),
    [],
  );
  return { ...values, setState };
};

export const useList = ({ listUrl, state, pageSize, filter }: UseListOptions) => {
  const { offset, sort, q, setState } = state;
  const { data, error, isPlaceholderData, isFetching } = useQuery({
    queryKey: ['list', listUrl, offset, q, sort, ...(filter ? [filter] : [])],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        limit: String(pageSize),
        offset: String(offset),
      });
      if (sort !== '') {
        params.set('sort', sort);
      }
      if (q !== '') {
        params.set('q', q);
      }
      setFilterParams(params, filter);
      const body = await callApi<PagedList>('GET', `${listUrl}?${params.toString()}`, {
        signal,
      });
      if (body === null) {
        throw new Error(`The API sent no body for ${listUrl}`);
      }
      return body;
    },
    retry: false,
    placeholderData: (previous) => previous,
  });

  const total = data?.total ?? 0;
  const itemCount = data?.items.length ?? 0;
  const lastPageOffset = Math.floor((total - 1) / pageSize) * pageSize;
  useEffect(() => {
    // Equal offsets would change the state to the same value again, forever
    if (data && !isPlaceholderData && itemCount === 0 && total > 0 && lastPageOffset < offset) {
      setState({ offset: lastPageOffset });
    }
  }, [data, isPlaceholderData, itemCount, offset, total, lastPageOffset, setState]);

  return { data, error, isPlaceholderData, isFetching, total };
};
