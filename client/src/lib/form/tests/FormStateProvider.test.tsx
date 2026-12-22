import { cleanup, render, screen } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormAdapterComponent } from '../context';
import { FormStateProvider } from '../FormStateProvider';
import { ReactHookFormAdapter } from '../ReactHookFormAdapter';
import { expectValue, TextInput } from './harness';

vi.mock('../ReactHookFormAdapter', async (importOriginal) => {
  const original = await importOriginal<typeof import('../ReactHookFormAdapter')>();
  return { ...original, ReactHookFormAdapter: vi.fn(original.ReactHookFormAdapter) };
});

afterEach(cleanup);

test('the provider renders the adapter component it is given, with the other props', () => {
  const stubText = 'stub adapter';
  const childText = 'child content';
  const defaultValues = { Title: 'Old' };
  const onSubmit = vi.fn(() => Promise.resolve());
  const StubAdapter = vi.fn<FormAdapterComponent>((props) => (
    <div>
      <p>{stubText}</p>
      {props.children}
    </div>
  ));
  render(
    <FormStateProvider adapter={StubAdapter} defaultValues={defaultValues} onSubmit={onSubmit}>
      <span>{childText}</span>
    </FormStateProvider>,
  );
  expect(screen.getByText(stubText)).toBeTruthy();
  expect(screen.getByText(childText)).toBeTruthy();
  expect(StubAdapter).toHaveBeenCalled();
  const props = StubAdapter.mock.calls[0]?.[0];
  expect(Object.keys(props ?? {}).sort()).toEqual(['children', 'defaultValues', 'onSubmit']);
  expect(props?.defaultValues).toBe(defaultValues);
  expect(props?.onSubmit).toBe(onSubmit);
});

test('without an adapter prop, the provider runs the React Hook Form adapter', () => {
  render(
    <FormStateProvider defaultValues={{ Title: 'Old' }} onSubmit={vi.fn(() => Promise.resolve())}>
      <TextInput name="Title" />
    </FormStateProvider>,
  );
  expect(vi.mocked(ReactHookFormAdapter)).toHaveBeenCalled();
  expectValue('Title', 'Old');
  expect(screen.getByText('Title clean')).toBeTruthy();
});

test('no production file imports the TanStack Form adapter', () => {
  const root = resolve(import.meta.dirname, '../../..');
  const own = ['lib', 'form', 'TanstackFormAdapter.tsx'].join(sep);
  const importers = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.tsx?$/.test(path))
    .filter((path) => !path.split(sep).some((part) => part === 'tests' || part === 'node_modules'))
    .filter((path) => path !== own)
    .filter((path) => /TanstackFormAdapter/.test(readFileSync(resolve(root, path), 'utf8')))
    .sort();
  expect(importers).toEqual([]);
});
