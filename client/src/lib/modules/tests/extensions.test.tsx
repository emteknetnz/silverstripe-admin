import { renderHook, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import { applyExtensions, useExtensions } from '../extensions';
import { loadModule } from '../moduleLoader';

type Loaded = { default: unknown };

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

test('useExtensions gives an empty list at once for an empty list', () => {
  const importer = vi.fn<(url: string) => Promise<Loaded>>(() => Promise.resolve({ default: {} }));
  const { result } = renderHook(() => useExtensions([], importer));
  expect(result.current).toEqual([]);
  expect(importer).not.toHaveBeenCalled();
});

test('useExtensions is null while any file loads, then the default exports in URL order', async () => {
  const urlA = '/_resources/app/client/dist/order-a.js';
  const urlB = '/_resources/app/client/dist/order-b.js';
  const extA = { name: 'a' };
  const extB = { name: 'b' };
  const resolvers = new Map<string, (value: Loaded) => void>();
  const importer = (url: string) =>
    new Promise<Loaded>((resolve) => {
      resolvers.set(url, resolve);
    });
  const { result } = renderHook(() => useExtensions([urlA, urlB], importer));
  expect(result.current).toBeNull();
  await waitFor(() => expect(resolvers.size).toBe(2));
  resolvers.get(urlB)?.({ default: extB });
  await flush();
  expect(result.current).toBeNull();
  resolvers.get(urlA)?.({ default: extA });
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current).toHaveLength(2);
  expect(result.current?.[0]).toBe(extA);
  expect(result.current?.[1]).toBe(extB);
});

test('useExtensions leaves out a failed file, logs its URL and keeps the others', async () => {
  const good = '/_resources/app/client/dist/good-ext.js';
  const broken = '/_resources/app/client/dist/broken-ext.js';
  const other = '/_resources/app/client/dist/other-ext.js';
  const extGood = { name: 'good' };
  const extOther = { name: 'other' };
  expectConsole('error', 'broken-ext.js');
  const importer = (url: string): Promise<Loaded> => {
    if (url === broken) {
      return Promise.reject(new Error('no such file'));
    }
    return Promise.resolve({ default: url === good ? extGood : extOther });
  };
  const { result } = renderHook(() => useExtensions([good, broken, other], importer));
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current).toEqual([extGood, extOther]);
});

test('useExtensions shares the import of a URL with loadModule', async () => {
  const url = '/_resources/app/client/dist/shared-ext.js';
  const ext = { name: 'shared' };
  const importer = vi.fn<(url: string) => Promise<Loaded>>(() => Promise.resolve({ default: ext }));
  await loadModule(url, importer);
  const { result } = renderHook(() => useExtensions([url], importer));
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current).toEqual([ext]);
  expect(importer).toHaveBeenCalledTimes(1);
});

test('applyExtensions chains the calls and passes the same args to each', () => {
  const record = { ID: 1 };
  const a = { updateTitle: vi.fn((title: string) => `${title}-a`) };
  const b = { updateTitle: vi.fn((title: string) => `${title}-b`) };
  expect(applyExtensions([a, b], 'updateTitle', 'Title', [record])).toBe('Title-a-b');
  expect(a.updateTitle).toHaveBeenCalledWith('Title', record);
  expect(b.updateTitle).toHaveBeenCalledWith('Title-a', record);
  expect(a.updateTitle.mock.invocationCallOrder[0]).toBeLessThan(
    b.updateTitle.mock.invocationCallOrder[0],
  );
});

test('applyExtensions skips an extension without the method and returns the value unchanged when none has it', () => {
  const value = [{ name: 'save' }];
  const noMethod = { updatePageActions: vi.fn() };
  const adds = {
    updateFormActions: (list: Array<{ name: string }>) => [...list, { name: 'extra' }],
  };
  expect(applyExtensions([noMethod, adds], 'updateFormActions', value, [])).toEqual([
    { name: 'save' },
    { name: 'extra' },
  ]);
  expect(noMethod.updatePageActions).not.toHaveBeenCalled();
  expect(applyExtensions([noMethod], 'updateFormActions', value, [])).toBe(value);
  expect(applyExtensions([], 'updateFormActions', value, [])).toBe(value);
});

test('applyExtensions skips and logs an extension that throws, keeping the previous value', () => {
  expectConsole('error', 'extension boom');
  const a = { updateTitle: (title: string) => `${title}-a` };
  const broken = {
    updateTitle: () => {
      throw new Error('extension boom');
    },
  };
  const b = { updateTitle: (title: string) => `${title}-b` };
  expect(applyExtensions([a, broken, b], 'updateTitle', 'Title', [])).toBe('Title-a-b');
});

test('applyExtensions skips a result that fails the validator, logs the method and keeps the previous value', () => {
  expectConsole('error', 'updateTitle');
  expectConsole('error', 'updateTitle');
  const isString = (value: unknown): value is string => typeof value === 'string';
  const a = { updateTitle: vi.fn((title: string) => `${title}-a`) };
  const bad = { updateTitle: vi.fn((title: string) => (title === '' ? 0 : 42)) };
  const b = { updateTitle: vi.fn((title: string) => `${title}-b`) };
  expect(applyExtensions([a, bad, b], 'updateTitle', 'Title', [], isString)).toBe('Title-a-b');
  expect(b.updateTitle.mock.calls[0][0]).toBe('Title-a');
  expect(bad.updateTitle.mock.calls[0][0]).toBe('Title-a');
  expect(applyExtensions([bad], 'updateTitle', 'Title', [], isString)).toBe('Title');
});

test('applyExtensions passes the items of the args array as separate arguments', () => {
  const record = { ID: 1 };
  const ext = { updateTitle: vi.fn((title: string) => `${title}!`) };
  expect(applyExtensions([ext], 'updateTitle', 'Title', [record, 'second'])).toBe('Title!');
  applyExtensions([ext], 'updateTitle', 'Again', []);
  expect(ext.updateTitle).toHaveBeenNthCalledWith(1, 'Title', record, 'second');
  expect(ext.updateTitle).toHaveBeenNthCalledWith(2, 'Again');
});
