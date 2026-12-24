import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { PagedList } from '../../../../contract/types';
import {
  FIELDS,
  RECORDS,
  addressOf,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../../esm/tests/shellHarness';

beforeEach(resetShellDom);

afterEach(restoreShell);

const GOLDEN_FILE = resolve(
  import.meta.dirname,
  '../../../../../../../../../jig/tests/golden/forms/security-members.json',
);
const SUPPORT_FILE = resolve(import.meta.dirname, '../record-editor-support.json');
const RECORDS_PATH = addressOf(RECORDS);
const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
const LIST = readFixture<PagedList>('paged-list.fields-records');

const readGoldenNames = () => {
  const names = new Set(readFileSync(GOLDEN_FILE, 'utf8').match(/GridField[A-Za-z_]+/g) ?? []);
  names.delete('GridFieldConfig_RecordEditor');
  return [...names].sort();
};

const readSupportMap = (): Record<string, unknown> => {
  const map: unknown = JSON.parse(readFileSync(SUPPORT_FILE, 'utf8'));
  return typeof map === 'object' && map !== null ? { ...map } : {};
};

const placeholderTexts = () =>
  Object.entries(readSupportMap())
    .filter(([, value]) => value === 'placeholder')
    .map(([name]) => `${name} is not supported yet`)
    .sort();

const boot = async (list: PagedList) => {
  const shell = installShell(RECORDS_ROUTE);
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    if (url.pathname !== RECORDS_PATH) {
      return original!(input, init);
    }
    return json(200, { ...list, offset: Number(url.searchParams.get('offset') ?? 0) });
  });
  const { bootShell } = await import('../../../../esm/bootShell');
  act(() => {
    bootShell();
  });
};

const markerTexts = () =>
  [...document.querySelectorAll('.unsupported-field')].map((marker) => marker.textContent?.trim());

test('every golden component has an entry in the support map', () => {
  const golden = readGoldenNames();
  expect(golden).toHaveLength(16);
  const keys = Object.keys(readSupportMap());
  expect(golden.filter((name) => !keys.includes(name))).toEqual([]);
});

test('every support map entry is a golden component', () => {
  const golden = readGoldenNames();
  const keys = Object.keys(readSupportMap());
  expect(keys.filter((key) => !golden.includes(key))).toEqual([]);
  expect(keys).toHaveLength(16);
});

test('every support map value is "supported" or "placeholder"', () => {
  const map = readSupportMap();
  expect(typeof map).toBe('object');
  expect(map).not.toBeNull();
  expect(Array.isArray(map)).toBe(false);
  expect(
    Object.entries(map).filter(([, value]) => value !== 'supported' && value !== 'placeholder'),
  ).toEqual([]);
});

test('the map marks exactly import and archive as placeholders', () => {
  const map = readSupportMap();
  const placeholders = Object.keys(map)
    .filter((key) => map[key] === 'placeholder')
    .sort();
  expect(placeholders).toEqual(['GridFieldArchiveAction', 'GridFieldImportButton']);
  expect(
    Object.entries(map).filter(
      ([key, value]) => !placeholders.includes(key) && value !== 'supported',
    ),
  ).toEqual([]);
});

test('the grid renders one unsupported marker per placeholder, above the table', async () => {
  await boot(LIST);
  await waitFor(() =>
    expect(
      screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0),
    ).toHaveLength(2),
  );
  expect(markerTexts().sort()).toEqual(placeholderTexts());
  const table = screen.getByRole('table');
  for (const marker of document.querySelectorAll('.unsupported-field')) {
    expect(marker.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(marker.textContent).not.toContain('cannot be edited here');
  }
});

test('the markers show for a list with no rows and no create permission', async () => {
  await boot({ ...LIST, items: [], total: 0, can: { view: true, create: false } });
  await waitFor(() => expect(screen.getByText('No items')).toBeTruthy());
  expect(markerTexts().sort()).toEqual(placeholderTexts());
  expect(markerTexts().sort()).toEqual([
    'GridFieldArchiveAction is not supported yet',
    'GridFieldImportButton is not supported yet',
  ]);
  expect(screen.queryByRole('link', { name: 'Add' })).toBeNull();
});
