import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import type { Menu } from '../types';
import { readFixture } from './readFixture';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtureDir = path.resolve(here, '../../../../tests/fixtures/api');

test('readFixture reads a recorded fixture', () => {
  const result = readFixture<Menu>('menu.shell');
  const expected: unknown = JSON.parse(
    fs.readFileSync(path.join(fixtureDir, 'menu.shell.json'), 'utf8'),
  );
  expect(result).toEqual(expected);
  expect(result.items.length).toBeGreaterThan(0);
});

test('readFixture throws an error naming a missing fixture', () => {
  let thrown: unknown;
  try {
    readFixture('menu.no-such-fixture');
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(Error);
  const message = thrown instanceof Error ? thrown.message : '';
  expect(message).toContain('menu.no-such-fixture.json');
  expect(message).not.toContain('ENOENT');
});
