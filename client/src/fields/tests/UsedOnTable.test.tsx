import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { QueryHost, buildDefaults } from '../../containers/AdminShell/form/tests/formHarness';
import SchemaForm from '../../containers/AdminShell/form/SchemaForm';
import { readFixture } from '../../contract/tests/readFixture';
import type { FormSchemaAnswer, UsageList } from '../../contract/types';
import { flush, json, urlOf } from '../../esm/tests/shellHarness';
import { configureApi } from '../../lib/api/api';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import type { Importer } from '../../lib/modules/moduleLoader';
import type { FieldProps } from '../types';
import { getFixtureField } from './fixtureField';

// A glob, so that a component that does not exist fails each test and not the import
const modules = import.meta.glob<{ default: ComponentType<FieldProps> }>('../UsedOnTable.tsx');

const loadComponent = async () => {
  const load = modules['../UsedOnTable.tsx'];
  if (load === undefined) {
    throw new Error('UsedOnTable.tsx does not exist');
  }
  return (await load()).default;
};

const NOT_USED = 'This file is currently not in use.';

const usagePath = (id: number) => `/site/admin/api/assets/files/${id}/usage`;

const readUsage = () => readFixture<UsageList>('usage-list.files-file');

const listOf = (...titles: string[]): UsageList => {
  const [template] = readUsage().items;
  return {
    items: titles.map((title, index) => ({ ...template, ID: index + 1, title })),
    total: titles.length,
  };
};

const holdResponse = () => {
  let release: (response: Response) => void = () => {};
  const response = new Promise<Response>((resolve) => {
    release = resolve;
  });
  return {
    answer: () => response,
    send: (body: unknown) => release(json(200, body)),
  };
};

/** Stubs `fetch` to answer only the reads of the given paths, and returns the requests it got */
const stubUsage = (routes: Record<string, () => Response | Promise<Response>>) => {
  const requests: string[] = [];
  configureApi({ apiUrl: '/site/admin/api', csrfToken: 'token', baseUrl: '/site/' });
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input, init) => {
      const url = new URL(urlOf(input), 'http://x');
      const request = `${init?.method ?? 'GET'} ${url.pathname}${url.search}`;
      requests.push(request);
      const route = routes[url.pathname];
      if (route === undefined || (init?.method ?? 'GET') !== 'GET') {
        throw new Error(`Unexpected request ${request}`);
      }
      return route();
    }),
  );
  return requests;
};

// jsdom has no IntersectionObserver: an element shows unless it or a parent is `hidden`
class StubIntersectionObserver {
  private readonly targets = new Set<Element>();
  private readonly watcher: MutationObserver;
  private readonly callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    this.watcher = new MutationObserver(() =>
      this.targets.forEach((target) => this.report(target)),
    );
    this.watcher.observe(document, { subtree: true, attributeFilter: ['hidden'] });
  }

  observe(target: Element) {
    this.targets.add(target);
    // Not during the effect that observes, where `act()` cannot run
    queueMicrotask(() => this.report(target));
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
    this.watcher.disconnect();
  }

  private report(target: Element) {
    if (!this.targets.has(target)) {
      return;
    }
    const isIntersecting = target.closest('[hidden]') === null;
    const entry = { target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 };
    act(() => {
      // The component reads only these members of the entry and none of the observer
      // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
      this.callback([entry as unknown as IntersectionObserverEntry], this as never);
    });
  }
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', StubIntersectionObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

/** Renders the field alone; `record` is the part of the record's address below `/api/` */
const renderField = async (record: string | undefined) => {
  const Component = await loadComponent();
  const { field } = getFixtureField('UsedOnTable', 'form-schema.files-file');
  const build = (next: string | undefined) => (
    <QueryHost>
      <FormStateProvider defaultValues={{}} onSubmit={() => Promise.resolve(undefined)}>
        <Component
          {...field}
          record={next}
          value=""
          onChange={() => {}}
          onBlur={() => {}}
          message={null}
          readOnly={false}
          describedBy={undefined}
        />
      </FormStateProvider>
    </QueryHost>
  );
  const { container, rerender, unmount } = render(build(record));
  return { container, unmount, rerender: (next: string) => rerender(build(next)) };
};

const readRows = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    );

