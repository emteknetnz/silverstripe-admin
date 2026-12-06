/* global jest, test, expect */

import React from 'react';
import { render, fireEvent, screen, within } from '@testing-library/react';
import TextField from 'components/TextField/TextField';
import RhfAdapter from '../RhfAdapter';
import SchemaForm from '../SchemaForm';
import ErrorList from '../ErrorList';
import { useFormState } from '../FormContext';
import { schema, state, defaultValues } from './fixtures';

const SubmitButton = () => {
  const { submit } = useFormState();
  return <button type="button" onClick={() => submit()}>Send</button>;
};

const FormErrors = () => <ErrorList errors={useFormState().errors} />;

test('A 422 field error shows by its field and a form error shows in the error list', async () => {
  const onSubmit = jest.fn(() => Promise.resolve({
    errors: [
      { type: 'error', code: 'validation_failed', value: 'Title is required', field: 'Title' },
      { type: 'error', code: 'conflict', value: 'The record changed' },
    ],
  }));
  render(
    <RhfAdapter defaultValues={defaultValues} onSubmit={onSubmit}>
      <FormErrors />
      <SchemaForm schema={schema} state={state} getFieldComponent={() => TextField} />
      <SubmitButton />
    </RhfAdapter>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  const fieldMessage = await screen.findByText('Title is required');
  expect(onSubmit).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Title').closest('.form-group').contains(fieldMessage)).toBe(true);
  const alert = within(screen.getByRole('alert'));
  expect(alert.getByText('The record changed')).toBeTruthy();
  expect(alert.queryByText('Title is required')).toBeNull();
});

test('ErrorList renders nothing when there are no errors', () => {
  const { container } = render(<ErrorList errors={[]} />);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(container.innerHTML).toBe('');
});
