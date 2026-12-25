// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test, vi } from 'vitest';
import { buildSnapshot, readExports } from '../snapshot';

vi.setConfig({ testTimeout: 60_000 });

const errorCodesPath = path.resolve(import.meta.dirname, '../../../../contract/error-codes.json');
const snapshotPath = path.resolve(import.meta.dirname, '../../../../tests/contract/snapshot.txt');

const sectionLines = (text: string, heading: string): string[] => {
  const lines = text.split('\n');
  const start = lines.indexOf(heading);
  const rest = lines.slice(start + 1);
  const end = rest.indexOf('');
  return end === -1 ? rest : rest.slice(0, end);
};

const libraryPath = path.resolve(import.meta.dirname, '../../esm/library.ts');

const exportsOf = (files: Record<string, string>): string[] => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-exports-'));
  try {
    for (const [name, source] of Object.entries(files)) {
      fs.writeFileSync(path.join(dir, name), source);
    }
    return readExports(path.join(dir, 'lib.ts'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const isErrorCodes = (value: unknown): value is Record<string, string[]> =>
  typeof value === 'object' && value !== null;

const readErrorCodes = (): Record<string, string[]> => {
  const parsed: unknown = JSON.parse(fs.readFileSync(errorCodesPath, 'utf8'));
  if (!isErrorCodes(parsed)) {
    throw new Error('error-codes.json is not an object');
  }
  return parsed;
};

test('buildSnapshot() equals the committed snapshot file', () => {
  expect(buildSnapshot()).toBe(fs.readFileSync(snapshotPath, 'utf8'));
});

test('the snapshot has the exact section layout with the routes section last', () => {
  const text = buildSnapshot();
  expect(text.startsWith('# exports\n')).toBe(true);
  expect(text).toContain('\n\n# error codes\n400 invalid_json\n400 invalid_stage\n');
  expect(text).toContain('\n500 server_error\n\n# routes\n');
  expect(text.split('\n').filter((line) => line.startsWith('# '))).toEqual([
    '# exports',
    '# error codes',
    '# routes',
  ]);
});

const valueNames = [
  'ApiError',
  'BackButton',
  'Button',
  'FormEditScreen',
  'ListGrid',
  'ListTable',
  'ModalCloseButton',
  'RelationGrid',
  'Slot',
  '_t',
  'applyExtensions',
  'bootShell',
  'callApi',
  'inject',
  'sprintf',
  'useDirtyRegistry',
  'useExtensions',
  'useField',
  'useFieldValue',
  'useFormState',
  'useFormValues',
  'useList',
  'useLocalListState',
  'useQuery',
  'useQueryClient',
  'useReportDirty',
  'useUrlListState',
];

const typeNames = [
  'Column',
  'Extension',
  'FieldProps',
  'FieldState',
  'FormEditScreenProps',
  'FormState',
  'FormValues',
  'ListBulkAction',
  'ListCellItem',
  'ListContext',
  'ListGridProps',
  'ListState',
  'ListTableProps',
  'ListToolbarItem',
  'RowAction',
  'UseListOptions',
];

test('every name of esm/library.ts has exactly one line in the exports section', () => {
  const lines = sectionLines(buildSnapshot(), '# exports');
  expect(lines).toHaveLength(43);
  for (const name of valueNames) {
    expect(lines.filter((line) => line.startsWith(`${name}: `))).toHaveLength(1);
    expect(lines.filter((line) => line.startsWith(`type ${name}: `))).toHaveLength(0);
  }
  for (const name of typeNames) {
    const typeLines = lines.filter((line) => line.startsWith(`type ${name}: `));
    expect(typeLines).toHaveLength(1);
    expect(typeLines[0]).not.toBe(`type ${name}: ${name}`);
  }
  const names = lines.map((line) => line.replace(/^type /, '').split(': ')[0]);
  expect(names).toEqual([...valueNames, ...typeNames].sort());
  expect(lines).toEqual(readExports(libraryPath));
});

test('the snapshot shows the signatures the run pinned', () => {
  const lines = sectionLines(buildSnapshot(), '# exports');
  const callApi = lines.filter((line) => line.startsWith('callApi: '));
  expect(callApi).toEqual([
    'callApi: <T>(method: string, url: string, options?: CallApiOptions) => Promise<T | null>',
  ]);
  expect(lines.filter((line) => line.startsWith('useFormState: '))).toEqual([
    'useFormState: () => FormState',
  ]);
  const rowAction = lines.find((line) => line.startsWith('type RowAction: '));
  expect(rowAction).toMatch(/^type RowAction: \{/);
  expect(rowAction).toContain('name: string');
  expect(rowAction).toContain('onClick: () => void');
  expect(rowAction).toContain('disabled?:');
  const fieldProps = lines.find((line) => line.startsWith('type FieldProps: '));
  expect(fieldProps).toContain('describedBy: string | undefined');
  expect(fieldProps).toContain('onChange: (value: unknown) => void');
});

test('readExports() gives a value export as name and type', () => {
  expect(exportsOf({ 'lib.ts': 'export const greet = (a: string): void => {};\n' })).toEqual([
    'greet: (a: string) => void',
  ]);
});

test('readExports() changes the line when a parameter changes', () => {
  const first = exportsOf({ 'lib.ts': 'export const greet = (a: string): void => {};\n' });
  const second = exportsOf({ 'lib.ts': 'export const greet = (a: number): void => {};\n' });
  expect(first).toEqual(['greet: (a: string) => void']);
  expect(second).toEqual(['greet: (a: number) => void']);
  expect(first[0]).not.toBe(second[0]);
});

test('readExports() writes a type-only export out and sorts by name', () => {
  expect(
    exportsOf({
      'lib.ts':
        'export const greet = (a: string): void => {};\nexport type Shape = { a: string };\nexport const count: number = 1;\n',
    }),
  ).toEqual(['type Shape: { a: string; }', 'count: number', 'greet: (a: string) => void']);
});

test('readExports() resolves re-exports to their declarations', () => {
  expect(
    exportsOf({
      'inner.ts':
        'export type Props = { name: string };\nexport const make = (p: Props): string => p.name;\n',
      'lib.ts': "export type { Props } from './inner';\nexport { make } from './inner';\n",
    }),
  ).toEqual(['type Props: { name: string; }', 'make: (p: Props) => string']);
});

test('readExports() throws naming a path with no source', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-exports-'));
  try {
    const missing = path.join(dir, 'missing.ts');
    expect(() => readExports(missing)).toThrow(missing);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('every code in error-codes.json appears once, in file order', () => {
  const json = readErrorCodes();
  const expected = Object.entries(json).flatMap(([status, codes]) =>
    codes.map((code) => `${status} ${code}`),
  );
  const text = buildSnapshot();
  const lines = text.split('\n');
  expect(expected).toHaveLength(34);
  expect(sectionLines(text, '# error codes')).toEqual(expected);
  for (const entry of expected) {
    expect(lines.filter((line) => line === entry)).toHaveLength(1);
  }
});

test('the 422 error codes are the operation codes in the spec order', () => {
  expect(readErrorCodes()['422']).toEqual([
    'field_not_writable',
    'field_not_scalar',
    'field_not_supported',
    'validation_failed',
    'value_not_allowed',
    'class_not_served',
    'class_not_allowed',
    'operation_not_available',
    'not_localised',
    'version_not_found',
    'invalid_parent',
    'not_published',
    'operation_failed',
  ]);
});

test('buildSnapshot() is deterministic and does not write the file', () => {
  const before = fs.readFileSync(snapshotPath, 'utf8');
  const first = buildSnapshot();
  const second = buildSnapshot();
  expect(second).toBe(first);
  expect(fs.readFileSync(snapshotPath, 'utf8')).toBe(before);
});
