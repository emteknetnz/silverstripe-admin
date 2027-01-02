import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../contract/tests/readFixture';
import type { ErrorEnvelope } from '../../contract/types';
import {
  API_URL,
  FIELDS,
  MENU_URL,
  PAGES,
  ROOT,
  SECTION_NOT_YET,
  flush,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from './shellHarness';

const VALIDATION = readFixture('error.validation');
const PING_URL = `${API_URL}/admin/ping`;

beforeEach(resetShellDom);

afterEach(restoreShell);

const methodOf = (call: number, fetchMock: ReturnType<typeof installShell>['fetchMock']) =>
  fetchMock.mock.calls[call]?.[1]?.method ?? 'GET';

const urlOfCall = (call: number, fetchMock: ReturnType<typeof installShell>['fetchMock']) =>
  urlOf(fetchMock.mock.calls[call]?.[0] ?? '');

test('bootShell requests the API root from the apiUrl in ss-boot, then the menu', async () => {
  const shell = installShell(PAGES.url);
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  expect(urlOfCall(0, shell.fetchMock)).toBe(API_URL);
  expect(methodOf(0, shell.fetchMock)).toBe('GET');
  expect(urlOfCall(1, shell.fetchMock)).toBe(MENU_URL);
  expect(methodOf(1, shell.fetchMock)).toBe('GET');
  expect(shell.rootCalls()).toBe(1);
  expect(shell.menuCalls()).toBe(1);
});

test('nothing of the shell renders and no menu is requested before the API root answers', async () => {
  const shell = installShell(PAGES.url);
  const releaseRoot = shell.defer(API_URL);
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  await flush();
  expect(shell.fetchMock).toHaveBeenCalledTimes(1);
  expect(urlOfCall(0, shell.fetchMock)).toBe(API_URL);
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.queryByText('This page could not be found.')).toBeNull();
  expect(screen.queryByText(SECTION_NOT_YET)).toBeNull();
  expect(screen.queryByText('This screen is not available yet.')).toBeNull();
  expect(shell.root.hasAttribute('data-ss-ready')).toBe(false);
  await act(() => Promise.resolve(releaseRoot(200, ROOT)));
  await waitFor(() => expect(shell.menuCalls()).toBe(1));
  expect(await screen.findByText(SECTION_NOT_YET)).toBeTruthy();
});

test('the API client sends the CSRF token from the API root after boot', async () => {
  const shell = installShell(PAGES.url);
  const { bootShell } = await import('../bootShell');
  const { callApi } = await import('../library');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  const result = await callApi('POST', PING_URL, {});
  expect(result).toBeNull();
  const call = shell.fetchMock.mock.calls.find(([input]) => urlOf(input) === PING_URL);
  expect(new Headers(call?.[1]?.headers).get('X-SecurityID')).toBe(ROOT.csrfToken);
});

test('moving between sections never requests the API root again', async () => {
  const shell = installShell(PAGES.url);
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('link', { name: FIELDS.title }));
  await waitFor(() =>
    expect(screen.getByRole('link', { name: FIELDS.title }).getAttribute('aria-current')).toBe(
      'page',
    ),
  );
  expect(window.location.pathname).toBe(FIELDS.url);
  await user.click(screen.getByRole('link', { name: PAGES.title }));
  await screen.findByText(SECTION_NOT_YET);
  expect(window.location.pathname).toBe(PAGES.url);
  expect(shell.rootCalls()).toBe(1);
});

test('window focus and reconnect fetch nothing again', async () => {
  const shell = installShell(PAGES.url);
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  await screen.findByText(SECTION_NOT_YET);
  await shell.waitForReady();
  await flush();
  const before = shell.fetchMock.mock.calls.length;
  act(() => {
    window.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
  });
  await flush();
  expect(shell.fetchMock.mock.calls.length).toBe(before);
  expect(before).toBe(2);
});

test('bootShell throws an Error naming #shell-root when the root is missing, and requests nothing', async () => {
  const shell = installShell(PAGES.url, { hasMountPoint: false });
  const { bootShell } = await import('../bootShell');
  expect(() => bootShell()).toThrow(Error);
  expect(() => bootShell()).toThrow('#shell-root');
  expect(document.body.innerHTML).toBe('');
  expect(shell.fetchMock).not.toHaveBeenCalled();
});

test('bootShell throws an Error naming ss-boot when the payload is missing, and requests nothing', async () => {
  const shell = installShell(PAGES.url, { hasBootPayload: false });
  const { bootShell } = await import('../bootShell');
  expect(() => bootShell()).toThrow(Error);
  expect(() => bootShell()).toThrow('ss-boot');
  expect(shell.fetchMock).not.toHaveBeenCalled();
  expect(shell.root.childNodes).toHaveLength(0);
});

test('a second bootShell call keeps the first shell and requests nothing more', async () => {
  const shell = installShell(PAGES.url);
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  const first = within(shell.root).getByRole('main');
  act(() => {
    bootShell();
  });
  await flush();
  expect(within(shell.root).getAllByRole('main')).toHaveLength(1);
  expect(within(shell.root).getByRole('main')).toBe(first);
  expect(shell.rootCalls()).toBe(1);
  expect(shell.menuCalls()).toBe(1);
});

