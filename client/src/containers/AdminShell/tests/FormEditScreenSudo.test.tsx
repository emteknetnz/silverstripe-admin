import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord, ErrorEnvelope } from '../../../contract/types';
import { API_URL, flush } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import {
  ADDRESS,
  EDIT,
  PATCHED,
  RECORD,
  RECORD_URL,
  SCHEMA_URL,
  answer,
  answerKey,
  editAnswers,
  renderEdit,
  seedFieldFiles,
  stubApi,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SUDO = readFixture<ErrorEnvelope>('error.sudo-required');
const TITLE = getFixtureField('Title');
const SUDO_URL = `${API_URL}/framework/sudo-mode`;

const withMeta = (meta: Partial<ApiRecord['meta']>): ApiRecord => ({
  ...RECORD,
  meta: { ...RECORD.meta, ...meta },
});

test('a save refused with sudo_required shows the sudo prompt, and its confirm sends the save again', async () => {
  await seedFieldFiles(EDIT);
  let patchCalls = 0;
  const api = stubApi({
    ...editAnswers(),
    [answerKey('GET', SCHEMA_URL)]: answer({ ...EDIT, etag: '"t1"' }),
    [answerKey('GET', RECORD_URL)]: answer(withMeta({ etag: '"t1"' })),
    [answerKey('PATCH', RECORD_URL)]: () =>
      patchCalls++ === 0 ? answer(SUDO, 403)() : answer(PATCHED)(),
    [answerKey('POST', SUDO_URL)]: () => new Response(null, { status: 204 }),
  });
  const onSaved = vi.fn();
  renderEdit({ address: ADDRESS, id: RECORD.ID, onSaved });
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  fireEvent.change(titleBox, { target: { value: 'Typed title' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  const password = await screen.findByLabelText<HTMLInputElement>('Password');
  const confirm = screen.getByRole('button', { name: 'Confirm' });
  expect(
    password.compareDocumentPosition(titleBox) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  await flush();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
  expect(screen.queryByText('Saved')).toBeNull();
  expect(titleBox.value).toBe('Typed title');
  fireEvent.change(password, { target: { value: 'secret-pass' } });
  fireEvent.click(confirm);
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(2));
  const sudoCalls = api.callsTo('POST', SUDO_URL);
  expect(sudoCalls).toHaveLength(1);
  expect(sudoCalls[0].body).toEqual({ password: 'secret-pass' });
  const patches = api.callsTo('PATCH', RECORD_URL);
  expect(patches[0].body).toEqual({ Title: 'Typed title' });
  expect(patches[1].body).toEqual(patches[0].body);
  expect(patches.map((patch) => patch.headers.get('If-Match'))).toEqual(['"t1"', '"t1"']);
  await screen.findByText('Saved');
  expect(screen.queryByLabelText('Password')).toBeNull();
  expect(onSaved).toHaveBeenCalledTimes(1);
});
