// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { createContractValidator } from '../validate';

const schemaNames = [
  'error',
  'paged-list',
  'type-list',
  'plain-list',
  'batch-operation-result',
  'list-batch-result',
  'relation-batch-result',
  'tree-node',
  'tree-children',
  'ss-boot',
  'api-root',
  'menu',
  'form-schema',
  'record',
  'sudo-mode',
  'candidate-list',
  'password-strength',
  'list-item',
  'api-token',
  'api-token-list',
  'url-segment',
  'anchor-list',
  'version-list',
  'archive-list',
  'archive-restore',
  'login-session-list',
  'usage-list',
  'report-detail',
  'report-rows',
  'form-values',
  'removed-record',
  'file-content',
  'delete-question',
];

const here = path.dirname(fileURLToPath(import.meta.url));
const schemaDir = path.resolve(here, '../../../../contract');
const samplesDir = path.resolve(here, '../../../../tests/contract/samples');

const validPattern = /^valid\.[a-z0-9-]+\.json$/;
const invalidPattern = /^invalid\.[A-Za-z]+\.[a-z0-9-]+\.json$/;

const samplePairs = schemaNames.flatMap((name) =>
  fs.existsSync(path.join(samplesDir, name))
    ? fs.readdirSync(path.join(samplesDir, name)).map((file) => [name, file])
    : [],
);

test.each(schemaNames)('%s has a schema file and samples', (name) => {
  expect(fs.existsSync(path.join(schemaDir, `${name}.schema.json`))).toBe(true);
  const files = fs.readdirSync(path.join(samplesDir, name));
  expect(files.some((file) => validPattern.test(file))).toBe(true);
  expect(files.some((file) => invalidPattern.test(file))).toBe(true);
  files.forEach((file) => {
    expect(validPattern.test(file) || invalidPattern.test(file)).toBe(true);
  });
});

test('no schema file is unlisted', () => {
  const names = fs
    .readdirSync(schemaDir)
    .filter((file) => file.endsWith('.schema.json'))
    .map((file) => file.slice(0, -'.schema.json'.length));
  expect(names).toContain('common');
  expect(names.filter((name) => name !== 'common').sort()).toEqual([...schemaNames].sort());
});

test('every schema file declares the draft and its absolute id', () => {
  const files = fs.readdirSync(schemaDir).filter((file) => file.endsWith('.schema.json'));
  expect(files.length).toBeGreaterThan(0);
  files.forEach((file) => {
    const name = file.slice(0, -'.schema.json'.length);
    const schema: unknown = JSON.parse(fs.readFileSync(path.join(schemaDir, file), 'utf8'));
    expect(schema).toMatchObject({
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      $id: `https://schemas.silverstripe.org/admin/contract/${name}.schema.json`,
    });
  });
});

test('every listed schema compiles', () => {
  const validator = createContractValidator();
  schemaNames.forEach((name) => {
    expect(validator.schemaNames).toContain(name);
    expect(Array.isArray(validator.validate(name, {}))).toBe(true);
  });
});

test.each(samplePairs)('%s/%s', (name, file) => {
  const data = JSON.parse(fs.readFileSync(path.join(samplesDir, name, file), 'utf8')) as unknown;
  const result = createContractValidator().validate(name, data);
  if (file.startsWith('valid.')) {
    expect(result).toEqual([]);
    return;
  }
  const keyword = file.split('.')[1];
  expect(result.length).toBeGreaterThan(0);
  expect(result.map((error) => error.keyword)).toContain(keyword);
});

const readSchema = (file: string): Record<string, unknown> => {
  const parsed: unknown = JSON.parse(fs.readFileSync(path.join(schemaDir, file), 'utf8'));
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error(`The schema ${file} is not an object`);
  }
  return Object.fromEntries(Object.entries(parsed));
};

const readDefs = (schema: Record<string, unknown>): Record<string, unknown> => {
  const defs = schema.$defs;
  if (typeof defs !== 'object' || defs === null) {
    throw new Error('The schema has no $defs');
  }
  return Object.fromEntries(Object.entries(defs));
};

