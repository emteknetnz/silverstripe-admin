import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import type { ApiRecord } from '../../../contract/types';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import { flush } from '../../../esm/tests/shellHarness';
import { ApiError } from '../../../lib/api/api';
import {
  PATCHED,
  RECORD,
  RECORD_URL,
  answer,
  answerKey,
  defer,
  editAnswers,
  renderEdit,
  seedExtension,
  seedFieldFiles,
  stubApi,
  EDIT,
  type Answers,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TITLE = getFixtureField('Title');
const GET_RECORD = answerKey('GET', RECORD_URL);
const PATCH_RECORD = answerKey('PATCH', RECORD_URL);

type Action = { name: string; label: string; onClick: () => unknown };

const withMeta = (meta: Partial<ApiRecord['meta']>): ApiRecord => ({
  ...RECORD,
  meta: { ...RECORD.meta, ...meta },
});

const open = async (overrides: Answers = {}) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({ ...editAnswers(), ...overrides });
  renderEdit({ recordUrl: RECORD_URL, onSaved: vi.fn() });
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  return { api, titleBox };
};

const openWithProbe = async (url: string, onClick: () => unknown) => {
  await seedExtension(url, {
    updateFormActions: (actions: Action[]): Action[] => [
      ...actions,
      { name: 'probe', label: 'Probe', onClick },
    ],
  });
  await open({ [GET_RECORD]: answer(withMeta({ extensions: [url] })) });
  return screen.findByRole('button', { name: 'Probe' });
};

const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });

const releasePatch = async (release: (response: Response) => void) => {
  await act(async () => {
    release(new Response(JSON.stringify(PATCHED), { status: 200 }));
    await Promise.resolve();
  });
};

test('an action whose onClick returns a pending promise is busy, runs once for two clicks, then is not busy', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const run = vi.fn(() => pending);
  const probe = await openWithProbe('/pending-ext.js', run);
  expect(probe.getAttribute('aria-busy')).toBeNull();
  expect(probe.getAttribute('aria-disabled')).toBeNull();
  fireEvent.click(probe);
  await waitFor(() => expect(probe.getAttribute('aria-busy')).toBe('true'));
  expect(probe.getAttribute('aria-disabled')).toBe('true');
  expect(probe.hasAttribute('disabled')).toBe(false);
  fireEvent.click(probe);
  expect(run).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish();
    await pending;
  });
  await waitFor(() => expect(probe.getAttribute('aria-busy')).toBeNull());
  expect(probe.getAttribute('aria-disabled')).toBeNull();
  fireEvent.click(probe);
  expect(run).toHaveBeenCalledTimes(2);
});

test('a rejected ApiError from an action shows its errors and the action is no longer busy', async () => {
  const probe = await openWithProbe('/reject-ext.js', () =>
    Promise.reject(new ApiError(422, [{ id: 1, type: 'error', value: 'The probe failed' }])),
  );
  fireEvent.click(probe);
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByText('The probe failed')).toBeTruthy();
  await waitFor(() => expect(probe.getAttribute('aria-busy')).toBeNull());
});

test('a rejection that is not an ApiError is logged and the action is no longer busy', async () => {
  const probe = await openWithProbe('/throw-ext.js', () =>
    Promise.reject(new Error('Plain failure')),
  );
  expectConsole('error', 'A record action failed');
  fireEvent.click(probe);
  await waitFor(() => expect(probe.getAttribute('aria-busy')).toBeNull());
  expect(screen.queryByRole('alert')).toBeNull();
});

test('Save is busy while its save is in flight', async () => {
  const { pending, release } = defer();
  const { titleBox } = await open({ [PATCH_RECORD]: () => pending });
  fireEvent.change(titleBox, { target: { value: 'Typed title' } });
  fireEvent.click(saveButton());
  await waitFor(() => expect(saveButton().getAttribute('aria-busy')).toBe('true'));
  await releasePatch(release);
  await screen.findByText('Saved');
  await waitFor(() => expect(saveButton().getAttribute('aria-busy')).toBeNull());
});

test('an extension that wraps Save gets a promise that resolves after the save', async () => {
  let returned: unknown;
  await seedExtension('/wrap-save-ext.js', {
    updateFormActions: (actions: Action[]): Action[] =>
      actions.map((action) =>
        action.name === 'save'
          ? {
              ...action,
              onClick: () => {
                returned = action.onClick();
                return returned;
              },
            }
          : action,
      ),
  });
  const { pending, release } = defer();
  const { api, titleBox } = await open({
    [GET_RECORD]: answer(withMeta({ extensions: ['/wrap-save-ext.js'] })),
    [PATCH_RECORD]: () => pending,
  });
  fireEvent.change(titleBox, { target: { value: 'Typed title' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
  await releasePatch(release);
  expect(returned).toBeInstanceOf(Promise);
  await expect(returned).resolves.toBeUndefined();
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(1);
});

test('an action that returns no promise is never busy and runs on each click', async () => {
  const run = vi.fn(() => undefined);
  const probe = await openWithProbe('/sync-ext.js', run);
  fireEvent.click(probe);
  fireEvent.click(probe);
  expect(run).toHaveBeenCalledTimes(2);
  await flush();
  expect(probe.getAttribute('aria-busy')).toBeNull();
  expect(probe.getAttribute('aria-disabled')).toBeNull();
});
