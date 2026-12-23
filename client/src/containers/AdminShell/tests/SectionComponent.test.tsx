import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import {
  FIELDS,
  PAGES,
  ROOT,
  ROUTER_BASE,
  installShell,
  resetShellDom,
  restoreShell,
} from '../../../esm/tests/shellHarness';
import type { Menu, MenuEntry } from '../../../contract/types';
import { ApiRootContext } from '../ApiRootContext';
import { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { createShellRouter } from '../routes';

beforeEach(resetShellDom);

afterEach(restoreShell);

type Loaded = { default: unknown };

const hasLogged = (text: string) => {
  // eslint-disable-next-line no-console -- reads the console guard's spy
  const { calls } = vi.mocked(console.error).mock;
  return calls.some((args) => args.map(String).join(' ').includes(text));
};

const REPORTS = '/_resources/app/client/dist/reports-section.js';
const BROKEN = '/_resources/app/client/dist/broken-reports-section.js';
const SHOP = '/_resources/app/client/dist/shop-section.js';

const makeMenu = (reportsFile = REPORTS): Menu => ({
  items: [
    { ...PAGES, componentFile: reportsFile },
    { ...FIELDS, componentFile: SHOP },
  ],
});

const renderAt = (
  path: string,
  importer: (url: string) => Promise<Loaded>,
  reportsFile?: string,
) => {
  installShell(path);
  render(
    <ApiRootContext.Provider value={ROOT}>
      <ToastsProvider>
        <RouterProvider
          router={createShellRouter(makeMenu(reportsFile), ROUTER_BASE, importer)}
          future={{ v7_startTransition: true }}
        />
      </ToastsProvider>
    </ApiRootContext.Provider>,
  );
};

type SectionProps = {
  section: { title: string };
  resources: unknown;
  sectionPath: string;
  view: string | null;
  id: string | null;
};

const Section = (props: SectionProps) => (
  <p>
    {JSON.stringify({
      section: props.section.title,
      resources: props.resources,
      sectionPath: props.sectionPath,
      view: props.view,
      id: props.id,
    })}
  </p>
);

const textOf = (entry: MenuEntry, view: string | null, id: string | null) =>
  JSON.stringify({
    section: entry.title,
    resources: entry.resources,
    sectionPath: entry.url,
    view,
    id,
  });

test.each([
  { path: PAGES.url, text: textOf(PAGES, null, null) },
  { path: `${PAGES.url}edit/5`, text: textOf(PAGES, 'edit', '5') },
  { path: `${PAGES.url}edit`, text: textOf(PAGES, 'edit', null) },
  {
    path: `${FIELDS.url}${FIELDS.resources?.[0]?.name}/`,
    text: textOf(FIELDS, FIELDS.resources?.[0]?.name ?? null, null),
  },
])('a menu entry componentFile renders with its section props at $path', async ({ path, text }) => {
  const importer = (): Promise<Loaded> => Promise.resolve({ default: Section });
  renderAt(path, importer);
  expect(await screen.findByText(text)).toBeTruthy();
  expect(screen.getByRole('navigation')).toBeTruthy();
  expect(screen.queryByText('This section is not available yet.')).toBeNull();
});

test('a section file that fails to import keeps the menu and logs the URL', async () => {
  expectConsole('error', 'reports-section.js');
  expectConsole('error', /The above error occurred/);
  const importer = vi.fn<(url: string) => Promise<Loaded>>(() =>
    Promise.reject(new Error('no such file')),
  );
  renderAt(PAGES.url, importer, BROKEN);
  await waitFor(() => expect(hasLogged('reports-section.js')).toBe(true));
  const navigation = screen.getByRole('navigation');
  expect(within(navigation).getByRole('link', { name: PAGES.title })).toBeTruthy();
});

test('a section opens its own file after another section failed', async () => {
  expectConsole('error', 'reports-section.js');
  expectConsole('error', /The above error occurred/);
  const importer = vi.fn<(url: string) => Promise<Loaded>>((url) =>
    url === SHOP
      ? Promise.resolve({ default: Section })
      : Promise.reject(new Error('no such file')),
  );
  renderAt(PAGES.url, importer, BROKEN);
  expect(await screen.findByText('This section is not available yet.')).toBeTruthy();
  fireEvent.click(
    within(screen.getByRole('navigation')).getByRole('link', {
      name: FIELDS.title,
    }),
  );
  expect(await screen.findByText(new RegExp(`"section":"${FIELDS.title}"`))).toBeTruthy();
});
