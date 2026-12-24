import path from 'node:path';
import { expect, test } from 'vitest';
import { readExports } from '../../contract/snapshot';
import { ListGrid } from '../../containers/AdminShell/grid/ListGrid';
import { ListTable } from '../../containers/AdminShell/grid/ListTable';
import { RelationGrid } from '../../containers/AdminShell/grid/RelationGrid';
import { useList } from '../../containers/AdminShell/grid/useList';
import { FormEditScreen } from '../../containers/AdminShell/FormEditScreen';
import { useDirtyRegistry, useReportDirty } from '../../lib/form/dirty';
import { useField, useFieldValue, useFormState, useFormValues } from '../../lib/form/hooks';
import * as library from '../library';

test('the library exports the shell own form hooks', () => {
  expect(library.useField).toBe(useField);
  expect(library.useFieldValue).toBe(useFieldValue);
  expect(library.useFormState).toBe(useFormState);
  expect(library.useFormValues).toBe(useFormValues);
});

test('the library exports the shell own dirty registry hooks', () => {
  expect(library.useDirtyRegistry).toBe(useDirtyRegistry);
  expect(library.useReportDirty).toBe(useReportDirty);
});

test('the library exports the shell own FormEditScreen', () => {
  expect(library.FormEditScreen).toBe(FormEditScreen);
});

test('the library exports the list hook, the table view and both grids', () => {
  expect(library.useList).toBe(useList);
  expect(library.ListTable).toBe(ListTable);
  expect(library.ListGrid).toBe(ListGrid);
  expect(library.RelationGrid).toBe(RelationGrid);
});

test('the library exports the props types of the list parts', () => {
  const lines = readExports(path.resolve(import.meta.dirname, '../library.ts'));
  for (const name of ['UseListOptions', 'ListTableProps', 'ListGridProps', 'FieldProps']) {
    expect(
      lines.some((line) => line.startsWith(`type ${name}: `)),
      name,
    ).toBe(true);
  }
}, 60_000);
