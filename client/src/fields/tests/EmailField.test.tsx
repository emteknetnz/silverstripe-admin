import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import EmailField from '../EmailField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const renderField = ({
  readOnly = false,
  disabled = false,
  isEmpty = false,
  describedBy = undefined,
}: { readOnly?: boolean; disabled?: boolean; isEmpty?: boolean; describedBy?: string } = {}) => {
  const { field, state, title } = getFixtureField('Email');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <EmailField
        {...field}
        disabled={disabled}
        value={isEmpty ? null : state.value}
        onChange={onChange}
        onBlur={onBlur}
        message={null}
        readOnly={readOnly}
        describedBy={describedBy}
      />
    </>,
  );
  return { field, state, title, onChange, onBlur };
};

const getInput = (title: string): HTMLInputElement => {
  const input = screen.getByRole('textbox', { name: title });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected an input element');
  }
  return input;
};

test('EmailField renders an email input with the recorded value, reports text and calls onBlur', () => {
  const { field, title, onChange, onBlur } = renderField();
  const input = getInput(title);
  expect(input.tagName).toBe('INPUT');
  expect(input.getAttribute('type')).toBe('email');
  expect(input.id).toBe(field.id);
  expect(input.value).toBe('first@example.com');
  expect(input.readOnly).toBe(false);
  expect(input.disabled).toBe(false);
  fireEvent.change(input, { target: { value: 'new@example.com' } });
  fireEvent.change(input, { target: { value: '' } });
  fireEvent.blur(input);
  expect(onChange.mock.calls).toEqual([['new@example.com'], ['']]);
  expect(onBlur).toHaveBeenCalledTimes(1);
  cleanup();
  renderField({ isEmpty: true });
  expect(getInput(title).value).toBe('');
});

test('EmailField with readOnly renders a read-only input', () => {
  const { title } = renderField({ readOnly: true });
  const input = getInput(title);
  expect(input.readOnly).toBe(true);
  expect(input.value).toBe('first@example.com');
});

test('EmailField with disabled renders a disabled input', () => {
  const { title } = renderField({ disabled: true });
  expect(getInput(title).disabled).toBe(true);
});

test('EmailField sets aria-describedby on its control from describedBy, and nothing when undefined', () => {
  const { title } = renderField({ describedBy: 'hint-a hint-b' });
  expect(getInput(title).getAttribute('aria-describedby')).toBe('hint-a hint-b');
  cleanup();
  renderField({ describedBy: undefined });
  expect(getInput(title).getAttribute('aria-describedby')).toBeNull();
});

test('the recorded schemas name the EmailField file and class', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/EmailField\.js(\?h=0{12})?$/;
  for (const fixture of ['form-schema.fields-record-edit', 'form-schema.fields-record-new']) {
    const { field } = getFixtureField('Email', fixture);
    expect(field.componentFile).toMatch(pattern);
    expect(field.fieldClass).toBe('SilverStripe\\Forms\\EmailField');
  }
});
