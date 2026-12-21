// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, vi } from 'vitest';
import { buildSnapshot } from '../snapshot';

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
  expect(
    text.startsWith(
      '# exports\nApiError\nBackButton\nButton\nFormEditScreen\nModalCloseButton\nSlot\n_t\napplyExtensions\nbootShell\ncallApi\ninject\nsprintf\nuseDirtyRegistry\nuseExtensions\nuseField\nuseFieldValue\nuseFormState\nuseFormValues\nuseQuery\nuseQueryClient\nuseReportDirty\n\n# error codes\n400 invalid_json\n400 invalid_stage\n',
    ),
  ).toBe(true);
  expect(text).toContain('\n500 server_error\n\n# routes\n');
  expect(text.split('\n').filter((line) => line.startsWith('# '))).toEqual([
    '# exports',
    '# error codes',
    '# routes',
  ]);
});

test('the exports section is exactly the twenty-one library names', () => {
  expect(sectionLines(buildSnapshot(), '# exports')).toEqual([
    'ApiError',
    'BackButton',
    'Button',
    'FormEditScreen',
    'ModalCloseButton',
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
    'useQuery',
    'useQueryClient',
    'useReportDirty',
  ]);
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
