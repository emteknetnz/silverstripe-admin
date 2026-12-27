// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { checkFixtures } from '../checkFixtures';

const here = path.dirname(fileURLToPath(import.meta.url));
const samplesDir = path.resolve(here, '../../../../tests/contract/samples/error');

test('the recorded API fixtures pass the contract', () => {
  const fixtureDir = path.resolve(here, '../../../../tests/fixtures/api');
  expect(fs.readdirSync(fixtureDir)).toContain('ss-boot.shell-page.json');
  expect(checkFixtures(fixtureDir)).toEqual([]);
});

test('a mixed folder gives exactly the expected failures', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fixtures-'));
  try {
    fs.copyFileSync(
      path.join(samplesDir, 'valid.spec-example.json'),
      path.join(dir, 'error.good.json'),
    );
    fs.copyFileSync(
      path.join(samplesDir, 'invalid.required.missing-code.json'),
      path.join(dir, 'error.bad.json'),
    );
    fs.writeFileSync(path.join(dir, 'nope.x.json'), '{}');
    fs.writeFileSync(path.join(dir, 'error.broken.json'), '{ "status": ');
    fs.writeFileSync(path.join(dir, '.gitkeep'), '');
    fs.writeFileSync(path.join(dir, 'notes.txt'), 'not a fixture');
    const sorted = checkFixtures(dir).sort(
      (a, b) => a.file.localeCompare(b.file) || a.path.localeCompare(b.path),
    );
    expect(sorted).toHaveLength(3);
    expect(
      sorted.map(({ file, path: failurePath, keyword }) => ({
        file,
        path: failurePath,
        keyword,
      })),
    ).toEqual([
      { file: 'error.bad.json', path: '/errors/0', keyword: 'required' },
      { file: 'error.broken.json', path: '/', keyword: 'json' },
      { file: 'nope.x.json', path: '/', keyword: 'fixture-name' },
    ]);
    expect(sorted[0].message).toBe("must have required property 'code'");
    expect(sorted[1].message.length).toBeGreaterThan(0);
    expect(sorted[2].message).toContain('nope');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('an empty folder gives no failures', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fixtures-'));
  try {
    expect(checkFixtures(dir)).toEqual([]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the shell fixture set is recorded and passes the contract', () => {
  const fixtureDir = path.resolve(here, '../../../../tests/fixtures/api');
  expect(fs.readdirSync(fixtureDir)).toEqual(
    expect.arrayContaining([
      'api-root.shell.json',
      'menu.shell.json',
      'paged-list.fields-records.json',
      'form-schema.fields-record-edit.json',
      'form-schema.fields-record-new.json',
      'form-schema.fields-record-layout.json',
      'record.fields-record.json',
      'record.fields-record-patched.json',
      'record.fields-record-created.json',
      'error.validation.json',
      'error.edit-conflict.json',
    ]),
  );
  expect(checkFixtures(fixtureDir)).toEqual([]);
});

test('the relation fixture set is recorded and passes the contract', () => {
  const fixtureDir = path.resolve(here, '../../../../tests/fixtures/api');
  expect(fs.readdirSync(fixtureDir)).toEqual(
    expect.arrayContaining([
      'form-schema.fields-record-relations.json',
      'form-schema.fields-record-relations-readonly.json',
      'paged-list.fields-rows.json',
      'paged-list.fields-rows-page-2.json',
      'paged-list.fields-record-tags.json',
      'paged-list.fields-tags-search.json',
      'type-list.fields-rows.json',
      'form-schema.fields-row-new.json',
      'form-schema.fields-row-new-sub.json',
      'record.fields-row-created.json',
      'record.fields-row.json',
      'form-schema.fields-row-edit.json',
      'error.fields-row-delete-not-found.json',
      'relation-batch-result.fields-rows-batch.json',
      'error.fields-rows-batch.json',
      'batch-operation-result.fields-records-touch.json',
    ]),
  );
  expect(fs.readdirSync(fixtureDir)).not.toContain('plain-list.fields-rows-batch.json');
  expect(checkFixtures(fixtureDir)).toEqual([]);
});
