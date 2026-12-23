import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import TextareaField from '../TextareaField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const renderField = (readOnly = false) => {
  const { field, state, title } = getFixtureField('Description');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <TextareaField
        {...field}
        value={state.value}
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

test('TextareaField renders a textarea with the field id and its value', () => {
  const { field, state, title } = renderField();
  const textarea = screen.getByRole('textbox', { name: title });
  if (!(textarea instanceof HTMLTextAreaElement)) {
    throw new Error('Expected a textarea element');
  }
  expect(textarea.tagName).toBe('TEXTAREA');
  expect(textarea.id).toBe(field.id);
  expect(textarea.value).toBe(state.value);
  expect(textarea.readOnly).toBe(false);
  expect(textarea.disabled).toBe(false);
  expect(screen.getAllByText(title)).toHaveLength(1);
});

test('TextareaField calls onChange with the new string only', () => {
  const { title, onChange } = renderField();
  fireEvent.change(screen.getByRole('textbox', { name: title }), {
    target: { value: 'New description' },
  });
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange.mock.calls[0]).toEqual(['New description']);
});

test('TextareaField with readOnly renders a read-only textarea', () => {
  const { state, title } = renderField(true);
  const textarea = screen.getByRole('textbox', { name: title });
  if (!(textarea instanceof HTMLTextAreaElement)) {
    throw new Error('Expected a textarea element');
  }
  expect(textarea.readOnly).toBe(true);
  expect(textarea.value).toBe(state.value);
});

test('TextareaField calls onBlur when the textarea loses focus', () => {
  const { title, onChange, onBlur } = renderField();
  fireEvent.blur(screen.getByRole('textbox', { name: title }));
  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test('the recorded schemas name the TextareaField file', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/TextareaField\.js(\?h=0{12})?$/;
  for (const fixture of ['form-schema.fields-record-edit', 'form-schema.fields-record-new']) {
    const { field } = getFixtureField('Description', fixture);
    expect(field.componentFile).toMatch(pattern);
  }
});

test('TextareaField sets aria-describedby on its control from describedBy, and nothing when undefined', () => {
  const { field, state, title } = getFixtureField('Description');
  const renderWith = (describedBy: string | undefined) =>
    render(
      <>
        <label htmlFor={field.id}>{title}</label>
        <TextareaField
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
  expect(screen.getByRole('textbox', { name: title }).getAttribute('aria-describedby')).toBe(
    'hint-a hint-b',
  );
  cleanup();
  renderWith(undefined);
  expect(screen.getByRole('textbox', { name: title }).getAttribute('aria-describedby')).toBeNull();
});
