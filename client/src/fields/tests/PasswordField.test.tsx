/* eslint-disable max-lines -- every case of the password field, in one file */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../contract/tests/readFixture';
import type { ErrorEnvelope, FormSchemaAnswer } from '../../contract/types';
import {
  RECORD,
  RECORD_URL,
  RegistryProbe,
  SCHEMA_URL,
  answer,
  answerKey,
  renderEdit,
  seedFieldFiles,
  stubApi,
} from '../../containers/AdminShell/tests/recordHarness';
import ToastsContainer, { ToastsProvider } from '../../containers/ToastsContainer/ToastsContainer';
import { API_URL, ROOT } from '../../esm/tests/shellHarness';
import { configureApi } from '../../lib/api/api';
import { setSudoHandler } from '../../lib/api/sudo';
import PasswordField from '../PasswordField';
import { getFixtureField } from './fixtureField';

afterEach(() => {
  setSudoHandler(null);
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

const MEMBER = 'form-schema.security-member';
const MEMBER_SELF = 'form-schema.security-member-self';
const STRENGTH = readFixture<{ score: number; max: number; passes: boolean }>(
  'password-strength.security',
);
const SET_INVALID = readFixture<ErrorEnvelope>('error.security-set-password-invalid');
const CHANGE_CURRENT = readFixture<ErrorEnvelope>('error.security-change-password-current');
const SUDO_REQUIRED = readFixture<ErrorEnvelope>('error.sudo-required');

const SUDO_URL = `${API_URL}/framework/sudo-mode`;
const STRENGTH_URL = `${API_URL}/framework/members:password-strength`;
const SET_URL = `${API_URL}/framework/members/1:set-password`;
const CHANGE_URL = `${API_URL}/framework/members/1:change-password`;
const TOO_LOW = 'The password strength is too low. Please use a stronger password.';
const SUDO_TEXT = 'Confirm your password to make this change.';
const NEW = 'Typed-Secret-77!';
const CURRENT = 'Current-Secret-55!';

const GET_SUDO = answerKey('GET', SUDO_URL);
const POST_STRENGTH = answerKey('POST', STRENGTH_URL);
const POST_SET = answerKey('POST', SET_URL);
const POST_CHANGE = answerKey('POST', CHANGE_URL);

const renderField = (fixture: string, answers: Parameters<typeof stubApi>[0]) => {
  const api = stubApi(answers);
  const { field, state } = getFixtureField('Password', fixture);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <ToastsProvider>
        <PasswordField
          {...field}
          value={state.value}
          onChange={onChange}
          onBlur={onBlur}
          message={null}
          readOnly={false}
          describedBy={undefined}
          record="framework/members/1"
        />
        <ToastsContainer />
      </ToastsProvider>
    </QueryClientProvider>,
  );
  return { api, queryClient, onChange, onBlur };
};

const sudoActive = { [GET_SUDO]: answer({ active: true }) };
const succeed = () => answer(RECORD);

const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const input = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

const wait = (ms: number) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

const useDebounceTimers = () =>
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const reveal = async (name: 'Set password' | 'Change password', label: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
  return screen.findByLabelText<HTMLInputElement>(label);
};

const describedByIds = (label: string): string[] =>
  (input(label).getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);

const hasMessageFor = (message: string, label: string): boolean =>
  describedByIds(label).includes(screen.getByText(message).id);

test('revealing with sudo mode active shows the set-password inputs and focuses the first one', async () => {
  const { api } = renderField(MEMBER, sudoActive);
  expect(screen.queryByLabelText('New password')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Save password' })).toBeNull();
  const first = await reveal('Set password', 'New password');
  expect(api.callsTo('GET', SUDO_URL)).toHaveLength(1);
  expect(first.type).toBe('password');
  expect(first.autocomplete).toBe('new-password');
  const confirm = input('Confirm new password');
  expect(confirm.type).toBe('password');
  expect(confirm.autocomplete).toBe('new-password');
  expect(screen.queryByLabelText('Current password')).toBeNull();
  const box = screen.getByRole<HTMLInputElement>('checkbox', {
    name: 'Require a password change at next login',
  });
  expect(box.checked).toBe(false);
  expect(screen.getByRole('button', { name: 'Save password' })).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(first));
});

test('change-password mode shows the current password first, with its autocomplete', async () => {
  renderField(MEMBER_SELF, sudoActive);
  expect(screen.queryByRole('button', { name: 'Set password' })).toBeNull();
  const current = await reveal('Change password', 'Current password');
  expect(current.type).toBe('password');
  expect(current.autocomplete).toBe('current-password');
  for (const label of ['New password', 'Confirm new password']) {
    expect(input(label).type).toBe('password');
    expect(input(label).autocomplete).toBe('new-password');
  }
  expect(
    screen.queryByRole('checkbox', { name: 'Require a password change at next login' }),
  ).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(current));
});

