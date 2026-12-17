import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import {
    API_URL,
    ROOT,
    SCREEN_NOT_YET,
    NOT_FOUND,
    errorEnvelope,
    installShell,
    json,
    resetShellDom,
    restoreShell,
    urlOf,
} from '../../../esm/tests/shellHarness';

beforeEach(resetShellDom);

afterEach(restoreShell);

const PRODUCTS_PATH = `${API_URL}/app/products`;
const TAGS_PATH = `${API_URL}/app/product-tags`;

type Can = { view: boolean; create: boolean };

const modules = (productsCreate: boolean) => ({
    framework: {
        resources: {
            members: {
                can: { view: true, create: true },
                columns: [{ name: 'Email', title: 'Email' }],
                actions: [],
                collectionActions: [],
            },
        },
    },
    app: {
        resources: {
            products: {
                can: { view: true, create: productsCreate },
                columns: [
                    { name: 'Title', title: 'Product name' },
                    { name: 'Stock', title: 'In stock' },
                ],
                actions: [],
                collectionActions: [],
            },
            'product-tags': {
                can: { view: true, create: false },
                columns: [{ name: 'Title', title: 'Tag' }],
                actions: [],
                collectionActions: [],
            },
        },
    },
});

const item = (id: number, title: string, stock: number | null) => ({
    ID: id,
    Title: title,
    Stock: stock,
    Secret: 'hidden-value',
    meta: { extensions: [] },
    links: { self: `${PRODUCTS_PATH}/${id}` },
});

const DEFAULT_ITEMS = [item(7, 'Lamp', 3), item(9, 'Desk', null)];

type ListAnswer = {
    items: unknown[];
    total: number;
    can?: Can;
};

type Options = {
    rootCanCreate?: boolean;
    answer?: (query: URLSearchParams) => ListAnswer;
    tags?: ListAnswer;
    errorStatus?: number;
};

const defaultAnswer = (): ListAnswer => ({
    items: DEFAULT_ITEMS,
    total: 2,
    can: { view: true, create: false },
});

const boot = async (path: string, options: Options = {}) => {
    const shell = installShell(path);
    shell.answerWith(API_URL, () =>
        json(200, {
            ...ROOT,
            modules: modules(options.rootCanCreate ?? false),
        }),
    );
    const requests: URL[] = [];
    const original = shell.fetchMock.getMockImplementation();
    shell.fetchMock.mockImplementation((input, init) => {
        const url = new URL(urlOf(input), 'http://x');
        const isProducts = url.pathname === PRODUCTS_PATH;
        const isTags = url.pathname === TAGS_PATH;
        if (!isProducts && !isTags) {
            return original!(input, init);
        }
        requests.push(url);
        if (options.errorStatus) {
            return Promise.resolve(
                json(
                    options.errorStatus,
                    errorEnvelope('forbidden', 'You may not view this list.'),
                ),
            );
        }
        const answer = isTags
            ? (options.tags ?? { items: [], total: 0 })
            : (options.answer ?? defaultAnswer)(url.searchParams);
        return Promise.resolve(
            json(200, {
                ...answer,
                limit: 20,
                offset: Number(url.searchParams.get('offset') ?? 0),
            }),
        );
    });
    const { bootShell } = await import('../../../esm/bootShell');
    act(() => {
        bootShell();
    });
    return { shell, requests };
};

const queryOf = (url: URL) => url.searchParams.get('q') ?? '';

const bodyRows = () =>
    screen
        .queryAllByRole('row')
        .filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForBodyRows = (count = 2) =>
    waitFor(() => expect(bodyRows()).toHaveLength(count));

const textsOf = (elements: HTMLElement[]) =>
    elements.map((element) => element.textContent);

const BARE_AND_NAMED = ['/sub/admin/shop/', '/sub/admin/shop/products/'];

test('the bare section requests the first resource list with paging parameters', async () => {
    const { requests } = await boot('/sub/admin/shop/');
    await waitForBodyRows();
    expect(requests).toHaveLength(1);
    expect(requests[0].pathname).toBe(PRODUCTS_PATH);
    expect(requests[0].searchParams.get('limit')).toBe('20');
    expect(requests[0].searchParams.get('offset')).toBe('0');
    expect(queryOf(requests[0])).toBe('');
    expect(requests.some((url) => url.pathname.includes('/shop/'))).toBe(false);
});

