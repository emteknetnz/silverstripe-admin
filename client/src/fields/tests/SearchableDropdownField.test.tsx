import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import type { FormField } from '../../contract/types';
import SearchableDropdownField from '../SearchableDropdownField';
import { getFixtureField } from './fixtureField';
import { getInput, openMenu, optionTexts, renderField } from './pickerHarness';

afterEach(cleanup);

type Choice = { label: string; value: number };

const readChoices = (field: FormField): Choice[] => {
  const options = Array.isArray(field.data.options) ? field.data.options : [];
  return options.flatMap((option: unknown): Choice[] => {
    if (typeof option !== 'object' || option === null) {
      return [];
    }
    const { label, value } = option as { label?: unknown; value?: unknown };
    if (typeof label !== 'string' || (value !== 0 && value !== '' && typeof value !== 'number')) {
      return [];
    }
    return value === 0 || value === '' ? [] : [{ label, value }];
  });
};

const setUp = () => {
  const { field, state, title } = getFixtureField('FeaturedTag');
  const choices = readChoices(field);
  expect(choices.length).toBeGreaterThanOrEqual(2);
  return { field, state, title, choices };
};

const placeholderOf = (field: FormField): string =>
  typeof field.data.placeholder === 'string' ? field.data.placeholder : '';

test('SearchableDropdownField labels its input, shows the chosen option and offers the options without the empty one', () => {
  const { field, title, choices } = setUp();
  const { onChange } = renderField(SearchableDropdownField, field, {
    value: choices[1].value,
    describedBy: 'extra-desc',
  });
  const input = getInput(title);
  expect(input.id).toBe(field.id);
  expect(input.getAttribute('aria-describedby')).toContain('extra-desc');
  expect(input.disabled).toBe(false);
  expect(screen.getByText(choices[1].label)).toBeTruthy();
  openMenu(title);
  const texts = optionTexts();
  for (const choice of choices) {
    expect(texts).toContain(choice.label);
  }
  expect(texts).not.toContain(placeholderOf(field));
  expect(texts).toHaveLength(choices.length);
  expect(onChange).not.toHaveBeenCalled();
});

test('SearchableDropdownField filters the options by the typed text, ignoring case', async () => {
  const { field, title, choices } = setUp();
  renderField(SearchableDropdownField, field, { value: 0 });
  const input = getInput(title);
  act(() => input.focus());
  await userEvent.type(input, choices[1].label.toUpperCase());
  const wanted = choices
    .map((choice) => choice.label)
    .filter((label) => label.toLowerCase().includes(choices[1].label.toLowerCase()));
  expect(wanted).toContain(choices[1].label);
  expect(optionTexts()).toEqual(wanted);
});

test('SearchableDropdownField sends the value of a clicked or keyboard-chosen option as the type it has', async () => {
  const { field, title, choices } = setUp();
  const first = renderField(SearchableDropdownField, field, { value: 0 });
  expect(screen.getByText(placeholderOf(field))).toBeTruthy();
  openMenu(title);
  await userEvent.click(screen.getByRole('option', { name: choices[1].label }));
  expect(first.onChange.mock.calls).toEqual([[choices[1].value]]);
  expect(typeof first.onChange.mock.calls[0][0]).toBe('number');
  cleanup();
  const second = renderField(SearchableDropdownField, field, { value: 0 });
  const input = openMenu(title);
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(second.onChange.mock.calls).toEqual([[choices[0].value]]);
});

test('SearchableDropdownField clears with 0 only when it is clearable', () => {
  const { field, title, choices } = setUp();
  const first = renderField(SearchableDropdownField, field, { value: choices[0].value });
  const input = getInput(title);
  act(() => input.focus());
  fireEvent.keyDown(input, { key: 'Backspace' });
  expect(first.onChange.mock.calls).toEqual([[0]]);
  cleanup();
  const second = renderField(
    SearchableDropdownField,
    { ...field, data: { ...field.data, clearable: false } },
    { value: choices[0].value },
  );
  const secondInput = getInput(title);
  act(() => secondInput.focus());
  fireEvent.keyDown(secondInput, { key: 'Backspace' });
  expect(second.onChange).not.toHaveBeenCalled();
  expect(screen.getByText(choices[0].label)).toBeTruthy();
});

test.each([
  { name: 'a read-only form', readOnly: true, disabled: false },
  { name: 'a disabled field', readOnly: false, disabled: true },
])('SearchableDropdownField in $name is disabled and sends nothing', ({ readOnly, disabled }) => {
  const { field, title, choices } = setUp();
  const { onChange } = renderField(
    SearchableDropdownField,
    { ...field, disabled },
    {
      value: choices[0].value,
      readOnly,
    },
  );
  const input = getInput(title);
  expect(input.disabled).toBe(true);
  act(() => input.focus());
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.keyDown(input, { key: 'Backspace' });
  expect(screen.getByText(choices[0].label)).toBeTruthy();
  expect(screen.queryAllByRole('option')).toHaveLength(0);
  expect(onChange).not.toHaveBeenCalled();
});

test('SearchableDropdownField changes no value when it renders and is left', () => {
  const { field, state, title } = setUp();
  const { onChange } = renderField(SearchableDropdownField, field, { value: state.value });
  const input = getInput(title);
  fireEvent.focus(input);
  fireEvent.blur(input);
  expect(onChange).not.toHaveBeenCalled();
});
