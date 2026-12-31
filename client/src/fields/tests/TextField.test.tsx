import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import TextField from '../TextField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const renderField = (readOnly = false, isDisabled = false) => {
  const { field, state, title } = getFixtureField('Title');
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <TextField
        {...field}
        value={state.value}
        onChange={onChange}
        onBlur={onBlur}
        message={null}
        readOnly={readOnly}
        disabled={isDisabled}
        describedBy={undefined}
      />
    </>,
  );
  return { field, state, title, onChange, onBlur };
};

test('TextField renders a text input with the field id and its value', () => {
  const { field, state, title } = renderField();
  const input = screen.getByRole('textbox', { name: title });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected an input element');
  }
  expect(input.tagName).toBe('INPUT');
  expect(input.getAttribute('type')).toBe('text');
  expect(input.id).toBe(field.id);
  expect(input.value).toBe(state.value);
  expect(input.readOnly).toBe(false);
  expect(input.disabled).toBe(false);
  expect(screen.getAllByText(title)).toHaveLength(1);
});

test('TextField calls onChange with the new string only', () => {
  const { title, onChange } = renderField();
  fireEvent.change(screen.getByRole('textbox', { name: title }), {
    target: { value: 'New title' },
  });
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange.mock.calls[0]).toEqual(['New title']);
});

test('TextField with readOnly renders a read-only input', () => {
  const { state, title } = renderField(true);
  const input = screen.getByRole('textbox', { name: title });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected an input element');
  }
  expect(input.readOnly).toBe(true);
  expect(input.value).toBe(state.value);
});

test('TextField calls onBlur when the input loses focus', () => {
  const { title, onChange, onBlur } = renderField();
  fireEvent.blur(screen.getByRole('textbox', { name: title }));
  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test('the recorded schemas name the TextField file', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/TextField\.js(\?h=0{12})?$/;
  for (const fixture of ['form-schema.fields-record-edit', 'form-schema.fields-record-new']) {
    const { field } = getFixtureField('Title', fixture);
    expect(field.componentFile).toMatch(pattern);
  }
});

test('TextField sets aria-describedby on its control from describedBy, and nothing when undefined', () => {
  const { field, state, title } = getFixtureField('Title');
  const renderWith = (describedBy: string | undefined) =>
    render(
      <>
        <label htmlFor={field.id}>{title}</label>
        <TextField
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

test('TextField shows a number', () => {
  const { field, title } = getFixtureField('Title');
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <TextField
        {...field}
        value={404}
        onChange={vi.fn()}
        onBlur={vi.fn()}
        message={null}
        readOnly
        describedBy={undefined}
      />
    </>,
  );
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: title }).value).toBe('404');
});

test.each([
  ['the title of the chosen option', 'south', 'South'],
  ['a value with no option as it is', 'nowhere', 'nowhere'],
  ['nothing for no value', null, ''],
])('TextField of a read-only dropdown shows %s', (_name, value, shown) => {
  const { field, state, title } = getFixtureField('Region', 'form-schema.fields-record-readonly');
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <TextField
        {...field}
        source={state.source}
        value={value}
        onChange={vi.fn()}
        onBlur={vi.fn()}
        message={null}
        readOnly
        describedBy={undefined}
      />
    </>,
  );
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: title }).value).toBe(shown);
});

test('a disabled TextField cannot be typed in', async () => {
  const { state, title, onChange } = renderField(false, true);
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: title });
  await userEvent.type(input, 'x');
  expect(input.disabled).toBe(true);
  expect(onChange).not.toHaveBeenCalled();
  expect(input.value).toBe(state.value);
});
