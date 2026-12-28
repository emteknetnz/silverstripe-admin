import { act, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { readFixture } from '../../contract/tests/readFixture';
import type { ApiRoot, Menu, MenuEntry } from '../../contract/types';

type BootPayload = { apiUrl: string; routerBase: string; registry: Record<string, unknown> };

const BOOT = readFixture<BootPayload>('ss-boot.shell-page');

export const API_URL = BOOT.apiUrl;
export const ROUTER_BASE = BOOT.routerBase;
export const MENU_URL = `${API_URL}/admin/menu`;

export const NOT_FOUND = 'This page could not be found.';
export const SECTION_NOT_YET = 'This section is not available yet.';
export const SCREEN_NOT_YET = 'This screen is not available yet.';

export const ROOT = readFixture<ApiRoot>('api-root.shell');
const RECORDED_MENU = readFixture<Menu>('menu.shell');
// The Pages section file is built in cms, so the harness keeps Pages a placeholder, which Vitest need not import
export const MENU: Menu = {
  ...RECORDED_MENU,
  items: RECORDED_MENU.items.map((item) =>
    item.title === 'Pages' ? { ...item, componentFile: undefined } : item,
  ),
};

const entryTitled = (title: string): MenuEntry => {
  const entry = MENU.items.find((item) => item.title === title);
  if (!entry) {
    throw new Error(`The menu fixture has no entry titled ${title}`);
  }
  return entry;
};

/** A placeholder section */
export const PAGES = entryTitled('Pages');
/** The model section of the fixture classes, with two resources */
export const FIELDS = entryTitled('Fields test');
const resourceOf = (index: number): string => {
  const resource = FIELDS.resources?.[index];
  if (!resource) {
    throw new Error(`The menu fixture lists no resource ${index} under ${FIELDS.title}`);
  }
  return resource.name;
};
export const RECORDS = resourceOf(0);
export const LAYOUTS = resourceOf(1);

/** The API address of a resource named in the API root, which lists it under its module */
export const addressOf = (resource: string): string => {
  const segment = Object.keys(ROOT.modules).find((key) => resource in ROOT.modules[key].resources);
  if (segment === undefined) {
    throw new Error(`The API root fixture lists no resource named ${resource}`);
  }
  return `${API_URL}/${segment}/${resource}`;
};

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

// jsdom has no Request, and the Node one rejects jsdom's AbortSignal.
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

export const urlOf = (input: RequestInfo | URL): string => {
  if (typeof input === 'string') {
    return input;
  }
  return input instanceof URL ? input.href : input.url;
};

type Answer = () => Response | Promise<Response>;

type InstallOptions = { hasBootPayload?: boolean; hasMountPoint?: boolean };

export const installShell = (
  path: string,
  { hasBootPayload = true, hasMountPoint = true }: InstallOptions = {},
) => {
  const fetchMock = vi.fn<typeof fetch>();
  const answers = new Map<string, Answer>([
    [API_URL, () => json(200, ROOT)],
    [MENU_URL, () => json(200, MENU)],
  ]);
  fetchMock.mockImplementation((input) => {
    const answer = answers.get(urlOf(input));
    return Promise.resolve(answer ? answer() : new Response(null, { status: 204 }));
  });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('Request', StubRequest);
  if (hasBootPayload) {
    const payload = document.createElement('script');
    payload.type = 'application/json';
    payload.id = 'ss-boot';
    payload.textContent = JSON.stringify(BOOT);
    document.head.appendChild(payload);
  }
  const root = document.createElement('div');
  if (hasMountPoint) {
    root.id = 'shell-root';
    document.body.appendChild(root);
  }
  window.history.pushState({}, '', path);

  const callsTo = (url: string) =>
    fetchMock.mock.calls.filter(([input]) => urlOf(input) === url).length;

  const answerWith = (url: string, answer: Answer) => {
    answers.set(url, answer);
  };

  const defer = (url: string) => {
    let release: (response: Response) => void = () => {};
    const pending = new Promise<Response>((resolve) => {
      release = resolve;
    });
    answers.set(url, () => pending);
    return (status: number, body: unknown) => {
      release(json(status, body));
    };
  };

  const waitForReady = () =>
    waitFor(() => {
      if (root.getAttribute('data-ss-ready') !== 'true') {
        throw new Error('The shell is not ready');
      }
    });

  return {
    fetchMock,
    root,
    rootCalls: () => callsTo(API_URL),
    menuCalls: () => callsTo(MENU_URL),
    callsTo,
    answerWith,
    defer,
    waitForReady,
  };
};

export const resetShellDom = () => {
  vi.resetModules();
  document.body.innerHTML = '';
  document.getElementById('ss-boot')?.remove();
};

export const restoreShell = () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.getElementById('ss-boot')?.remove();
  window.history.pushState({}, '', '/');
};
