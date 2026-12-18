import { expect, test } from 'vitest';
import { decodeName, encodeName } from '../names';

const NAMES = [
  'Title',
  'Meta.Title',
  'Tags[]',
  'a.b[0].c',
  'Already__dot__Encoded',
  'a~b',
  'a%2Eb',
  'a_b',
  '',
];

test.each(NAMES)('the name %j round-trips and its encoding holds no path character', (name) => {
  const encoded = encodeName(name);
  expect(decodeName(encoded)).toBe(name);
  expect(encoded).not.toMatch(/[.[\]]/);
});

test('the encoded names are pairwise distinct', () => {
  expect(new Set(NAMES.map(encodeName)).size).toBe(NAMES.length);
});
