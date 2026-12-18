import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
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
  type Answers,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TITLE = getFixtureField('Title');
const DESCRIPTION = getFixtureField('Description');
const STOCK = getFixtureField('Stock');

const PATCH_RECORD = answerKey('PATCH', RECORD_URL);

const saveChangedTitle = async (overrides: Answers) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({ ...editAnswers(), ...overrides });
  const onSaved = vi.fn();
  renderEdit({ address: ADDRESS, id: RECORD.ID, onSaved });
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  fireEvent.change(titleBox, { target: { value: 'Typed title' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText('Saved');
  return { api, onSaved, titleBox };
};

test('after a save the form shows the PATCH response, is clean and does not refetch the schema', async () => {
  const { api, onSaved, titleBox } = await saveChangedTitle({ [PATCH_RECORD]: answer(PATCHED) });
  expect(titleBox.value).toBe(PATCHED.Title);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(true);
  expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(1);
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledWith(PATCHED);
  expect(api.callsTo('PATCH', RECORD_URL)[0].body).toEqual({ Title: 'Typed title' });
});

test('the reset takes each default key from the response, null as empty, and keeps a key the response lacks', async () => {
  const { Stock: omitted, ...rest } = PATCHED;
  expect(omitted).toBe(STOCK.state.value);
  const { titleBox } = await saveChangedTitle({
    [PATCH_RECORD]: answer({ ...rest, Description: null }),
  });
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: DESCRIPTION.title }).value).toBe(
    '',
  );
  expect(screen.getByRole<HTMLInputElement>('spinbutton', { name: STOCK.title }).value).toBe('5');
  expect(titleBox.value).toBe(PATCHED.Title);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(true);
});
