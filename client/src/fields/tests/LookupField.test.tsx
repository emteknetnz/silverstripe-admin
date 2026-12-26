import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormField, StateOption } from '../../contract/types';
import LookupField from '../LookupField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const EDIT = 'form-schema.fields-record-edit';
const READONLY = 'form-schema.fields-record-readonly';
const CONTROL_ROLES = ['textbox', 'combobox', 'listbox', 'checkbox', 'radio', 'button'] as const;

const NUMBERED: StateOption[] = [
  { value: 1, title: 'First', disabled: false },
  { value: 2, title: 'Second', disabled: false },
  { value: 3, title: 'Third', disabled: false },
];

type RenderOptions = {
  value: unknown;
  source: StateOption[] | null | undefined;
  readOnly?: boolean;
  disabled?: boolean;
};

const renderLookup = (
  field: FormField,
  { value, source, readOnly = true, disabled }: RenderOptions,
) => {
  const onChange = vi.fn();
  const view = render(
    <LookupField
      {...field}
      {...(disabled === undefined ? {} : { disabled })}
      source={source}
      value={value}
      onChange={onChange}
      onBlur={vi.fn()}
      message={null}
      readOnly={readOnly}
      describedBy={undefined}
    />,
  );
  return { ...view, onChange };
};

const expectNoControl = (container: HTMLElement) => {
  expect(container.querySelectorAll('input, select, textarea, button')).toHaveLength(0);
  CONTROL_ROLES.forEach((role) => {
    expect(screen.queryAllByRole(role)).toHaveLength(0);
  });
};

const textOf = (field: FormField) => document.getElementById(field.id)?.textContent;

test('LookupField shows the recorded selected title and no control', () => {
  const { field, state } = getFixtureField('Grade');
  expect(state.value).toBe('B');
  const { container, onChange } = renderLookup(field, {
    value: state.value,
    source: state.source,
    readOnly: field.readOnly,
  });
  expect(document.getElementById(field.id)).not.toBeNull();
  expect(textOf(field)).toBe('B');
  expectNoControl(container);
  expect(onChange).not.toHaveBeenCalled();
});

test.each([
  { name: 'several values, in the order of the value', value: [3, 1], text: 'Third, First' },
  { name: 'a string ID against a number option', value: ['2'], text: 'Second' },
  { name: 'one number', value: 2, text: 'Second' },
  { name: 'one string', value: '3', text: 'Third' },
  { name: 'a value with no option', value: [3, 99], text: 'Third' },
])('LookupField joins the titles of $name', ({ value, text }) => {
  const { field } = getFixtureField('Grade');
  renderLookup(field, { value, source: NUMBERED });
  expect(textOf(field)).toBe(text);
});

test.each([
  { name: 'an empty string', value: '', hasSource: true },
  { name: 'null', value: null, hasSource: true },
  { name: 'an empty list', value: [], hasSource: true },
  { name: 'a value that matches no option', value: 'Z', hasSource: true },
  { name: 'no source', value: 'B', hasSource: false, source: undefined },
  { name: 'a null source', value: 'B', hasSource: false, source: null },
])('LookupField shows None for $name', ({ value, hasSource, source }) => {
  const { field, state } = getFixtureField('Grade');
  const { container } = renderLookup(field, { value, source: hasSource ? state.source : source });
  expect(textOf(field)).toBe('None');
  expectNoControl(container);
});

test('LookupField shows a title with markup as characters', () => {
  const { field } = getFixtureField('Grade');
  renderLookup(field, {
    value: 'x',
    source: [{ value: 'x', title: '<em>raw</em>', disabled: false }],
  });
  expect(screen.getByText('<em>raw</em>')).toBeTruthy();
  expect(document.querySelector('em')).toBeNull();
});

test('LookupField renders the same in its edit, read-only and disabled forms and on the recorded readonly form', () => {
  const { field, state } = getFixtureField('Grade');
  const readonly = getFixtureField('Grade', READONLY);
  expect(readonly.state.value).toBe('B');
  [
    { field, state, flags: { readOnly: false } },
    { field, state, flags: { readOnly: true } },
    { field, state, flags: { readOnly: false, disabled: true } },
    { field: readonly.field, state: readonly.state, flags: { readOnly: readonly.field.readOnly } },
  ].forEach((row) => {
    const { container, onChange } = renderLookup(row.field, {
      value: row.state.value,
      source: row.state.source,
      ...row.flags,
    });
    expect(textOf(row.field)).toBe('B');
    expectNoControl(container);
    expect(onChange).not.toHaveBeenCalled();
    cleanup();
  });
});

test.each([EDIT, 'form-schema.fields-record-new', READONLY])(
  'the recorded schema %s names the LookupField file and class',
  (fixture) => {
    const { field, state } = getFixtureField('Grade', fixture);
    expect(field.componentFile).toMatch(
      /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/LookupField\.js(\?h=0{12})?$/,
    );
    expect(field.fieldClass).toBe('SilverStripe\\Forms\\LookupField');
    expect(field.component).toBe('LookupField');
    expect(field.schemaType).toBe('MultiSelect');
    expect(field.readOnly).toBe(true);
    expect(field.title).toBe('Grade');
    expect(state.source).toEqual([
      { value: 'A', title: 'A', disabled: false },
      { value: 'B', title: 'B', disabled: false },
      { value: 'C', title: 'C', disabled: false },
    ]);
    if (fixture !== 'form-schema.fields-record-new') {
      expect(state.value).toBe('B');
    }
  },
);
