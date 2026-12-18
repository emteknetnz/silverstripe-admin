import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const fixtureDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../tests/fixtures/api',
);

/** Reads a recorded API fixture by file name without `.json`, such as `menu.shell`. */
export const readFixture = <T = unknown>(name: string): T => {
  const file = path.join(fixtureDir, `${name}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Fixture ${name}.json is missing from ${fixtureDir}`);
  }
  const data: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the caller names the shape of the recorded JSON
  return data as T;
};
