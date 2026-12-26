import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import TimeField from '../TimeField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const renderField = ({
  readOnly = false,
  disabled = false,
  value = undefined,
  describedBy = undefined,
}: {
  readOnly?: boolean;
  disabled?: boolean;
  value?: unknown;
  describedBy?: string;
} = {}) => {
  const { field, state, title } = getFixtureField('OpensAt');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <TimeField
        {...field}
        disabled={disabled}
        value={value === undefined ? state.value : value}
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
  const input = screen.getByLabelText(title);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected an input element');
  }
  return input;
};

test('TimeField renders a native time input that shows the server value', () => {
  const { field, state, title } = renderField();
  expect(state.value).toBe('09:30:15');
  expect(field.schemaType).toBe('Time');
  const input = getInput(title);
  expect(input.tagName).toBe('INPUT');
  expect(input.getAttribute('type')).toBe('time');
  expect(input.id).toBe(field.id);
  expect(input.value).toBe('09:30:15');
  expect(input.readOnly).toBe(false);
  expect(input.disabled).toBe(false);
  expect(input.hasAttribute('aria-describedby')).toBe(false);
  for (const empty of [null, '', 42]) {
    cleanup();
    const { title: emptyTitle } = renderField({ value: empty });
    expect(getInput(emptyTitle).value).toBe('');
  }
});

test('TimeField reports HH:MM:SS on a change, adding zero seconds, and null when it is cleared', () => {
  const { title, onChange } = renderField();
  const input = getInput(title);
  fireEvent.change(input, { target: { value: '10:45' } });
  fireEvent.change(input, { target: { value: '10:45:30' } });
  fireEvent.change(input, { target: { value: '' } });
  expect(onChange.mock.calls).toEqual([['10:45:00'], ['10:45:30'], [null]]);
});

test('TimeField with readOnly renders a read-only input that shows the value', () => {
  const { title } = renderField({ readOnly: true });
  const input = getInput(title);
  expect(input.readOnly).toBe(true);
  expect(input.value).toBe('09:30:15');
});

test('TimeField with disabled renders a disabled input that shows the value', () => {
  const { title } = renderField({ disabled: true });
  const input = getInput(title);
  expect(input.disabled).toBe(true);
  expect(input.value).toBe('09:30:15');
});

test('TimeField sets aria-describedby on its input from describedBy', () => {
  const { title } = renderField({ describedBy: 'hint-a hint-b' });
  expect(getInput(title).getAttribute('aria-describedby')).toBe('hint-a hint-b');
});

test('the recorded schemas name the TimeField file and classes', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/TimeField\.js(\?h=0{12})?$/;
  for (const fixture of [
    'form-schema.fields-record-edit',
    'form-schema.fields-record-new',
    'form-schema.fields-record-readonly',
  ]) {
    const { field, state } = getFixtureField('OpensAt', fixture);
    expect(field.componentFile).toMatch(pattern);
    expect(field.schemaType).toBe('Time');
    if (fixture === 'form-schema.fields-record-new') {
      expect(state.value).toBeNull();
    }
    if (fixture === 'form-schema.fields-record-edit') {
      expect(field.fieldClass).toBe('SilverStripe\\Forms\\TimeField');
    }
    if (fixture === 'form-schema.fields-record-readonly') {
      expect(field.fieldClass).toBe('SilverStripe\\Forms\\TimeField_Readonly');
      expect(field.readOnly).toBe(true);
      expect(state.value).toBe('09:30:15');
      expect(field.disabled).toBe(true);
    }
  }
});
