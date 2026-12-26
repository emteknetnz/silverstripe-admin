import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import DatetimeField from '../DatetimeField';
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
  const { field, state, title } = getFixtureField('LastChecked');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <DatetimeField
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

test('DatetimeField renders a native datetime-local input that shows the server value', () => {
  const { field, state, title } = renderField();
  expect(state.value).toBe('2026-03-04 10:20:30');
  expect(field.schemaType).toBe('Datetime');
  const input = getInput(title);
  expect(input.tagName).toBe('INPUT');
  expect(input.getAttribute('type')).toBe('datetime-local');
  expect(input.id).toBe(field.id);
  expect(input.value).toBe('2026-03-04T10:20:30');
  expect(input.readOnly).toBe(false);
  expect(input.disabled).toBe(false);
  expect(input.hasAttribute('aria-describedby')).toBe(false);
  for (const empty of [null, '', 42]) {
    cleanup();
    const { title: emptyTitle } = renderField({ value: empty });
    expect(getInput(emptyTitle).value).toBe('');
  }
});

test('DatetimeField reports the space form with seconds on a change, and null when it is cleared', () => {
  const { title, onChange } = renderField();
  const input = getInput(title);
  fireEvent.change(input, { target: { value: '2027-01-02T08:05' } });
  fireEvent.change(input, { target: { value: '2027-01-02T08:05:09' } });
  fireEvent.change(input, { target: { value: '' } });
  expect(onChange.mock.calls).toEqual([['2027-01-02 08:05:00'], ['2027-01-02 08:05:09'], [null]]);
});

test('DatetimeField with readOnly renders a read-only input that shows the value', () => {
  const { title } = renderField({ readOnly: true });
  const input = getInput(title);
  expect(input.readOnly).toBe(true);
  expect(input.value).toBe('2026-03-04T10:20:30');
});

test('DatetimeField with disabled renders a disabled input that shows the value', () => {
  const { title } = renderField({ disabled: true });
  const input = getInput(title);
  expect(input.disabled).toBe(true);
  expect(input.value).toBe('2026-03-04T10:20:30');
});

test('DatetimeField sets aria-describedby on its input from describedBy', () => {
  const { title } = renderField({ describedBy: 'hint-a hint-b' });
  expect(getInput(title).getAttribute('aria-describedby')).toBe('hint-a hint-b');
});

test('the recorded schemas name the DatetimeField file and classes', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/DatetimeField\.js(\?h=0{12})?$/;
  for (const fixture of [
    'form-schema.fields-record-edit',
    'form-schema.fields-record-new',
    'form-schema.fields-record-readonly',
  ]) {
    const { field, state } = getFixtureField('LastChecked', fixture);
    expect(field.componentFile).toMatch(pattern);
    expect(field.schemaType).toBe('Datetime');
    if (fixture === 'form-schema.fields-record-new') {
      expect(state.value).toBeNull();
    }
    if (fixture === 'form-schema.fields-record-edit') {
      expect(field.fieldClass).toBe('SilverStripe\\Forms\\DatetimeField');
    }
    if (fixture === 'form-schema.fields-record-readonly') {
      expect(field.fieldClass).toBe('SilverStripe\\Forms\\DatetimeField');
      expect(field.readOnly).toBe(true);
      expect(state.value).toBe('2026-03-04 10:20:30');
    }
  }
});
