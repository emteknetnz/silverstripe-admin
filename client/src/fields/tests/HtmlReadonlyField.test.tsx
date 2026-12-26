import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormField } from '../../contract/types';
import HtmlReadonlyField from '../HtmlReadonlyField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const PREVIEW_VALUE = { html: '<p>Ships <strong>fast</strong></p>' };

const renderPreview = (field: FormField, value: unknown, flags = {}) =>
  render(
    <HtmlReadonlyField
      {...field}
      value={value}
      onChange={vi.fn()}
      onBlur={vi.fn()}
      message={null}
      readOnly={false}
      describedBy={undefined}
      {...flags}
    />,
  );

test('HtmlReadonlyField renders its recorded cast html as markup', () => {
  const { field, state } = getFixtureField('Preview');
  expect(state.value).toEqual(PREVIEW_VALUE);
  renderPreview(field, state.value);
  const holder = document.getElementById(field.id);
  expect(holder?.querySelector('strong')?.textContent).toBe('fast');
  expect(holder?.querySelector('p')?.textContent).toBe('Ships fast');
  expect(screen.queryByText(/<strong>/)).toBeNull();
});

test('HtmlReadonlyField escapes a plain text value', () => {
  const { field } = getFixtureField('Preview');
  renderPreview(field, '<em>raw</em>');
  expect(screen.getByText('<em>raw</em>')).toBeTruthy();
  expect(document.querySelector('em')).toBeNull();
});

test.each([
  { name: 'null', value: null },
  { name: 'undefined', value: undefined },
  { name: 'a number', value: 42 },
  { name: 'an empty object', value: {} },
  { name: 'an object with a non-string html', value: { html: 7 } },
])('HtmlReadonlyField renders nothing for $name', ({ value }) => {
  const { field } = getFixtureField('Preview');
  const { container } = renderPreview(field, value);
  expect(container.textContent).toBe('');
  const elements = Array.from(container.querySelectorAll('*'));
  expect(elements.every((element) => element.id === field.id)).toBe(true);
});

test('HtmlReadonlyField renders the same in its read-only and disabled forms and on the recorded readonly form', () => {
  const { field, state } = getFixtureField('Preview');
  const readonly = getFixtureField('Preview', 'form-schema.fields-record-readonly');
  expect(readonly.state.value).toEqual(PREVIEW_VALUE);
  [
    { field, value: state.value, flags: { readOnly: true } },
    { field, value: state.value, flags: { disabled: true } },
    { field: readonly.field, value: readonly.state.value, flags: {} },
  ].forEach((row) => {
    renderPreview(row.field, row.value, row.flags);
    expect(document.getElementById(row.field.id)?.querySelector('strong')?.textContent).toBe(
      'fast',
    );
    expect(document.querySelectorAll('input, textarea, button')).toHaveLength(0);
    cleanup();
  });
});

test.each([
  'form-schema.fields-record-edit',
  'form-schema.fields-record-new',
  'form-schema.fields-record-readonly',
])('the recorded schema %s names the HtmlReadonlyField file and class', (fixture) => {
  const { field, state } = getFixtureField('Preview', fixture);
  expect(field.componentFile).toMatch(
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/HtmlReadonlyField\.js(\?h=0{12})?$/,
  );
  expect(field.fieldClass).toBe('SilverStripe\\Forms\\HTMLReadonlyField');
  expect(field.component).toBe('HtmlReadonlyField');
  expect(field.schemaType).toBe('Structural');
  expect(field.title).toBe('Preview');
  if (fixture.endsWith('new')) {
    expect(state.value).toEqual(PREVIEW_VALUE);
  }
});
