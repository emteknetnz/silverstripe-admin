import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import {
    API_URL,
    MENU,
    MENU_URL,
    NOT_FOUND,
    ROOT,
    SCREEN_NOT_YET,
    SECTION_NOT_YET,
    flush,
    installShell,
    json,
    resetShellDom,
    restoreShell,
    urlOf,
} from '../../../esm/tests/shellHarness';

beforeEach(resetShellDom);

afterEach(restoreShell);

const boot = async (path: string) => {
    const shell = installShell(path);
    const { bootShell } = await import('../../../esm/bootShell');
    act(() => {
        bootShell();
    });
    return shell;
};

test('the menu lists every entry in order, as links to their url', async () => {
    await boot('/sub/admin/pages/');
    const navigation = await screen.findByRole('navigation');
    expect(within(navigation).getAllByRole('listitem')).toHaveLength(3);
    const links = within(navigation).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
        'Shop',
        'Pages',
        'Help',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
        '/sub/admin/shop/',
        '/sub/admin/pages/',
        'https://docs.example.com/help',
    ]);
});

test.each([
    {
        path: '/sub/admin/pages/edit/3',
        active: 'Pages',
        others: ['Shop', 'Help'],
    },
    {
        path: '/sub/admin/shop/products/',
        active: 'Shop',
        others: ['Pages', 'Help'],
    },
])(
    'the menu link for $active carries aria-current at $path',
    async ({ path, active, others }) => {
        await boot(path);
        const navigation = await screen.findByRole('navigation');
        await waitFor(() =>
            expect(
                within(navigation)
                    .getByRole('link', { name: active })
                    .getAttribute('aria-current'),
            ).toBe('page'),
        );
        for (const name of others) {
            expect(
                within(navigation)
                    .getByRole('link', { name })
                    .hasAttribute('aria-current'),
            ).toBe(false);
        }
    },
);

test.each([
    '/sub/admin/pages',
    '/sub/admin/pages/',
    '/sub/admin/pages/edit/12',
    '/sub/admin/pages/a/b/c',
])('a placeholder section shows its message at %s', async (path) => {
    await boot(path);
    const main = await screen.findByRole('main');
    expect(await within(main).findByText(SECTION_NOT_YET)).toBeTruthy();
    expect(screen.queryByText(NOT_FOUND)).toBeNull();
});

test.each([
    '/sub/admin/shop/',
    '/sub/admin/shop/products/',
    '/sub/admin/shop/product-tags/',
])('a model section shows its list, not a message, at %s', async (path) => {
    const shell = installShell(path);
    const resource = {
        can: { view: true, create: false },
        columns: [{ name: 'Title', title: 'Title' }],
        actions: [],
        collectionActions: [],
    };
    shell.answerWith(API_URL, () =>
        json(200, {
            ...ROOT,
            modules: {
                app: {
                    resources: {
                        products: resource,
                        'product-tags': resource,
                    },
                },
            },
        }),
    );
    const original = shell.fetchMock.getMockImplementation();
    shell.fetchMock.mockImplementation((input, init) =>
        new URL(urlOf(input), 'http://x').pathname.startsWith(`${API_URL}/app/`)
            ? Promise.resolve(
                  json(200, { items: [], total: 0, limit: 20, offset: 0 }),
              )
            : original!(input, init),
    );
    const { bootShell } = await import('../../../esm/bootShell');
    act(() => {
        bootShell();
    });
    await waitFor(() =>
        expect(
            screen
                .getByRole('link', { name: 'Shop' })
                .getAttribute('aria-current'),
        ).toBe('page'),
    );
    await shell.waitForReady();
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.queryByText(NOT_FOUND)).toBeNull();
    expect(screen.queryByText(SECTION_NOT_YET)).toBeNull();
    expect(screen.queryByText(SCREEN_NOT_YET)).toBeNull();
});

test.each([
    '/sub/admin/shop/products/5',
    '/sub/admin/shop/products/new',
    '/sub/admin/shop/product-tags/7',
])('a model section shows the edit placeholder at %s', async (path) => {
    await boot(path);
    const main = await screen.findByRole('main');
    expect(await within(main).findByText(SCREEN_NOT_YET)).toBeTruthy();
    expect(screen.queryByText(NOT_FOUND)).toBeNull();
});

test.each([
    '/sub/admin/shop/widgets/',
    '/sub/admin/shop/widgets/5',
    '/sub/admin/shop/products/5/extra',
    '/sub/admin',
    '/sub/admin/',
    '/sub/admin/nonsense/',
    '/sub/admin/nonsense/1/2',
])(
    'any other URL shows the not-found message beside the menu at %s',
    async (path) => {
        const shell = await boot(path);
        const main = await screen.findByRole('main');
        expect(await within(main).findByText(NOT_FOUND)).toBeTruthy();
        expect(screen.queryByText(SCREEN_NOT_YET)).toBeNull();
        expect(screen.queryByText(SECTION_NOT_YET)).toBeNull();
        expect(
            within(screen.getByRole('navigation')).getByRole('link', {
                name: 'Pages',
            }),
        ).toBeTruthy();
        await shell.waitForReady();
    },
);

test('the shell layout holds the notice area', async () => {
    const shell = await boot('/sub/admin/pages/');
    await shell.waitForReady();
    const region = shell.root.querySelector('[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(shell.root.contains(region)).toBe(true);
});

test('the ready signal waits for the API root and then for the menu', async () => {
    const shell = installShell('/sub/admin/pages/');
    const releaseRoot = shell.defer(API_URL);
    const releaseMenu = shell.defer(MENU_URL);
    const { bootShell } = await import('../../../esm/bootShell');
    act(() => {
        bootShell();
    });
    await flush();
    expect(shell.root.hasAttribute('data-ss-ready')).toBe(false);
    await act(() => Promise.resolve(releaseRoot(200, ROOT)));
    await waitFor(() => expect(shell.menuCalls()).toBe(1));
    await flush();
    expect(shell.root.hasAttribute('data-ss-ready')).toBe(false);
    await act(() => Promise.resolve(releaseMenu(200, MENU)));
    await shell.waitForReady();
});

test('the ready signal is set only once the first screen is in the DOM', async () => {
    const shell = installShell('/sub/admin/pages/');
    let hasScreenAtReady: boolean | undefined;
    const observer = new MutationObserver(() => {
        if (
            hasScreenAtReady === undefined &&
            shell.root.getAttribute('data-ss-ready') === 'true'
        ) {
            hasScreenAtReady = (shell.root.textContent ?? '').includes(
                SECTION_NOT_YET,
            );
        }
    });
    observer.observe(shell.root, {
        attributes: true,
        attributeFilter: ['data-ss-ready'],
    });
    const { bootShell } = await import('../../../esm/bootShell');
    act(() => {
        bootShell();
    });
    await shell.waitForReady();
    observer.disconnect();
    expect(hasScreenAtReady).toBe(true);
});

test('a pending screen load, such as a slow dynamic import(), delays the ready signal', async () => {
    const shell = installShell('/sub/admin/pages/');
    const { screenLoadStarted, screenLoadFinished } =
        await import('../../../lib/probe');
    const { bootShell } = await import('../../../esm/bootShell');
    screenLoadStarted();
    act(() => {
        bootShell();
    });
    await screen.findByText(SECTION_NOT_YET);
    await flush();
    expect(shell.root.hasAttribute('data-ss-ready')).toBe(false);
    act(() => {
        screenLoadFinished();
    });
    await shell.waitForReady();
});
