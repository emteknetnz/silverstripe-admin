import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ErrorItem, PagedList } from '../../../../contract/types';
import { answerApi, readCalls } from '../../../../fields/tests/pickerHarness';
import { Tree } from '../Tree';
import { useTreeData } from '../useTreeData';
import type { TreeItemNode, TreeRow } from '../useTreeData';

export const LIST_URL = '/admin/api/cms/pages';

export type TreeDataProps = {
  activeId?: number | null;
  ancestors?: number[];
  queryKeyPrefix?: string[];
};

export type Request = { method: string; path: string; query: Record<string, string> };

export const rootRequest = (query: Record<string, string> = {}): Request => ({
  method: 'GET',
  path: LIST_URL,
  query: { 'filter[ParentID]': '0', limit: '100', ...query },
});

export const childrenRequest = (parentId: number, query: Record<string, string> = {}): Request => ({
  method: 'GET',
  path: `${LIST_URL}/${parentId}/children`,
  query: { limit: '100', ...query },
});

const toRequest = (method: string, url: URL): Request => ({
  method,
  path: url.pathname,
  query: Object.fromEntries(url.searchParams),
});

const toKey = ({ method, path, query }: Request): string =>
  JSON.stringify([method, path, Object.entries(query).sort(([a], [b]) => a.localeCompare(b))]);

export type Route = [Request, () => unknown];

/** Answers only the given requests, and forgets the calls made before. */
export const answerRoutes = (routes: Route[]) => {
  answerApi((method, url) => {
    const key = toKey(toRequest(method, url));
    const route = routes.find(([request]) => toKey(request) === key);
    if (route === undefined) {
      throw new Error(`Unexpected request ${method} ${url.pathname}${url.search}`);
    }
    return route[1]();
  });
};

export const readRequests = (): Request[] =>
  readCalls().map(({ method, url }) => toRequest(method, url));

export const createDeferred = <T,>() => {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

type ListOptions = { offset?: number; total?: number; parents?: number[] };

export const createList = (
  ids: number[],
  { offset = 0, total = offset + ids.length, parents = [] }: ListOptions = {},
): PagedList => {
  const recorded = readFixture<PagedList>('paged-list.pages-root');
  const [template] = recorded.items;
  return {
    ...recorded,
    items: ids.map((id) => ({
      ...template,
      ID: id,
      Title: `Page ${id}`,
      meta: { ...template.meta, hasChildren: parents.includes(id) },
    })),
    offset,
    total,
    limit: 100,
  };
};

export const readInvalidPagingErrors = (): ErrorItem[] =>
  readFixture<{ errors: ErrorItem[] }>('error.pages-at-invalid').errors;

export const renderTreeData = (initialProps: TreeDataProps = {}) => {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const view = renderHook(
    ({ activeId, ancestors, queryKeyPrefix }: TreeDataProps) =>
      useTreeData({
        listUrl: LIST_URL,
        activeId,
        // New arrays on each render, as a caller with inline arrays passes
        ...(ancestors ? { ancestors: [...ancestors] } : {}),
        ...(queryKeyPrefix ? { queryKeyPrefix: [...queryKeyPrefix] } : {}),
      }),
    { initialProps, wrapper },
  );
  return { ...view, queryClient };
};

export const rowIds = (nodes: TreeRow[]): Array<number | string> =>
  nodes.map((node) => ('type' in node ? `more:${node.parentId}` : node.id));

export const findRow = (nodes: TreeRow[], id: number): TreeItemNode | undefined =>
  nodes.find((node): node is TreeItemNode => !('type' in node) && node.id === id);

const restores: Array<() => void> = [];

export const mockProperty = (name: string, descriptor: PropertyDescriptor) => {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, name);
  Object.defineProperty(HTMLElement.prototype, name, { configurable: true, ...descriptor });
  restores.push(() => {
    if (original) {
      Object.defineProperty(HTMLElement.prototype, name, original);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, name);
    }
  });
};

/** Undoes every `mockProperty`, for an `afterEach` */
export const restoreProperties = () => {
  restores
    .splice(0)
    .reverse()
    .forEach((restore) => restore());
};

// jsdom gives every element no size, and the virtualiser renders no row without one
export const mockSize = (height: number) => {
  mockProperty('offsetHeight', { get: () => height });
  mockProperty('clientHeight', { get: () => height });
  mockProperty('offsetWidth', { get: () => 800 });
  mockProperty('clientWidth', { get: () => 800 });
};

export const renderTree = (props: Partial<ComponentProps<typeof Tree>> = {}) => {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const view = render(<Tree listUrl={LIST_URL} label="Pages" {...props} />, { wrapper });
  return { ...view, queryClient };
};

/** For a module that may not import `@tanstack/*` */
export const renderWithQueryClient = (ui: ReactElement) => {
  const queryClient = new QueryClient();
  return render(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
};

export const getItem = (title: string) => screen.getByRole('treeitem', { name: title });
export const findItem = (title: string) => screen.findByRole('treeitem', { name: title });

// With every rect 100 high, these are the upper edge, the middle and the lower edge of a row.
// The library counts the lower edge of an item with open children as its middle.
export const UPPER = 10;
export const MIDDLE = 50;
export const LOWER = 90;

// jsdom has no DragEvent, and `fireEvent.dragOver` loses `clientY`
const fireDragEvent = (element: HTMLElement, type: string, clientY: number) =>
  fireEvent(
    element,
    new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 500, clientY }),
  );

/** Drags one element onto another, and tells whether the hover was accepted */
export const drag = async (from: HTMLElement, to: HTMLElement, clientY: number) => {
  fireDragEvent(from, 'dragstart', clientY);
  fireDragEvent(to, 'dragenter', clientY);
  const isAccepted = !fireDragEvent(to, 'dragover', clientY);
  // The library updates its state after a drop in a microtask and a timer
  await act(async () => {
    fireDragEvent(to, 'drop', clientY);
    await new Promise((done) => setTimeout(done, 50));
  });
  fireDragEvent(from, 'dragend', clientY);
  return isAccepted;
};
