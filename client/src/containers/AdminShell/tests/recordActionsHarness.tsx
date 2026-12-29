import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { Outlet, RouterProvider, createMemoryRouter, useNavigate } from 'react-router-dom';
import { vi } from 'vitest';
import type { ApiRecord, FormSchemaAnswer } from '../../../contract/types';
import type { RecordActionsProps } from '../../../esm/library';
import { API_URL, ROOT, json, urlOf } from '../../../esm/tests/shellHarness';
import { configureApi } from '../../../lib/api/api';
import { DirtyRegistryProvider } from '../../../lib/form/dirty';
import { useFormState } from '../../../lib/form/hooks';
import ToastsContainer, { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { FormEditScreen } from '../FormEditScreen';
import { UnsavedGuard } from '../UnsavedGuard';
import { EDIT, RECORD, RECORD_URL, SCHEMA_URL, answer, type Answers } from './recordHarness';

export const VARIANT_RECORD_URL = `${RECORD_URL}?variant=settings`;
export const VARIANT_SCHEMA_URL = `${SCHEMA_URL}?variant=settings`;
export const SETTINGS_TITLE = 'Settings title';

export const withEtag = (record: ApiRecord, etag: string): ApiRecord => ({
  ...record,
  meta: { ...record.meta, etag },
});

export const withTitle = (source: FormSchemaAnswer, title: string): FormSchemaAnswer => {
  const copy = structuredClone(source);
  const state = copy.state.fields.find((entry) => entry.name === 'Title');
  if (!state) {
    throw new Error('The fixture has no Title state');
  }
  state.value = title;
  return copy;
};

/** An answer that gives each reply in turn, and the last one for every later call */
export const inTurn = (...replies: (() => Response | Promise<Response>)[]) => {
  let calls = 0;
  return () => replies[Math.min(calls++, replies.length - 1)]();
};

export const SETTINGS_SCHEMA = { ...withTitle(EDIT, SETTINGS_TITLE), etag: '"s1"' };
export const SETTINGS_RECORD = withEtag({ ...RECORD, Title: SETTINGS_TITLE }, '"s1"');

/** The reads of the settings variant, keyed by method and full URL */
export const settingsAnswers = (): Answers => ({
  [`GET ${VARIANT_SCHEMA_URL}`]: answer(SETTINGS_SCHEMA),
  [`GET ${VARIANT_RECORD_URL}`]: answer(SETTINGS_RECORD),
});

/** The reads of the default form, keyed by method and full URL */
export const contentAnswers = (): Answers => ({
  [`GET ${SCHEMA_URL}`]: answer({ ...EDIT, etag: '"c1"' }),
  [`GET ${RECORD_URL}`]: answer(withEtag(RECORD, '"c1"')),
});

type UrlCall = { method: string; url: string; headers: Headers; body: unknown };

/** Stubs fetch with answers keyed by method and full URL, the query included */
export const stubUrls = (answers: Answers) => {
  const calls: UrlCall[] = [];
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    const method = init?.method ?? 'GET';
    const url = urlOf(input);
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, headers: new Headers(init?.headers), body });
    const reply = answers[`${method} ${url}`];
    return Promise.resolve(reply ? reply() : json(404, { status: 'error', errors: [] }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return {
    calls,
    callsTo: (method: string, url: string) =>
      calls.filter((call) => call.method === method && call.url === url),
  };
};

export const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

export const setUpApi = () =>
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });

/** Renders the form with a query client the test holds, and can render it again with other props */
export const renderHeld = (
  props: ComponentProps<typeof FormEditScreen>,
  { client = makeClient(), extra }: { client?: QueryClient; extra?: ReactNode } = {},
) => {
  setUpApi();
  const tree = (next: ComponentProps<typeof FormEditScreen>) => (
    <QueryClientProvider client={client}>
      <ToastsProvider>
        <DirtyRegistryProvider>
          <FormEditScreen {...next} />
          <ToastsContainer />
          {extra}
        </DirtyRegistryProvider>
      </ToastsProvider>
    </QueryClientProvider>
  );
  const view = render(tree(props));
  return {
    client,
    rerender: (next: ComponentProps<typeof FormEditScreen>) => view.rerender(tree(next)),
  };
};

