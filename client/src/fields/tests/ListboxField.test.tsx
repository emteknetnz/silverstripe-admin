import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import type { StateOption } from '../../contract/types';
import ListboxField from '../ListboxField';
import { getFixtureField, getFixtureLeafById } from './fixtureField';

afterEach(cleanup);

const MEMBER = 'form-schema.security-member';
const MEMBER_SELF = 'form-schema.security-member-self';
const GROUP = 'form-schema.security-group';
const ROLES_ID = 'Form_ApiForm_groups_1_Roles';
const TEAM = 'Editors > Editors team';

type RenderOptions = {
  source?: StateOption[];
  value?: unknown;
  readOnly?: boolean;
  describedBy?: string;
  roles?: boolean;
};

const renderField = ({
  source,
  value = [2],
  readOnly = false,
  describedBy,
  roles = false,
}: RenderOptions = {}) => {
  const { field, state } = roles
    ? getFixtureLeafById(ROLES_ID, GROUP)
    : getFixtureField('Groups', MEMBER);
  const title = roles ? 'Roles' : 'Groups';
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <label htmlFor={field.id}>{title}</label>
      <ListboxField
        {...field}
        source={source ?? state.source}
        value={value}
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

const getInput = (title = 'Groups'): HTMLInputElement =>
  screen.getByRole<HTMLInputElement>('combobox', { name: title });

const openMenu = (title = 'Groups') => {
  const input = getInput(title);
  act(() => input.focus());
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  return input;
};

const removeNames = (): string[] =>
  screen
    .queryAllByRole('button', { name: /^Remove / })
    .map((button) => button.getAttribute('aria-label') ?? '');

const optionTexts = (): string[] =>
  screen.queryAllByRole('option').map((option) => option.textContent ?? '');

test('ListboxField labels its input with the field ID and shows the chosen value', () => {
  const { field } = renderField();
  const input = getInput();
  expect(input.id).toBe(field.id);
  expect(input.id).toBe('Form_ApiForm_members_1_Groups');
  expect(input.tagName).toBe('INPUT');
  expect(input.disabled).toBe(false);
  expect(screen.getByText(TEAM)).toBeTruthy();
  expect(removeNames()).toEqual([`Remove ${TEAM}`]);
});

test('ListboxField offers the source items not yet chosen in source order, and shows the chosen in value order', () => {
  const { onChange } = renderField({ value: [3, 1] });
  expect(removeNames()).toEqual(['Remove Site administrators', 'Remove Editors']);
  openMenu();
  expect(optionTexts()).toEqual(['ADMIN group', TEAM]);
  expect(onChange).not.toHaveBeenCalled();
});

test('ListboxField sends the list with a keyboard choice added and keeps focus on the input', () => {
  const { onChange } = renderField();
  const input = openMenu();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onChange.mock.calls).toEqual([[[2, 6]]]);
  expect(document.activeElement).toBe(input);
});

test('ListboxField sends the list with a clicked option at the end', async () => {
  const { onChange } = renderField();
  openMenu();
  await userEvent.click(screen.getByRole('option', { name: 'Site administrators' }));
  expect(onChange.mock.calls).toEqual([[[2, 3]]]);
});

test.each([
  { value: '', name: 'an empty string' },
  { value: null, name: 'null' },
])(
  'ListboxField with $name as its value chooses nothing and a choice sends a list of one',
  async ({ value }) => {
    const { onChange } = renderField({ value });
    expect(removeNames()).toHaveLength(0);
    openMenu();
    expect(optionTexts()).toEqual(['ADMIN group', 'Editors', TEAM, 'Site administrators']);
    await userEvent.click(screen.getByRole('option', { name: 'Editors' }));
    expect(onChange.mock.calls).toEqual([[[1]]]);
  },
);

test('ListboxField sends the list without a value removed by its button or by Backspace', async () => {
  const first = renderField();
  await userEvent.click(screen.getByRole('button', { name: `Remove ${TEAM}` }));
  expect(first.onChange.mock.calls).toEqual([[[]]]);
  cleanup();
  const second = renderField({ value: [3, 1] });
  const input = getInput();
  act(() => input.focus());
  fireEvent.keyDown(input, { key: 'Backspace' });
  expect(second.onChange.mock.calls).toEqual([[[3]]]);
});

test('ListboxField cannot choose a disabled option', async () => {
  const first = renderField({ roles: true, value: [] });
  const input = openMenu('Roles');
  expect(screen.getByRole('option', { name: 'Writers' })).toBeTruthy();
  await userEvent.click(screen.getByRole('option', { name: 'Writers' }));
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(first.onChange).not.toHaveBeenCalled();
  cleanup();
  const source = getFixtureField('Groups', MEMBER).state.source ?? [];
  const second = renderField({
    source: source.map((item) => (item.value === 6 ? { ...item, disabled: true } : item)),
  });
  const secondInput = openMenu();
  await userEvent.click(screen.getByRole('option', { name: 'ADMIN group' }));
  expect(second.onChange).not.toHaveBeenCalled();
  fireEvent.keyDown(secondInput, { key: 'Enter' });
  expect(second.onChange).not.toHaveBeenCalled();
  fireEvent.keyDown(secondInput, { key: 'ArrowDown' });
  fireEvent.keyDown(secondInput, { key: 'Enter' });
  expect(second.onChange.mock.calls).toEqual([[[2, 1]]]);
});

test('ListboxField with readOnly disables the input and sends nothing', async () => {
  const { onChange } = renderField({ readOnly: true });
  const input = getInput();
  expect(input.disabled).toBe(true);
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Backspace' });
  await userEvent.click(screen.getByText(TEAM));
  expect(screen.queryAllByRole('option')).toHaveLength(0);
  expect(screen.getByText(TEAM)).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
});

test.each([
  { describedBy: 'hint-a hint-b', value: [2], expected: 'hint-a hint-b' },
  { describedBy: 'hint-a hint-b', value: [], expected: 'hint-a hint-b' },
  { describedBy: undefined, value: [2], expected: null },
  { describedBy: undefined, value: [], expected: null },
])(
  'ListboxField puts only describedBy in aria-describedby ($describedBy, value $value)',
  ({ describedBy, value, expected }) => {
    renderField({ describedBy, value });
    expect(getInput().getAttribute('aria-describedby')).toBe(expected);
  },
);

test('ListboxField calls onBlur once when the input is left', () => {
  const { onBlur, onChange } = renderField();
  const input = getInput();
  fireEvent.focus(input);
  fireEvent.blur(input);
  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test('the recorded schemas name the ListboxField file', () => {
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/ListboxField\.js(\?h=0{12})?$/;
  expect(getFixtureField('Groups', MEMBER).field.componentFile).toMatch(pattern);
  expect(getFixtureField('Groups', MEMBER_SELF).field.componentFile).toMatch(pattern);
  expect(getFixtureLeafById(ROLES_ID, GROUP).field.componentFile).toMatch(pattern);
});