test('bootShell renders one main landmark and the menu into #shell-root', async () => {
  const shell = installShell(PAGES.url);
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  const mains = within(shell.root).getAllByRole('main');
  expect(mains).toHaveLength(1);
  expect(shell.root.contains(mains[0] ?? null)).toBe(true);
  expect(screen.getAllByRole('main')).toHaveLength(1);
  expect(within(shell.root).getByRole('navigation')).toBeTruthy();
});

test('importing library adds nothing to #shell-root and requests nothing', async () => {
  const shell = installShell(PAGES.url);
  await act(async () => {
    await import('../library');
  });
  expect(shell.root.childNodes).toHaveLength(0);
  expect(shell.root.hasAttribute('data-ss-ready')).toBe(false);
  expect(screen.queryAllByRole('main')).toHaveLength(0);
  expect(shell.fetchMock).not.toHaveBeenCalled();
});

test('the library exports bootShell and the names other modules import', async () => {
  const mod = await import('../library');
  expect(Object.keys(mod).sort()).toEqual([
    'ApiError',
    'ApiTreePicker',
    'BackButton',
    'Button',
    'DialogBody',
    'DialogFooter',
    'FormEditScreen',
    'ListBulkActions',
    'ListGrid',
    'ListPager',
    'ListTable',
    'ListToolbarItems',
    'ModalCloseButton',
    'MoreOptions',
    'RecordActionButtons',
    'RecordDates',
    'RecordStatusBadge',
    'RecordlessForm',
    'RelationGrid',
    'Slot',
    'StatusBadge',
    'Tree',
    'UploadLines',
    '_t',
    'applyExtensions',
    'bootShell',
    'callApi',
    'createUploadQueue',
    'formatDateTime',
    'getApiUrl',
    'handOverEdits',
    'inject',
    'isRecordScreenActions',
    'keepPreviousData',
    'openConfirm',
    'openModal',
    'resolveComponent',
    'sectionRoute',
    'sendBatch',
    'sprintf',
    'toast',
    'uploadFile',
    'useApiRoot',
    'useBatchActions',
    'useDirtyRegistry',
    'useDocumentTitle',
    'useExtensions',
    'useField',
    'useFieldValue',
    'useFollowRecord',
    'useFormState',
    'useFormValues',
    'useList',
    'useListContext',
    'useListPoints',
    'useLocalListState',
    'useMutation',
    'useQuery',
    'useQueryClient',
    'useRecordOperations',
    'useReportDirty',
    'useSelection',
    'useSubmitHold',
    'useUrlListState',
  ]);
  expect(typeof mod.bootShell).toBe('function');
});

test('an API root that fails shows an alert, marks the shell ready and asks for no menu', async () => {
  const shell = installShell(PAGES.url);
  shell.answerWith(API_URL, () => json(500, VALIDATION));
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  const alert = await screen.findByRole('alert');
  expect(shell.root.contains(alert)).toBe(true);
  expect(alert.textContent).not.toBe('');
  await shell.waitForReady();
  expect(shell.rootCalls()).toBe(1);
  expect(shell.menuCalls()).toBe(0);
});

test('a menu that fails shows an alert and marks the shell ready', async () => {
  const shell = installShell(PAGES.url);
  shell.answerWith(MENU_URL, () => json(500, VALIDATION));
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).not.toBe('');
  await shell.waitForReady();
  expect(shell.rootCalls()).toBe(1);
  expect(shell.menuCalls()).toBe(1);
});

test('an API root that answers 401 sends the user to the login page', async () => {
  const shell = installShell(PAGES.url);
  vi.stubGlobal('location', {
    pathname: PAGES.url,
    search: '',
    href: `http://localhost${PAGES.url}`,
  });
  shell.answerWith(API_URL, () => json(401, VALIDATION));
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  await waitFor(() =>
    expect(window.location.href).toBe(`/Security/login?BackURL=${encodeURIComponent(PAGES.url)}`),
  );
  expect(shell.menuCalls()).toBe(0);
});

test('the shell stores the API root baseUrl, so a 401 after boot goes to it', async () => {
  const shell = installShell(PAGES.url);
  shell.answerWith(API_URL, () =>
    json(200, { ...ROOT, config: { ...ROOT.config, baseUrl: '/sub/' } }),
  );
  const recorded = readFixture<ErrorEnvelope>('error.validation');
  const unauthenticated = {
    ...recorded,
    errors: [{ ...recorded.errors[0], code: 'unauthenticated' }],
  };
  shell.answerWith(PING_URL, () => json(401, unauthenticated));
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  vi.stubGlobal('location', {
    pathname: '/admin/pages/',
    search: '',
    href: 'http://localhost:3000/admin/pages/',
  });
  const { callApi } = await import('../library');
  await callApi('GET', PING_URL).catch(() => {});
  expect(window.location.href).toBe(
    `/sub/Security/login?BackURL=${encodeURIComponent('/admin/pages/')}`,
  );
});

test('the root and menu queries of the shell hand an AbortSignal to fetch', async () => {
  const shell = installShell(PAGES.url);
  const { bootShell } = await import('../bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  const signalOf = (url: string) =>
    shell.fetchMock.mock.calls.find(([input]) => urlOf(input) === url)?.[1]?.signal;
  expect(signalOf(API_URL)).toBeInstanceOf(AbortSignal);
  expect(signalOf(MENU_URL)).toBeInstanceOf(AbortSignal);
});
