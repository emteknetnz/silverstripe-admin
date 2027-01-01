/* eslint-disable no-restricted-syntax -- test text, not a user-facing string */
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { BatchOperationResult, PagedList } from '../../../../contract/types';
import { ROOT, flush, json, urlOf } from '../../../../esm/tests/shellHarness';
import { configureApi } from '../../../../lib/api/api';
import { DirtyRegistryProvider } from '../../../../lib/form/dirty';
import ToastsContainer, { ToastsProvider } from '../../../ToastsContainer/ToastsContainer';
import { ModalHost } from '../../ModalHost';
import { ListGrid } from '../ListGrid';
import { useBatchActions, type BatchAction } from '../useBatchActions';

export const LIST_URL = '/admin/api/cms/pages';
export const LIST = readFixture<PagedList>('paged-list.pages-list');
export const ANSWER = readFixture<BatchOperationResult>('batch-operation-result.pages');

export const DEFAULT_ACTION: BatchAction = {
  name: 'publish',
  label: 'Change',
  canApply: () => true,
  prompt: 'You have {num} selected.\n\nGo on?',
  result: 'Changed {num}.',
};

const TEXTS = { noneApply: 'None of them.', leftOut: '{count} left out.' };

/** The recorded answer with these records and no error, unless the changes give others */
export const answerFor = (
  ids: number[],
  changes: Partial<BatchOperationResult> = {},
): BatchOperationResult => ({
  ...ANSWER,
  items: ids.map((ID) => ({ ...ANSWER.items[0], ID })),
  errors: [],
  ...changes,
});

export const REFUSED = {
  status: 'error',
  errors: [{ type: 'error', code: 'forbidden', value: 'The batch was refused.' }],
};

export const reply =
  (body: unknown, status = 200) =>
  () =>
    json(status, body);

export const holdPrompt = () => {
  let resolve: (text: string) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const pending = new Promise<string>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  const prompt = vi.fn<(rows: readonly { ID: number }[]) => Promise<string>>(() => pending);
  return { prompt, resolve, reject };
};

type Call = { method: string; path: string; body: unknown };
type Reply = () => Response | Promise<Response>;

/** Stubs fetch: the list answers the recorded pages and each post takes the next reply, the last one repeating */
export const stubFetch = (...replies: Reply[]) => {
  const calls: Call[] = [];
  let next = 0;
  configureApi({ apiUrl: '/admin/api', csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const method = init?.method ?? 'GET';
      const path = new URL(urlOf(input), 'http://x').pathname;
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path, body });
      if (method === 'GET' && path === LIST_URL) {
        return Promise.resolve(json(200, LIST));
      }
      if (method === 'POST' && replies.length > 0) {
        const reply = replies[Math.min(next, replies.length - 1)];
        next += 1;
        return Promise.resolve(reply());
      }
      return Promise.resolve(json(404, { status: 'error', errors: [] }));
    }),
  );
  return {
    posts: () => calls.filter((call) => call.method === 'POST'),
    listReads: () => calls.filter((call) => call.method === 'GET' && call.path === LIST_URL).length,
  };
};

export const cleanUp = () => {
  cleanup();
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
};

type HostProps = {
  onChanged: (name: string, answer: unknown) => void;
  actions?: BatchAction[];
  isShown?: boolean;
};

const List = ({ actions = [DEFAULT_ACTION], onChanged }: HostProps) => {
  const bulkActions = useBatchActions({
    listUrl: LIST_URL,
    actions,
    texts: TEXTS,
    onChanged,
  });
  const entry = ROOT.modules.cms.resources.pages;
  return (
    <ListGrid
      title="Pages"
      listUrl={LIST_URL}
      columns={entry.columns}
      editPath="/pages/edit"
      resource="cms/pages"
      list={{ ...entry, extensions: [] }}
      bulkActions={bulkActions}
      hasUnsupportedMarkers={false}
    />
  );
};

/** Renders the list with its batch actions and waits for its rows; `update()` renders new props */
export const renderList = async (props: Partial<HostProps> = {}) => {
  const onChanged = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (next: HostProps) => (
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <QueryClientProvider client={client}>
        <ToastsProvider>
          <DirtyRegistryProvider>
            {next.isShown !== false && <List {...next} />}
            <ModalHost />
            <ToastsContainer />
          </DirtyRegistryProvider>
        </ToastsProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
  let current: HostProps = { onChanged, ...props };
  const view = render(tree(current));
  await screen.findByRole('checkbox', { name: 'About us' });
  return {
    onChanged,
    update: (next: Partial<HostProps>) => {
      current = { ...current, ...next };
      view.rerender(tree(current));
    },
  };
};

export const check = async (...titles: string[]) => {
  for (const title of titles) {
    await userEvent.click(screen.getByRole('checkbox', { name: title }));
  }
};

export const readChecked = () =>
  screen
    .queryAllByRole<HTMLInputElement>('checkbox')
    .filter((box) => box.checked)
    .map((box) => box.getAttribute('aria-label'));

export const clickAction = async (name = 'Change') =>
  userEvent.click(screen.getByRole('button', { name }));

export const answerDialog = async (name = 'Change') => {
  await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
};

/** Clicks the action and confirms its question */
export const runAction = async (name = 'Change') => {
  await clickAction(name);
  await answerDialog(name);
};

/** The lines of the question in the open dialog, an empty line as an empty string */
export const readQuestion = async () => {
  const body = (await screen.findByRole('dialog')).querySelector('.modal-body');
  if (body === null) {
    throw new Error('The dialog has no body');
  }
  return body.innerHTML.split('<br>');
};

// A toast is an alert that holds a second alert, so only the inner one counts
export const readNotices = () =>
  screen
    .queryAllByRole('alert')
    .filter((alert) => alert.querySelector('[role="alert"]') === null)
    .map((alert) => alert.textContent);

export const expectNotices = async (...texts: string[]) => {
  await waitFor(() => expect(readNotices()).toEqual(texts));
  await flush();
};
