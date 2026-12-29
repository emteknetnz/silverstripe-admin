/* eslint-disable no-restricted-syntax -- test text, not a user-facing string */
import { useEffect } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { FormField, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { Importer } from '../../../../lib/modules/moduleLoader';
import { collectLeaves } from '../recordValues';
import { SchemaForm } from '../SchemaForm';
import { FormHost, fieldImporter } from './formHarness';

afterEach(cleanup);

const EDIT = 'form-schema.fields-record-edit';
const GROUP = 'form-schema.security-group';

const findInTree = (fields: FormField[], name: string): FormField | undefined => {
  for (const field of fields) {
    if (field.name === name) {
      return field;
    }
    const found = findInTree(field.children ?? [], name);
    if (found) {
      return found;
    }
  }
  return undefined;
};

/** A component that shows its `data` prop and counts its mounts, at a URL that only its test loads */
const createDataProbe = (file: string) => {
  const counter = { mounts: 0 };
  const DataProbe = ({ data }: { data: unknown }) => {
    useEffect(() => {
      counter.mounts += 1;
    }, []);
    return <output aria-label="Probe data">{JSON.stringify(data)}</output>;
  };
  const importer: Importer = (url) =>
    url === file ? Promise.resolve({ default: DataProbe }) : fieldImporter(url);
  return { counter, importer };
};

const readProbeData = async (): Promise<unknown> => {
  const output = await screen.findByRole('status', { name: 'Probe data', hidden: true });
  return JSON.parse(output.textContent ?? '');
};

const withProbe = (
  fixture: string,
  findLeaf: (fields: FormField[]) => FormField | undefined,
  file: string,
  stateData: Record<string, unknown> | null,
): FormSchemaAnswer => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>(fixture));
  const leaf = findLeaf(answer.schema.fields);
  if (!leaf) {
    throw new Error(`The fixture ${fixture} has no such leaf`);
  }
  leaf.componentFile = file;
  leaf.data = { onlySchema: 1, both: 'schema' };
  answer.state.fields = answer.state.fields.filter((entry) => entry.id !== leaf.id);
  if (stateData) {
    answer.state.fields.push({
      id: leaf.id,
      name: leaf.name,
      value: null,
      message: null,
      data: stateData,
    });
  }
  return answer;
};

const probeElement = (answer: FormSchemaAnswer, importer: Importer) => (
  <FormHost answer={answer}>
    <SchemaForm schema={answer} importer={importer} />
  </FormHost>
);

test.each([
  {
    name: 'a value field',
    fixture: EDIT,
    findLeaf: (fields: FormField[]) => findInTree(fields, 'Title'),
    file: '/_resources/test/DataProbe.js',
    stateData: { both: 'state', attributes: { 'data-config': '{}' } },
    extra: { attributes: { 'data-config': '{}' } },
  },
  {
    name: 'a structural field',
    fixture: GROUP,
    findLeaf: (fields: FormField[]) => collectLeaves(fields).find((field) => field.name === ''),
    file: '/_resources/test/StructuralDataProbe.js',
    stateData: { both: 'state' },
    extra: {},
  },
])(
  "SchemaForm gives $name the state's data over the schema's data",
  async ({ fixture, findLeaf, file, stateData, extra }) => {
    const { counter, importer } = createDataProbe(file);
    const answer = withProbe(fixture, findLeaf, file, stateData);
    const { rerender } = render(probeElement(answer, importer));
    expect(await readProbeData()).toEqual({ onlySchema: 1, both: 'state', ...extra });
    rerender(probeElement(withProbe(fixture, findLeaf, file, { both: 'later' }), importer));
    expect(await readProbeData()).toEqual({ onlySchema: 1, both: 'later' });
    expect(counter.mounts).toBe(1);
  },
);

test("SchemaForm gives a field with no state entry the schema's data", async () => {
  const file = '/_resources/test/NoStateDataProbe.js';
  const { importer } = createDataProbe(file);
  const answer = withProbe(EDIT, (fields) => findInTree(fields, 'Title'), file, null);
  render(probeElement(answer, importer));
  expect(await readProbeData()).toEqual({ onlySchema: 1, both: 'schema' });
});
