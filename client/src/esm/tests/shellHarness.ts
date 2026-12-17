import { act, waitFor } from '@testing-library/react';
import { vi } from 'vitest';

export const API_URL = '/sub/admin/api';
export const MENU_URL = `${API_URL}/admin/menu`;

export const NOT_FOUND = 'This page could not be found.';
export const SECTION_NOT_YET = 'This section is not available yet.';
export const SCREEN_NOT_YET = 'This screen is not available yet.';

export const ROOT = {
    csrfToken: 'tok-root',
    version: '7',
    config: {
        baseUrl: '/',
        absoluteBaseUrl: 'http://localhost/',
        adminUrl: '/sub/admin',
        environment: 'dev',
        debugging: false,
    },
    modules: {},
};

export const MENU = {
    items: [
        {
            code: 'CMS_ACCESS_ShopAdmin',
            title: 'Shop',
            url: '/sub/admin/shop/',
            type: 'model',
            resources: [
                { name: 'products', title: 'Products' },
                { name: 'product-tags', title: 'Product tags' },
            ],
        },
        {
            code: 'CMS_ACCESS_CMSMain',
            title: 'Pages',
            url: '/sub/admin/pages/',
            type: 'placeholder',
        },
        {
            code: 'Help',
            title: 'Help',
            url: 'https://docs.example.com/help',
            type: 'link',
        },
    ],
};

export const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });

export const errorEnvelope = (code: string, value: string) => ({
    status: 'error',
    errors: [{ type: 'error', code, value, id: 0 }],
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
        return Promise.resolve(
            answer ? answer() : new Response(null, { status: 204 }),
        );
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('Request', StubRequest);
    if (hasBootPayload) {
        const payload = document.createElement('script');
        payload.type = 'application/json';
        payload.id = 'ss-boot';
        payload.textContent = JSON.stringify({
            apiUrl: API_URL,
            routerBase: '/sub/admin',
            registry: {},
        });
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
