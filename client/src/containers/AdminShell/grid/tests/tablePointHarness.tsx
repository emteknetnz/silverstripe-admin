import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { expect, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { FormField, PagedList } from '../../../../contract/types';
import {
  API_URL,
  FIELDS,
  RECORDS,
  ROOT,
  addressOf,
  installShell,
  json,
  urlOf,
} from '../../../../esm/tests/shellHarness';
import { RelationGrid } from '../RelationGrid';

export const RECORDS_PATH = addressOf(RECORDS);
export const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
export const LIST = readFixture<PagedList>('paged-list.fields-records');
export const [FIRST, SECOND] = LIST.items;
export const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
export const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
export const STUB_URL = '/_resources/app/client/dist/table-point-probe.js';
const stubUrl = (index: number) => STUB_URL.replace('.js', `-${index}.js`);

export type Extension = Record<string, unknown>;
export type Call = { method: string; path: string; headers: Headers; body: unknown };

/** Puts a fake extension module in the cache of the module copies loaded after the module reset */
export const seed = async (url: string, extension: Extension) => {
  const { loadModule } = await import('../../../../lib/modules/moduleLoader');
  return loadModule(url, () => Promise.resolve({ default: extension }));
};

/** The `callApi` an add-on imports, from the copy of the library the booted shell uses */
export const importCallApi = async () => (await import('../../../../esm/library')).callApi;

export const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

export const waitForBodyRows = (count = 2) => waitFor(() => expect(bodyRows()).toHaveLength(count));

export const headerCells = () => screen.getAllByRole('columnheader');

export const lastOf = <T,>(items: T[]) => items[items.length - 1];

type Replies = Record<string, () => Response | Promise<Response>>;

/** Boots the shell on the records list, with the stubs, in order, as its resource extensions */
export const bootList = async (
  stubs: Extension | Extension[],
  { list = LIST, replies = {} }: { list?: PagedList; replies?: Replies } = {},
) => {
  const extensions = [stubs].flat();
  await Promise.all(extensions.map((extension, index) => seed(stubUrl(index), extension)));
  const shell = installShell(RECORDS_ROUTE);
  const root = structuredClone(ROOT);
  root.modules.admin.resources[RECORDS] = {
    ...structuredClone(root.modules.admin.resources[RECORDS]),
    extensions: extensions.map((_extension, index) => stubUrl(index)),
  };
  shell.answerWith(API_URL, () => json(200, root));
  const gets: URL[] = [];
  const calls: Call[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    const method = init?.method ?? 'GET';
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, path: url.pathname, headers: new Headers(init?.headers), body });
    const reply = replies[`${method} ${url.pathname}`];
    if (reply) {
      return reply();
    }
    if (url.pathname !== RECORDS_PATH) {
      return original!(input, init);
    }
    gets.push(url);
    return json(200, { ...list, offset: Number(url.searchParams.get('offset') ?? 0) });
  });
  const { bootShell } = await import('../../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { gets, calls };
};

/** A copy of a recorded field whose relation has these keys changed */
export const withRelation = (field: FormField, changes: Record<string, unknown>): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, ...changes } } };
};

export const renderGrid = (field: FormField) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RelationGrid
        {...field}
        value={undefined}
        onChange={vi.fn()}
        onBlur={vi.fn()}
        message={null}
        readOnly={field.readOnly}
        describedBy={undefined}
      />
    </QueryClientProvider>,
  );
