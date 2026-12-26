import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import CurrencyField from '../CurrencyField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const renderField = ({
  readOnly = false,
  disabled = false,
  isEmpty = false,
  describedBy = undefined,
  currencySymbol = undefined,
}: {
  readOnly?: boolean;
  disabled?: boolean;
  isEmpty?: boolean;
  describedBy?: string;
  currencySymbol?: string;
} = {}) => {
  const { field, state, title } = getFixtureField('Cost');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <CurrencyField
        {...field}
        data={currencySymbol === undefined ? field.data : { ...field.data, currencySymbol }}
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
  const input = screen.getByRole('spinbutton', { name: title });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected an input element');
  }
  return input;
};

test('CurrencyField renders a number input with the served symbol before it, and an empty input for null', () => {
  const { field, title } = renderField();
  expect(field.data.currencySymbol).toBe('$');
  const input = getInput(title);
  expect(input.tagName).toBe('INPUT');
  expect(input.getAttribute('type')).toBe('number');
  expect(input.id).toBe(field.id);
  expect(input.value).toBe('12.5');
  expect(input.readOnly).toBe(false);
  expect(input.disabled).toBe(false);
  expect(screen.getByText('$')).toBeTruthy();
  cleanup();
  renderField({ isEmpty: true });
  expect(getInput(title).value).toBe('');
  cleanup();
  renderField({ currencySymbol: '€' });
  expect(screen.getByText('€')).toBeTruthy();
  expect(screen.queryByText('$')).toBeNull();
});

test('CurrencyField reports a number, or null when cleared', () => {
  const { title, onChange } = renderField();
  const input = getInput(title);
  fireEvent.change(input, { target: { value: '7.25' } });
  fireEvent.change(input, { target: { value: '' } });
  expect(onChange.mock.calls).toEqual([[7.25], [null]]);
  expect(typeof onChange.mock.calls[0][0]).toBe('number');
});

test('CurrencyField with readOnly renders a read-only input', () => {
  const { title } = renderField({ readOnly: true });
  const input = getInput(title);
  expect(input.readOnly).toBe(true);
  expect(input.value).toBe('12.5');
});

test('CurrencyField with disabled renders a disabled input', () => {
  const { title } = renderField({ disabled: true });
  expect(getInput(title).disabled).toBe(true);
});

test('CurrencyField sets aria-describedby on its control from describedBy', () => {
  const { title } = renderField({ describedBy: 'hint-a hint-b' });
  expect(getInput(title).getAttribute('aria-describedby')).toBe('hint-a hint-b');
});

test('the recorded schemas name the CurrencyField file, and the read-only one sends the symbol', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/CurrencyField\.js(\?h=0{12})?$/;
  for (const fixture of [
    'form-schema.fields-record-edit',
    'form-schema.fields-record-new',
    'form-schema.fields-record-readonly',
  ]) {
    const { field } = getFixtureField('Cost', fixture);
    expect(field.componentFile).toMatch(pattern);
  }
  const { field } = getFixtureField('Cost', 'form-schema.fields-record-readonly');
  expect(field.fieldClass).toBe('SilverStripe\\Forms\\CurrencyField_Readonly');
  expect(field.readOnly).toBe(true);
  expect(field.data.currencySymbol).toBe('$');
});
