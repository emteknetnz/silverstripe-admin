import { expect, test } from 'vitest';
import type { FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import { buildDefaultValues } from '../recordValues';

test('buildDefaultValues gives the group Permissions its own list, and no structural or unnamed key', () => {
  const values = buildDefaultValues(readFixture<FormSchemaAnswer>('form-schema.security-group'));
  expect(values).toEqual({
    Title: 'Editors team',
    ParentID: 1,
    Description: '',
    Permissions: [],
    Roles: [],
    ID: 2,
  });
  expect(Object.keys(values)).not.toContain('');
  expect(Object.keys(values)).not.toContain('Members');
});

test('buildDefaultValues over the role form holds the checked codes', () => {
  expect(buildDefaultValues(readFixture<FormSchemaAnswer>('form-schema.security-role'))).toEqual({
    Title: 'Writers',
    OnlyAdminCanApply: false,
    Codes: ['CMS_ACCESS_CMSMain'],
  });
});

test('buildDefaultValues leaves out a relation grid and a layout entry', () => {
  const relations = buildDefaultValues(
    readFixture<FormSchemaAnswer>('form-schema.fields-record-relations'),
  );
  expect(relations).toEqual({
    Title: 'First record',
    Description: '',
    IsAvailable: false,
    Category: 'Alpha',
    Stock: 0,
  });
  expect(Object.keys(relations)).not.toContain('Rows');
  expect(Object.keys(relations)).not.toContain('Tags');
  const layout = buildDefaultValues(
    readFixture<FormSchemaAnswer>('form-schema.fields-record-layout'),
  );
  expect(layout).toEqual({ Title: '' });
  expect(Object.keys(layout)).not.toContain('Area');
});

test('buildDefaultValues on the plain edit form holds one value per field', () => {
  expect(
    buildDefaultValues(readFixture<FormSchemaAnswer>('form-schema.fields-record-edit')),
  ).toEqual({
    Title: 'First record',
    Description: 'The first record',
    IsAvailable: true,
    Category: 'Beta',
    Stock: 5,
  });
});
