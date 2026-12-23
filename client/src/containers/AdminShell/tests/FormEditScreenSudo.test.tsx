import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord, ErrorEnvelope } from '../../../contract/types';
import { API_URL, flush } from '../../../esm/tests/shellHarness';
import { setSudoHandler } from '../../../lib/api/sudo';
import { SudoPrompt } from '../../SudoPrompt/SudoPrompt';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import {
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
  setSudoHandler(null);
  cleanup();
  vi.unstubAllGlobals();
});

const SUDO = readFixture<ErrorEnvelope>('error.sudo-required');
const TITLE = getFixtureField('Title');
const SUDO_URL = `${API_URL}/framework/sudo-mode`;

// The screen renders without AdminShell, so the test supplies the handler the shell would register
const SudoHost = () => {
  const [resolver, setResolver] = useState<((confirmed: boolean) => void) | null>(null);
  useEffect(() => {
    setSudoHandler(
      () =>
        new Promise<boolean>((resolve) => {
          setResolver(() => resolve);
        }),
    );
  }, []);
  return resolver ? (
    <SudoPrompt
      onConfirmed={() => {
        resolver(true);
        setResolver(null);
      }}
    />
  ) : null;
};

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
  renderEdit({ recordUrl: RECORD_URL, onSaved }, <SudoHost />);
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  fireEvent.change(titleBox, { target: { value: 'Typed title' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  const password = await screen.findByLabelText<HTMLInputElement>('Password');
  const confirm = screen.getByRole('button', { name: 'Confirm' });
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

test('with no handler, a refused save shows the sudo_required message in the form', async () => {
  await seedFieldFiles(EDIT);
  const api = stubApi({
    ...editAnswers(),
    [answerKey('GET', SCHEMA_URL)]: answer({ ...EDIT, etag: '"t1"' }),
    [answerKey('GET', RECORD_URL)]: answer(withMeta({ etag: '"t1"' })),
    [answerKey('PATCH', RECORD_URL)]: answer(SUDO, 403),
    [answerKey('POST', SUDO_URL)]: () => new Response(null, { status: 204 }),
  });
  renderEdit({ recordUrl: RECORD_URL });
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  fireEvent.change(titleBox, { target: { value: 'Typed title' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText('Confirm your password to make this change.');
  expect(screen.queryByLabelText('Password')).toBeNull();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
  expect(api.callsTo('POST', SUDO_URL)).toHaveLength(0);
});

test('a record Delete answered sudo_required shows the prompt and, after the password, deletes', async () => {
  await seedFieldFiles(EDIT);
  let deleteCalls = 0;
  const api = stubApi({
    ...editAnswers(),
    [answerKey('DELETE', RECORD_URL)]: () =>
      deleteCalls++ === 0 ? answer(SUDO, 403)() : new Response(null, { status: 204 }),
    [answerKey('POST', SUDO_URL)]: () => new Response(null, { status: 204 }),
  });
  const onDeleted = vi.fn();
  renderEdit({ recordUrl: RECORD_URL, onDeleted }, <SudoHost />);
  await screen.findByRole('textbox', { name: TITLE.title });
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  const password = await screen.findByLabelText<HTMLInputElement>('Password');
  expect(api.callsTo('DELETE', RECORD_URL)).toHaveLength(1);
  expect(onDeleted).not.toHaveBeenCalled();
  fireEvent.change(password, { target: { value: 'secret-pass' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(api.callsTo('DELETE', RECORD_URL)).toHaveLength(2));
  const sudoCalls = api.callsTo('POST', SUDO_URL);
  expect(sudoCalls).toHaveLength(1);
  expect(sudoCalls[0].body).toEqual({ password: 'secret-pass' });
  await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  expect(screen.queryByLabelText('Password')).toBeNull();
  expect(screen.queryByText('Confirm your password to make this change.')).toBeNull();
});
