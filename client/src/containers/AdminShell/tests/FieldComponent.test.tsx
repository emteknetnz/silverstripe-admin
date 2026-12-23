import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import type { FormField, FormSchemaAnswer } from '../../../contract/types';
import { readFixture } from '../../../contract/tests/readFixture';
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
  fieldClass: 'SilverStripe\\Forms\\TextField',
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
  render(<FieldComponent field={makeField(url)} value="Lamp" importer={importer} />);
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
  const importer = vi.fn<(url: string) => Promise<Loaded>>(() => Promise.resolve({ default: {} }));
  render(<FieldComponent field={makeField()} value="Lamp" importer={importer} />);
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
])('FieldComponent shows the placeholder and logs when $name', async ({ url, load }) => {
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
});

test('FieldComponent imports a file again on the next mount after it failed', async () => {
  expectConsole('error', 'field-retry.js');
  expectConsole('error', /The above error occurred/);
  const url = '/_resources/app/client/dist/field-retry.js';
  const importer = vi
    .fn<(u: string) => Promise<Loaded>>()
    .mockRejectedValueOnce(new Error('network'))
    .mockResolvedValue({ default: () => <p>{RETRIED}</p> });
  const first = render(<FieldComponent field={makeField(url)} importer={importer} />);
  await waitFor(() => expect(importer).toHaveBeenCalledTimes(1));
  expect(await screen.findByText(FAILED)).toBeTruthy();
  first.unmount();
  render(<FieldComponent field={makeField(url)} importer={importer} />);
  expect(await screen.findByText(RETRIED)).toBeTruthy();
  expect(importer).toHaveBeenCalledTimes(2);
});

test('FieldComponent names the field in the placeholder when the schema has no component class', () => {
  render(<FieldComponent field={{ ...makeField(), component: null }} value="Lamp" />);
  expect(screen.getByText(/The component here \(Title\) failed to load/)).toBeTruthy();
  expect(screen.queryByText(/\{component\}/)).toBeNull();
});

const findField = (fields: FormField[], name: string): FormField | undefined => {
  for (const field of fields) {
    const found = field.name === name ? field : findField(field.children ?? [], name);
    if (found) return found;
  }
  return undefined;
};

test('FieldComponent logs the fieldClass and the file URL of a recorded field that fails to load', async () => {
  expectConsole(
    'error',
    /field-class-bad\.js[\s\S]*SilverStripe\\Forms\\TextField|SilverStripe\\Forms\\TextField[\s\S]*field-class-bad\.js/,
  );
  expectConsole('error', /The above error occurred/);
  const answer = readFixture<FormSchemaAnswer>('form-schema.fields-record-edit');
  const title = findField(answer.schema.fields, 'Title');
  if (!title) throw new Error('The recorded schema has no Title field');
  const field = { ...title, componentFile: '/_resources/app/client/dist/field-class-bad.js' };
  const importer = () => Promise.reject(new Error('no such file'));
  render(<FieldComponent field={field} importer={importer} />);
  expect(await screen.findByText(/The component here \(Title\) failed to load/)).toBeTruthy();
});