const RECORD_ACTION = 'Record action';
const RUN_SAVE = 'Run save';
const REFRESH_RECORD = 'Refresh record';
const SAVE_AND_REFRESH = 'Save and refresh';
const RELOAD_RECORD = 'Reload record';
const LEAVE_DIRTY = 'Leave dirty';
const DISCARD_AND_LEAVE = 'Discard and leave';
const RUN_WORK = 'Run work';
const RUN_TWICE = 'Run twice';
const RUN_TOOL = 'Run tool';
const SCREEN_B = 'screen B';

export const PlainAction = () => <button type="button">{RECORD_ACTION}</button>;

/** Shows the record, the extensions and the dirty flag of the form around it */
export const ContextAction = ({ record, extensions }: RecordActionsProps) => {
  const { isDirty } = useFormState();
  return (
    <>
      <button type="button">{[RECORD_ACTION, record.ID].join(' ')}</button>
      <p>{['extensions', extensions.length].join(' ')}</p>
      <p>{['updates', String(typeof extensions[0]?.updateFormActions)].join(' ')}</p>
      <p>{['dirty', String(isDirty)].join(' ')}</p>
    </>
  );
};

export const makeSaveAction = (report: (result: boolean) => void) => {
  const SaveAction = ({ tools }: RecordActionsProps) => (
    <button type="button" onClick={() => void tools.save().then(report)}>
      {RUN_SAVE}
    </button>
  );
  return SaveAction;
};

export const RefreshAction = ({ record, tools }: RecordActionsProps) => (
  <>
    <p>{['record title', record.meta.title].join(' ')}</p>
    <button type="button" onClick={() => void tools.refreshRecord()}>
      {REFRESH_RECORD}
    </button>
  </>
);

/** Uses the same `tools` for both calls, as one action that saves first does */
export const makeSaveAndRefreshAction = (done: () => void) => {
  const SaveAndRefreshAction = ({ tools }: RecordActionsProps) => {
    const saveThenRefresh = async () => {
      await tools.save();
      await tools.refreshRecord();
      done();
    };
    return (
      <button type="button" onClick={() => void saveThenRefresh()}>
        {SAVE_AND_REFRESH}
      </button>
    );
  };
  return SaveAndRefreshAction;
};

export const ReloadAction = ({ tools }: RecordActionsProps) => (
  <button type="button" onClick={() => void tools.reload()}>
    {RELOAD_RECORD}
  </button>
);

export const makeRunAction = (work: () => Promise<void>, resolved: () => void) => {
  const RunAction = ({ tools }: RecordActionsProps) => (
    <>
      <button type="button" onClick={() => void tools.run('probe', work).then(resolved)}>
        {RUN_WORK}
      </button>
      <p>{['probe busy', String(tools.isBusy('probe'))].join(' ')}</p>
    </>
  );
  return RunAction;
};

export const makeRunTwiceAction = (work: () => Promise<void>) => {
  const RunTwiceAction = ({ tools }: RecordActionsProps) => (
    <>
      <button
        type="button"
        onClick={() => {
          void tools.run('probe', work);
          void tools.run('probe', work);
        }}
      >
        {RUN_TWICE}
      </button>
      <p>{['probe busy', String(tools.isBusy('probe'))].join(' ')}</p>
      <p>{['other busy', String(tools.isBusy('other'))].join(' ')}</p>
    </>
  );
  return RunTwiceAction;
};

export const makeToolAction = (tool: 'refreshRecord' | 'reload', done: () => void) => {
  const ToolAction = ({ tools }: RecordActionsProps) => (
    <button type="button" onClick={() => void tools[tool]().then(done)}>
      {RUN_TOOL}
    </button>
  );
  return ToolAction;
};

const LeaveActions = ({ tools }: RecordActionsProps) => {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => void navigate('/b')}>
        {LEAVE_DIRTY}
      </button>
      <button
        type="button"
        onClick={() => {
          tools.discardChanges();
          void navigate('/b');
        }}
      >
        {DISCARD_AND_LEAVE}
      </button>
    </>
  );
};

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

/** Renders the form at `/a` of a data router with the unsaved-changes guard, with `/b` to leave to */
export const renderRouted = (recordUrl: string) => {
  vi.stubGlobal('Request', StubRequest);
  setUpApi();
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
          {
            path: 'a',
            element: <FormEditScreen recordUrl={recordUrl} recordActions={LeaveActions} />,
          },
          { path: 'b', element: <p>{SCREEN_B}</p> },
        ],
      },
    ],
    {
      initialEntries: ['/a'],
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
      </ToastsProvider>
    </QueryClientProvider>,
  );
};
