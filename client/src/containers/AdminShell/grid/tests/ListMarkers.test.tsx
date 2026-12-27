import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ApiRoot } from '../../../../contract/types';
import {
  API_URL,
  MENU,
  RECORDS,
  ROOT,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../../esm/tests/shellHarness';
import lang from '../../../../../lang/src/en.json';
import { selectMarkers } from '../ListToolbar';
import { LIST, RECORDS_ROUTE, before, boot, waitForBodyRows } from './listToolbarHarness';

beforeEach(resetShellDom);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  restoreShell();
});

const markerTexts = () =>
  [...document.querySelectorAll('.unsupported-field')].map((marker) => marker.textContent?.trim());

const STUB_TEXTS: Record<string, string> = {
  'ListGrid.ARCHIVE_NOT_SUPPORTED': 'Archivage pas encore pris en charge',
  'ListGrid.IMPORT_NOT_SUPPORTED': 'Importation pas encore prise en charge',
};

const ARCHIVE = 'GridFieldArchiveAction';
const IMPORT = 'GridFieldImportButton';

test('the recorded API root marks pages and files versioned and the others not', () => {
  const resources = (module: string) => ROOT.modules[module].resources;
  expect(resources('cms').pages.versioned).toBe(true);
  expect(resources('assets').files.versioned).toBe(true);
  expect(resources('framework').members.versioned).toBe(false);
  expect(resources('framework').groups.versioned).toBe(false);
  expect(resources('admin')[RECORDS].versioned).toBe(false);
});

test.each([
  {
    names: [ARCHIVE, IMPORT],
    resource: 'admin/fields-records',
    isVersioned: false,
    expected: [IMPORT],
  },
  {
    names: [ARCHIVE, IMPORT],
    resource: 'admin/fields-records',
    isVersioned: true,
    expected: [ARCHIVE, IMPORT],
  },
  { names: [ARCHIVE, IMPORT], resource: 'framework/members', isVersioned: false, expected: [] },
  {
    names: [ARCHIVE, IMPORT],
    resource: 'framework/members',
    isVersioned: true,
    expected: [ARCHIVE],
  },
  {
    names: [ARCHIVE, IMPORT],
    resource: 'framework/groups',
    isVersioned: true,
    expected: [ARCHIVE],
  },
  {
    names: [ARCHIVE, IMPORT],
    resource: 'framework/permission-roles',
    isVersioned: false,
    expected: [IMPORT],
  },
  {
    names: [IMPORT, ARCHIVE],
    resource: 'cms/pages',
    isVersioned: true,
    expected: [IMPORT, ARCHIVE],
  },
  { names: [ARCHIVE], resource: 'admin/fields-tags', isVersioned: false, expected: [] },
  { names: [], resource: 'cms/pages', isVersioned: true, expected: [] },
])(
  'selectMarkers of $names on $resource with isVersioned $isVersioned gives $expected',
  ({ names, resource, isVersioned, expected }) => {
    expect(selectMarkers(names, { resource, isVersioned })).toEqual(expected);
  },
);

test('an unversioned record list shows only the translated import marker, above the table', async () => {
  await boot();
  await waitForBodyRows();
  expect(markerTexts()).toEqual(['Import is not supported yet']);
  const table = screen.getByRole('table');
  document.querySelectorAll('.unsupported-field').forEach((marker) => {
    expect(before(marker, table)).toBe(true);
    expect(marker.textContent).not.toContain('GridField');
  });
});

test('a versioned record list shows the archive marker then the import marker, above the table', async () => {
  await boot(RECORDS_ROUTE, [], undefined, true);
  await waitForBodyRows();
  expect(markerTexts()).toEqual(['Archive is not supported yet', 'Import is not supported yet']);
  const table = screen.getByRole('table');
  document.querySelectorAll('.unsupported-field').forEach((marker) => {
    expect(before(marker, table)).toBe(true);
  });
});

test.each([
  {
    resource: 'members',
    route: MENU.items.find((item) => item.title === 'Security')?.url,
    versioned: false,
    expected: [],
  },
  {
    resource: 'groups',
    route: `${MENU.items.find((item) => item.title === 'Security')?.url}groups`,
    versioned: true,
    expected: ['Archive is not supported yet'],
  },
])(
  'the $resource list shows the markers $expected',
  async ({ resource, route, versioned, expected }) => {
    const shell = installShell(route ?? '');
    const root: ApiRoot = structuredClone(ROOT);
    root.modules.framework.resources[resource] = {
      ...root.modules.framework.resources[resource],
      versioned,
    };
    shell.answerWith(API_URL, () => json(200, root));
    const original = shell.fetchMock.getMockImplementation();
    shell.fetchMock.mockImplementation((input, init) =>
      new URL(urlOf(input), 'http://x').pathname === `${API_URL}/framework/${resource}`
        ? Promise.resolve(json(200, LIST))
        : original!(input, init),
    );
    const { bootShell } = await import('../../../../esm/bootShell');
    act(() => {
      bootShell();
    });
    await waitForBodyRows();
    expect(markerTexts()).toEqual(expected);
  },
);

test('the list markers show the translated text of their keys', async () => {
  vi.stubGlobal('ss', {
    i18n: { _t: (key: string, fallback: string) => STUB_TEXTS[key] ?? fallback },
  });
  await boot(RECORDS_ROUTE, [], undefined, true);
  await waitForBodyRows();
  expect(markerTexts()).toEqual([
    'Archivage pas encore pris en charge',
    'Importation pas encore prise en charge',
  ]);
});

test('the lang file of admin holds the two list marker keys', () => {
  expect(lang['ListGrid.ARCHIVE_NOT_SUPPORTED']).toBe('Archive is not supported yet');
  expect(lang['ListGrid.IMPORT_NOT_SUPPORTED']).toBe('Import is not supported yet');
});
