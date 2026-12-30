import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { expect, vi } from 'vitest';
import { FIELDS, RECORDS } from '../../../esm/tests/shellHarness';
import { DirtyRegistryProvider } from '../../../lib/form/dirty';
import { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { RecordScreen } from '../RecordScreen';
import { UnsavedGuard } from '../UnsavedGuard';
import {
  findDescriptionBox,
  findTitleBox,
  release,
  reply,
  stored,
  titleBox,
} from './formEditTypingHarness';
import { makeClient, setUpApi, withEtag } from './recordActionsHarness';
import {
  CREATED,
  CREATE_URL,
  NEW,
  RECORD_URL,
  SCHEMA_URL,
  answer,
  answerKey,
  createAnswers,
  defer,
  seedFieldFiles,
  stubApi,
  type Answers,
} from './recordHarness';

export const LIST_PATH = `/fields/${RECORDS}`;
export const NEW_PATH = `${LIST_PATH}/new`;
export const RECORD_PATH = `${LIST_PATH}/${CREATED.ID}`;
export const UNSAVED = 'You have unsaved changes. Leave this page?';
export const POST_CREATE = answerKey('POST', CREATE_URL);
const OPEN_RECORD = 'Open record';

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

const makeRouter = () => {
  const screenProps = {
    section: 'fields',
    resource: RECORDS,
    module: FIELDS.resources?.[0].module ?? '',
    title: FIELDS.resources?.[0].title ?? '',
    singular: FIELDS.resources?.[0].singular ?? '',
    resources: FIELDS.resources ?? [],
  };
  return createMemoryRouter(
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
          {
            path: `fields/${RECORDS}/new`,
            element: <RecordScreen {...screenProps} mode="create" />,
          },
          { path: `fields/${RECORDS}/:id`, element: <RecordScreen {...screenProps} mode="edit" /> },
          { path: `fields/${RECORDS}`, element: <Link to={RECORD_PATH}>{OPEN_RECORD}</Link> },
        ],
      },
    ],
    {
      initialEntries: [NEW_PATH],
      future: {
        v7_relativeSplatPath: true,
        v7_fetcherPersist: true,
        v7_normalizeFormMethod: true,
        v7_partialHydration: true,
        v7_skipActionErrorRevalidation: true,
      },
    },
  );
};

/** The record screen at the create address of a data router, with the POST held */
export const openCreate = async (
  overrides: Answers = {},
  schemas: Parameters<typeof seedFieldFiles> = [],
) => {
  await seedFieldFiles(NEW, stored('One', '"n1"'), ...schemas);
  const held = defer();
  const api = stubApi({
    ...createAnswers(),
    [POST_CREATE]: () => held.pending,
    [answerKey('GET', RECORD_URL)]: answer(withEtag(CREATED, '"n1"')),
    [answerKey('GET', SCHEMA_URL)]: answer(stored('One', '"n1"')),
    ...overrides,
  });
  vi.stubGlobal('Request', StubRequest);
  setUpApi();
  const router = makeRouter();
  render(
    <QueryClientProvider client={makeClient()}>
      <ToastsProvider>
        <RouterProvider router={router} future={{ v7_startTransition: true }} />
      </ToastsProvider>
    </QueryClientProvider>,
  );
  await findTitleBox();
  await findDescriptionBox();
  await screen.findByRole('spinbutton', { name: 'Stock' });
  return { api, held, router };
};

type Opened = Awaited<ReturnType<typeof openCreate>>;

export const waitForPosts = (api: Opened['api'], count = 1) =>
  waitFor(() => expect(api.callsTo('POST', CREATE_URL)).toHaveLength(count));

export const waitForPath = (router: Opened['router'], path: string) =>
  waitFor(() => expect(router.state.location.pathname).toBe(path));

/** Waits for the edit form of the new record, with this title */
export const waitForArrival = async (router: Opened['router'], title: string) => {
  await waitForPath(router, RECORD_PATH);
  await screen.findByRole('heading', { name: CREATED.meta.title });
  await findTitleBox();
  await waitFor(() => expect(titleBox().value).toBe(title));
  await findDescriptionBox();
};

export const letCreateGo = async (held: Opened['held']) => {
  await release(held, reply(CREATED, 201));
};

export const goBack = () => fireEvent.click(screen.getByRole('link', { name: 'Back' }));

export const openRecord = () => fireEvent.click(screen.getByRole('link', { name: OPEN_RECORD }));

export const findOpenRecord = () => screen.findByRole('link', { name: OPEN_RECORD });

export const expectNoQuestion = () => {
  expect(screen.queryByText(UNSAVED)).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
};