test('the columns come from the API root in its order and nothing else shows', async () => {
    await boot('/sub/admin/shop/products/');
    await waitForBodyRows();
    expect(textsOf(screen.getAllByRole('columnheader'))).toEqual([
        'Product name',
        'In stock',
    ]);
    const rows = bodyRows();
    expect(textsOf(within(rows[0]).getAllByRole('cell'))).toEqual([
        'Lamp',
        '3',
    ]);
    expect(textsOf(within(rows[1]).getAllByRole('cell'))).toEqual(['Desk', '']);
    expect(screen.queryByText('hidden-value')).toBeNull();
});

test.each(BARE_AND_NAMED)(
    'each row first column links to the record edit URL at %s',
    async (path) => {
        await boot(path);
        await waitForBodyRows();
        const rows = bodyRows();
        const expected = [
            { name: 'Lamp', href: '/sub/admin/shop/products/7' },
            { name: 'Desk', href: '/sub/admin/shop/products/9' },
        ];
        rows.forEach((row, index) => {
            const link = within(row).getByRole('link');
            expect(within(row).getAllByRole('link')).toHaveLength(1);
            expect(
                within(within(row).getAllByRole('cell')[0]).getByRole('link'),
            ).toBe(link);
            expect(link.textContent).toBe(expected[index].name);
            expect(link.getAttribute('href')).toBe(expected[index].href);
        });
    },
);

test('a row link is a router link to the edit placeholder', async () => {
    const { shell } = await boot('/sub/admin/shop/products/');
    await waitForBodyRows();
    await userEvent.click(screen.getByRole('link', { name: 'Lamp' }));
    await waitFor(() =>
        expect(window.location.pathname).toBe('/sub/admin/shop/products/7'),
    );
    const main = screen.getByRole('main');
    expect(await within(main).findByText(SCREEN_NOT_YET)).toBeTruthy();
    expect(shell.rootCalls()).toBe(1);
});

test('the second resource lists its own address and columns', async () => {
    const { requests } = await boot('/sub/admin/shop/product-tags/', {
        tags: {
            items: [
                {
                    ID: 4,
                    Title: 'Blue',
                    meta: { extensions: [] },
                    links: { self: `${TAGS_PATH}/4` },
                },
            ],
            total: 1,
        },
    });
    await waitForBodyRows(1);
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every((url) => url.pathname === TAGS_PATH)).toBe(true);
    expect(textsOf(screen.getAllByRole('columnheader'))).toEqual(['Tag']);
    const row = bodyRows()[0];
    const link = within(row).getByRole('link', { name: 'Blue' });
    expect(within(row).getAllByRole('link')).toHaveLength(1);
    expect(link.getAttribute('href')).toBe('/sub/admin/shop/product-tags/4');
});

test.each(BARE_AND_NAMED)(
    'the Add link shows when the list can.create is true at %s',
    async (path) => {
        await boot(path, {
            rootCanCreate: false,
            answer: () => ({
                ...defaultAnswer(),
                can: { view: true, create: true },
            }),
        });
        await waitForBodyRows();
        const link = screen.getByRole('link', { name: /^Add/ });
        expect(link.getAttribute('href')).toBe('/sub/admin/shop/products/new');
    },
);

test.each([
    {
        scenario: 'can.create is false',
        can: { view: true, create: false },
    },
    { scenario: 'can is missing', can: undefined },
])('the Add link is absent when the list $scenario', async ({ can }) => {
    await boot('/sub/admin/shop/products/', {
        rootCanCreate: true,
        answer: () => {
            const answer = defaultAnswer();
            return can ? { ...answer, can } : { ...answer, can: undefined };
        },
    });
    await waitForBodyRows();
    expect(screen.queryByRole('link', { name: /^Add/ })).toBeNull();
    expect(screen.getAllByRole('link', { name: /^(Lamp|Desk)$/ })).toHaveLength(
        2,
    );
});

