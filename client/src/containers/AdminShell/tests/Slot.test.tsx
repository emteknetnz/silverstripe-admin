import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import { Slot } from '../Slot';

afterEach(cleanup);

type SlotProps = Record<string, unknown>;
type Loaded = { default: unknown };

const hasLogged = (text: string) => {
    // eslint-disable-next-line no-console -- reads the console guard's spy
    const { calls } = vi.mocked(console.error).mock;
    return calls.some((args) => args.map(String).join(' ').includes(text));
};

const GOOD = 'Good slot';
const LAST = 'Last slot';
const BODY = 'Screen body';

const record = { ID: 1, meta: { className: 'App\\Models\\Product' } };

test('Slot renders each file in URL order with the slotProps as props', async () => {
    const urlA = '/_resources/app/client/dist/order-first.js';
    const urlB = '/_resources/app/client/dist/order-second.js';
    const First = ({ dirty, values }: SlotProps) => (
        <p>{['first', String(dirty), JSON.stringify(values)].join(' ')}</p>
    );
    const Second = ({ record: given }: SlotProps) => (
        <p>{['second', JSON.stringify(given)].join(' ')}</p>
    );
    const importer = (url: string): Promise<Loaded> =>
        Promise.resolve({ default: url === urlA ? First : Second });
    const { container } = render(
        <Slot
            urls={[urlA, urlB]}
            slotProps={{ record, values: { Title: 'Lamp' }, dirty: true }}
            importer={importer}
        />,
    );
    const first = await screen.findByText(/^first true /);
    const second = await screen.findByText(/^second /);
    expect(first.textContent).toContain('"Title":"Lamp"');
    expect(second.textContent).toContain('App\\\\Models\\\\Product');
    expect(
        first.compareDocumentPosition(second) &
            Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(container.textContent?.indexOf('first')).toBeLessThan(
        container.textContent?.indexOf('second') ?? -1,
    );
});

test.each([
    {
        name: 'a component that throws',
        middle: '/_resources/app/client/dist/throwing-slot.js',
        load: (): Promise<Loaded> =>
            Promise.resolve({
                default: (): never => {
                    throw new Error('slot boom');
                },
            }),
    },
    {
        name: 'a file that fails to import',
        middle: '/_resources/app/client/dist/missing-slot.js',
        load: (): Promise<Loaded> => Promise.reject(new Error('no such file')),
    },
])(
    'Slot keeps the other files when it has $name, and logs the URL and the record class',
    async ({ middle, load }) => {
        const good = '/_resources/app/client/dist/good-slot.js';
        const last = '/_resources/app/client/dist/last-slot.js';
        expectConsole(
            'error',
            new RegExp(
                `${middle.replace(/[.\\/]/g, '\\$&')}[\\s\\S]*App\\\\Models\\\\Product|App\\\\Models\\\\Product[\\s\\S]*${middle.replace(/[.\\/]/g, '\\$&')}`,
            ),
        );
        expectConsole('error', /The above error occurred/);
        const importer = (url: string): Promise<Loaded> => {
            if (url === good) {
                return Promise.resolve({ default: () => <p>{GOOD}</p> });
            }
            if (url === last) {
                return Promise.resolve({ default: () => <p>{LAST}</p> });
            }
            return load();
        };
        const { container } = render(
            <>
                <p>{BODY}</p>
                <Slot
                    urls={[good, middle, last]}
                    slotProps={{ record, values: {}, dirty: false }}
                    importer={importer}
                />
            </>,
        );
        await screen.findByText('Last slot');
        await vi.waitFor(() => expect(hasLogged(middle)).toBe(true));
        expect(screen.getByText('Good slot')).toBeTruthy();
        expect(screen.getByText('Screen body')).toBeTruthy();
        expect(container.textContent).toBe('Screen bodyGood slotLast slot');
    },
);

test('Slot logs the URL with no class in create mode', async () => {
    const url = '/_resources/app/client/dist/create-slot.js';
    expectConsole('error', 'create-slot.js');
    expectConsole('error', /The above error occurred/);
    const importer = (): Promise<Loaded> =>
        Promise.resolve({
            default: (): never => {
                throw new Error('create boom');
            },
        });
    const { container } = render(
        <>
            <Slot
                urls={[url]}
                slotProps={{ record: null, values: {}, dirty: false }}
                importer={importer}
            />
            <p>{BODY}</p>
        </>,
    );
    await vi.waitFor(() => expect(hasLogged('create-slot.js')).toBe(true));
    expect(container.textContent).toBe('Screen body');
});

test('Slot renders nothing for an empty list', () => {
    const importer = vi.fn<(url: string) => Promise<Loaded>>(() =>
        Promise.resolve({ default: {} }),
    );
    const { container } = render(
        <Slot urls={[]} slotProps={{ record: null }} importer={importer} />,
    );
    expect(container.innerHTML).toBe('');
    expect(importer).not.toHaveBeenCalled();
});
