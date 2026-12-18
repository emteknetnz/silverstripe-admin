import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ErrorEnvelope, ErrorItem, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { useFormState } from '../../../../lib/form/hooks';
import { ErrorList } from '../ErrorList';
import { SchemaForm } from '../SchemaForm';
import { FormHost, Submit, fieldImporter } from './formHarness';

afterEach(cleanup);

const withIds = (errors: ErrorItem[]): ErrorItem[] =>
  errors.map((item, index) => ({ ...item, id: index + 1 }));

const FormErrors = () => <ErrorList errors={useFormState().errors} />;

test('a 422 field error shows in the holder of its field and a form-level error in the error list', async () => {
  const answer = readFixture<FormSchemaAnswer>('form-schema.fields-record-edit');
  const title = getFixtureField('Title');
  const description = getFixtureField('Description');
  const [fieldError] = withIds(readFixture<ErrorEnvelope>('error.validation').errors);
  const { field: ignoredField, ...rest } = { ...fieldError, id: 2, value: 'The record changed' };
  expect(ignoredField).toBe('Title');
  const formError: ErrorItem = rest;
  const onSubmit = vi.fn(() => Promise.resolve({ errors: [fieldError, formError] }));
  render(
    <FormHost answer={answer} onSubmit={onSubmit}>
      <SchemaForm schema={answer} importer={fieldImporter} />
      <FormErrors />
      <Submit />
    </FormHost>,
  );
  const input = await screen.findByRole('textbox', { name: title.title });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  const message = fieldError.value ?? '';
  expect(await screen.findByText(message)).toBeTruthy();
  expect(onSubmit).toHaveBeenCalledTimes(1);
  const messageId = screen.getByText(message).closest('[id]')?.id;
  expect(messageId).toBeTruthy();
  const owner = Array.from(document.querySelectorAll('[aria-describedby]')).find((el) =>
    (el.getAttribute('aria-describedby') ?? '').split(/\s+/).includes(messageId ?? ''),
  );
  expect(owner).toBeTruthy();
  expect(owner === input || owner?.contains(input)).toBe(true);
  const descriptionBox = screen.getByRole('textbox', { name: description.title });
  expect(owner?.contains(descriptionBox)).toBe(false);
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(descriptionBox.getAttribute('aria-invalid')).toBe('false');
  const alert = within(screen.getByRole('alert'));
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect(alert.getByText('The record changed')).toBeTruthy();
  expect(alert.queryByText(message)).toBeNull();
});

test('ErrorList renders nothing when there are no errors', () => {
  const { container } = render(<ErrorList errors={[]} />);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(container.innerHTML).toBe('');
});

test('ErrorList lists each recorded error as plain text in one alert', () => {
  const errors = [
    ...withIds(readFixture<ErrorEnvelope>('error.validation').errors),
    { id: 99, value: '<b>Bold</b> & more' },
  ];
  render(<ErrorList errors={errors} />);
  const alert = screen.getByRole('alert');
  expect(
    within(alert)
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual(errors.map((error) => error.value));
  expect(within(alert).getByText('<b>Bold</b> & more')).toBeTruthy();
  expect(alert.querySelector('b')).toBeNull();
});
