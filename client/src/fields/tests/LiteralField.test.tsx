/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- tests build a CastHtml value from a literal */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { CastHtml } from '../../contract/CastHtml';
import LiteralField from '../LiteralField';
import { getFixtureLeafById } from './fixtureField';

afterEach(cleanup);

const GROUP = 'form-schema.security-group';
const LITERAL_ID = 'Form_ApiForm_groups_1_';

const renderLiteral = (value: unknown) => {
  const { field } = getFixtureLeafById(LITERAL_ID, GROUP);
  return render(
    <LiteralField
      {...field}
      value={value}
      onChange={vi.fn()}
      onBlur={vi.fn()}
      message={null}
      readOnly={false}
      describedBy={undefined}
    />,
  );
};

test('LiteralField renders an html value as markup', () => {
  renderLiteral({
    html: '<p>Roles text <a href="admin/x" class="add-role">Manage roles</a></p>' as CastHtml,
  });
  expect(screen.getByRole('link', { name: 'Manage roles' }).getAttribute('href')).toBe('admin/x');
  expect(screen.getByText(/Roles text/)).toBeTruthy();
  expect(screen.queryByText(/<a href/)).toBeNull();
});

test('LiteralField renders the recorded roles literal', () => {
  const { state } = getFixtureLeafById(LITERAL_ID, GROUP);
  renderLiteral(state.value);
  expect(screen.getByRole('link', { name: 'Manage roles' })).toBeTruthy();
  expect(screen.getByText(/Roles are predefined sets of permissions/)).toBeTruthy();
});

test('LiteralField renders nothing for a value that is not html', () => {
  const first = renderLiteral(null);
  expect(first.container.textContent).toBe('');
  cleanup();
  const second = renderLiteral('');
  expect(second.container.textContent).toBe('');
});

test('the recorded group schema names the LiteralField file', () => {
  const { field } = getFixtureLeafById(LITERAL_ID, GROUP);
  expect(field.componentFile).toMatch(
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/LiteralField\.js(\?h=0{12})?$/,
  );
});

test('LiteralField renders an alert that PHP built', () => {
  renderLiteral({
    html: '<p class="alert alert-warning">This page type is obsolete</p>' as CastHtml,
  });
  const alert = screen.getByText('This page type is obsolete');
  expect(alert.tagName).toBe('P');
  expect(alert.className).toBe('alert alert-warning');
  expect(screen.queryByText(/<p/)).toBeNull();
});
