import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormField } from '../../contract/types';
import { callApi } from '../../lib/api/api';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import ApiMultiPicker from '../ApiMultiPicker';
import ApiSinglePicker from '../ApiSinglePicker';
import type { FieldProps } from '../types';
import {
  answerApi,
  getMultiField,
  getSingleEditField,
  openMenu,
  removeLabels,
} from './pickerHarness';

vi.mock('../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/api')>()),
  callApi: vi.fn(),
}));

afterEach(cleanup);

type Selected = Array<{ ID: number; Title: string }>;

const NO_VALUES = {};
const CHOSEN = { items: [{ ID: 8, Title: 'Chosen record' }], total: 1, limit: 20, offset: 0 };

const withSelected = (field: FormField, selected: Selected): FormField => {
  const { picker } = field.data;
  if (typeof picker !== 'object' || picker === null) {
    throw new Error(`The field ${field.name} has no picker`);
  }
  return { ...field, data: { ...field.data, picker: { ...picker, selected } } };
};

const renderPicker = (
  Component: ComponentType<FieldProps>,
  field: FormField,
  selected: Selected,
  value: unknown,
) => {
  const onChange = vi.fn();
  const title = typeof field.title === 'string' ? field.title : '';
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const createTree = (nextSelected: Selected, nextValue: unknown) => (
    <QueryClientProvider client={queryClient}>
      <FormStateProvider defaultValues={NO_VALUES} onSubmit={() => Promise.resolve(undefined)}>
        <label htmlFor={field.id}>{title}</label>
        <Component
          {...withSelected(field, nextSelected)}
          value={nextValue}
          onChange={onChange}
          onBlur={vi.fn()}
          message={null}
          readOnly={false}
          describedBy={undefined}
        />
      </FormStateProvider>
    </QueryClientProvider>
  );
  const view = render(createTree(selected, value));
  const rerender = (nextSelected: Selected, nextValue: unknown) =>
    view.rerender(createTree(nextSelected, nextValue));
  return { title, onChange, rerender };
};

const chooseRecord = async (title: string) => {
  openMenu(title);
  await userEvent.click(await screen.findByRole('option', { name: 'Chosen record' }));
};

test('ApiSinglePicker shows the record of a new schema', async () => {
  answerApi(() => CHOSEN);
  const { rerender } = renderPicker(
    ApiSinglePicker,
    getSingleEditField(),
    [{ ID: 2, Title: 'First record' }],
    2,
  );
  expect(screen.getByText('First record')).toBeTruthy();
  rerender([{ ID: 5, Title: 'Other record' }], 5);
  await act(async () => {});
  expect(screen.getByText('Other record')).toBeTruthy();
  expect(screen.queryByText('First record')).toBeNull();
  expect(callApi).not.toHaveBeenCalled();
});

test('ApiMultiPicker shows the records of a new schema', async () => {
  answerApi(() => CHOSEN);
  const { rerender } = renderPicker(
    ApiMultiPicker,
    getMultiField(),
    [{ ID: 1, Title: 'Alpha tag' }],
    [1],
  );
  expect(removeLabels()).toEqual(['Remove Alpha tag']);
  rerender(
    [
      { ID: 1, Title: 'Alpha tag' },
      { ID: 3, Title: 'Gamma tag' },
    ],
    [3, 1],
  );
  await act(async () => {});
  expect(removeLabels()).toEqual(['Remove Gamma tag', 'Remove Alpha tag']);
  expect(callApi).not.toHaveBeenCalled();
});

test.each([
  {
    name: 'a record of the first schema',
    selected: [{ ID: 2, Title: 'First record' }],
    value: 2,
    isChosen: false,
    id: 2,
    oldTitle: 'First record',
  },
  {
    name: 'a record chosen since',
    selected: [],
    value: 0,
    isChosen: true,
    id: 8,
    oldTitle: 'Chosen record',
  },
])(
  'ApiSinglePicker takes the title of a new schema for $name',
  async ({ selected, value, isChosen, id, oldTitle }) => {
    answerApi(() => CHOSEN);
    const { title, rerender } = renderPicker(
      ApiSinglePicker,
      getSingleEditField(),
      selected,
      value,
    );
    if (isChosen) {
      await chooseRecord(title);
    }
    rerender([{ ID: id, Title: 'Renamed record' }], id);
    await act(async () => {});
    expect(screen.getByText('Renamed record')).toBeTruthy();
    expect(screen.queryByText(oldTitle)).toBeNull();
  },
);

test('ApiSinglePicker keeps a choice that a new schema does not name', async () => {
  answerApi(() => CHOSEN);
  const first = [{ ID: 2, Title: 'First record' }];
  const { title, onChange, rerender } = renderPicker(
    ApiSinglePicker,
    getSingleEditField(),
    first,
    2,
  );
  await chooseRecord(title);
  expect(onChange.mock.calls).toEqual([[8]]);
  rerender([{ ID: 2, Title: 'First record' }], 8);
  await act(async () => {});
  expect(screen.getByText('Chosen record')).toBeTruthy();
  expect(screen.queryByText('First record')).toBeNull();
});

test('ApiMultiPicker keeps a choice beside the records of a new schema', async () => {
  answerApi(() => CHOSEN);
  const { title, onChange, rerender } = renderPicker(
    ApiMultiPicker,
    getMultiField(),
    [{ ID: 1, Title: 'Alpha tag' }],
    [1],
  );
  await chooseRecord(title);
  expect(onChange.mock.calls).toEqual([[[1, 8]]]);
  rerender(
    [
      { ID: 1, Title: 'Alpha tag' },
      { ID: 3, Title: 'Gamma tag' },
    ],
    [1, 8, 3],
  );
  await act(async () => {});
  expect(removeLabels()).toEqual(['Remove Alpha tag', 'Remove Chosen record', 'Remove Gamma tag']);
});
