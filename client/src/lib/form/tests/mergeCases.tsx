import { expect } from 'vitest';
import type { ErrorItem } from '../../../contract/types';
import {
  DEFAULTS,
  SUBMIT,
  TextInput,
  change,
  click,
  expectGone,
  expectValue,
  expectValueSoon,
  renderForm,
  see,
  submitMock,
  submitted,
} from './harness';
import type { FormState } from './harness';
import type { SharedCase } from './sharedCases';

const MERGED = 'row:7:Title';
const MERGED_ERROR = 'Row title is required';
const MERGED_ERROR_TEXT = `${MERGED} error: ${MERGED_ERROR}`;
const mergedItem: ErrorItem = { id: 5, field: MERGED, value: MERGED_ERROR };
const mergeSeven = (state: FormState) => state.mergeDefaults({ [MERGED]: 'Seven' });
const setMergedError = (state: FormState) => state.setErrors([mergedItem]);

export const mergeCases: SharedCase[] = [
  {
    name: 'mergeDefaults adds a field the form does not hold, clean and with its value',
    run: async (adapter) => {
      const defaultValues = { ...DEFAULTS };
      const { rerender } = renderForm({ adapter, defaultValues, actions: { Merge: mergeSeven } });
      click('Merge');
      rerender(defaultValues, <TextInput name={MERGED} />);
      await expectValueSoon(MERGED, 'Seven');
      await see(`${MERGED} clean`);
      await see('form clean:');
      expectValue('Title', 'Old');
    },
  },
  {
    name: 'a merged field is measured against its merged value and submits with the form',
    run: async (adapter) => {
      const defaultValues = { ...DEFAULTS };
      const { rerender, onSubmit } = renderForm({
        adapter,
        defaultValues,
        actions: { Merge: mergeSeven },
      });
      click('Merge');
      rerender(defaultValues, <TextInput name={MERGED} />);
      await expectValueSoon(MERGED, 'Seven');
      change(MERGED, 'Changed');
      await see(`form dirty:${MERGED}`);
      await see(`${MERGED} dirty`);
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({
        values: { ...DEFAULTS, [MERGED]: 'Changed' },
        dirtyNames: [MERGED],
      });
      change(MERGED, 'Seven');
      await see('form clean:');
      await see(`${MERGED} clean`);
    },
  },
  {
    name: 'mergeDefaults keeps the value, dirty state and error of a field the form holds',
    run: async (adapter) => {
      const { onSubmit } = renderForm({
        adapter,
        actions: {
          'Set errors': (state) =>
            state.setErrors([{ id: 2, field: 'Description', value: 'Too short' }]),
          Merge: (state) =>
            state.mergeDefaults({
              Title: 'Other',
              Description: 'Other desc',
              [MERGED]: 'Seven',
            }),
        },
      });
      change('Description', 'Edited');
      click('Set errors');
      await see('Description error: Too short');
      click('Merge');
      await see('form dirty:Description');
      expectValue('Description', 'Edited');
      await see('Description dirty');
      await see('Description error: Too short');
      expectValue('Title', 'Old');
      await see('Title clean');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({
        values: { ...DEFAULTS, Description: 'Edited', [MERGED]: 'Seven' },
        dirtyNames: ['Description'],
      });
    },
  },
  {
    name: 'an error item for a merged field shows on that field, not as a form error',
    run: async (adapter) => {
      const defaultValues = { ...DEFAULTS };
      let errors: ErrorItem[] = [];
      const { rerender } = renderForm({
        adapter,
        defaultValues,
        actions: { Merge: mergeSeven, 'Set errors': setMergedError },
        onRender: (state) => {
          errors = state.errors;
        },
      });
      click('Merge');
      rerender(defaultValues, <TextInput name={MERGED} />);
      await expectValueSoon(MERGED, 'Seven');
      click('Set errors');
      await see(MERGED_ERROR_TEXT);
      expect(errors).toEqual([]);
      await expectGone(MERGED_ERROR);
    },
  },
  {
    name: 'an error item for a field added by a later reset shows on that field',
    run: async (adapter) => {
      const defaultValues = { ...DEFAULTS };
      let errors: ErrorItem[] = [];
      const { rerender } = renderForm({
        adapter,
        defaultValues,
        actions: {
          Reset: (state) => state.reset({ ...DEFAULTS, Summary: 'Sum' }),
          'Set errors': (state) =>
            state.setErrors([{ id: 6, field: 'Summary', value: 'Summary is wrong' }]),
        },
        onRender: (state) => {
          errors = state.errors;
        },
      });
      click('Reset');
      rerender(defaultValues, <TextInput name="Summary" />);
      await expectValueSoon('Summary', 'Sum');
      click('Set errors');
      await see('Summary error: Summary is wrong');
      expect(errors).toEqual([]);
    },
  },
  {
    name: "a merged field's error from a submit result shows on that field",
    run: async (adapter) => {
      const defaultValues = { ...DEFAULTS };
      let errors: ErrorItem[] = [];
      const { rerender } = renderForm({
        adapter,
        defaultValues,
        onSubmit: submitMock({ errors: [mergedItem] }),
        actions: { Merge: mergeSeven },
        onRender: (state) => {
          errors = state.errors;
        },
      });
      click('Merge');
      rerender(defaultValues, <TextInput name={MERGED} />);
      await expectValueSoon(MERGED, 'Seven');
      click(SUBMIT);
      await see(MERGED_ERROR_TEXT);
      expect(errors).toEqual([]);
    },
  },
];
