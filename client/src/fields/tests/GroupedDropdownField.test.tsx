import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { StateOption } from '../../contract/types';
import GroupedDropdownField from '../GroupedDropdownField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const NUMBERS: StateOption[] = [
  { value: 1, title: 'One', disabled: false, group: 'Numbers' },
  { value: 2, title: 'Two', disabled: false, group: 'Numbers' },
];

type RenderOptions = {
  source?: StateOption[] | null;
  value?: unknown;
  readOnly?: boolean;
  disabled?: boolean;
  describedBy?: string;
  hasEmptyDefault?: boolean;
};

const renderField = (options: RenderOptions = {}) => {
  const { field, state, title } = getFixtureField('Region');
  const data = options.hasEmptyDefault
    ? { ...field.data, hasEmptyDefault: true, emptyString: '(Choose one)' }
    : field.data;
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <GroupedDropdownField
        {...field}
        data={data}
        disabled={options.disabled ?? field.disabled}
        source={'source' in options ? options.source : state.source}
        value={'value' in options ? options.value : state.value}
        onChange={onChange}
        onBlur={onBlur}
        message={null}
        readOnly={options.readOnly ?? false}
        describedBy={options.describedBy}
      />
    </>,
  );
  return { field, state, title, onChange, onBlur };
};

const getSelect = (): HTMLSelectElement => {
  const select = screen.getByRole('combobox', { name: 'Region' });
  if (!(select instanceof HTMLSelectElement)) {
    throw new Error('Expected a select element');
  }
  return select;
};

const describeChild = (child: Element): unknown => {
  if (child instanceof HTMLOptGroupElement) {
    return { group: child.label, options: [...child.children].map(describeChild) };
  }
  if (child instanceof HTMLOptionElement) {
    return { option: child.textContent, value: child.value };
  }
  return child.tagName;
};

const REGION_GROUPS = [
  {
    group: 'Europe',
    options: [
      { option: 'North', value: 'north' },
      { option: 'South', value: 'south' },
    ],
  },
  {
    group: 'Asia',
    options: [
      { option: 'East', value: 'east' },
      { option: 'West', value: 'west' },
    ],
  },
];

test('GroupedDropdownField renders a select with one optgroup per group, with the value selected', () => {
  const { field } = renderField();
  const select = getSelect();
  expect(select.id).toBe(field.id);
  expect(select.value).toBe('south');
  expect(select.disabled).toBe(false);
  const groups = screen.getAllByRole('group');
  expect(groups).toHaveLength(2);
  expect(
    groups.map((group) => (group instanceof HTMLOptGroupElement ? group.label : null)),
  ).toEqual(['Europe', 'Asia']);
  expect([...select.children].map(describeChild)).toEqual(REGION_GROUPS);
  expect(screen.getAllByText('Region')).toHaveLength(1);
});

test('GroupedDropdownField sends the chosen option value, keeping its type', () => {
  const first = renderField();
  fireEvent.change(getSelect(), { target: { value: 'east' } });
  expect(first.onChange.mock.calls).toEqual([['east']]);
  cleanup();
  const second = renderField({ source: NUMBERS, value: 1 });
  fireEvent.change(getSelect(), { target: { value: '2' } });
  expect(second.onChange.mock.calls).toEqual([[2]]);
});

test('GroupedDropdownField places ungrouped options in the select and groups consecutive runs', () => {
  renderField({
    source: [
      { value: 'any', title: 'Anywhere', disabled: false },
      { value: 'north', title: 'North', disabled: false, group: 'Europe' },
      { value: 'south', title: 'South', disabled: false, group: 'Europe' },
      { value: 'east', title: 'East', disabled: false, group: 'Asia' },
    ],
    value: 'any',
  });
  const select = getSelect();
  expect([...select.children].map(describeChild)).toEqual([
    { option: 'Anywhere', value: 'any' },
    {
      group: 'Europe',
      options: [
        { option: 'North', value: 'north' },
        { option: 'South', value: 'south' },
      ],
    },
    { group: 'Asia', options: [{ option: 'East', value: 'east' }] },
  ]);
  expect(select.value).toBe('any');
});

test('GroupedDropdownField adds an empty first option when the schema asks for one', () => {
  renderField({ hasEmptyDefault: true, value: null });
  const select = getSelect();
  expect([...select.children].map(describeChild)).toEqual([
    { option: '(Choose one)', value: '' },
    ...REGION_GROUPS,
  ]);
  expect(select.value).toBe('');
});

test('GroupedDropdownField matches the value as a string', () => {
  renderField({ source: NUMBERS, value: '2' });
  expect(getSelect().value).toBe('2');
});

test('GroupedDropdownField disables only an option whose disabled is true', () => {
  const { state } = getFixtureField('Region');
  renderField({
    source: (state.source ?? []).map((item) =>
      item.value === 'east' ? { ...item, disabled: true } : item,
    ),
  });
  expect(
    screen
      .getAllByRole<HTMLOptionElement>('option')
      .map((option) => [option.textContent, option.disabled]),
  ).toEqual([
    ['North', false],
    ['South', false],
    ['East', true],
    ['West', false],
  ]);
});

test.each([
  { name: 'readOnly', readOnly: true, disabled: false },
  { name: 'disabled', readOnly: false, disabled: true },
])('GroupedDropdownField renders a disabled select when $name', (options) => {
  renderField(options);
  const select = getSelect();
  expect(select.disabled).toBe(true);
  expect(select.value).toBe('south');
});

test('GroupedDropdownField sets aria-describedby on its control from describedBy, and nothing when undefined', () => {
  renderField({ describedBy: 'hint-a hint-b' });
  expect(getSelect().getAttribute('aria-describedby')).toBe('hint-a hint-b');
  cleanup();
  renderField({ describedBy: undefined });
  expect(getSelect().getAttribute('aria-describedby')).toBeNull();
});

test('GroupedDropdownField calls onBlur when the select loses focus, and not onChange', () => {
  const { onChange, onBlur } = renderField();
  fireEvent.blur(getSelect());
  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test.each([
  { fixture: 'form-schema.fields-record-edit' },
  { fixture: 'form-schema.fields-record-new' },
])(
  'the recorded schema $fixture serves Region as a grouped dropdown with a flat source',
  ({ fixture }) => {
    const { field, state, title } = getFixtureField('Region', fixture);
    expect(field.componentFile).toMatch(
      /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/GroupedDropdownField\.js(\?h=0{12})?$/,
    );
    expect(field.fieldClass).toBe('SilverStripe\\Forms\\GroupedDropdownField');
    expect(field.schemaType).toBe('SingleSelect');
    expect(title).toBe('Region');
    expect(state.source).toEqual([
      { value: 'north', title: 'North', disabled: false, group: 'Europe' },
      { value: 'south', title: 'South', disabled: false, group: 'Europe' },
      { value: 'east', title: 'East', disabled: false, group: 'Asia' },
      { value: 'west', title: 'West', disabled: false, group: 'Asia' },
    ]);
    if (fixture === 'form-schema.fields-record-edit') {
      expect(state.value).toBe('south');
    }
  },
);
