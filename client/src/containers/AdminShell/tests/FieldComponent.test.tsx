import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import type { FormField } from '../../../contract/types';
import { FieldComponent } from '../FieldComponent';

afterEach(cleanup);

const OTHER = 'Other field';
const RETRIED = 'Loaded on retry';

type Loaded = { default: unknown };

const makeField = (componentFile?: string): FormField => ({
    name: 'Title',
    id: 'Form_Title',
    type: 'text',
    schemaType: 'String',
    component: 'TextField',
    ...(componentFile ? { componentFile } : {}),
    holderId: 'Form_Title_Holder',
    title: 'Product title',
    description: null,
    rightTitle: null,
    leftTitle: null,
    source: null,
    extraClass: '',
    readOnly: false,
    disabled: false,
    autoFocus: false,
    attributes: {},
    data: {},
});

const FAILED = /The component here \(TextField\) failed to load/;

test('FieldComponent shows Loading... and then the component of the field with its props', async () => {
    const url = '/_resources/app/client/dist/field-ok.js';
    let resolve: (value: Loaded) => void = () => {};
    const importer = () =>
        new Promise<Loaded>((res) => {
            resolve = res;
        });
    render(
        <FieldComponent
            field={makeField(url)}
            value="Lamp"
            importer={importer}
        />,
    );
    expect(screen.getByText('Loading...')).toBeTruthy();
    resolve({
        default: (props: { title: string; value: string }) => (
            <p>{[props.title, props.value].join(': ')}</p>
        ),
    });
    expect(await screen.findByText('Product title: Lamp')).toBeTruthy();
    expect(screen.queryByText('Loading...')).toBeNull();
});

test('FieldComponent renders the placeholder for a field with no componentFile', () => {
    const importer = vi.fn<(url: string) => Promise<Loaded>>(() =>
        Promise.resolve({ default: {} }),
    );
    render(
        <FieldComponent field={makeField()} value="Lamp" importer={importer} />,
    );
    expect(screen.getByText('Product title')).toBeTruthy();
    expect(screen.getByText(FAILED)).toBeTruthy();
    expect(importer).not.toHaveBeenCalled();
});

test.each([
    {
        name: 'the file fails to import',
        url: '/_resources/app/client/dist/text-field-bad.js',
        load: (): Promise<Loaded> => Promise.reject(new Error('no such file')),
    },
    {
        name: 'the component throws',
        url: '/_resources/app/client/dist/text-field-throws.js',
        load: (): Promise<Loaded> =>
            Promise.resolve({
                default: (): never => {
                    throw new Error('field boom');
                },
            }),
    },
])(
    'FieldComponent shows the placeholder and logs when $name',
    async ({ url, load }) => {
        expectConsole(
            'error',
            /text-field-[a-z]+\.js[\s\S]*TextField|TextField[\s\S]*text-field-[a-z]+\.js/,
        );
        expectConsole('error', /The above error occurred/);
        render(
            <>
                <FieldComponent field={makeField(url)} importer={load} />
                <p>{OTHER}</p>
            </>,
        );
        expect(await screen.findByText(FAILED)).toBeTruthy();
        expect(screen.getByText('Product title')).toBeTruthy();
        expect(screen.getByText('Other field')).toBeTruthy();
    },
);

test('FieldComponent imports a file again on the next mount after it failed', async () => {
    expectConsole('error', 'field-retry.js');
    expectConsole('error', /The above error occurred/);
    const url = '/_resources/app/client/dist/field-retry.js';
    const importer = vi
        .fn<(u: string) => Promise<Loaded>>()
        .mockRejectedValueOnce(new Error('network'))
        .mockResolvedValue({ default: () => <p>{RETRIED}</p> });
    const first = render(
        <FieldComponent field={makeField(url)} importer={importer} />,
    );
    await waitFor(() => expect(importer).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(FAILED)).toBeTruthy();
    first.unmount();
    render(<FieldComponent field={makeField(url)} importer={importer} />);
    expect(await screen.findByText(RETRIED)).toBeTruthy();
    expect(importer).toHaveBeenCalledTimes(2);
});
