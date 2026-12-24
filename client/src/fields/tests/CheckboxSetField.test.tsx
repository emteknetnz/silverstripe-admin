import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import type { StateOption } from '../../contract/types';
import CheckboxSetField from '../CheckboxSetField';
import { getFixtureField, getFixtureLeafById } from './fixtureField';

afterEach(cleanup);

const GROUP = 'form-schema.security-group';
const ROLE = 'form-schema.security-role';
const PERMISSIONS_ID = 'Form_ApiForm_groups_1_Permissions';
const ADMIN = 'Administrator: Full administrative rights';
const PAGES = "CMS Access: Access to 'Pages' section";
const FILES = "CMS Access: Access to 'Files' section";
const EDIT_FILES = 'Content permissions: Edit any file';
const PAGES_REASON = 'inherited from role "Writers" on group "Editors"';
const FILES_REASON = 'inherited from group "Editors"';

type RenderOptions = {
  source?: StateOption[];
  value?: unknown;
  readOnly?: boolean;
  describedBy?: string;
};

const renderGroup = ({ source, value = [], readOnly = false, describedBy }: RenderOptions = {}) => {
  const { field, state } = getFixtureLeafById(PERMISSIONS_ID, GROUP);
  const onChange = vi.fn();
  render(
    <CheckboxSetField
      {...field}
      source={source ?? state.source}
      value={value}
      onChange={onChange}
      onBlur={vi.fn()}
      message={null}
      readOnly={readOnly}
      describedBy={describedBy}
    />,
  );
  return { field, source: source ?? state.source ?? [], onChange };
};

const getBox = (name: string): HTMLInputElement =>
  screen.getByRole<HTMLInputElement>('checkbox', { name });

const withItem = (source: StateOption[], value: string, changes: Partial<StateOption>) =>
  source.map((item) => (item.value === value ? { ...item, ...changes } : item));

const getGroupSource = (): StateOption[] =>
  getFixtureLeafById(PERMISSIONS_ID, GROUP).state.source ?? [];

const tokensOf = (box: HTMLElement): string[] =>
  (box.getAttribute('aria-describedby') ?? '').split(' ').filter((token) => token !== '');

test('CheckboxSetField renders one labelled checkbox per source item, in order, inside a named group', () => {
  const { field, state } = getFixtureField('Codes', ROLE);
  const source = state.source ?? [];
  render(
    <CheckboxSetField
      {...field}
      source={source}
      value={state.value}
      onChange={vi.fn()}
      onBlur={vi.fn()}
      message={null}
      readOnly={false}
      describedBy={undefined}
    />,
  );
  const group = screen.getByRole('group', { name: 'Permissions' });
  const boxes = screen.getAllByRole<HTMLInputElement>('checkbox');
  expect(boxes).toHaveLength(source.length);
  expect(within(group).getAllByRole('checkbox')).toHaveLength(source.length);
  expect(boxes.map((box) => box.id)).toEqual(source.map((item) => getBox(item.title).id));
  expect(boxes.map((box) => box.id)).toEqual(source.map((item) => `${field.id}_${item.value}`));
  expect(boxes.filter((box) => box.checked).map((box) => box.id)).toEqual([
    `${field.id}_CMS_ACCESS_CMSMain`,
  ]);
  expect(getBox(PAGES).checked).toBe(true);
  expect(boxes.some((box) => box.disabled)).toBe(false);
});

test.each([
  { value: [], name: 'an empty list' },
  { value: '', name: 'an empty string' },
  { value: null, name: 'null' },
])('CheckboxSetField checks and disables the inherited items for $name', ({ value }) => {
  renderGroup({ value });
  for (const item of getGroupSource()) {
    const box = getBox(item.title);
    const isInherited = [PAGES, FILES].includes(item.title);
    expect(box.checked).toBe(isInherited);
    expect(box.disabled).toBe(isInherited);
  }
  expect(getBox(PAGES).checked).toBe(true);
  expect(getBox(FILES).disabled).toBe(true);
});

test('CheckboxSetField describes an inherited checkbox with its reasons', () => {
  renderGroup();
  const reasonOf = (name: string) => {
    const [id] = tokensOf(getBox(name));
    return document.getElementById(id)?.textContent;
  };
  expect(reasonOf(PAGES)).toBe(PAGES_REASON);
  expect(reasonOf(FILES)).toBe(FILES_REASON);
  expect(screen.getByText(FILES_REASON)).toBeTruthy();
  expect(getBox(ADMIN).getAttribute('aria-describedby')).toBeNull();
});

