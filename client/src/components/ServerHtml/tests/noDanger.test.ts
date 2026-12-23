import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OWNER = 'components/ServerHtml/ServerHtml.tsx';
const RAW_HTML = ['dangerously', 'SetInnerHTML'].join('');
const LINT_DISABLE = ['react/no', '-danger'].join('');

const listSources = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return listSources(path);
    }
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });

test('only ServerHtml.tsx sets raw HTML or turns off the react no-danger rule', () => {
  const files = listSources(SRC).map((path) => relative(SRC, path).split('\\').join('/'));
  expect(files.length).toBeGreaterThan(50);
  expect(files).toContain(OWNER);
  const read = (file: string) => readFileSync(join(SRC, file), 'utf8');
  expect(read(OWNER)).toContain(RAW_HTML);
  const offenders = files.filter(
    (file) =>
      file !== OWNER && (read(file).includes(RAW_HTML) || read(file).includes(LINT_DISABLE)),
  );
  expect(offenders).toEqual([]);
});
