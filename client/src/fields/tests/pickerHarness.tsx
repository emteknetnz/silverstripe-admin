import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { vi } from 'vitest';
import type { FormField, PagedList } from '../../contract/types';
import { readFixture } from '../../contract/tests/readFixture';
import { callApi } from '../../lib/api/api';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import type { FieldProps } from '../types';
import { getFixtureField } from './fixtureField';

export type PickerRender = {
  value?: unknown;
  readOnly?: boolean;
  describedBy?: string;
};

type Picker = Record<string, unknown>;

export const renderField = (
  Component: ComponentType<FieldProps>,
  field: FormField,
  { value, readOnly = false, describedBy }: PickerRender = {},
) => {
  const onChange = vi.fn();
  const onBlur = vi.fn();
  const title = typeof field.title === 'string' ? field.title : '';
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <FormStateProvider defaultValues={{}} onSubmit={() => Promise.resolve(undefined)}>
        <label htmlFor={field.id}>{title}</label>
        <Component
          {...field}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          message={null}
          readOnly={readOnly}
          describedBy={describedBy}
        />
      </FormStateProvider>
    </QueryClientProvider>,
  );
  return { title, onChange, onBlur };
};

export const getInput = (title: string): HTMLInputElement =>
  screen.getByRole<HTMLInputElement>('combobox', { name: title });

export const openMenu = (title: string) => {
  const input = getInput(title);
  act(() => input.focus());
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  return input;
};

export const optionTexts = (): string[] =>
  screen.queryAllByRole('option').map((option) => option.textContent ?? '');

export const removeLabels = (): string[] =>
  screen
    .queryAllByRole('button', { name: /^Remove / })
    .map((button) => button.getAttribute('aria-label') ?? '');

export const getSingleEditField = (): FormField =>
  getFixtureField('ParentID', 'form-schema.fields-row-edit').field;

export const getSingleNewField = (): FormField =>
  getFixtureField('ParentID', 'form-schema.fields-row-new').field;

export const singleCandidates = (): PagedList =>
  readFixture<PagedList>('paged-list.fields-records');

export const tagCandidates = (): PagedList =>
  readFixture<PagedList>('paged-list.fields-record-tags');

/** No recorded schema holds a multi picker, so this builds one from the recorded single picker. */
export const getMultiField = ({
  create = false,
  selected = [{ ID: 1, Title: 'Alpha tag' }],
}: { create?: boolean; selected?: Array<{ ID: number; Title: string }> } = {}): FormField => {
  const field = getSingleEditField();
  const data: Picker = Object.fromEntries(
    Object.entries(field.data).filter(([key]) => key !== 'options'),
  );
  const picker: FormField['data']['picker'] = {
    kind: 'list',
    multiple: true,
    list: '/admin/api/admin/fields-tags',
    context: { record: 'admin/fields-records/1', relation: 'Tags' },
    selected,
    ...(create ? { create: true } : {}),
  };
  return { ...field, component: 'ApiMultiPicker', data: { ...data, picker } };
};

export type ApiAnswer = (method: string, url: URL, options: unknown) => unknown;

/** Answers each callApi call with the handler's result, or rejects with what it throws. */
export const answerApi = (handler: ApiAnswer) => {
  vi.mocked(callApi).mockReset();
  vi.mocked(callApi).mockImplementation((method, url, options) =>
    Promise.resolve().then(() => handler(method, new URL(url, 'http://x'), options)),
  );
};

export const readCalls = (): Array<{ method: string; url: URL; options: unknown }> =>
  vi.mocked(callApi).mock.calls.map(([method, url, options]) => ({
    method,
    url: new URL(url, 'http://x'),
    options,
  }));
