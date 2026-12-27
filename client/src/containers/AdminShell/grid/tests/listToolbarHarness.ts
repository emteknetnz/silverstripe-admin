import { act, screen, waitFor, within } from '@testing-library/react';
import { expect } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { PagedList } from '../../../../contract/types';
import {
  API_URL,
  FIELDS,
  RECORDS,
  ROOT,
  addressOf,
  installShell,
  json,
  urlOf,
} from '../../../../esm/tests/shellHarness';

export const RECORDS_PATH = addressOf(RECORDS);
export const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
export const LIST = readFixture<PagedList>('paged-list.fields-records');

export type RecordedCall = {
  method: string;
  pathname: string;
  params: URLSearchParams;
  body: unknown;
  headers: Headers;
};
export type Answer = (call: RecordedCall) => Response | undefined;

export const rootWith = (extensions: string[], versioned = false) => {
  const root = structuredClone(ROOT);
  root.modules.admin.resources[RECORDS] = {
    ...structuredClone(root.modules.admin.resources[RECORDS]),
    extensions,
    versioned,
  };
  return root;
};

export const boot = async (
  route = RECORDS_ROUTE,
  extensions: string[] = [],
  answer?: Answer,
  versioned = false,
) => {
  const shell = installShell(route);
  shell.answerWith(API_URL, () => json(200, rootWith(extensions, versioned)));
  const calls: RecordedCall[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    if (!url.pathname.startsWith(RECORDS_PATH)) {
      return original!(input, init);
    }
    const call: RecordedCall = {
      method: init?.method ?? 'GET',
      pathname: url.pathname,
      params: url.searchParams,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    const custom = answer?.(call);
    if (custom) {
      return custom;
    }
    return json(200, { ...LIST, offset: Number(url.searchParams.get('offset') ?? 0) });
  });
  const { bootShell } = await import('../../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { calls };
};

export const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

export const waitForBodyRows = (count = 2) => waitFor(() => expect(bodyRows()).toHaveLength(count));

export const before = (first: Element, second: Element) =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
