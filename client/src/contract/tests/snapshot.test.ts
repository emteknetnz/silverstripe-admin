// @vitest-environment node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test, vi } from 'vitest';
import { buildSnapshot, readExports, readReferencedTypes } from '../snapshot';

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

const referencedOf = (files: Record<string, string>): string[] => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-exports-'));
  try {
    for (const [name, source] of Object.entries(files)) {
      const target = path.join(dir, name);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, source);
    }
    return readReferencedTypes(path.join(dir, 'lib.ts'));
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
    '# referenced types',
    '# error codes',
    '# routes',
  ]);
  expect(text).toContain('\n\n# referenced types\n');
  expect(text).toContain('\n\n# error codes\n');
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
  'openModal',
  'sprintf',
  'toast',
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
  expect(lines).toHaveLength(45);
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

const greetFirst =
  'type GreetOptions = { loud?: boolean };\nexport const greet = (o?: GreetOptions): void => {};\n';
const greetSecond =
  'type GreetOptions = { loud?: boolean; times?: number };\nexport const greet = (o?: GreetOptions): void => {};\n';

test('readReferencedTypes() writes out a non-exported type that an export uses', () => {
  expect(referencedOf({ 'lib.ts': greetFirst })).toEqual([
    'type GreetOptions: { loud?: boolean | undefined; }',
  ]);
});

test('a new key in a named options type changes the referenced lines, not the export lines', () => {
  expect(referencedOf({ 'lib.ts': greetFirst })).toEqual([
    'type GreetOptions: { loud?: boolean | undefined; }',
  ]);
  expect(referencedOf({ 'lib.ts': greetSecond })).toEqual([
    'type GreetOptions: { loud?: boolean | undefined; times?: number | undefined; }',
  ]);
  const first = exportsOf({ 'lib.ts': greetFirst });
  expect(first).toEqual(['greet: (o?: GreetOptions | undefined) => void']);
  expect(exportsOf({ 'lib.ts': greetSecond })).toEqual(first);
});

test('readReferencedTypes() does not write a named type that is itself an export', () => {
  expect(
    referencedOf({
      'lib.ts':
        'export type GreetOptions = { loud?: boolean };\nexport const greet = (o?: GreetOptions): void => {};\n',
    }),
  ).toEqual([]);
});

test('readReferencedTypes() does not expand a type from node_modules', () => {
  expect(
    referencedOf({
      'node_modules/extlib/package.json': '{"name":"extlib","types":"index.d.ts"}',
      'node_modules/extlib/index.d.ts': 'export type ExtOptions = { a: string };\n',
      'lib.ts':
        "import type { ExtOptions } from 'extlib';\ntype Holder = { ext: ExtOptions; n: number };\nexport const make = (h: Holder): void => {};\nexport const useExt = (o: ExtOptions): void => {};\n",
    }),
  ).toEqual(['type Holder: { ext: ExtOptions; n: number; }']);
});

test('readReferencedTypes() writes a type used twice once', () => {
  expect(
    referencedOf({
      'lib.ts':
        "type GreetOptions = { loud?: boolean };\nexport const greet = (o?: GreetOptions): void => {};\nexport const wave = (o: GreetOptions): string => '';\nexport type Pair = { a: GreetOptions; b: GreetOptions };\n",
    }),
  ).toEqual(['type GreetOptions: { loud?: boolean | undefined; }']);
});

test('readReferencedTypes() writes the types a referenced type uses, each once', () => {
  expect(
    referencedOf({
      'lib.ts':
        'type Inner = { v: string };\ntype Outer = { inner: Inner };\nexport const take = (o: Outer, i: Inner): void => {};\n',
    }),
  ).toEqual(['type Inner: { v: string; }', 'type Outer: { inner: Inner; }']);
});

test('readReferencedTypes() ends on self-referring and mutually referring types', () => {
  expect(
    referencedOf({
      'lib.ts':
        'type TreeNode = { name: string; children: TreeNode[] };\ntype Ping = { pong: Pong };\ntype Pong = { ping: Ping | null };\nexport const walk = (t: TreeNode, p: Ping): void => {};\n',
    }),
  ).toEqual([
    'type Ping: { pong: Pong; }',
    'type Pong: { ping: Ping | null; }',
    'type TreeNode: { name: string; children: TreeNode[]; }',
  ]);
});

