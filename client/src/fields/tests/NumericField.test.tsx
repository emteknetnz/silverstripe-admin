import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import NumericField from '../NumericField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const renderField = ({ readOnly = false, isEmpty = false } = {}) => {
  const { field, state, title } = getFixtureField('Stock');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <NumericField
        {...field}
        value={isEmpty ? null : state.value}
        onChange={onChange}
        onBlur={onBlur}
        message={null}
        readOnly={readOnly}
        describedBy={undefined}
      />
    </>,
  );
  return { field, state, title, onChange, onBlur };
};

const getInput = (title: string): HTMLInputElement => {
  const input = screen.getByRole('spinbutton', { name: title });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected an input element');
  }
  return input;
};

test('NumericField renders a number input with the field id, and an empty input for null', () => {
  const { field, state, title } = renderField();
  const input = getInput(title);
  expect(input.tagName).toBe('INPUT');
  expect(input.getAttribute('type')).toBe('number');
  expect(input.id).toBe(field.id);
  expect(input.value).toBe(String(state.value));
  expect(input.readOnly).toBe(false);
  expect(input.disabled).toBe(false);
  expect(screen.getAllByText(title)).toHaveLength(1);
  cleanup();
  renderField({ isEmpty: true });
  expect(getInput(title).value).toBe('');
});

test('NumericField reports a number, or null when cleared', () => {
  const { title, onChange } = renderField();
  const input = getInput(title);
  fireEvent.change(input, { target: { value: '12' } });
  fireEvent.change(input, { target: { value: '' } });
  expect(onChange.mock.calls).toEqual([[12], [null]]);
  expect(typeof onChange.mock.calls[0][0]).toBe('number');
});

test('NumericField with readOnly renders a read-only input', () => {
  const { state, title } = renderField({ readOnly: true });
  const input = getInput(title);
  expect(input.readOnly).toBe(true);
  expect(input.value).toBe(String(state.value));
});

test('NumericField calls onBlur when the input loses focus', () => {
  const { title, onChange, onBlur } = renderField();
  fireEvent.blur(getInput(title));
  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test('the recorded schemas name the NumericField file', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/NumericField\.js(\?h=0{12})?$/;
  for (const fixture of ['form-schema.fields-record-edit', 'form-schema.fields-record-new']) {
    const { field } = getFixtureField('Stock', fixture);
    expect(field.componentFile).toMatch(pattern);
  }
});

test('NumericField sets aria-describedby on its control from describedBy, and nothing when undefined', () => {
  const { field, state, title } = getFixtureField('Stock');
  const renderWith = (describedBy: string | undefined) =>
    render(
      <>
        <label htmlFor={field.id}>{title}</label>
        <NumericField
          {...field}
          value={state.value}
          onChange={vi.fn()}
          onBlur={vi.fn()}
          message={null}
          readOnly={false}
          describedBy={describedBy}
        />
      </>,
    );
  renderWith('hint-a hint-b');
  expect(screen.getByRole('spinbutton', { name: title }).getAttribute('aria-describedby')).toBe(
    'hint-a hint-b',
  );
  cleanup();
  renderWith(undefined);
  expect(
    screen.getByRole('spinbutton', { name: title }).getAttribute('aria-describedby'),
  ).toBeNull();
});
