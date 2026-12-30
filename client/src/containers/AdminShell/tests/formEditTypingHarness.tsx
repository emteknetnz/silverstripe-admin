import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord, ErrorEnvelope, FormSchemaAnswer } from '../../../contract/types';
import { json } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import type { RecordActionsProps } from '../../../esm/library';
import { omitField } from '../form/recordValues';
import { withEtag, withTitle } from './recordActionsHarness';
import {
  CLASS_NAME,
  EDIT,
  PATCHED,
  RECORD,
  RECORD_URL,
  SCHEMA_URL,
  answer,
  answerKey,
  findField,
  withExtraField,
  type Answers,
} from './recordHarness';

export const TITLE = getFixtureField('Title');
export const DESCRIPTION = getFixtureField('Description');
export const STOCK = getFixtureField('Stock');
export const CONFLICT = readFixture<ErrorEnvelope>('error.edit-conflict');
export const CONFLICT_TEXT = 'This record changed since you opened it.';
export const FAILED_TEXT = 'The server failed.';
export const GET_RECORD = answerKey('GET', RECORD_URL);
export const GET_SCHEMA = answerKey('GET', SCHEMA_URL);
export const PATCH_RECORD = answerKey('PATCH', RECORD_URL);

export const S1: FormSchemaAnswer = { ...EDIT, etag: '"t1"' };

export const stored = (title: string, etag: string): FormSchemaAnswer => ({
  ...withTitle(EDIT, title),
  etag,
});

export const patched = (title: string, etag: string): ApiRecord =>
  withEtag({ ...PATCHED, Title: title }, etag);

export const failed = answer(
  {
    status: 'error',
    errors: [{ type: 'error', code: 'server_error', value: FAILED_TEXT }],
  },
  500,
);

export const tokenAnswers = (): Answers => ({
  [GET_SCHEMA]: answer(S1),
  [GET_RECORD]: answer(withEtag(RECORD, '"t1"')),
});

/** A copy of an answer with a ClassName field that holds this value */
export const withClassName = (source: FormSchemaAnswer, value = CLASS_NAME): FormSchemaAnswer =>
  withExtraField(source, { name: 'ClassName', title: 'Class name', value });

/** The answer after the first save: a read-only Description, no Stock field and one more field */
export const changedSchema = (title: string, etag: string): FormSchemaAnswer => {
  const copy = omitField(
    withExtraField(stored(title, etag), {
      name: 'Extra',
      title: 'Extra field',
      value: 'Extra value',
    }),
    'Stock',
  );
  const description = findField(copy.schema.fields, 'Description');
  const state = copy.state.fields.find((entry) => entry.name === 'Description');
  if (!description || !state) {
    throw new Error('The fixture has no Description field');
  }
  description.readOnly = true;
  state.value = 'Stored text';
  return copy;
};

export const reply = (body: unknown, status = 200) => json(status, body);

export const release = async (
  held: { release: (response: Response) => void },
  response: Response,
) => {
  await act(async () => {
    held.release(response);
    await Promise.resolve();
  });
};

export const titleBox = () => screen.getByRole<HTMLInputElement>('textbox', { name: TITLE.title });
export const descriptionBox = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: DESCRIPTION.title });
export const findTitleBox = () =>
  screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
export const findDescriptionBox = () =>
  screen.findByRole<HTMLTextAreaElement>('textbox', { name: DESCRIPTION.title });
export const type = (box: HTMLElement, value: string) =>
  fireEvent.change(box, { target: { value } });
export const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
export const cannotSave = () => saveButton().getAttribute('aria-disabled') === 'true';
export const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
export const waitNotBusy = () =>
  waitFor(() => expect(saveButton().getAttribute('aria-busy')).toBeNull());

export const alertWith = (text: string) =>
  screen.queryAllByRole('alert').find((alert) => alert.textContent?.includes(text)) ?? null;

export const findAlertWith = async (text: string) => {
  await waitFor(() => expect(alertWith(text)).not.toBeNull());
};

const REFRESH = 'Refresh';

export const RefreshRunAction = ({ tools }: RecordActionsProps) => (
  <button type="button" onClick={() => void tools.run('refresh', tools.refreshRecord)}>
    {REFRESH}
  </button>
);
