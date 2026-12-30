import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { API_URL, ROOT, flush } from '../../../esm/tests/shellHarness';
import PasswordField from '../../../fields/PasswordField';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import { configureApi } from '../../../lib/api/api';
import { SudoPrompt } from '../../SudoPrompt/SudoPrompt';
import { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import {
  BATCH_OK,
  ROWS_LIST,
  ROWS_URL,
  TYPES,
  patches as batchPatches,
  renderEditable,
  replaceText,
  saveButton as batchSaveButton,
  textCell,
} from '../grid/tests/batchEditHarness';
import {
  EDIT,
  RECORD_URL,
  answer,
  answerKey,
  defer,
  seedFieldFiles,
  stubApi,
} from './recordHarness';
import { inTurn, renderHeld } from './recordActionsHarness';
import {
  GET_RECORD,
  GET_SCHEMA,
  PATCH_RECORD,
  S1,
  alertWith,
  cannotSave,
  click,
  findAlertWith,
  findTitleBox,
  patched,
  release,
  reply,
  saveButton,
  stored,
  titleBox,
  tokenAnswers,
  type,
  waitNotBusy,
} from './formEditTypingHarness';

const MSG = 'The server could not be reached. Try again.';

const unreachable = () => Promise.reject(new TypeError('Failed to fetch'));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const expectOnlyAlert = async (text: string) => {
  await waitFor(() =>
    expect(screen.queryAllByRole('alert').map((alert) => alert.textContent)).toEqual([text]),
  );
};

test('Save with no connection shows the message, keeps the edit and works on the retry', async () => {
  const held = defer();
  await seedFieldFiles(EDIT);
  const api = stubApi({
    ...tokenAnswers(),
    [GET_SCHEMA]: inTurn(answer(S1), answer(stored('Typed title again', '"t2"'))),
    [PATCH_RECORD]: inTurn(
      () => held.pending.then(unreachable),
      answer(patched('Typed title again', '"t2"')),
    ),
  });
  const patches = () => api.callsTo('PATCH', RECORD_URL);
  renderHeld({ recordUrl: RECORD_URL });
  await findTitleBox();
  type(titleBox(), 'Typed title');
  click('Save');
  await waitFor(() => expect(patches()).toHaveLength(1));
  type(titleBox(), 'Typed title again');
  await release(held, reply({}));
  await findAlertWith(MSG);
  await waitNotBusy();
  expect(alertWith('Failed to fetch')).toBeNull();
  expect(titleBox().value).toBe('Typed title again');
  expect(saveButton().getAttribute('aria-disabled')).toBeNull();
  expect(screen.queryByText('Saved')).toBeNull();

  click('Save');
  await screen.findByText('Saved');
  await waitNotBusy();
  expect(alertWith(MSG)).toBeNull();
  expect(patches()).toHaveLength(2);
  expect(patches()[1].body).toEqual({ Title: 'Typed title again' });
  expect(patches()[1].headers.get('If-Match')).toBe('"t1"');
  expect(titleBox().value).toBe('Typed title again');
});

test.each([
  { name: 'the record', key: GET_RECORD },
  { name: 'the schema', key: GET_SCHEMA },
])('a page load that cannot read $name shows the message', async ({ key }) => {
  await seedFieldFiles(EDIT);
  stubApi({ ...tokenAnswers(), [key]: unreachable });
  renderHeld({ recordUrl: RECORD_URL });
  await screen.findByRole('alert');
  await flush();
  await expectOnlyAlert(MSG);
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
});

test('a save whose read of the schema cannot reach the server is saved and shows the message', async () => {
  await seedFieldFiles(EDIT);
  stubApi({
    ...tokenAnswers(),
    [GET_SCHEMA]: inTurn(answer(S1), unreachable),
    [PATCH_RECORD]: answer(patched('Typed title', '"t2"')),
  });
  renderHeld({ recordUrl: RECORD_URL });
  await findTitleBox();
  type(titleBox(), 'Typed title');
  click('Save');
  await screen.findByText('Saved');
  await findAlertWith(MSG);
  await waitNotBusy();
  expect(alertWith('Failed to fetch')).toBeNull();
  expect(titleBox().value).toBe('Typed title');
  expect(cannotSave()).toBe(true);
});

test('a relation grid save with no connection shows the message with no row label', async () => {
  const api = stubApi({
    [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST),
    [answerKey('GET', `${ROWS_URL}/types`)]: answer(TYPES),
    [answerKey('PATCH', ROWS_URL)]: inTurn(unreachable, answer(BATCH_OK)),
  });
  await renderEditable();
  await screen.findByRole('textbox', { name: 'Title Row 2' });
  await replaceText(textCell('Title', 'Row 2'), 'Edited 2');
  await userEvent.click(batchSaveButton());
  await expectOnlyAlert(MSG);
  expect(screen.queryByText(/Item 0/)).toBeNull();
  const cell = screen.getByRole<HTMLInputElement>('textbox', { name: 'Title Row 2' });
  expect(cell.value).toBe('Edited 2');
  expect(batchSaveButton().getAttribute('aria-disabled')).not.toBe('true');

  await userEvent.click(batchSaveButton());
  await waitFor(() => expect(batchPatches(api.calls)).toHaveLength(2));
  await flush();
  for (const call of batchPatches(api.calls)) {
    expect(call.body).toEqual({ items: [{ ID: 2, Title: 'Edited 2' }] });
  }
  expect(screen.queryByRole('alert')).toBeNull();
});

test('the password button shows the message when it cannot read sudo mode', async () => {
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
  stubApi({
    [answerKey('GET', `${API_URL}/framework/sudo-mode`)]: inTurn(
      unreachable,
      answer({ active: true }),
    ),
  });
  const { field, state } = getFixtureField('Password', 'form-schema.security-member');
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastsProvider>
        <PasswordField
          {...field}
          value={state.value}
          onChange={vi.fn()}
          onBlur={vi.fn()}
          message={null}
          readOnly={false}
          describedBy={undefined}
          record="framework/members/1"
        />
      </ToastsProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
  await expectOnlyAlert(MSG);
  expect(screen.queryByLabelText('New password')).toBeNull();
  expect(screen.getByRole('button', { name: 'Set password' })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Set password' }));
  await screen.findByLabelText('New password');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('the sudo prompt shows the message at its password field', async () => {
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
  const api = stubApi({
    [answerKey('POST', `${API_URL}/framework/sudo-mode`)]: inTurn(
      unreachable,
      () => new Response(null, { status: 204 }),
    ),
  });
  const onConfirmed = vi.fn();
  render(<SudoPrompt onConfirmed={onConfirmed} />);
  const input = screen.getByLabelText(/password/i);
  await userEvent.type(input, 'secret-pass');
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  const message = await screen.findByText(MSG);
  expect((input.getAttribute('aria-describedby') ?? '').split(' ')).toContain(message.id);
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(onConfirmed).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(onConfirmed).toHaveBeenCalledTimes(1));
  expect(api.calls).toHaveLength(2);
});
