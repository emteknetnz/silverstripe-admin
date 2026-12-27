import { render, screen, cleanup, act } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../../tests/setup/console-guard';
import type { FormField, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { Importer } from '../../../../lib/modules/moduleLoader';
import { Slot } from '../../Slot';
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

test('LayoutEntries shows the placeholder with the title for a layout entry with no component file', async () => {
  const answer = readFixture<FormSchemaAnswer>('form-schema.security-member-self');
  const importer = vi.fn(fieldImporter);
  render(<LayoutEntries schema={answer} importer={importer} />);
  expect(await screen.findAllByText(/The component here \(.*\) failed to load/)).toHaveLength(1);
  expect(screen.getByText('Login sessions')).toBeTruthy();
  expect(importer).not.toHaveBeenCalled();
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('LayoutEntries shows the placeholder for an entry with no file and still renders an entry with a file', async () => {
  const { answer, area, main } = layoutAnswer();
  const bare = { ...structuredClone(area), name: 'AreaBare', id: 'AreaBare', title: 'Bare area' };
  delete bare.componentFile;
  const fine = { ...structuredClone(area), name: 'AreaFine', id: 'AreaFine' };
  fine.componentFile = '/le-fine-2.js';
  main.children = [bare, fine];
  const importer = vi.fn<Importer>(() =>
    // eslint-disable-next-line react/jsx-no-literals -- test text, not a user-facing string
    Promise.resolve({ default: () => <p>Fine entry here</p> }),
  );
  render(<LayoutEntries schema={answer} importer={importer} />);
  expect(await screen.findByText('Fine entry here')).toBeTruthy();
  expect(await screen.findAllByText(/The component here \(.*\) failed to load/)).toHaveLength(1);
  expect(screen.getByText('Bare area')).toBeTruthy();
  for (const call of importer.mock.calls) {
    expect(call[0]).toBe('/le-fine-2.js');
  }
});

test('LayoutEntries gives the entry component its slots and the component renders a slot component with Slot', async () => {
  const { answer, area } = layoutAnswer();
  area.componentFile = '/le-slot-entry.js';
  area.data.slots = { toolbar: ['/le-toolbar.js'] };
  const Toolbar = ({ area: areaNumber }: { area: number }) => (
    // eslint-disable-next-line react/jsx-no-literals -- test text, not a user-facing string
    <button type="button">{`Toolbar of area ${areaNumber}`}</button>
  );
  const Entry = ({
    layout,
    slots,
  }: {
    layout: { area: number };
    slots?: Record<string, string[]>;
  }) => <Slot urls={slots?.toolbar ?? []} slotProps={{ area: layout.area }} importer={importer} />;
  const importer: Importer = (url) =>
    Promise.resolve({ default: url === '/le-toolbar.js' ? Toolbar : Entry });
  render(<LayoutEntries schema={answer} importer={importer} />);
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the fixture's layout is { area: number }
  const layout = area.data.layout as { area: number };
  expect(
    await screen.findByRole('button', { name: `Toolbar of area ${layout.area}` }),
  ).toBeTruthy();
  expect(screen.queryByText(/The component here/)).toBeNull();
});

test('LayoutEntries gives the entry component an empty slots map when the entry has no data.slots', async () => {
  const { answer, area } = layoutAnswer();
  area.componentFile = '/le-no-slots.js';
  delete area.data.slots;
  const Entry = ({ slots }: { slots?: unknown }) => (
    // eslint-disable-next-line react/jsx-no-literals -- test text, not a user-facing string
    <p>{`Slots ${slots === undefined ? 'missing' : JSON.stringify(slots)}`}</p>
  );
  const importer: Importer = () => Promise.resolve({ default: Entry });
  render(<LayoutEntries schema={answer} importer={importer} />);
  expect(await screen.findByText('Slots {}')).toBeTruthy();
});
