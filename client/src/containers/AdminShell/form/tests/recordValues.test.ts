import { expect, test } from 'vitest';
import type { FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import { buildDefaultValues } from '../recordValues';

test('buildDefaultValues gives the group Permissions its own list, and no structural or unnamed key', () => {
  const values = buildDefaultValues(readFixture<FormSchemaAnswer>('form-schema.security-group'));
  expect(values).toEqual({
    Title: 'Editors team',
    ParentID: 2,
    Description: '',
    Permissions: [],
    Roles: [],
    ID: 1,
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
    Code: '',
    Supplier: '',
    Colour: '',
    Finish: '',
    Warranty: '',
    Delivery: '',
    PostCode: '',
    PickupStore: '',
    Email: '',
    FeaturedTag: 0,
    Website: '',
    Cost: 0,
    ListPrice: { Currency: null, Amount: 0 },
    Grade: 'A',
    ImageID: 0,
    Files: [],
    Shipping: 'Standard',
    Region: '',
    ReleaseDate: '',
    OpensAt: '',
    LastChecked: '',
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
    Code: '',
    Supplier: '',
    Colour: 'Blue',
    Finish: 'Gloss',
    Warranty: 'Two years',
    Delivery: 'pickup',
    PostCode: '',
    PickupStore: 'Jig store',
    Email: 'first@example.com',
    FeaturedTag: 0,
    Website: 'https://example.com',
    Cost: 12.5,
    ListPrice: { Currency: 'NZD', Amount: 20 },
    Grade: 'B',
    ImageID: 2,
    Files: [],
    Shipping: 'Express',
    Region: 'south',
    ReleaseDate: '2026-03-04',
    OpensAt: '09:30:15',
    LastChecked: '2026-03-04 10:20:30',
  });
});
