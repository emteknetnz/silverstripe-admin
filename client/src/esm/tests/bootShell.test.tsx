import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
    API_URL,
    MENU_URL,
    SECTION_NOT_YET,
    errorEnvelope,
    flush,
    installShell,
    json,
    ROOT,
    resetShellDom,
    restoreShell,
    urlOf,
} from './shellHarness';

beforeEach(resetShellDom);

afterEach(restoreShell);

const methodOf = (
    call: number,
    fetchMock: ReturnType<typeof installShell>['fetchMock'],
) => fetchMock.mock.calls[call]?.[1]?.method ?? 'GET';

const urlOfCall = (
    call: number,
    fetchMock: ReturnType<typeof installShell>['fetchMock'],
) => urlOf(fetchMock.mock.calls[call]?.[0] ?? '');

test('bootShell requests the API root from the apiUrl in ss-boot, then the menu', async () => {
    const shell = installShell('/sub/admin/pages/');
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
    const shell = installShell('/sub/admin/pages/');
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
    const shell = installShell('/sub/admin/pages/');
    const { bootShell } = await import('../bootShell');
    const { callApi } = await import('../library');
    act(() => {
        bootShell();
    });
    await shell.waitForReady();
    const result = await callApi('POST', '/sub/admin/api/admin/ping', {});
    expect(result).toBeNull();
    const call = shell.fetchMock.mock.calls.find(
        ([input]) => urlOf(input) === '/sub/admin/api/admin/ping',
    );
    expect(new Headers(call?.[1]?.headers).get('X-SecurityID')).toBe(
        'tok-root',
    );
});

test('moving between sections never requests the API root again', async () => {
    const shell = installShell('/sub/admin/pages/');
    const { bootShell } = await import('../bootShell');
    act(() => {
        bootShell();
    });
    await shell.waitForReady();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('link', { name: 'Shop' }));
    await waitFor(() =>
        expect(
            screen
                .getByRole('link', { name: 'Shop' })
                .getAttribute('aria-current'),
        ).toBe('page'),
    );
    expect(window.location.pathname).toBe('/sub/admin/shop/');
    await user.click(screen.getByRole('link', { name: 'Pages' }));
    await screen.findByText(SECTION_NOT_YET);
    expect(window.location.pathname).toBe('/sub/admin/pages/');
    expect(shell.rootCalls()).toBe(1);
});

test('window focus and reconnect fetch nothing again', async () => {
    const shell = installShell('/sub/admin/pages/');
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
    const shell = installShell('/sub/admin/pages/', { hasMountPoint: false });
    const { bootShell } = await import('../bootShell');
    expect(() => bootShell()).toThrow(Error);
    expect(() => bootShell()).toThrow('#shell-root');
    expect(document.body.innerHTML).toBe('');
    expect(shell.fetchMock).not.toHaveBeenCalled();
});

test('bootShell throws an Error naming ss-boot when the payload is missing, and requests nothing', async () => {
    const shell = installShell('/sub/admin/pages/', { hasBootPayload: false });
    const { bootShell } = await import('../bootShell');
    expect(() => bootShell()).toThrow(Error);
    expect(() => bootShell()).toThrow('ss-boot');
    expect(shell.fetchMock).not.toHaveBeenCalled();
    expect(shell.root.childNodes).toHaveLength(0);
});

test('a second bootShell call keeps the first shell and requests nothing more', async () => {
    const shell = installShell('/sub/admin/pages/');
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
    const shell = installShell('/sub/admin/pages/');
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
    const shell = installShell('/sub/admin/pages/');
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
        'BackButton',
        'Button',
        'ModalCloseButton',
        'Slot',
        '_t',
        'applyExtensions',
        'bootShell',
        'callApi',
        'inject',
        'sprintf',
        'useExtensions',
        'useQuery',
        'useQueryClient',
    ]);
    expect(typeof mod.bootShell).toBe('function');
});

test('an API root that fails shows an alert, marks the shell ready and asks for no menu', async () => {
    const shell = installShell('/sub/admin/pages/');
    shell.answerWith(API_URL, () =>
        json(500, errorEnvelope('server_error', 'Root broke')),
    );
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
    const shell = installShell('/sub/admin/pages/');
    shell.answerWith(MENU_URL, () =>
        json(500, errorEnvelope('server_error', 'Menu broke')),
    );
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
    const shell = installShell('/sub/admin/pages/');
    vi.stubGlobal('location', {
        pathname: '/sub/admin/pages/',
        search: '',
        href: 'http://localhost/sub/admin/pages/',
    });
    shell.answerWith(API_URL, () =>
        json(401, errorEnvelope('unauthenticated', 'Not logged in')),
    );
    const { bootShell } = await import('../bootShell');
    act(() => {
        bootShell();
    });
    await waitFor(() =>
        expect(window.location.href).toBe(
            '/Security/login?BackURL=%2Fsub%2Fadmin%2Fpages%2F',
        ),
    );
    expect(shell.menuCalls()).toBe(0);
});
