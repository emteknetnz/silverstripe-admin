import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import DropdownField from '../DropdownField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const renderField = ({
  readOnly = false,
  hasEmptyDefault = false,
  isEmpty = false,
}: { readOnly?: boolean; hasEmptyDefault?: boolean; isEmpty?: boolean } = {}) => {
  const { field, state, title } = getFixtureField('Category');
  const data = hasEmptyDefault
    ? { ...field.data, hasEmptyDefault: true, emptyString: '(Choose one)' }
    : field.data;
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <DropdownField
        {...field}
        data={data}
        source={state.source}
        value={isEmpty ? null : state.value}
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

const getSelect = (title: string): HTMLSelectElement => {
  const select = screen.getByRole('combobox', { name: title });
  if (!(select instanceof HTMLSelectElement)) {
    throw new Error('Expected a select element');
  }
  return select;
};

test('DropdownField renders a select of the source options with the value selected', () => {
  const { field, state, title } = renderField();
  const select = getSelect(title);
  const options = screen.getAllByRole('option');
  const source = state.source ?? [];
  expect(select.tagName).toBe('SELECT');
  expect(select.id).toBe(field.id);
  expect(select.value).toBe(state.value);
  expect(select.disabled).toBe(false);
  expect(options.map((option) => option.textContent)).toEqual(source.map((option) => option.title));
  expect(
    options.map((option) => (option instanceof HTMLOptionElement ? option.value : null)),
  ).toEqual(source.map((option) => String(option.value)));
  expect(screen.getAllByText(title)).toHaveLength(1);
});

test('DropdownField calls onChange with the value of the chosen option', () => {
  const { state, title, onChange } = renderField();
  const chosen = state.source?.[2]?.value;
  fireEvent.change(getSelect(title), { target: { value: chosen } });
  expect(chosen).toBe('Gamma');
  expect(onChange.mock.calls).toEqual([[chosen]]);
});

test('DropdownField adds an empty first option when the schema asks for one', () => {
  const { state, title } = renderField({ hasEmptyDefault: true, isEmpty: true });
  const options = screen.getAllByRole('option');
  const source = state.source ?? [];
  expect(options).toHaveLength(source.length + 1);
  expect(options[0].textContent).toBe('(Choose one)');
  expect(options[0] instanceof HTMLOptionElement ? options[0].value : null).toBe('');
  expect(options.slice(1).map((option) => option.textContent)).toEqual(
    source.map((option) => option.title),
  );
  expect(getSelect(title).value).toBe('');
});

test('DropdownField with readOnly renders a disabled select', () => {
  const { state, title } = renderField({ readOnly: true });
  const select = getSelect(title);
  expect(select.disabled).toBe(true);
  expect(select.value).toBe(state.value);
});

test('DropdownField calls onBlur when the select loses focus', () => {
  const { title, onChange, onBlur } = renderField();
  fireEvent.blur(getSelect(title));
  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test('the recorded schemas name the DropdownField file', () => {
  cleanup();
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/DropdownField\.js(\?h=0{12})?$/;
  for (const fixture of ['form-schema.fields-record-edit', 'form-schema.fields-record-new']) {
    const { field } = getFixtureField('Category', fixture);
    expect(field.componentFile).toMatch(pattern);
  }
});

test('DropdownField sets aria-describedby on its control from describedBy, and nothing when undefined', () => {
  const { field, state, title } = getFixtureField('Category');
  const renderWith = (describedBy: string | undefined) =>
    render(
      <>
        <label htmlFor={field.id}>{title}</label>
        <DropdownField
          {...field}
          source={state.source}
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
  expect(screen.getByRole('combobox', { name: title }).getAttribute('aria-describedby')).toBe(
    'hint-a hint-b',
  );
  cleanup();
  renderWith(undefined);
  expect(screen.getByRole('combobox', { name: title }).getAttribute('aria-describedby')).toBeNull();
});
