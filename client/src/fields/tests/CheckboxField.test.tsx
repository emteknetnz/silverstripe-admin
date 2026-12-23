import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import CheckboxField from '../CheckboxField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const renderField = ({ readOnly = false, value }: { readOnly?: boolean; value?: boolean } = {}) => {
  const { field, state, title } = getFixtureField('IsAvailable');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <CheckboxField
        {...field}
        value={value ?? state.value}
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

const getCheckbox = (title: string): HTMLInputElement => {
  const checkbox = screen.getByRole('checkbox', { name: title });
  if (!(checkbox instanceof HTMLInputElement)) {
    throw new Error('Expected an input element');
  }
  return checkbox;
};

test('CheckboxField renders a checkbox ticked by the boolean true', () => {
  const { field, title } = renderField();
  const checkbox = getCheckbox(title);
  expect(checkbox.id).toBe(field.id);
  expect(checkbox.checked).toBe(true);
  expect(checkbox.disabled).toBe(false);
  expect(screen.getAllByText(title)).toHaveLength(1);
});

test('CheckboxField reports the boolean, never 1 or 0', () => {
  const first = renderField({ value: true });
  fireEvent.click(getCheckbox(first.title));
  expect(first.onChange.mock.calls).toEqual([[false]]);
  cleanup();
  const second = renderField({ value: false });
  fireEvent.click(getCheckbox(second.title));
  expect(second.onChange.mock.calls).toEqual([[true]]);
  expect(typeof first.onChange.mock.calls[0][0]).toBe('boolean');
  expect(typeof second.onChange.mock.calls[0][0]).toBe('boolean');
});

test('CheckboxField with readOnly cannot be changed', async () => {
  const { title, onChange } = renderField({ readOnly: true });
  const checkbox = getCheckbox(title);
  expect(checkbox.disabled).toBe(true);
  await userEvent.click(checkbox);
  expect(checkbox.checked).toBe(true);
  expect(onChange).not.toHaveBeenCalled();
});

test('CheckboxField calls onBlur when the checkbox loses focus', () => {
  const { title, onChange, onBlur } = renderField();
  fireEvent.blur(getCheckbox(title));
  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test('the recorded schemas name the CheckboxField file', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/CheckboxField\.js(\?h=0{12})?$/;
  for (const fixture of ['form-schema.fields-record-edit', 'form-schema.fields-record-new']) {
    const { field } = getFixtureField('IsAvailable', fixture);
    expect(field.componentFile).toMatch(pattern);
  }
});

test('CheckboxField sets aria-describedby on its control from describedBy, and nothing when undefined', () => {
  const { field, state, title } = getFixtureField('IsAvailable');
  const renderWith = (describedBy: string | undefined) =>
    render(
      <>
        <label htmlFor={field.id}>{title}</label>
        <CheckboxField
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
  expect(screen.getByRole('checkbox', { name: title }).getAttribute('aria-describedby')).toBe(
    'hint-a hint-b',
  );
  cleanup();
  renderWith(undefined);
  expect(screen.getByRole('checkbox', { name: title }).getAttribute('aria-describedby')).toBeNull();
});