test('with sudo mode inactive, revealing calls the sudo handler and shows the inputs on true', async () => {
  const handler = vi.fn(() => Promise.resolve(true));
  setSudoHandler(handler);
  const { api } = renderField(MEMBER, { [GET_SUDO]: answer({ active: false }) });
  const first = await reveal('Set password', 'New password');
  expect(handler).toHaveBeenCalledTimes(1);
  expect(api.callsTo('GET', SUDO_URL)).toHaveLength(1);
  await waitFor(() => expect(document.activeElement).toBe(first));
});

test.each([
  { case: 'a cancelled sudo dialog', handler: vi.fn(() => Promise.resolve(false)) },
  { case: 'no sudo handler', handler: null },
])('$case shows nothing and keeps focus on the button', async ({ handler }) => {
  setSudoHandler(handler);
  const { api } = renderField(MEMBER, { [GET_SUDO]: answer({ active: false }) });
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Set password' });
  act(() => button.focus());
  fireEvent.click(button);
  await wait(50);
  if (handler) {
    expect(handler).toHaveBeenCalledTimes(1);
  }
  expect(screen.queryByLabelText('New password')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Save password' })).toBeNull();
  expect(document.activeElement).toBe(button);
  expect(api.calls).toHaveLength(1);
  expect(api.calls[0].method).toBe('GET');
  expect(api.calls[0].path).toBe(new URL(SUDO_URL, 'http://x').pathname);
});

const strengthAnswers = (body: unknown = STRENGTH) => ({
  ...sudoActive,
  [POST_STRENGTH]: answer(body),
  [POST_SET]: succeed(),
  [POST_CHANGE]: succeed(),
});

test('the meter posts once after the pause with only the password, and shows the score', async () => {
  useDebounceTimers();
  const { api } = renderField(MEMBER, strengthAnswers());
  await reveal('Set password', 'New password');
  change('New password', 'T');
  change('New password', 'Ty');
  change('New password', NEW);
  await advance(150);
  expect(api.callsTo('POST', STRENGTH_URL)).toHaveLength(0);
  await advance(300);
  const meter = await screen.findByRole('meter', {}, { timeout: 2000 });
  expect(api.callsTo('POST', STRENGTH_URL)).toHaveLength(1);
  expect(api.callsTo('POST', STRENGTH_URL)[0].body).toEqual({ password: NEW });
  expect(meter.getAttribute('min')).toBe('0');
  expect(meter.getAttribute('max')).toBe('4');
  expect(meter.getAttribute('value')).toBe('3');
  expect(screen.getByText('Password strength: Strong')).toBeTruthy();
  expect(screen.queryByText(TOO_LOW)).toBeNull();
  await advance(700);
  expect(api.callsTo('POST', STRENGTH_URL)).toHaveLength(1);
});

test('a strength answer that does not pass says so', async () => {
  useDebounceTimers();
  renderField(MEMBER, strengthAnswers({ ...STRENGTH, score: 1, passes: false }));
  await reveal('Set password', 'New password');
  change('New password', NEW);
  await advance(450);
  const meter = await screen.findByRole('meter', {}, { timeout: 2000 });
  expect(meter.getAttribute('value')).toBe('1');
  expect(screen.getByText('Password strength: Weak')).toBeTruthy();
  expect(screen.getByText(TOO_LOW)).toBeTruthy();
});

test('an empty new password sends nothing and hides the meter', async () => {
  useDebounceTimers();
  const { api } = renderField(MEMBER, strengthAnswers());
  await reveal('Set password', 'New password');
  change('New password', NEW);
  await advance(450);
  await screen.findByRole('meter', {}, { timeout: 2000 });
  expect(api.callsTo('POST', STRENGTH_URL)).toHaveLength(1);
  change('New password', '');
  await advance(700);
  expect(screen.queryByRole('meter')).toBeNull();
  expect(screen.queryByText(/^Password strength:/)).toBeNull();
  expect(api.callsTo('POST', STRENGTH_URL)).toHaveLength(1);
});

test('a mismatch sends nothing and shows the alert', async () => {
  const { api } = renderField(MEMBER, strengthAnswers());
  await reveal('Set password', 'New password');
  change('New password', NEW);
  change('Confirm new password', `${NEW}x`);
  fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
  await wait(50);
  expect(screen.getByRole('alert').textContent).toContain("Passwords don't match");
  expect(api.callsTo('POST', SET_URL)).toHaveLength(0);
  expect(screen.getByLabelText('New password')).toBeTruthy();
});

test.each([
  { case: 'ticked', tick: true },
  { case: 'unticked', tick: false },
])(
  'set-password sends only the new password and requireChange ($case), then clears and closes',
  async ({ tick }) => {
    const { api } = renderField(MEMBER, strengthAnswers());
    await reveal('Set password', 'New password');
    change('New password', NEW);
    change('Confirm new password', NEW);
    if (tick) {
      fireEvent.click(
        screen.getByRole('checkbox', { name: 'Require a password change at next login' }),
      );
    }
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
    expect(await screen.findByText('Password saved')).toBeTruthy();
    const calls = api.callsTo('POST', SET_URL);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(SET_URL);
    expect(calls[0].body).toEqual({ new: NEW, requireChange: tick });
    expect(screen.queryByLabelText('New password')).toBeNull();
    expect(screen.queryByLabelText('Confirm new password')).toBeNull();
    const button = screen.getByRole('button', { name: 'Set password' });
    await waitFor(() => expect(document.activeElement).toBe(button));
  },
);

test('change-password sends only the current and new passwords', async () => {
  const { api } = renderField(MEMBER_SELF, strengthAnswers());
  await reveal('Change password', 'Current password');
  change('Current password', CURRENT);
  change('New password', NEW);
  change('Confirm new password', NEW);
  fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
  expect(await screen.findByText('Password saved')).toBeTruthy();
  expect(api.callsTo('POST', CHANGE_URL)).toHaveLength(1);
  expect(api.callsTo('POST', CHANGE_URL)[0].body).toEqual({ current: CURRENT, new: NEW });
  expect(api.callsTo('POST', SET_URL)).toHaveLength(0);
  expect(screen.queryByLabelText('Current password')).toBeNull();
  const button = screen.getByRole('button', { name: 'Change password' });
  await waitFor(() => expect(document.activeElement).toBe(button));
});

test('a 422 on new clears every input, keeps them open and shows the error on the new password', async () => {
  renderField(MEMBER, { ...strengthAnswers(), [POST_SET]: answer(SET_INVALID, 422) });
  await reveal('Set password', 'New password');
  change('New password', NEW);
  change('Confirm new password', NEW);
  fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
  await screen.findByText(TOO_LOW);
  expect(hasMessageFor(TOO_LOW, 'New password')).toBe(true);
  expect(input('New password').value).toBe('');
  expect(input('Confirm new password').value).toBe('');
  expect(screen.queryByText('Password saved')).toBeNull();
});

test('a 422 on current shows on the current password and clears every input', async () => {
  const message = 'The current password is missing or wrong.';
  renderField(MEMBER_SELF, { ...strengthAnswers(), [POST_CHANGE]: answer(CHANGE_CURRENT, 422) });
  await reveal('Change password', 'Current password');
  change('Current password', CURRENT);
  change('New password', NEW);
  change('Confirm new password', NEW);
  fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
  await screen.findByText(message);
  expect(hasMessageFor(message, 'Current password')).toBe(true);
  expect(describedByIds('New password')).not.toContain(screen.getByText(message).id);
  for (const label of ['Current password', 'New password', 'Confirm new password']) {
    expect(input(label).value).toBe('');
  }
});

test('any other error shows its message as an alert and clears every input', async () => {
  renderField(MEMBER, { ...strengthAnswers(), [POST_SET]: answer(SUDO_REQUIRED, 403) });
  await reveal('Set password', 'New password');
  setSudoHandler(null);
  change('New password', NEW);
  change('Confirm new password', NEW);
  fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
  await waitFor(() =>
    expect(screen.getAllByRole('alert').some((item) => item.textContent?.includes(SUDO_TEXT))).toBe(
      true,
    ),
  );
  expect(input('New password').value).toBe('');
  expect(input('Confirm new password').value).toBe('');
});

test('PasswordField keeps every typed password out of onChange, the request URLs and the query cache', async () => {
  useDebounceTimers();
  const { api, queryClient, onChange, onBlur } = renderField(MEMBER_SELF, strengthAnswers());
  await reveal('Change password', 'Current password');
  change('Current password', CURRENT);
  change('New password', NEW);
  change('Confirm new password', NEW);
  await advance(450);
  await screen.findByRole('meter', {}, { timeout: 2000 });
  fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
  await screen.findByText('Password saved');
  expect(onChange).not.toHaveBeenCalled();
  expect(onBlur).not.toHaveBeenCalled();
  const secrets = [NEW, CURRENT, encodeURIComponent(NEW), encodeURIComponent(CURRENT)];
  for (const call of api.calls) {
    for (const secret of secrets) {
      expect(call.url).not.toContain(secret);
    }
    if (JSON.stringify(call.body ?? null).match(/Typed-Secret|Current-Secret/)) {
      expect(call.method).toBe('POST');
    }
  }
  const cached = [
    ...queryClient
      .getQueryCache()
      .getAll()
      .map((query) => JSON.stringify([query.queryKey, query.state.data])),
    ...queryClient
      .getMutationCache()
      .getAll()
      .map((mutation) =>
        JSON.stringify([
          mutation.options.mutationKey,
          mutation.state.data,
          mutation.state.variables,
        ]),
      ),
  ].join('\n');
  expect(cached).not.toContain(NEW);
  expect(cached).not.toContain(CURRENT);
});

test('inside the member form, a typed password never makes the form dirty or enters the record save', async () => {
  const memberAnswer = readFixture<FormSchemaAnswer>(MEMBER);
  expect(getFixtureField('Password', MEMBER).field.componentFile).toMatch(
    /\/fields\/PasswordField\.js/,
  );
  await seedFieldFiles(memberAnswer);
  const collectionUrl = RECORD_URL.replace(/\/[^/]+$/, '');
  const setUrl = `${RECORD_URL}:set-password`;
  const api = stubApi({
    [answerKey('GET', SCHEMA_URL)]: answer(memberAnswer),
    [answerKey('GET', RECORD_URL)]: answer(RECORD),
    [answerKey('PATCH', RECORD_URL)]: answer(RECORD),
    [GET_SUDO]: answer({ active: true }),
    [answerKey('POST', setUrl)]: succeed(),
    [answerKey('POST', `${collectionUrl}:password-strength`)]: answer(STRENGTH),
  });
  renderEdit({ recordUrl: RECORD_URL, onSaved: vi.fn() }, <RegistryProbe />);
  fireEvent.click(await screen.findByRole('button', { name: 'Set password' }));
  await screen.findByLabelText('New password');
  change('New password', NEW);
  change('Confirm new password', NEW);
  expect(screen.getByText('registry clean')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
  await screen.findByText('Password saved');
  expect(api.callsTo('POST', setUrl)).toHaveLength(1);
  expect(api.callsTo('POST', setUrl)[0].body).toEqual({ new: NEW, requireChange: false });
  change('First Name', 'Pata');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1));
  expect(api.callsTo('PATCH', RECORD_URL)[0].body).toEqual({ FirstName: 'Pata' });
});

test('a 422 with two messages on new shows both on the new password', async () => {
  const messages = ['The first rule is broken', 'The second rule is broken'];
  const refused = {
    ...SET_INVALID,
    errors: messages.map((value, index) => ({
      type: 'error',
      code: 'validation_failed',
      field: 'new',
      value,
      id: index,
    })),
  };
  renderField(MEMBER, { ...strengthAnswers(), [POST_SET]: answer(refused, 422) });
  await reveal('Set password', 'New password');
  change('New password', NEW);
  change('Confirm new password', NEW);
  fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
  await waitFor(() => {
    const described = describedByIds('New password')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ');
    expect(described).toContain(messages[0]);
    expect(described).toContain(messages[1]);
  });
});
