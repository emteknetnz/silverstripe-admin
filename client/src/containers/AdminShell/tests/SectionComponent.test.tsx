import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import {
    MENU,
    installShell,
    resetShellDom,
    restoreShell,
} from '../../../esm/tests/shellHarness';
import type { Menu } from '../../../contract/types';
import { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { createShellRouter } from '../routes';

beforeEach(resetShellDom);

afterEach(restoreShell);

type Loaded = { default: unknown };

const hasLogged = (text: string) => {
    // eslint-disable-next-line no-console -- reads the console guard's spy
    const { calls } = vi.mocked(console.error).mock;
    return calls.some((args) => args.map(String).join(' ').includes(text));
};

const REPORTS = '/_resources/app/client/dist/reports-section.js';
const BROKEN = '/_resources/app/client/dist/broken-reports-section.js';
const SHOP = '/_resources/app/client/dist/shop-section.js';

const reports = {
    code: 'CMS_ACCESS_Reports',
    title: 'Reports',
    url: '/sub/admin/reports/',
    type: 'placeholder' as const,
    componentFile: REPORTS,
};

const makeMenu = (reportsFile = REPORTS): Menu => ({
    items: [
        { ...reports, componentFile: reportsFile },
        { ...MENU.items[0], type: 'model' as const, componentFile: SHOP },
    ],
});

const renderAt = (
    path: string,
    importer: (url: string) => Promise<Loaded>,
    reportsFile?: string,
) => {
    installShell(path);
    render(
        <ToastsProvider>
            <RouterProvider
                router={createShellRouter(
                    makeMenu(reportsFile),
                    '/sub/admin',
                    importer,
                )}
                future={{ v7_startTransition: true }}
            />
        </ToastsProvider>,
    );
};

type SectionProps = {
    section: { title: string };
    resources: unknown;
    sectionPath: string;
    view: string | null;
    id: string | null;
};

const Section = (props: SectionProps) => (
    <p>
        {JSON.stringify({
            section: props.section.title,
            resources: props.resources,
            sectionPath: props.sectionPath,
            view: props.view,
            id: props.id,
        })}
    </p>
);

test.each([
    {
        path: '/sub/admin/reports/',
        text: '{"section":"Reports","resources":[],"sectionPath":"/sub/admin/reports/","view":null,"id":null}',
    },
    {
        path: '/sub/admin/reports/edit/5',
        text: '{"section":"Reports","resources":[],"sectionPath":"/sub/admin/reports/","view":"edit","id":"5"}',
    },
    {
        path: '/sub/admin/reports/edit',
        text: '{"section":"Reports","resources":[],"sectionPath":"/sub/admin/reports/","view":"edit","id":null}',
    },
    {
        path: '/sub/admin/shop/products/',
        text: '{"section":"Shop","resources":[{"name":"products","title":"Products"},{"name":"product-tags","title":"Product tags"}],"sectionPath":"/sub/admin/shop/","view":"products","id":null}',
    },
])(
    'a menu entry componentFile renders with its section props at $path',
    async ({ path, text }) => {
        const importer = (): Promise<Loaded> =>
            Promise.resolve({ default: Section });
        renderAt(path, importer);
        expect(await screen.findByText(text)).toBeTruthy();
        expect(screen.getByRole('navigation')).toBeTruthy();
        expect(
            screen.queryByText('This section is not available yet.'),
        ).toBeNull();
    },
);

test('a section file that fails to import keeps the menu and logs the URL', async () => {
    expectConsole('error', 'reports-section.js');
    expectConsole('error', /The above error occurred/);
    const importer = vi.fn<(url: string) => Promise<Loaded>>(() =>
        Promise.reject(new Error('no such file')),
    );
    renderAt('/sub/admin/reports/', importer, BROKEN);
    await waitFor(() => expect(hasLogged('reports-section.js')).toBe(true));
    const navigation = screen.getByRole('navigation');
    expect(
        within(navigation).getByRole('link', { name: 'Reports' }),
    ).toBeTruthy();
});

test('a section opens its own file after another section failed', async () => {
    expectConsole('error', 'reports-section.js');
    expectConsole('error', /The above error occurred/);
    const importer = vi.fn<(url: string) => Promise<Loaded>>((url) =>
        url === SHOP
            ? Promise.resolve({ default: Section })
            : Promise.reject(new Error('no such file')),
    );
    renderAt('/sub/admin/reports/', importer, BROKEN);
    expect(
        await screen.findByText('This section is not available yet.'),
    ).toBeTruthy();
    fireEvent.click(
        within(screen.getByRole('navigation')).getByRole('link', {
            name: 'Shop',
        }),
    );
    expect(await screen.findByText(/"section":"Shop"/)).toBeTruthy();
});
