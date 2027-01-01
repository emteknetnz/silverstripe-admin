import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { DirtyRegistryProvider } from '../../../lib/form/dirty';
import ToastsContainer, { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { FormEditScreen } from '../FormEditScreen';
import { UnsavedGuard } from '../UnsavedGuard';
import { findTitleBox, titleBox, type } from './formEditTypingHarness';
import { makeClient, setUpApi } from './recordActionsHarness';
import { EDIT, RECORD_URL, editAnswers, seedFieldFiles, stubApi } from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const WARNING = 'You have unsaved changes. Leave this page?';
const SCREEN_B = 'screen B';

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

/** Renders the form at `/a` of a data router with the guard, types a title and gives the router */
const openDirty = async (initialEntries: string[] = ['/a'], initialIndex = 0) => {
  vi.stubGlobal('Request', StubRequest);
  setUpApi();
  await seedFieldFiles(EDIT);
  const api = stubApi(editAnswers());
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <DirtyRegistryProvider>
            <UnsavedGuard />
            <Outlet />
          </DirtyRegistryProvider>
        ),
        children: [
          { path: 'a', element: <FormEditScreen recordUrl={RECORD_URL} /> },
          { path: 'b', element: <p>{SCREEN_B}</p> },
        ],
      },
    ],
    {
      initialEntries,
      initialIndex,
      future: {
        v7_relativeSplatPath: true,
        v7_fetcherPersist: true,
        v7_normalizeFormMethod: true,
        v7_partialHydration: true,
        v7_skipActionErrorRevalidation: true,
      },
    },
  );
  render(
    <QueryClientProvider client={makeClient()}>
      <ToastsProvider>
        <RouterProvider router={router} future={{ v7_startTransition: true }} />
        <ToastsContainer />
      </ToastsProvider>
    </QueryClientProvider>,
  );
  await findTitleBox();
  type(titleBox(), 'Typed title');
  return { api, router };
};

type Router = ReturnType<typeof createMemoryRouter>;

const go = async (move: () => Promise<void>) => {
  await act(async () => {
    await move();
  });
};

const expectAsked = async (router: Router) => {
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText(WARNING)).toBeTruthy();
  expect(router.state.location.pathname).toBe('/a');
  return dialog;
};

test('a replaced query asks nothing and the form keeps its text', async () => {
  const { api, router } = await openDirty();
  await go(() => router.navigate('/a?sort=-Title&offset=50', { replace: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(router.state.location.search).toBe('?sort=-Title&offset=50');
  expect(titleBox().value).toBe('Typed title');
  expect(api.callsTo('GET', RECORD_URL)).toHaveLength(1);
  await go(() => router.navigate('/a', { replace: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(router.state.location.search).toBe('');
  await go(() => router.navigate('/b'));
  await expectAsked(router);
});

test.each([
  {
    move: 'a pushed query',
    entries: ['/a'],
    index: 0,
    leave: (router: Router) => router.navigate('/a?sort=Title'),
  },
  {
    move: 'another path pushed',
    entries: ['/a'],
    index: 0,
    leave: (router: Router) => router.navigate('/b'),
  },
  {
    move: 'another path replaced',
    entries: ['/a'],
    index: 0,
    leave: (router: Router) => router.navigate('/b', { replace: true }),
  },
  {
    move: 'Back to another path',
    entries: ['/b', '/a'],
    index: 1,
    leave: (router: Router) => router.navigate(-1),
  },
  {
    move: 'Back to the same path with another query',
    entries: ['/a?offset=50', '/a'],
    index: 1,
    leave: (router: Router) => router.navigate(-1),
  },
])('an edited form asks before $move', async ({ entries, index, leave }) => {
  const { router } = await openDirty(entries, index);
  await go(() => leave(router));
  const dialog = await expectAsked(router);
  expect(router.state.location.search).toBe('');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Stay' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(titleBox().value).toBe('Typed title');
});
