import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  Link,
  Outlet,
  RouterProvider,
  createMemoryRouter,
  type RouteObject,
} from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ApiRoot, Menu } from '../../../contract/types';
import { readFixture } from '../../../contract/tests/readFixture';
import { DirtyRegistryProvider, useReportDirty } from '../../../lib/form/dirty';
import { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { ApiRootContext } from '../ApiRootContext';
import { Layout } from '../Layout';
import { UnsavedGuard } from '../UnsavedGuard';

// jsdom has no Request, and the data router needs one.
class StubRequest {
  readonly url: string;
  readonly method: string;
  readonly signal: AbortSignal | null | undefined;
  readonly headers: Headers;

  constructor(input: unknown, init?: RequestInit) {
    this.url = String(input);
    this.method = init?.method ?? 'GET';
    this.signal = init?.signal;
    this.headers = new Headers(init?.headers);
  }
}

beforeEach(() => {
  vi.stubGlobal('Request', StubRequest);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SCREEN_A = 'screen A';
const SCREEN_B = 'screen B';
const MAKE_CLEAN = 'make clean';
const TO_B = 'to B';

const ScreenA = ({ isInitiallyDirty }: { isInitiallyDirty: boolean }) => {
  const [isDirty, setDirty] = useState(isInitiallyDirty);
  useReportDirty('form-a', isDirty);
  return (
    <>
      <p>{SCREEN_A}</p>
      <button type="button" onClick={() => setDirty(false)}>
        {MAKE_CLEAN}
      </button>
      <Link to="/b">{TO_B}</Link>
    </>
  );
};

const childRoutes = (isDirty: boolean): RouteObject[] => [
  { path: 'a', element: <ScreenA isInitiallyDirty={isDirty} /> },
  { path: 'b', element: <p>{SCREEN_B}</p> },
];

const guardTree = (isDirty: boolean): RouteObject[] => [
  {
    path: '/',
    element: (
      <DirtyRegistryProvider>
        <UnsavedGuard />
        <Outlet />
      </DirtyRegistryProvider>
    ),
    children: childRoutes(isDirty),
  },
];

const createRouter = (routes: RouteObject[], initialEntries = ['/a'], initialIndex?: number) =>
  createMemoryRouter(routes, {
    initialEntries,
    initialIndex,
    future: {
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  });

const mount = (router: ReturnType<typeof createRouter>) =>
  render(<RouterProvider router={router} future={{ v7_startTransition: true }} />);

const fireBeforeUnload = (): Event => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event;
};

const navigateTo = async (router: ReturnType<typeof createRouter>, to: string | number) => {
  await act(async () => {
    if (typeof to === 'number') {
      await router.navigate(to);
    } else {
      await router.navigate(to);
    }
  });
};

const DIALOG_TEXT = 'You have unsaved changes. Leave this page?';

test('beforeunload asks to confirm only while the registry is dirty', async () => {
  const user = userEvent.setup();
  mount(createRouter(guardTree(true)));
  expect(fireBeforeUnload().defaultPrevented).toBe(true);
  await user.click(screen.getByRole('button', { name: 'make clean' }));
  expect(fireBeforeUnload().defaultPrevented).toBe(false);
});

test('a clean registry blocks nothing', async () => {
  const user = userEvent.setup();
  const router = createRouter(guardTree(false));
  mount(router);
  expect(fireBeforeUnload().defaultPrevented).toBe(false);
  await user.click(screen.getByRole('link', { name: 'to B' }));
  expect(screen.getByText('screen B')).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(router.state.location.pathname).toBe('/b');
});

test('a dirty registry blocks a link to another path and shows the dialog', async () => {
  const user = userEvent.setup();
  const router = createRouter(guardTree(true));
  mount(router);
  await user.click(screen.getByRole('link', { name: 'to B' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText(DIALOG_TEXT)).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Leave' })).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Stay' })).toBeTruthy();
  expect(screen.getByText('screen A')).toBeTruthy();
  expect(screen.queryByText('screen B')).toBeNull();
  expect(router.state.location.pathname).toBe('/a');
});

test('Leave proceeds to the blocked location', async () => {
  const user = userEvent.setup();
  const router = createRouter(guardTree(true));
  mount(router);
  await user.click(screen.getByRole('link', { name: 'to B' }));
  await user.click(screen.getByRole('button', { name: 'Leave' }));
  expect(screen.getByText('screen B')).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(router.state.location.pathname).toBe('/b');
});

test('Stay keeps the screen and the next navigation is blocked again', async () => {
  const user = userEvent.setup();
  const router = createRouter(guardTree(true));
  mount(router);
  await user.click(screen.getByRole('link', { name: 'to B' }));
  await user.click(screen.getByRole('button', { name: 'Stay' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('screen A')).toBeTruthy();
  expect(router.state.location.pathname).toBe('/a');
  await user.click(screen.getByRole('link', { name: 'to B' }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(router.state.location.pathname).toBe('/a');
});

test('a dirty registry blocks a change of query string but not of the hash alone', async () => {
  const user = userEvent.setup();
  const router = createRouter(guardTree(true));
  mount(router);
  await navigateTo(router, '/a?q=1');
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(router.state.location.search).toBe('');
  await user.click(screen.getByRole('button', { name: 'Stay' }));
  await navigateTo(router, '/a#top');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(router.state.location.hash).toBe('#top');
  expect(router.state.location.pathname).toBe('/a');
  expect(router.state.location.search).toBe('');
});

test('the back button is blocked too', async () => {
  const user = userEvent.setup();
  const router = createRouter(guardTree(true), ['/b', '/a'], 1);
  mount(router);
  await navigateTo(router, -1);
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(router.state.location.pathname).toBe('/a');
  await user.click(screen.getByRole('button', { name: 'Leave' }));
  expect(screen.getByText('screen B')).toBeTruthy();
  expect(router.state.location.pathname).toBe('/b');
});

test('the shell layout holds the registry and the guard', async () => {
  const user = userEvent.setup();
  const menu = readFixture<Menu>('menu.shell');
  const apiRoot = readFixture<ApiRoot>('api-root.shell');
  const router = createRouter([
    {
      path: '/',
      element: <Layout menu={menu} routerBase="" />,
      children: childRoutes(true),
    },
  ]);
  render(
    <ApiRootContext.Provider value={apiRoot}>
      <ToastsProvider>
        <RouterProvider router={router} future={{ v7_startTransition: true }} />
      </ToastsProvider>
    </ApiRootContext.Provider>,
  );
  expect(fireBeforeUnload().defaultPrevented).toBe(true);
  await user.click(screen.getByRole('link', { name: 'to B' }));
  expect(within(screen.getByRole('dialog')).getByText(DIALOG_TEXT)).toBeTruthy();
  expect(screen.getByText('screen A')).toBeTruthy();
});

// user-event sends keyCode 0 and reactstrap closes on keyCode 27, so the key press is fired by hand
const pressEscape = () =>
  fireEvent.keyUp(document.activeElement!, { key: 'Escape', code: 'Escape', keyCode: 27 });

const waitForFocusInDialog = () =>
  waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));

test('the dialog takes focus when it opens and has a heading', async () => {
  const user = userEvent.setup();
  mount(createRouter(guardTree(true)));
  await user.click(screen.getByRole('link', { name: 'to B' }));
  const dialog = screen.getByRole('dialog');
  await waitForFocusInDialog();
  expect(within(dialog).getAllByRole('heading').length).toBeGreaterThanOrEqual(1);
  expect(within(dialog).getByText(DIALOG_TEXT)).toBeTruthy();
});

test('Stay returns focus to the link that started the navigation', async () => {
  const user = userEvent.setup();
  const router = createRouter(guardTree(true));
  mount(router);
  const link = screen.getByRole('link', { name: 'to B' });
  await user.click(link);
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stay' }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(link);
  });
  expect(router.state.location.pathname).toBe('/a');
});

test('Escape means Stay', async () => {
  const user = userEvent.setup();
  const router = createRouter(guardTree(true));
  mount(router);
  const link = screen.getByRole('link', { name: 'to B' });
  await user.click(link);
  await waitForFocusInDialog();
  pressEscape();
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(link);
  });
  expect(screen.getByText('screen A')).toBeTruthy();
  expect(screen.queryByText('screen B')).toBeNull();
  expect(router.state.location.pathname).toBe('/a');
  await user.click(link);
  expect(screen.getByRole('dialog')).toBeTruthy();
});

test('the dialog close button means Stay', async () => {
  const user = userEvent.setup();
  const router = createRouter(guardTree(true));
  mount(router);
  await user.click(screen.getByRole('link', { name: 'to B' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(router.state.location.pathname).toBe('/a');
  expect(screen.getByText('screen A')).toBeTruthy();
  expect(screen.queryByText('screen B')).toBeNull();
});
