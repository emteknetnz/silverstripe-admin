import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { StateOption } from '../../contract/types';
import OptionsetField from '../OptionsetField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const NUMBERS: StateOption[] = [
  { value: 1, title: 'One', disabled: false },
  { value: 2, title: 'Two', disabled: false },
];

type RenderOptions = {
  source?: StateOption[] | null;
  value?: unknown;
  readOnly?: boolean;
  disabled?: boolean;
  describedBy?: string;
};

const renderField = (options: RenderOptions = {}) => {
  const { field, state } = getFixtureField('Shipping');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <OptionsetField
      {...field}
      disabled={options.disabled ?? field.disabled}
      source={'source' in options ? options.source : state.source}
      value={'value' in options ? options.value : state.value}
      onChange={onChange}
      onBlur={onBlur}
      message={null}
      readOnly={options.readOnly ?? false}
      describedBy={options.describedBy}
    />,
  );
  return { field, state, onChange, onBlur };
};

const getRadios = (): HTMLInputElement[] =>
  within(screen.getByRole('radiogroup', { name: 'Shipping' })).getAllByRole<HTMLInputElement>(
    'radio',
  );

const getCheckedNames = (): (string | null)[] =>
  getRadios()
    .filter((radio) => radio.checked)
    .map((radio) => radio.labels?.[0]?.textContent ?? null);

test('OptionsetField renders one radio per recorded option, with the value checked', () => {
  const { field, state } = renderField();
  const radios = getRadios();
  expect(radios.map((radio) => radio.labels?.[0]?.textContent)).toEqual([
    'Standard',
    'Express',
    'Collect',
  ]);
  expect(radios.map((radio) => radio.id)).toEqual([
    `${field.id}_Standard`,
    `${field.id}_Express`,
    `${field.id}_Collect`,
  ]);
  expect(radios.map((radio) => radio.name)).toEqual(['Shipping', 'Shipping', 'Shipping']);
  expect(radios.map((radio) => radio.checked)).toEqual([false, true, false]);
  expect(radios.map((radio) => radio.disabled)).toEqual([false, false, false]);
  expect(state.value).toBe('Express');
  ['Standard', 'Express', 'Collect'].forEach((name, index) => {
    expect(screen.getByRole('radio', { name })).toBe(radios[index]);
  });
});

test('OptionsetField sends the chosen option value, keeping its type', () => {
  const first = renderField();
  fireEvent.click(screen.getByRole('radio', { name: 'Collect' }));
  expect(first.onChange.mock.calls).toEqual([['Collect']]);
  cleanup();
  const second = renderField({ source: NUMBERS, value: 1 });
  fireEvent.click(screen.getByRole('radio', { name: 'Two' }));
  expect(second.onChange.mock.calls).toEqual([[2]]);
});

test.each([
  { name: 'a string for a number', value: '2', checked: ['Two'] },
  { name: 'a number', value: 2, checked: ['Two'] },
  { name: 'null', value: null, checked: [] },
  { name: 'an empty string', value: '', checked: [] },
  { name: 'a number with no option', value: 3, checked: [] },
])('OptionsetField matches the value as a string: $name', ({ value, checked }) => {
  renderField({ source: NUMBERS, value });
  expect(getCheckedNames()).toEqual(checked);
});

test.each([
  { name: 'readOnly', readOnly: true, disabled: false },
  { name: 'disabled', readOnly: false, disabled: true },
])('OptionsetField renders every radio disabled when $name, keeping the choice', (options) => {
  renderField(options);
  expect(getRadios().map((radio) => radio.disabled)).toEqual([true, true, true]);
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Express' }).checked).toBe(true);
});

test('OptionsetField disables only an option whose disabled is true', () => {
  const { state } = getFixtureField('Shipping');
  const source = (state.source ?? []).map((item) =>
    item.value === 'Collect' ? { ...item, disabled: true } : item,
  );
  renderField({ source });
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Collect' }).disabled).toBe(true);
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Standard' }).disabled).toBe(false);
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Express' }).disabled).toBe(false);
});

test('OptionsetField sets aria-describedby on each radio from describedBy, and nothing when undefined', () => {
  renderField({ describedBy: 'hint-a hint-b' });
  expect(getRadios().map((radio) => radio.getAttribute('aria-describedby'))).toEqual([
    'hint-a hint-b',
    'hint-a hint-b',
    'hint-a hint-b',
  ]);
  cleanup();
  renderField({ describedBy: undefined });
  expect(getRadios().map((radio) => radio.getAttribute('aria-describedby'))).toEqual([
    null,
    null,
    null,
  ]);
});

test('OptionsetField calls onBlur when a radio loses focus, and not onChange', () => {
  const { onChange, onBlur } = renderField();
  fireEvent.blur(screen.getByRole('radio', { name: 'Standard' }));
  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test.each([
  { fixture: 'form-schema.fields-record-edit' },
  { fixture: 'form-schema.fields-record-new' },
])('the recorded schema $fixture serves Shipping as an option set', ({ fixture }) => {
  const { field, state, title } = getFixtureField('Shipping', fixture);
  expect(field.componentFile).toMatch(
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/OptionsetField\.js(\?h=0{12})?$/,
  );
  expect(field.fieldClass).toBe('SilverStripe\\Forms\\OptionsetField');
  expect(field.schemaType).toBe('SingleSelect');
  expect(title).toBe('Shipping');
  expect(state.source).toEqual([
    { value: 'Standard', title: 'Standard', disabled: false },
    { value: 'Express', title: 'Express', disabled: false },
    { value: 'Collect', title: 'Collect', disabled: false },
  ]);
  if (fixture === 'form-schema.fields-record-edit') {
    expect(state.value).toBe('Express');
  }
});
