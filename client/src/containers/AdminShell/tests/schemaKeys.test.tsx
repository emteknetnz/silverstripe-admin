import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import {
  EDIT,
  PATCHED,
  RECORD_URL,
  SCHEMA_URL,
  answer,
  answerKey,
  editAnswers,
  renderEdit,
  seedFieldFiles,
  stubApi,
  type Answers,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TITLE = getFixtureField('Title');
const DESCRIPTION = getFixtureField('Description');
const STOCK = getFixtureField('Stock');

const GET_SCHEMA = answerKey('GET', SCHEMA_URL);
const PATCH_RECORD = answerKey('PATCH', RECORD_URL);

/** The first read answers the fixture, and every later one what the server then holds */
const thenStored = (later: () => Response | Promise<Response>) => {
  let reads = 0;
  return () => (reads++ === 0 ? answer(EDIT)() : later());
};

const storedSchema = () => {
  const copy = structuredClone(EDIT);
  copy.state.fields.forEach((entry) => {
    if (entry.name === 'Title') {
      entry.value = PATCHED.Title;
    }
  });
  return answer(copy)();
};

const saveChangedTitle = async (overrides: Answers) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({ ...editAnswers(), ...overrides });
  const onSaved = vi.fn();
  renderEdit({ recordUrl: RECORD_URL, onSaved });
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  fireEvent.change(titleBox, { target: { value: 'Typed title' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText('Saved');
  return { api, onSaved, titleBox };
};

test('after a save the form shows the PATCH response and is clean', async () => {
  const { api, onSaved, titleBox } = await saveChangedTitle({
    [GET_SCHEMA]: thenStored(storedSchema),
    [PATCH_RECORD]: answer(PATCHED),
  });
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(titleBox.value).toBe(PATCHED.Title);
  expect(screen.getByRole('button', { name: 'Save' }).getAttribute('aria-disabled')).toBe('true');
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledWith(PATCHED, {});
  expect(api.callsTo('PATCH', RECORD_URL)[0].body).toEqual({ Title: 'Typed title' });
});

test('the reset takes each default key from the response, null as empty, and keeps a key the response lacks', async () => {
  const { Stock: omitted, ...rest } = PATCHED;
  expect(omitted).toBe(STOCK.state.value);
  // The schema read after the save never answers, so the values are those of the PATCH answer
  const { titleBox } = await saveChangedTitle({
    [GET_SCHEMA]: thenStored(() => new Promise<Response>(() => {})),
    [PATCH_RECORD]: answer({ ...rest, Description: null }),
  });
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: DESCRIPTION.title }).value).toBe(
    '',
  );
  expect(screen.getByRole<HTMLInputElement>('spinbutton', { name: STOCK.title }).value).toBe('5');
  expect(titleBox.value).toBe(PATCHED.Title);
  expect(screen.getByRole('button', { name: 'Save' }).getAttribute('aria-disabled')).toBe('true');
});