const readDefTitle = (defs: Record<string, unknown>, name: string): unknown => {
  const def = defs[name];
  return typeof def === 'object' && def !== null && 'title' in def ? def.title : undefined;
};

test('the list schemas and their shared defs carry the type names', () => {
  expect(readSchema('paged-list.schema.json').title).toBe('PagedList');
  expect(readSchema('type-list.schema.json').title).toBe('TypeList');
  expect(readSchema('plain-list.schema.json').title).toBe('PlainList');
  const defs = readDefs(readSchema('common.schema.json'));
  expect(readDefTitle(defs, 'meta')).toBe('Meta');
  expect(readDefTitle(defs, 'lightItem')).toBe('LightItem');
  expect(defs.anyValue).toEqual({ title: 'AnyValue', tsType: 'unknown' });
});

test('the anchor list schema carries the type name', () => {
  expect(readSchema('anchor-list.schema.json').title).toBe('AnchorList');
});

test('the usage list schema carries the type name', () => {
  expect(readSchema('usage-list.schema.json').title).toBe('UsageList');
});

test('the version history schemas carry the type names', () => {
  expect(readSchema('version-list.schema.json').title).toBe('VersionList');
  expect(readSchema('archive-list.schema.json').title).toBe('ArchiveList');
  expect(readSchema('archive-restore.schema.json').title).toBe('ArchiveRestore');
  expect(readSchema('login-session-list.schema.json').title).toBe('LoginSessionList');
});

test('the operation result schemas and recordLinks carry the type names', () => {
  expect(readSchema('batch-operation-result.schema.json').title).toBe('BatchOperationResult');
  expect(readSchema('list-batch-result.schema.json').title).toBe('ListBatchResult');
  expect(readSchema('relation-batch-result.schema.json').title).toBe('RelationBatchResult');
  const defs = readDefs(readSchema('common.schema.json'));
  expect(readDefTitle(defs, 'recordLinks')).toBe('RecordLinks');
});

test('the tree schemas carry the type names', () => {
  expect(readSchema('tree-node.schema.json').title).toBe('TreeNode');
  expect(readSchema('tree-children.schema.json').title).toBe('TreeChildren');
});

test('the boot schemas carry the type names', () => {
  expect(readSchema('ss-boot.schema.json').title).toBe('SsBoot');
  expect(readSchema('api-root.schema.json').title).toBe('ApiRoot');
});

test('the menu schema carries the type name', () => {
  expect(readSchema('menu.schema.json').title).toBe('Menu');
});

test('the form schema carries the type names', () => {
  const schema = readSchema('form-schema.schema.json');
  expect(schema.title).toBe('FormSchemaAnswer');
  expect(readDefTitle(readDefs(schema), 'formField')).toBe('FormField');
  expect(readDefTitle(readDefs(schema), 'relation')).toBe('Relation');
});

test('the token schemas carry the type names', () => {
  expect(readSchema('api-token.schema.json').title).toBe('ApiToken');
  expect(readSchema('api-token-list.schema.json').title).toBe('ApiTokenList');
});

test('the url segment schema carries the type name', () => {
  expect(readSchema('url-segment.schema.json').title).toBe('UrlSegment');
});

test('the report schemas carry the type names', () => {
  expect(readSchema('report-detail.schema.json').title).toBe('ReportDetail');
  expect(readSchema('report-rows.schema.json').title).toBe('ReportRows');
});

test('the form values schema carries the type name', () => {
  expect(readSchema('form-values.schema.json').title).toBe('FormValues');
});

test('the removed record schema carries the type name', () => {
  expect(readSchema('removed-record.schema.json').title).toBe('RemovedRecord');
});

test('the picker and link menu defs carry the type names', () => {
  const defs = readDefs(readSchema('form-schema.schema.json'));
  expect(readDefTitle(defs, 'picker')).toBe('Picker');
  expect(readDefTitle(defs, 'linkMenu')).toBe('LinkMenu');
});