test('the records that use the file are listed', async () => {
  const usage = readUsage();
  const [recorded] = usage.items;
  const items = [
    recorded,
    { ...recorded, ID: 91, title: 'Banner', type: 'Banner block', links: {} },
    { ...recorded, ID: 92, title: 'Notes', type: 'Note', links: { self: '/admin/api/notes/92' } },
  ];
  const requests = stubUsage({ [usagePath(6)]: () => json(200, { items, total: 3 }) });
  await renderField('assets/files/6');
  expect(await screen.findByRole('table')).toBeTruthy();
  await flush();
  expect(screen.getAllByRole('table')).toHaveLength(1);
  expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
    'Used on',
    'Type',
  ]);
  expect(readRows()).toEqual([
    [recorded.title, recorded.type],
    ['Banner', 'Banner block'],
    ['Notes', 'Note'],
  ]);
  const link = screen.getByRole('link', { name: recorded.title });
  expect(link.getAttribute('href')).toBe(recorded.links.edit);
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(requests).toEqual([`GET ${usagePath(6)}`]);
});

test('a file that nothing uses says so', async () => {
  const held = holdResponse();
  stubUsage({ [usagePath(6)]: held.answer });
  await renderField('assets/files/6');
  expect(await screen.findByText('Loading...')).toBeTruthy();
  expect(screen.queryByText(NOT_USED)).toBeNull();
  held.send({ items: [], total: 0 });
  expect(await screen.findByText(NOT_USED)).toBeTruthy();
  expect(screen.queryByRole('table')).toBeNull();
});

test('a read that fails shows its message', async () => {
  stubUsage({ [usagePath(6)]: () => json(404, readFixture('error.files-not-found')) });
  await renderField('assets/files/6');
  const message = await screen.findByText('The resource does not exist.');
  expect(message.closest('[role="alert"]')).not.toBeNull();
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.queryByText(NOT_USED)).toBeNull();
});

test('a new record shows nothing', async () => {
  const requests = stubUsage({});
  const { container } = await renderField(undefined);
  await flush();
  expect(requests).toEqual([]);
  expect(container.textContent).toBe('');
});

/** Gives the component for `url` and an empty one for every other file */
const importerFor = (url: string, Component: ComponentType<FieldProps>): Importer => {
  return (next) => Promise.resolve({ default: next === url ? Component : () => null });
};

const setFieldFile = (fields: FormSchemaAnswer['schema']['fields'], url: string) => {
  fields.forEach((field) => {
    if (field.name === 'UsedOnTable') {
      field.componentFile = url;
    }
    setFieldFile(field.children ?? [], url);
  });
};

test('the list is read when its tab first opens, and once', async () => {
  const url = '/test/fields/UsedOnTable.js';
  const schema = structuredClone(readFixture<FormSchemaAnswer>('form-schema.files-file'));
  setFieldFile(schema.schema.fields, url);
  const requests = stubUsage({ [usagePath(6)]: () => json(200, listOf('Old page')) });
  const Component = await loadComponent();
  render(
    <QueryHost>
      <FormStateProvider
        defaultValues={buildDefaults(schema)}
        onSubmit={() => Promise.resolve(undefined)}
      >
        <SchemaForm
          schema={schema}
          record="assets/files/6"
          importer={importerFor(url, Component)}
        />
      </FormStateProvider>
    </QueryHost>,
  );
  const usedOn = await screen.findByRole('tab', { name: 'Used on' });
  await flush();
  expect(requests).toEqual([]);
  await userEvent.click(usedOn);
  expect(await screen.findByRole('table')).toBeTruthy();
  expect(requests).toEqual([`GET ${usagePath(6)}`]);
  await userEvent.click(screen.getByRole('tab', { name: 'Details' }));
  await flush();
  await userEvent.click(usedOn);
  await flush();
  expect(screen.getByRole('table')).toBeTruthy();
  expect(requests).toEqual([`GET ${usagePath(6)}`]);
});

test.each<{ name: string; isHeld: boolean }>([
  { name: 'the answer for the first record came', isHeld: false },
  { name: 'the answer for the first record comes late', isHeld: true },
])('another record shows its own list only, when $name', async ({ isHeld }) => {
  const held = holdResponse();
  stubUsage({
    [usagePath(6)]: isHeld ? held.answer : () => json(200, listOf('Old page')),
    [usagePath(7)]: () => json(200, listOf('New page')),
  });
  const field = await renderField('assets/files/6');
  await (isHeld ? flush() : screen.findByText('Old page'));
  field.rerender('assets/files/7');
  expect(screen.queryByText('Old page')).toBeNull();
  expect(await screen.findByText('New page')).toBeTruthy();
  if (isHeld) {
    held.send(listOf('Old page'));
    await flush();
  }
  expect(screen.queryByText('Old page')).toBeNull();
  expect(screen.getByText('New page')).toBeTruthy();
});

test('an answer after the field went away renders nothing', async () => {
  const held = holdResponse();
  const requests = stubUsage({ [usagePath(6)]: held.answer });
  const field = await renderField('assets/files/6');
  await waitFor(() => expect(requests).toHaveLength(1));
  field.unmount();
  held.send(listOf('Old page'));
  await flush();
  expect(document.body.textContent).toBe('');
});