test('readReferencedTypes() sorts the lines by name', () => {
  expect(
    referencedOf({
      'lib.ts':
        'type Zed = { z: string };\ntype Abc = { a: string };\ntype Mid = { m: string };\nexport const f = (z: Zed, a: Abc, m: Mid): void => {};\n',
    }),
  ).toEqual(['type Abc: { a: string; }', 'type Mid: { m: string; }', 'type Zed: { z: string; }']);
});

test('readReferencedTypes() writes an interface as its members', () => {
  const first = referencedOf({
    'lib.ts': 'interface Opts { a: string }\nexport const f = (o: Opts): void => {};\n',
  });
  const second = referencedOf({
    'lib.ts': 'interface Opts { a: string; b?: number }\nexport const f = (o: Opts): void => {};\n',
  });
  expect(first).toHaveLength(1);
  expect(second).toHaveLength(1);
  for (const line of [first[0], second[0]]) {
    expect(line.startsWith('type Opts: ')).toBe(true);
    expect(line).not.toBe('type Opts: Opts');
    expect(line).toContain('a: string');
  }
  expect(second[0]).toContain('b?: number');
  expect(first[0]).not.toContain('b?: number');
  expect(first[0]).not.toBe(second[0]);
});

test('the real snapshot has a referenced types section with the named types, each once', () => {
  const lines = sectionLines(buildSnapshot(), '# referenced types');
  const only = (name: string): string[] =>
    lines.filter((line) => line.startsWith(`type ${name}: `));
  expect(only('CallApiOptions')).toEqual([
    'type CallApiOptions: { body?: unknown; headers?: Record<string, string> | undefined; signal?: AbortSignal | undefined; raw?: boolean | undefined; }',
  ]);
  expect(only('ButtonProps')).toEqual([
    'type ButtonProps: Omit<ButtonProps, "children" | "className"> & { noText?: boolean | undefined; icon?: string | undefined; className?: string | undefined; children?: ReactNode; }',
  ]);
  const lightItem = only('LightItem');
  expect(lightItem).toHaveLength(1);
  expect(lightItem[0]).not.toBe('type LightItem: LightItem');
  expect(lightItem[0]).toContain('ID: number');
  expect(lightItem[0]).toContain('links: Links');
  expect(only('Links')).toHaveLength(1);
  expect(only('ErrorItem')).toHaveLength(1);
  for (const name of [
    'ReactNode',
    'Element',
    'QueryClient',
    'AbortSignal',
    'Record',
    'Omit',
    'Promise',
    'RefObject',
  ]) {
    expect(only(name)).toHaveLength(0);
  }
  for (const line of lines) {
    expect(line).toMatch(/^type [A-Za-z_$][\w$]*: \S/);
  }
  const names = lines.map((line) => line.replace(/^type /, '').split(': ')[0]);
  expect(new Set(names).size).toBe(names.length);
  expect(names).toEqual([...names].sort());
  for (const name of [...valueNames, ...typeNames]) {
    expect(names).not.toContain(name);
  }
  expect(lines).toEqual(readReferencedTypes(libraryPath));
});

test('running the generator prints that the routes section is copied', () => {
  const before = fs.readFileSync(snapshotPath);
  try {
    const result = spawnSync(
      process.execPath,
      [
        '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
        path.resolve(import.meta.dirname, '../snapshot.ts'),
      ],
      { encoding: 'utf8', timeout: 60_000 },
    );
    expect(result.status).toBe(0);
    expect(result.stdout.split('\n')).toContain(
      'snapshot: the # routes section is copied as it is; RouteSourcesTest checks it',
    );
  } finally {
    if (!fs.readFileSync(snapshotPath).equals(before)) fs.writeFileSync(snapshotPath, before);
  }
  expect(fs.readFileSync(snapshotPath).equals(before)).toBe(true);
});

test('the snapshot lists toast and openModal with their signatures', () => {
  const lines = sectionLines(buildSnapshot(), '# exports');
  expect(lines.filter((line) => line === 'toast: (message: string) => void')).toHaveLength(1);
  const modal = lines.filter(
    (line) =>
      line.startsWith('openModal: <P extends object>(Component: ') &&
      line.endsWith(') => Promise<void>') &&
      line.includes('onClose: () => void'),
  );
  expect(modal).toHaveLength(1);
});
