/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- tests narrow the recorded picker and the untyped call options */
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ApiError, callApi } from '../../lib/api/api';
import ApiUploadPicker from '../ApiUploadPicker';
import { getFixtureField } from './fixtureField';
import { answerApi, readCalls, renderField } from './pickerHarness';

vi.mock('../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/api')>()),
  callApi: vi.fn(),
}));

const FILE = {
  ID: 2,
  Title: 'Fields image',
  meta: { thumbnail: '/assets/_resampled/fields-image-thumb.png' },
};
const UPLOADED = {
  ID: 9,
  Title: 'new-image',
  meta: { thumbnail: '/assets/_resampled/new-image-thumb.png' },
};
const THUMBNAIL = '/assets/_resampled/fields-image-thumb.png';
const NOTE = 'Choosing an existing file is not supported yet';

const answerFiles = () =>
  answerApi((method, url) =>
    method === 'POST' ? UPLOADED : url.pathname.endsWith('/2') ? FILE : null,
  );

const getImageField = () => getFixtureField('ImageID').field;

beforeEach(answerFiles);

afterEach(cleanup);

test('ApiUploadPicker in an edit form shows the file title, a labelled file input and Remove', async () => {
  const { field, state } = getFixtureField('ImageID');
  renderField(ApiUploadPicker, field, {
    value: state.value,
    readOnly: false,
    describedBy: 'extra-desc',
  });
  expect(await screen.findByText('Fields image')).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Remove' })).toBeTruthy();
  const input = screen.getByLabelText<HTMLInputElement>('Image');
  expect(input.type).toBe('file');
  expect(input.id).toBe('Form_ApiForm_fields-records_1_Image');
  expect(input.disabled).toBe(false);
  expect(input.getAttribute('aria-describedby')).toContain('extra-desc');
  expect(readCalls().filter((call) => call.method !== 'GET')).toEqual([]);
});

test('ApiUploadPicker reads the record of a linked file once and shows its thumbnail', async () => {
  renderField(ApiUploadPicker, getImageField(), { value: 2 });
  await waitFor(() => expect(document.querySelector('img')).not.toBeNull());
  expect(document.querySelector('img')?.getAttribute('src')).toBe(THUMBNAIL);
  const calls = readCalls();
  expect(calls.length).toBeGreaterThan(0);
  for (const call of calls) {
    expect(call.method).toBe('GET');
    expect(call.url.pathname).toBe('/admin/api/assets/files/2');
  }
});

test('ApiUploadPicker with no linked file reads nothing and shows no file', async () => {
  const recorded = getImageField();
  const { picker } = recorded.data;
  const field = {
    ...recorded,
    data: { ...recorded.data, picker: picker && { ...picker, selected: [] } },
  };
  renderField(ApiUploadPicker, field, { value: 0 });
  expect((await screen.findByLabelText<HTMLInputElement>('Image')).type).toBe('file');
  await act(async () => {});
  expect(callApi).not.toHaveBeenCalled();
  expect(screen.queryByText('Fields image')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  expect(document.querySelector('img')).toBeNull();
});

test('ApiUploadPicker posts the chosen file as FormData and sets the value to the answer ID', async () => {
  const { onChange } = renderField(ApiUploadPicker, getImageField(), { value: 2 });
  const chosen = new File(['png'], 'new-image.png', { type: 'image/png' });
  await userEvent.upload(await screen.findByLabelText('Image'), chosen);
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(9));
  expect(onChange).toHaveBeenCalledTimes(1);
  const posts = readCalls().filter((call) => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].url.pathname).toBe('/admin/api/assets/files');
  const body = (posts[0].options as { body: unknown }).body;
  expect(body).toBeInstanceOf(FormData);
  const part = (body as FormData).get('file');
  expect(part).toBeInstanceOf(File);
  expect((part as File).name).toBe('new-image.png');
});

test('ApiUploadPicker Remove sets the value to 0 and sends no request', async () => {
  const { onChange } = renderField(ApiUploadPicker, getImageField(), { value: 2 });
  await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(0);
  expect(readCalls().filter((call) => call.method !== 'GET')).toEqual([]);
});

test('ApiUploadPicker shows the message of a 422 upload and keeps the value', async () => {
  answerApi((method) => {
    if (method === 'POST') {
      throw new ApiError(422, [
        { type: 'error', code: 'validation_failed', value: 'Extension is not allowed', id: 0 },
      ]);
    }
    return FILE;
  });
  const { onChange } = renderField(ApiUploadPicker, getImageField(), { value: 2 });
  await userEvent.upload(
    await screen.findByLabelText('Image'),
    new File(['x'], 'bad.png', { type: 'image/png' }),
  );
  expect(await screen.findByText('Extension is not allowed')).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByText('Fields image')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy();
});

test.each([
  { name: 'read-only', readOnly: true, disabled: false },
  { name: 'disabled', readOnly: false, disabled: true },
])(
  'ApiUploadPicker in a $name form shows the title and thumbnail with no input or button',
  async ({ readOnly, disabled }) => {
    renderField(ApiUploadPicker, { ...getImageField(), disabled }, { value: 2, readOnly });
    expect(await screen.findByText('Fields image')).toBeTruthy();
    await waitFor(() => expect(document.querySelector('img')?.getAttribute('src')).toBe(THUMBNAIL));
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(readCalls().filter((call) => call.method !== 'GET')).toEqual([]);
  },
);

test('ApiUploadPicker in an edit form shows the note for choosing an existing file', async () => {
  renderField(ApiUploadPicker, getImageField(), { value: 2, readOnly: false });
  expect(await screen.findByText(NOTE)).toBeTruthy();
  expect(screen.queryByRole('button', { name: NOTE })).toBeNull();
});
