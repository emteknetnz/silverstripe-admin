import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import MoneyField from '../MoneyField';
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
  const { field, state, title } = getFixtureField('ListPrice');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <MoneyField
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

const getInputs = (title: string): { amount: HTMLInputElement; currency: HTMLInputElement } => {
  const amount = screen.getByRole('spinbutton', { name: title });
  const currency = screen.getByRole('textbox', { name: 'Currency' });
  if (!(amount instanceof HTMLInputElement) || !(currency instanceof HTMLInputElement)) {
    throw new Error('Expected input elements');
  }
  return { amount, currency };
};

test('MoneyField renders an amount input and a currency input over the recorded value', () => {
  const { field, state, title } = renderField();
  expect(state.value).toEqual({ Currency: 'NZD', Amount: 20 });
  expect(field.schemaType).toBe('Custom');
  const { amount, currency } = getInputs(title);
  expect(amount.tagName).toBe('INPUT');
  expect(amount.getAttribute('type')).toBe('number');
  expect(amount.id).toBe(field.id);
  expect(amount.value).toBe('20');
  expect(currency.value).toBe('NZD');
  expect(amount.readOnly).toBe(false);
  expect(currency.readOnly).toBe(false);
  expect(amount.disabled).toBe(false);
  expect(currency.disabled).toBe(false);
  cleanup();
  renderField({ value: null });
  expect(getInputs(title).amount.value).toBe('');
  expect(getInputs(title).currency.value).toBe('');
  cleanup();
  renderField({ value: '' });
  expect(getInputs(title).amount.value).toBe('');
  expect(getInputs(title).currency.value).toBe('');
});

test('MoneyField reports both parts when the amount changes, and null when it is cleared', () => {
  const { title, onChange } = renderField();
  const { amount } = getInputs(title);
  fireEvent.change(amount, { target: { value: '35.5' } });
  fireEvent.change(amount, { target: { value: '' } });
  expect(onChange.mock.calls).toEqual([
    [{ Amount: 35.5, Currency: 'NZD' }],
    [{ Amount: null, Currency: 'NZD' }],
  ]);
});

test('MoneyField reports both parts when the currency changes', () => {
  const { title, onChange } = renderField();
  fireEvent.change(getInputs(title).currency, { target: { value: 'USD' } });
  expect(onChange.mock.calls).toEqual([[{ Amount: 20, Currency: 'USD' }]]);
});

test('MoneyField reports an empty currency text when it starts empty', () => {
  const { title, onChange } = renderField({ value: null });
  fireEvent.change(getInputs(title).amount, { target: { value: '5' } });
  expect(onChange.mock.calls).toEqual([[{ Amount: 5, Currency: '' }]]);
});

test('MoneyField with readOnly renders two read-only inputs', () => {
  const { title } = renderField({ readOnly: true });
  const { amount, currency } = getInputs(title);
  expect(amount.readOnly).toBe(true);
  expect(currency.readOnly).toBe(true);
  expect(amount.value).toBe('20');
  expect(currency.value).toBe('NZD');
});

test('MoneyField with disabled renders two disabled inputs', () => {
  const { title } = renderField({ disabled: true });
  const { amount, currency } = getInputs(title);
  expect(amount.disabled).toBe(true);
  expect(currency.disabled).toBe(true);
});

test('MoneyField sets aria-describedby on its amount input from describedBy', () => {
  const { title } = renderField({ describedBy: 'hint-a hint-b' });
  expect(getInputs(title).amount.getAttribute('aria-describedby')).toBe('hint-a hint-b');
});

test('the recorded schemas name the MoneyField file, class and Custom schema type', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/MoneyField\.js(\?h=0{12})?$/;
  for (const fixture of [
    'form-schema.fields-record-edit',
    'form-schema.fields-record-new',
    'form-schema.fields-record-readonly',
  ]) {
    const { field } = getFixtureField('ListPrice', fixture);
    expect(field.componentFile).toMatch(pattern);
    expect(field.schemaType).toBe('Custom');
    expect(field.fieldClass).toBe('SilverStripe\\Forms\\MoneyField');
  }
  expect(getFixtureField('ListPrice', 'form-schema.fields-record-readonly').field.readOnly).toBe(
    true,
  );
});