test('CheckboxSetField joins several reasons with a semicolon and a space', () => {
  renderGroup({
    source: withItem(getGroupSource(), 'ADMIN', {
      disabled: true,
      inherited: ['inherited from group "A"', 'inherited from role "B"'],
    }),
  });
  const admin = getBox(ADMIN);
  expect(admin.checked).toBe(true);
  expect(admin.disabled).toBe(true);
  expect(document.getElementById(tokensOf(admin)[0])?.textContent).toBe(
    'inherited from group "A"; inherited from role "B"',
  );
});

test('CheckboxSetField sends only the direct codes, in source order, when a box is toggled', () => {
  const first = renderGroup({ value: ['SITETREE_VIEW_ALL'] });
  fireEvent.click(getBox(ADMIN));
  expect(first.onChange.mock.calls).toEqual([[['ADMIN', 'SITETREE_VIEW_ALL']]]);
  cleanup();
  const second = renderGroup({ value: ['SITETREE_VIEW_ALL', 'ADMIN'] });
  fireEvent.click(getBox(EDIT_FILES));
  expect(second.onChange.mock.calls).toEqual([[['ADMIN', 'FILE_EDIT_ALL', 'SITETREE_VIEW_ALL']]]);
  cleanup();
  const third = renderGroup({ value: ['ADMIN', 'SITETREE_VIEW_ALL'] });
  fireEvent.click(getBox(ADMIN));
  expect(third.onChange.mock.calls).toEqual([[['SITETREE_VIEW_ALL']]]);
  for (const call of [...first.onChange.mock.calls, ...second.onChange.mock.calls]) {
    expect(call[0]).not.toContain('CMS_ACCESS_CMSMain');
    expect(call[0]).not.toContain('CMS_ACCESS_AssetAdmin');
  }
});

test('CheckboxSetField keeps a checked direct code that is disabled in what a toggle sends', () => {
  const { onChange } = renderGroup({
    source: withItem(getGroupSource(), 'ADMIN', { disabled: true }),
    value: ['ADMIN'],
  });
  const admin = getBox(ADMIN);
  expect(admin.checked).toBe(true);
  expect(admin.disabled).toBe(true);
  fireEvent.click(getBox(EDIT_FILES));
  expect(onChange.mock.calls).toEqual([[['ADMIN', 'FILE_EDIT_ALL']]]);
});

test('CheckboxSetField sends nothing when an inherited box is clicked', async () => {
  const { onChange } = renderGroup();
  await userEvent.click(getBox(PAGES));
  expect(onChange).not.toHaveBeenCalled();
  expect(getBox(PAGES).checked).toBe(true);
});

test('CheckboxSetField with readOnly disables every box and keeps its checks', async () => {
  const { onChange } = renderGroup({ readOnly: true, value: ['ADMIN'] });
  await userEvent.click(getBox(ADMIN));
  const boxes = screen.getAllByRole<HTMLInputElement>('checkbox');
  expect(boxes.every((box) => box.disabled)).toBe(true);
  expect(
    getGroupSource()
      .filter((item) => getBox(item.title).checked)
      .map((item) => item.title),
  ).toEqual([ADMIN, PAGES, FILES]);
  expect(onChange).not.toHaveBeenCalled();
});

test('CheckboxSetField sets describedBy on every checkbox, with the reason of an inherited one', () => {
  renderGroup({ describedBy: 'hint-a hint-b' });
  expect(tokensOf(getBox(ADMIN))).toEqual(expect.arrayContaining(['hint-a', 'hint-b']));
  const pagesTokens = tokensOf(getBox(PAGES));
  expect(pagesTokens).toEqual(expect.arrayContaining(['hint-a', 'hint-b']));
  const reasonIds = pagesTokens.filter(
    (token) => document.getElementById(token)?.textContent === PAGES_REASON,
  );
  expect(reasonIds).toHaveLength(1);
});

test('the recorded schemas name the CheckboxSetField file', () => {
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/CheckboxSetField\.js(\?h=0{12})?$/;
  expect(getFixtureLeafById(PERMISSIONS_ID, GROUP).field.componentFile).toMatch(pattern);
  expect(getFixtureField('Codes', ROLE).field.componentFile).toMatch(pattern);
});
