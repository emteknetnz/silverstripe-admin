/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- tests build an html title from a literal */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormField } from '../../contract/types';
import LabelField from '../LabelField';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const renderLabel = (field: FormField, state: { value: unknown }, flags = {}) =>
  render(
    <LabelField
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

test('LabelField renders its title in a label with no for attribute and no control in all three forms', () => {
  const { field, state } = getFixtureField('KindsNote');
  [{}, { readOnly: true }, { disabled: true }].forEach((flags) => {
    const { container } = renderLabel(field, state, flags);
    const label = screen.getByText('Every other kind of field');
    expect(label.tagName).toBe('LABEL');
    expect(label.hasAttribute('for')).toBe(false);
    expect(container.querySelectorAll('label')).toHaveLength(1);
    expect(container.querySelectorAll('input, select, textarea, button')).toHaveLength(0);
    cleanup();
  });
});

test('LabelField renders an html title as markup and a plain title as text', () => {
  const { field, state } = getFixtureField('KindsNote');
  const { container } = renderLabel(
    { ...field, title: { html: 'Every <em>other</em> kind' } as FormField['title'] },
    state,
  );
  expect(container.querySelector('label em')?.textContent).toBe('other');
  cleanup();
  const plain = renderLabel({ ...field, title: 'Every <em>other</em> kind' }, state);
  expect(plain.container.querySelector('label')?.textContent).toBe('Every <em>other</em> kind');
  expect(document.querySelector('em')).toBeNull();
});

test.each([
  'form-schema.fields-record-edit',
  'form-schema.fields-record-new',
  'form-schema.fields-record-readonly',
])('the recorded schema %s names the LabelField file and class', (fixture) => {
  const { field } = getFixtureField('KindsNote', fixture);
  expect(field.componentFile).toMatch(
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/LabelField\.js(\?h=0{12})?$/,
  );
  expect(field.fieldClass).toBe('SilverStripe\\Forms\\LabelField');
  expect(field.component).toBe('LabelField');
  expect(field.schemaType).toBe('Structural');
  expect(field.title).toBe('Every other kind of field');
});
