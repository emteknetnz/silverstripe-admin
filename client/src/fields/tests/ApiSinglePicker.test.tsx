import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { ApiError, callApi } from '../../lib/api/api';
import ApiSinglePicker from '../ApiSinglePicker';
import {
  answerApi,
  getInput,
  getSingleEditField,
  getSingleNewField,
  openMenu,
  optionTexts,
  readCalls,
  renderField,
  singleCandidates,
} from './pickerHarness';

vi.mock('../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/api')>()),
  callApi: vi.fn(),
}));

afterEach(cleanup);

const NEW_CLASS = 'SilverStripe\\Admin\\Tests\\Contract\\ShellFixturesTest\\FieldsRow';

test('ApiSinglePicker reads nothing when it renders and shows the selected title', async () => {
  answerApi(() => singleCandidates());
  const field = getSingleEditField();
  renderField(ApiSinglePicker, field, { value: 2, describedBy: 'extra-desc' });
  await act(async () => {});
  expect(callApi).not.toHaveBeenCalled();
  expect(screen.getByText('First record')).toBeTruthy();
  const input = getInput('Parent');
  expect(input.id).toBe('Form_ApiForm_fields-rows_1_ParentID');
  expect(input.getAttribute('aria-describedby')).toContain('extra-desc');
  expect(input.disabled).toBe(false);
  cleanup();
  renderField(ApiSinglePicker, getSingleNewField(), { value: 0 });
  await act(async () => {});
  expect(screen.queryByText('First record')).toBeNull();
  expect(screen.queryByText('Second record')).toBeNull();
  expect(callApi).not.toHaveBeenCalled();
});

test.each([
  { name: 'an edit form', field: getSingleEditField, value: 2, isNew: false },
  { name: 'a new record form', field: getSingleNewField, value: 0, isNew: true },
])(
  'ApiSinglePicker in $name reads the candidates from the picker address with its context',
  async ({ field, value, isNew }) => {
    answerApi(() => singleCandidates());
    renderField(ApiSinglePicker, field(), { value });
    openMenu('Parent');
    expect(await screen.findAllByRole('option')).toHaveLength(2);
    expect(optionTexts()).toEqual(['First record', 'Second record']);
    const [call] = readCalls();
    expect(call.method).toBe('GET');
    expect(call.url.pathname).toBe('/admin/api/admin/fields-records');
    expect(call.url.searchParams.get('q')).toBe('');
    expect(call.url.searchParams.get('limit')).toMatch(/^[1-9]\d*$/);
    expect(call.url.searchParams.get('context[record]')).toBe(
      isNew ? 'admin/fields-rows/new' : 'admin/fields-rows/131',
    );
    expect(call.url.searchParams.get('context[relation]')).toBe('Parent');
    expect(call.url.searchParams.get('context[class]')).toBe(isNew ? NEW_CLASS : null);
    expect(call.url.searchParams.get('context[parent]')).toBe(isNew ? '0' : null);
  },
);

test('ApiSinglePicker searches once with q after a pause and shows the answer unfiltered', async () => {
  const candidates = singleCandidates();
  answerApi((_method, url) =>
    url.searchParams.get('q') === 'Sec'
      ? { ...candidates, items: [candidates.items[1]], total: 1 }
      : candidates,
  );
  renderField(ApiSinglePicker, getSingleNewField(), { value: 0 });
  const input = getInput('Parent');
  act(() => input.focus());
  await userEvent.type(input, 'Sec');
  await waitFor(
    () => expect(readCalls().some((call) => call.url.searchParams.get('q') === 'Sec')).toBe(true),
    {
      timeout: 2000,
    },
  );
  const queries = new Set(readCalls().map((call) => call.url.searchParams.get('q')));
  expect([...queries].filter((q) => q !== '' && q !== 'Sec')).toEqual([]);
  await waitFor(() => expect(optionTexts()).toEqual(['Second record']));
  cleanup();
  answerApi((_method, url) =>
    url.searchParams.get('q') === 'Sec'
      ? { items: [{ ID: 7, Title: 'Unrelated title' }], total: 1, limit: 20, offset: 0 }
      : candidates,
  );
  renderField(ApiSinglePicker, getSingleNewField(), { value: 0 });
  const secondInput = getInput('Parent');
  act(() => secondInput.focus());
  await userEvent.type(secondInput, 'Sec');
  await waitFor(() => expect(optionTexts()).toEqual(['Unrelated title']), { timeout: 2000 });
});

test('ApiSinglePicker sends the ID of the chosen candidate and clears with 0', async () => {
  answerApi(() => singleCandidates());
  const first = renderField(ApiSinglePicker, getSingleNewField(), { value: 0 });
  openMenu('Parent');
  await userEvent.click(await screen.findByRole('option', { name: 'Second record' }));
  expect(first.onChange.mock.calls).toEqual([[2]]);
  cleanup();
  const second = renderField(ApiSinglePicker, getSingleNewField(), { value: 0 });
  const input = openMenu('Parent');
  await screen.findAllByRole('option');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(second.onChange.mock.calls).toEqual([[1]]);
  cleanup();
  const third = renderField(ApiSinglePicker, getSingleEditField(), { value: 2 });
  const thirdInput = getInput('Parent');
  act(() => thirdInput.focus());
  fireEvent.keyDown(thirdInput, { key: 'Backspace' });
  expect(third.onChange.mock.calls).toEqual([[0]]);
});

test('ApiSinglePicker shows the load-failed text for a failed read and changes nothing', async () => {
  answerApi(() => {
    throw new ApiError(500, []);
  });
  const { onChange } = renderField(ApiSinglePicker, getSingleNewField(), { value: 0 });
  openMenu('Parent');
  expect(await screen.findByText('The options could not be loaded')).toBeTruthy();
  expect(screen.queryAllByRole('option')).toHaveLength(0);
  expect(onChange).not.toHaveBeenCalled();
});

test.each([
  { name: 'a read-only form', readOnly: true, disabled: false },
  { name: 'a disabled field', readOnly: false, disabled: true },
])(
  'ApiSinglePicker in $name shows the title, reads nothing and sends nothing',
  async ({ readOnly, disabled }) => {
    answerApi(() => singleCandidates());
    const { onChange } = renderField(
      ApiSinglePicker,
      { ...getSingleEditField(), disabled },
      {
        value: 2,
        readOnly,
      },
    );
    const input = getInput('Parent');
    expect(input.disabled).toBe(true);
    act(() => input.focus());
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Backspace' });
    await act(async () => {});
    expect(screen.getByText('First record')).toBeTruthy();
    expect(callApi).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  },
);
