import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import { useField, useFieldValue, useFormState, useFormValues } from '../hooks';
import { ReactHookFormAdapter } from '../ReactHookFormAdapter';
import { sharedCases } from './sharedCases';

afterEach(cleanup);

test.each(sharedCases)('$name', async ({ run }) => run(ReactHookFormAdapter));

const outsideAForm: Array<[string, () => unknown]> = [
  ['useField', () => useField('Title')],
  ['useFieldValue', () => useFieldValue('Title')],
  ['useFormState', () => useFormState()],
  ['useFormValues', () => useFormValues()],
];

test.each(outsideAForm)('%s throws outside a form, naming itself', (name, hook) => {
  expectConsole('error', /The above error occurred/);
  expect(() => renderHook(hook)).toThrow(new Error(`${name} is used outside a form`));
});
