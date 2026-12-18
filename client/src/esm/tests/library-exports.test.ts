import { expect, test } from 'vitest';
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