test('a search sends q and shows the searched rows', async () => {
    const { requests } = await boot('/sub/admin/shop/products/', {
        answer: (query) =>
            query.get('q') === 'red lamp'
                ? {
                      items: [item(11, 'Red lamp', 1)],
                      total: 1,
                      can: { view: true, create: false },
                  }
                : defaultAnswer(),
    });
    await waitForBodyRows();
    expect(screen.getAllByRole('searchbox')).toHaveLength(1);
    const searchbox = screen.getByRole('searchbox', { name: /\S/ });
    await userEvent.type(searchbox, 'red lamp{Enter}');
    await waitForBodyRows(1);
    const last = requests[requests.length - 1];
    expect(queryOf(last)).toBe('red lamp');
    expect(last.searchParams.get('offset')).toBe('0');
    expect(last.searchParams.get('limit')).toBe('20');
    const link = within(bodyRows()[0]).getByRole('link', { name: 'Red lamp' });
    expect(link.getAttribute('href')).toBe('/sub/admin/shop/products/11');
    expect(screen.queryByRole('link', { name: 'Lamp' })).toBeNull();
});

test('a search goes back to the first page and paging keeps the search', async () => {
    const { requests } = await boot('/sub/admin/shop/products/', {
        answer: () => ({ ...defaultAnswer(), total: 45 }),
    });
    await waitForBodyRows();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
        expect(requests.at(-1)?.searchParams.get('offset')).toBe('20'),
    );
    await userEvent.type(screen.getByRole('searchbox'), 'lamp');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => expect(queryOf(requests.at(-1)!)).toBe('lamp'));
    expect(requests.at(-1)?.searchParams.get('offset')).toBe('0');
    await waitFor(() =>
        expect(
            screen.getByRole<HTMLButtonElement>('button', { name: 'Next' })
                .disabled,
        ).toBe(false),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
        expect(requests.at(-1)?.searchParams.get('offset')).toBe('20'),
    );
    expect(queryOf(requests.at(-1)!)).toBe('lamp');
    expect(
        requests.every((url) => url.searchParams.get('limit') === '20'),
    ).toBe(true);
});

const isDisabled = (name: string) =>
    screen.getByRole<HTMLButtonElement>('button', { name }).disabled;

test('Previous and Next page by 20 and show the total', async () => {
    const { requests } = await boot('/sub/admin/shop/products/', {
        answer: () => ({ ...defaultAnswer(), total: 45 }),
    });
    await waitForBodyRows();
    expect(isDisabled('Previous')).toBe(true);
    expect(isDisabled('Next')).toBe(false);
    expect(screen.getByText(/\b45\b/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
        expect(requests.at(-1)?.searchParams.get('offset')).toBe('20'),
    );
    await waitForBodyRows();
    expect(isDisabled('Previous')).toBe(false);
    expect(isDisabled('Next')).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
        expect(requests.at(-1)?.searchParams.get('offset')).toBe('40'),
    );
    await waitFor(() => expect(isDisabled('Next')).toBe(true));
    expect(isDisabled('Previous')).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await waitFor(() =>
        expect(requests.at(-1)?.searchParams.get('offset')).toBe('20'),
    );
    expect(
        requests.every((url) => url.searchParams.get('limit') === '20'),
    ).toBe(true);
});

test.each([
    {
        scenario: 'a full single page',
        items: DEFAULT_ITEMS,
        total: 20,
        rows: 2,
    },
    { scenario: 'an empty list', items: [], total: 0, rows: 0 },
])(
    'paging is disabled at both ends for $scenario',
    async ({ items, total, rows }) => {
        const { requests } = await boot('/sub/admin/shop/products/', {
            answer: () => ({ ...defaultAnswer(), items, total }),
        });
        await screen.findByRole('button', { name: 'Next' });
        await waitFor(() => expect(requests).toHaveLength(1));
        await waitFor(() => expect(bodyRows()).toHaveLength(rows));
        expect(isDisabled('Previous')).toBe(true);
        expect(isDisabled('Next')).toBe(true);
        expect(requests).toHaveLength(1);
        expect(
            screen.getByText(`${total} records`, {
                selector: '.list-screen__total',
            }),
        ).toBeTruthy();
    },
);

test('an error answer shows its message once with no retry', async () => {
    const { shell, requests } = await boot('/sub/admin/shop/products/', {
        errorStatus: 403,
    });
    await shell.waitForReady();
    const main = screen.getByRole('main');
    const alert = await within(main).findByRole('alert');
    expect(alert.textContent).toContain('You may not view this list.');
    expect(requests).toHaveLength(1);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText(NOT_FOUND)).toBeNull();
});
