import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { ApiError, callApi } from '../../lib/api/api';
import ApiMultiPicker from '../ApiMultiPicker';
import {
  answerApi,
  getInput,
  getMultiField,
  openMenu,
  readCalls,
  removeLabels,
  renderField,
  tagCandidates,
} from './pickerHarness';

vi.mock('../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/api')>()),
  callApi: vi.fn(),
}));

afterEach(cleanup);

const TITLE = 'Parent';
const BOTH = [
  { ID: 1, Title: 'Alpha tag' },
  { ID: 2, Title: 'Beta tag' },
];
const EMPTY_LIST = { items: [], total: 0, limit: 20, offset: 0 };

const typeText = async (text: string) => {
  const input = getInput(TITLE);
  act(() => input.focus());
  await userEvent.type(input, text);
};

const waitForQuery = (q: string) =>
  waitFor(
    () => expect(readCalls().some((call) => call.url.searchParams.get('q') === q)).toBe(true),
    {
      timeout: 2000,
    },
  );

test('ApiMultiPicker shows the selected titles in value order and reads nothing when it renders', async () => {
  answerApi(() => tagCandidates());
  const field = getMultiField({ selected: BOTH });
  renderField(ApiMultiPicker, field, { value: [2, 1] });
  await act(async () => {});
  expect(callApi).not.toHaveBeenCalled();
  expect(removeLabels()).toEqual(['Remove Beta tag', 'Remove Alpha tag']);
  expect(getInput(TITLE).id).toBe(field.id);
});

test('ApiMultiPicker adds a chosen ID at the end and removes one by its button or Backspace', async () => {
  answerApi(() => tagCandidates());
  const first = renderField(ApiMultiPicker, getMultiField(), { value: [1] });
  openMenu(TITLE);
  await userEvent.click(await screen.findByRole('option', { name: 'Beta tag' }));
  expect(first.onChange.mock.calls).toEqual([[[1, 2]]]);
  const [call] = readCalls();
  expect(call.url.pathname).toBe('/admin/api/admin/fields-tags');
  expect(call.url.searchParams.get('context[record]')).toBe('admin/fields-records/1');
  expect(call.url.searchParams.get('context[relation]')).toBe('Tags');
  cleanup();
  const second = renderField(ApiMultiPicker, getMultiField(), { value: [1] });
  await userEvent.click(screen.getByRole('button', { name: 'Remove Alpha tag' }));
  expect(second.onChange.mock.calls).toEqual([[[]]]);
  cleanup();
  const third = renderField(ApiMultiPicker, getMultiField({ selected: BOTH }), { value: [1, 2] });
  const input = getInput(TITLE);
  act(() => input.focus());
  fireEvent.keyDown(input, { key: 'Backspace' });
  expect(third.onChange.mock.calls).toEqual([[[1]]]);
});

test('ApiMultiPicker posts the typed title to create a tag and adds the new ID', async () => {
  answerApi((method) => (method === 'POST' ? { ID: 7, Title: 'Fresh tag' } : EMPTY_LIST));
  const { onChange } = renderField(ApiMultiPicker, getMultiField({ create: true }), { value: [1] });
  await typeText('Fresh tag');
  await userEvent.click(await screen.findByRole('option', { name: 'Create "Fresh tag"' }));
  const posts = readCalls().filter((call) => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].url.pathname).toBe('/admin/api/admin/fields-tags');
  expect(posts[0].options).toHaveProperty('body', { Title: 'Fresh tag' });
  await waitFor(() => expect(onChange.mock.calls).toEqual([[[1, 7]]]));
});

test('ApiMultiPicker offers no create option without create and a failed create changes nothing', async () => {
  answerApi(() => EMPTY_LIST);
  const first = renderField(ApiMultiPicker, getMultiField(), { value: [1] });
  await typeText('Fresh tag');
  await waitForQuery('Fresh tag');
  expect(screen.queryByRole('option', { name: /^Create/ })).toBeNull();
  expect(readCalls().filter((call) => call.method === 'POST')).toHaveLength(0);
  expect(first.onChange).not.toHaveBeenCalled();
  cleanup();
  answerApi((method) => {
    if (method === 'POST') {
      throw new ApiError(422, []);
    }
    return EMPTY_LIST;
  });
  const second = renderField(ApiMultiPicker, getMultiField({ create: true }), { value: [1] });
  await typeText('Fresh tag');
  await userEvent.click(await screen.findByRole('option', { name: 'Create "Fresh tag"' }));
  await act(async () => {});
  expect(readCalls().filter((call) => call.method === 'POST')).toHaveLength(1);
  expect(second.onChange).not.toHaveBeenCalled();
  cleanup();
  const candidates = tagCandidates();
  answerApi((_method, url) =>
    url.searchParams.get('q') === 'Beta tag'
      ? { ...candidates, items: [candidates.items[1]], total: 1 }
      : EMPTY_LIST,
  );
  renderField(ApiMultiPicker, getMultiField({ create: true }), { value: [1] });
  await typeText('Beta tag');
  expect(await screen.findByRole('option', { name: 'Beta tag' })).toBeTruthy();
  expect(screen.queryByRole('option', { name: 'Create "Beta tag"' })).toBeNull();
});

test.each([
  { name: 'a read-only form', readOnly: true, disabled: false },
  { name: 'a disabled field', readOnly: false, disabled: true },
])(
  'ApiMultiPicker in $name shows the title, reads nothing and sends nothing',
  async ({ readOnly, disabled }) => {
    answerApi(() => tagCandidates());
    const { onChange } = renderField(
      ApiMultiPicker,
      { ...getMultiField(), disabled },
      {
        value: [1],
        readOnly,
      },
    );
    const input = getInput(TITLE);
    expect(input.disabled).toBe(true);
    act(() => input.focus());
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Backspace' });
    for (const button of screen.queryAllByRole('button', { name: /^Remove / })) {
      await userEvent.click(button);
    }
    await act(async () => {});
    expect(screen.getByText('Alpha tag')).toBeTruthy();
    expect(callApi).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  },
);
