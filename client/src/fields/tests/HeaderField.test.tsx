/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- tests build an html title from a literal */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormField, FormSchemaAnswer } from '../../contract/types';
import { readFixture } from '../../contract/tests/readFixture';
import { FormHost, fieldImporter } from '../../containers/AdminShell/form/tests/formHarness';
import { SchemaForm } from '../../containers/AdminShell/form/SchemaForm';
import HeaderField from '../HeaderField';
import { getFixtureField } from './fixtureField';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

const EDIT = 'form-schema.fields-record-edit';
const FILE_PATTERN =
  /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/HeaderField\.js(\?h=0{12})?$/;

const renderHeader = (field: FormField, state: { value: unknown }, flags = {}) =>
  render(
    <HeaderField
      {...field}
      value={state.value}
      onChange={vi.fn()}
      onBlur={vi.fn()}
      message={null}
      readOnly={false}
      describedBy={undefined}
      {...flags}
    />,
  );

test('HeaderField renders its title as a heading at its recorded level in all three forms', () => {
  const { field, state } = getFixtureField('KindsHeader');
  [{}, { readOnly: true }, { disabled: true }].forEach((flags) => {
    const { container } = renderHeader(field, state, flags);
    const heading = screen.getByRole('heading', { level: 3, name: 'Other kinds' });
    expect(heading.id).toBe(field.id);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(container.querySelectorAll('label, input, select, textarea, button')).toHaveLength(0);
    cleanup();
  });
});

test.each([
  { headingLevel: 1, expected: 1 },
  { headingLevel: 4, expected: 4 },
  { headingLevel: 6, expected: 6 },
  { headingLevel: 0, expected: 2 },
  { headingLevel: 7, expected: 2 },
  { headingLevel: 2.5, expected: 2 },
  { headingLevel: '3', expected: 2 },
  { headingLevel: null, expected: 2 },
])(
  'HeaderField takes the level $expected from a headingLevel of $headingLevel',
  ({ headingLevel, expected }) => {
    const { field, state } = getFixtureField('KindsHeader');
    renderHeader({ ...field, data: { ...field.data, headingLevel } }, state);
    expect(screen.getByRole('heading', { level: expected, name: 'Other kinds' })).toBeTruthy();
    expect(screen.getAllByRole('heading')).toHaveLength(1);
  },
);

test('HeaderField renders an h2 for a data with no headingLevel key', () => {
  const { field, state } = getFixtureField('KindsHeader');
  const data = { ...field.data };
  delete data.headingLevel;
  renderHeader({ ...field, data }, state);
  expect(screen.getByRole('heading', { level: 2, name: 'Other kinds' })).toBeTruthy();
  expect(screen.getAllByRole('heading')).toHaveLength(1);
});

test('HeaderField renders an html title as markup and a plain title as text', () => {
  const { field, state } = getFixtureField('KindsHeader');
  renderHeader({ ...field, title: { html: 'Other <em>kinds</em>' } as FormField['title'] }, state);
  const heading = screen.getByRole('heading', { level: 3 });
  expect(heading.querySelector('em')?.textContent).toBe('kinds');
  expect(screen.queryByText(/<em>/)).toBeNull();
  cleanup();
  renderHeader({ ...field, title: 'Other <em>kinds</em>' }, state);
  expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Other <em>kinds</em>');
  expect(document.querySelector('em')).toBeNull();
});

test.each([
  'form-schema.fields-record-edit',
  'form-schema.fields-record-new',
  'form-schema.fields-record-readonly',
])('the recorded schema %s names the HeaderField file, class and level', (fixture) => {
  const { field } = getFixtureField('KindsHeader', fixture);
  expect(field.componentFile).toMatch(FILE_PATTERN);
  expect(field.fieldClass).toBe('SilverStripe\\Forms\\HeaderField');
  expect(field.component).toBe('HeaderField');
  expect(field.schemaType).toBe('Structural');
  expect(field.data.headingLevel).toBe(3);
  expect(field.title).toBe('Other kinds');
  if (fixture.endsWith('readonly')) {
    expect(field.readOnly).toBe(true);
  }
});

test('SchemaForm shows the title of a header and of a label once, through their own components', async () => {
  const answer = readFixture<FormSchemaAnswer>(EDIT);
  const header = getFixtureField('KindsHeader');
  const note = getFixtureField('KindsNote');
  const preview = getFixtureField('Preview');
  render(
    <FormHost answer={answer}>
      <SchemaForm schema={answer} importer={fieldImporter} />
    </FormHost>,
  );
  fireEvent.click(await screen.findByRole('tab', { name: 'Kinds' }));
  await screen.findByRole('heading', { name: 'Other kinds' });
  const headings = screen.getAllByText('Other kinds');
  expect(headings).toHaveLength(1);
  expect(headings[0]?.tagName).toBe('H3');
  const labels = screen.getAllByText('Every other kind of field');
  expect(labels).toHaveLength(1);
  expect(labels[0]?.tagName).toBe('LABEL');
  expect(labels[0]?.hasAttribute('for')).toBe(false);
  const labelTargets = Array.from(document.querySelectorAll('label')).map((label) => label.htmlFor);
  expect(labelTargets).not.toContain(header.field.id);
  expect(labelTargets).not.toContain(note.field.id);
  const previewLabel = screen.getByText('Preview');
  expect(previewLabel.tagName).toBe('LABEL');
  expect((previewLabel as HTMLLabelElement).htmlFor).toBe(preview.field.id);
});
