import { useQueryClient } from '@tanstack/react-query';
import type { LightItem } from '../../../contract/types';

/** What a list point's extension reads and calls about the grid's list, as `specs/js-extensions.md` defines */
export type ListContext = {
  /** The absolute API path of the list */
  list: string;
  query: { q: string; sort: string };
  selection: readonly LightItem[];
  /** Marks every query of the list stale and resolves once the shown page is read again */
  refresh: () => Promise<void>;
  clearSelection: () => void;
};

/** The list context of a grid, built on each render for the list points */
export const useListContext = (
  list: string,
  query: { q: string; sort: string },
  selection: { rows: readonly LightItem[]; clear: () => void },
): ListContext => {
  const queryClient = useQueryClient();
  return {
    list,
    query: { q: query.q, sort: query.sort },
    selection: selection.rows,
    refresh: () => queryClient.invalidateQueries({ queryKey: ['list', list] }),
    clearSelection: selection.clear,
  };
};

/**
 * What the grid does once an action's `onClick` has run: when it returned a promise, wait for it,
 * read the list again and, for a bulk action, clear the selection. A result that is no promise changes nothing.
 */
export const settleAction = async (result: unknown, context: ListContext, isBulk = false) => {
  if (!(result instanceof Promise)) {
    return;
  }
  await result;
  await context.refresh();
  if (isBulk) {
    context.clearSelection();
  }
};
