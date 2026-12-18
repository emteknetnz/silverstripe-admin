import { render, screen, cleanup, act } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../../tests/setup/console-guard';
import type { FormField, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { Importer } from '../../../../lib/modules/moduleLoader';
import { LayoutEntries } from '../LayoutEntries';
import { fieldImporter } from './formHarness';

afterEach(cleanup);

type EntryProps = { layout: { area: number }; field: { name: string } };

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

const layoutAnswer = () => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>('form-schema.fields-record-layout'));
  const area = findInTree(answer.schema.fields, 'Area');
  const main = findInTree(answer.schema.fields, 'Main');
  if (!area || !main) {
    throw new Error('The layout fixture has no Area entry in a Main tab');
  }
  return { answer, area, main };
};

test('LayoutEntries renders the component file of an entry with the layout and field props', async () => {
  const { answer, area } = layoutAnswer();
  area.componentFile = '/le-ok.js';
  // eslint-disable-next-line react/jsx-no-literals -- test text, not a user-facing string
  const Entry = ({ layout, field }: EntryProps) => <p>{`Area ${layout.area} of ${field.name}`}</p>;
  const importer: Importer = () => Promise.resolve({ default: Entry });
  render(<LayoutEntries schema={answer} importer={importer} />);
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the fixture's layout is { area: number }
  const layout = area.data.layout as { area: number };
  expect(await screen.findByText(`Area ${layout.area} of ${area.name}`)).toBeTruthy();
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('LayoutEntries renders nothing for an entry whose component throws, logs its URL and renders the other entry', async () => {
  expectConsole('error', /le-broken\.js/);
  expectConsole('error', /The above error occurred/);
  const { answer, area, main } = layoutAnswer();
  const broken = { ...structuredClone(area), name: 'AreaBroken', id: 'AreaBroken' };
  broken.componentFile = '/le-broken.js';
  const fine = { ...structuredClone(area), name: 'AreaFine', id: 'AreaFine' };
  fine.componentFile = '/le-fine.js';
  main.children = [broken, fine];
  const Broken = (): never => {
    throw new Error('Boom');
  };
  const importer: Importer = (url) =>
    Promise.resolve({
      // eslint-disable-next-line react/jsx-no-literals -- test text, not a user-facing string
      default: url === '/le-broken.js' ? Broken : () => <p>Entry still here</p>,
    });
  render(<LayoutEntries schema={answer} importer={importer} />);
  expect(await screen.findByText('Entry still here')).toBeTruthy();
  expect(screen.queryByText('Boom')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByText(/The component here/)).toBeNull();
});

test('LayoutEntries renders nothing for a schema with no layout entries', async () => {
  const answer = readFixture<FormSchemaAnswer>('form-schema.fields-record-edit');
  const importer = vi.fn(fieldImporter);
  const { container } = render(<LayoutEntries schema={answer} importer={importer} />);
  await act(async () => {});
  expect(container.textContent).toBe('');
  expect(importer).not.toHaveBeenCalled();
});
