// @vitest-environment node
import { resolve } from 'node:path';
import { loadConfigFromFile } from 'vite';
import { expect, test, vi } from 'vitest';

vi.setConfig({ testTimeout: 60_000 });

const adminDir = resolve(import.meta.dirname, '../../../..');

test("admin's build config has the two registered file entries", async () => {
  const result = await loadConfigFromFile(
    { command: 'build', mode: 'production' },
    resolve(adminDir, 'vite.config.ts'),
    undefined,
    'silent',
    undefined,
    'runner',
  );
  const lib = result?.config.build?.lib;
  if (!lib || typeof lib.entry !== 'object' || Array.isArray(lib.entry)) {
    throw new Error('The build has no named lib entries');
  }
  expect(lib.entry).toHaveProperty('library');
  expect(lib.entry['slots/RecordStatus']).toMatch(/client\/src\/slots\/RecordStatus\.tsx$/);
  expect(lib.entry['fields/UnsupportedField']).toMatch(
    /client\/src\/fields\/UnsupportedField\.tsx$/,
  );
  expect(typeof lib.fileName).toBe('function');
  if (typeof lib.fileName === 'function') {
    expect(lib.fileName('es', 'slots/RecordStatus')).toBe('slots/RecordStatus.js');
  }
});

test("admin's build config has the RelationGrid field entry", async () => {
  const result = await loadConfigFromFile(
    { command: 'build', mode: 'production' },
    resolve(adminDir, 'vite.config.ts'),
    undefined,
    'silent',
    undefined,
    'runner',
  );
  const lib = result?.config.build?.lib;
  if (!lib || typeof lib.entry !== 'object' || Array.isArray(lib.entry)) {
    throw new Error('The build has no named lib entries');
  }
  expect(lib.entry['fields/RelationGrid']).toMatch(/client\/src\/fields\/RelationGrid\.tsx$/);
  expect(typeof lib.fileName).toBe('function');
  if (typeof lib.fileName === 'function') {
    expect(lib.fileName('es', 'fields/RelationGrid')).toBe('fields/RelationGrid.js');
  }
});

test("admin's build config has the LiteralField and CheckboxSetField entries", async () => {
  const result = await loadConfigFromFile(
    { command: 'build', mode: 'production' },
    resolve(adminDir, 'vite.config.ts'),
    undefined,
    'silent',
    undefined,
    'runner',
  );
  const lib = result?.config.build?.lib;
  if (!lib || typeof lib.entry !== 'object' || Array.isArray(lib.entry)) {
    throw new Error('The build has no named lib entries');
  }
  expect(lib.entry['fields/LiteralField']).toMatch(/client\/src\/fields\/LiteralField\.tsx$/);
  expect(lib.entry['fields/CheckboxSetField']).toMatch(
    /client\/src\/fields\/CheckboxSetField\.tsx$/,
  );
  expect(typeof lib.fileName).toBe('function');
  if (typeof lib.fileName === 'function') {
    expect(lib.fileName('es', 'fields/CheckboxSetField')).toBe('fields/CheckboxSetField.js');
  }
});

test("admin's build config has the ListboxField entry", async () => {
  const result = await loadConfigFromFile(
    { command: 'build', mode: 'production' },
    resolve(adminDir, 'vite.config.ts'),
    undefined,
    'silent',
    undefined,
    'runner',
  );
  const lib = result?.config.build?.lib;
  if (!lib || typeof lib.entry !== 'object' || Array.isArray(lib.entry)) {
    throw new Error('The build has no named lib entries');
  }
  expect(lib.entry['fields/ListboxField']).toMatch(/client\/src\/fields\/ListboxField\.tsx$/);
  expect(typeof lib.fileName).toBe('function');
  if (typeof lib.fileName === 'function') {
    expect(lib.fileName('es', 'fields/ListboxField')).toBe('fields/ListboxField.js');
  }
});

test("admin's build config has the PasswordField entry", async () => {
  const result = await loadConfigFromFile(
    { command: 'build', mode: 'production' },
    resolve(adminDir, 'vite.config.ts'),
    undefined,
    'silent',
    undefined,
    'runner',
  );
  const lib = result?.config.build?.lib;
  if (!lib || typeof lib.entry !== 'object' || Array.isArray(lib.entry)) {
    throw new Error('The build has no named lib entries');
  }
  expect(lib.entry['fields/PasswordField']).toMatch(/client\/src\/fields\/PasswordField\.tsx$/);
  expect(typeof lib.fileName).toBe('function');
  if (typeof lib.fileName === 'function') {
    expect(lib.fileName('es', 'fields/PasswordField')).toBe('fields/PasswordField.js');
  }
});

test("admin's build config has the HeaderField, LabelField and HtmlReadonlyField entries", async () => {
  const result = await loadConfigFromFile(
    { command: 'build', mode: 'production' },
    resolve(adminDir, 'vite.config.ts'),
    undefined,
    'silent',
    undefined,
    'runner',
  );
  const lib = result?.config.build?.lib;
  if (!lib || typeof lib.entry !== 'object' || Array.isArray(lib.entry)) {
    throw new Error('The build has no named lib entries');
  }
  expect(lib.entry['fields/HeaderField']).toMatch(/client\/src\/fields\/HeaderField\.tsx$/);
  expect(lib.entry['fields/LabelField']).toMatch(/client\/src\/fields\/LabelField\.tsx$/);
  expect(lib.entry['fields/HtmlReadonlyField']).toMatch(
    /client\/src\/fields\/HtmlReadonlyField\.tsx$/,
  );
  expect(typeof lib.fileName).toBe('function');
  if (typeof lib.fileName === 'function') {
    expect(lib.fileName('es', 'fields/HtmlReadonlyField')).toBe('fields/HtmlReadonlyField.js');
  }
});
