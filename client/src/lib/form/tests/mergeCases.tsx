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
      await expectValueSoon('Title', 'Other');
      await see('Title clean');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({
        values: { ...DEFAULTS, Title: 'Other', Description: 'Edited', [MERGED]: 'Seven' },
        dirtyNames: ['Description'],
      });
      change('Description', 'Desc');
      await see('Description clean');
      await see('form clean:');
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
  {
    name: 'mergeDefaults gives a clean held field the merged value as its value and saved value',
    run: async (adapter) => {
      const { onSubmit } = renderForm({
        adapter,
        actions: { Merge: (state) => state.mergeDefaults({ Title: 'Other' }) },
      });
      click('Merge');
      await expectValueSoon('Title', 'Other');
      await see('Title clean');
      await see('form clean:');
      expectValue('Description', 'Desc');
      change('Title', 'Old');
      await see('Title dirty');
      await see('form dirty:Title');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({
        values: { ...DEFAULTS, Title: 'Old' },
        dirtyNames: ['Title'],
      });
    },
  },
  {
    name: 'removeFields drops a field value, saved value and dirty name, and leaves the others',
    run: async (adapter) => {
      const { onSubmit } = renderForm({
        adapter,
        fields: ['Title'],
        actions: {
          'Set values': (state) => state.setValues({ Description: 'Edited' }),
          Remove: (state) => state.removeFields(['Description', 'row:99:Title']),
        },
      });
      change('Title', 'New');
      click('Set values');
      await see('form dirty:Description,Title');
      click('Remove');
      await see('form dirty:Title');
      expectValue('Title', 'New');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({
        values: { Title: 'New', MenuTitle: 'Menu' },
        dirtyNames: ['Title'],
      });
    },
  },
  {
    name: 'removeFields on a mounted dirty field leaves the form clean with no merge after it',
    run: async (adapter) => {
      const { onSubmit } = renderForm({
        adapter,
        actions: { Remove: (state) => state.removeFields(['Description']) },
      });
      change('Description', 'Edited');
      await see('form dirty:Description');
      click('Remove');
      await see('form clean:');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({
        values: { Title: 'Old', MenuTitle: 'Menu' },
        dirtyNames: [],
      });
    },
  },
  {
    name: 'an error item for a removed field becomes a form-level error',
    run: async (adapter) => {
      let errors: ErrorItem[] = [];
      const item: ErrorItem = { id: 2, field: 'Description', value: 'Too short' };
      renderForm({
        adapter,
        fields: ['Title'],
        actions: {
          Remove: (state) => state.removeFields(['Description']),
          'Set errors': (state) => state.setErrors([item]),
        },
        onRender: (state) => {
          errors = state.errors;
        },
      });
      click('Remove');
      click('Set errors');
      await see('Too short');
      expect(errors).toEqual([item]);
    },
  },
  {
    name: 'a removed field drops its error, and a later mergeDefaults adds it again clean',
    run: async (adapter) => {
      const defaultValues = { ...DEFAULTS };
      const { onSubmit } = renderForm({
        adapter,
        defaultValues,
        actions: {
          'Set errors': (state) =>
            state.setErrors([{ id: 2, field: 'Description', value: 'Too short' }]),
          Remove: (state) => state.removeFields(['Description']),
          Merge: (state) => state.mergeDefaults({ Description: 'Fresh' }),
        },
      });
      change('Description', 'Edited');
      click('Set errors');
      await see('Description error: Too short');
      click('Remove');
      click('Merge');
      await expectValueSoon('Description', 'Fresh');
      await see('Description clean');
      await see('form clean:');
      await expectGone('Description error: Too short');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({
        values: { ...DEFAULTS, Description: 'Fresh' },
        dirtyNames: [],
      });
    },
  },
];
