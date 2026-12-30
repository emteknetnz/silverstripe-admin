import { act } from '@testing-library/react';
import { expect } from 'vitest';
import type { ErrorItem } from '../../../contract/types';
import {
  DEFAULTS,
  Mirror,
  Setter,
  SUBMIT,
  ValuesProbe,
  change,
  click,
  deferred,
  expectGone,
  expectValue,
  expectValueSoon,
  renderForm,
  see,
  submitMock,
  submitted,
} from './harness';
import type { Adapter, Values } from './harness';
import { mergeCases } from './mergeCases';

export type SharedCase = { name: string; run: (adapter: Adapter) => Promise<void> | void };

const titleRequired: ErrorItem = { id: 1, field: 'Title', value: 'Title is required' };
const serverSaidNo: ErrorItem = { id: 2, value: 'Server said no' };
const TITLE_ERROR = 'Title error: Title is required';
const TITLE_ERROR_START = /^Title error:/;
const DESCRIPTION_ERROR = 'Description error: Too short';
const RERENDERED = 'rerendered';
const EDITED = { ...DEFAULTS, Title: 'New' };

export const sharedCases: SharedCase[] = [
  {
    name: 'a changed field is dirty',
    run: async (adapter) => {
      renderForm({ adapter });
      await see('form clean:');
      await see('Title clean');
      change('Title', 'New');
      await see('form dirty:Title');
      await see('Title dirty');
      await see('Description clean');
      expectValue('Title', 'New');
    },
  },
  {
    name: 'a field changed and changed back is not dirty',
    run: async (adapter) => {
      const { onSubmit } = renderForm({ adapter });
      change('Title', 'New');
      await see('form dirty:Title');
      change('Title', 'Old');
      await see('form clean:');
      await see('Title clean');
      click(SUBMIT);
      expect((await submitted(onSubmit)).dirtyNames).toEqual([]);
    },
  },
  {
    name: 'onChange takes the value itself, of any type',
    run: async (adapter) => {
      const { onSubmit } = renderForm({
        adapter,
        defaultValues: { Password: { New: '', Confirm: '' }, IsAvailable: false },
        fields: [],
        extra: (
          <>
            <Setter name="Password" label="Set password" next={{ New: 'a', Confirm: 'a' }} />
            <Setter name="IsAvailable" label="Tick" next={true} />
          </>
        ),
      });
      click('Set password');
      click('Tick');
      await see('form dirty:IsAvailable,Password');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({
        values: { Password: { New: 'a', Confirm: 'a' }, IsAvailable: true },
        dirtyNames: ['IsAvailable', 'Password'],
      });
    },
  },
  {
    name: 'submit calls onSubmit with every value and the dirty names',
    run: async (adapter) => {
      const { onSubmit } = renderForm({ adapter });
      change('Title', 'New');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({ values: EDITED, dirtyNames: ['Title'] });
    },
  },
  {
    name: 'an error with a field shows on that field and the rest are form errors',
    run: async (adapter) => {
      const unknownField: ErrorItem = {
        id: 3,
        code: 'unknown',
        field: 'Nowhere',
        value: 'Not a field',
      };
      let errors: ErrorItem[] = [];
      renderForm({
        adapter,
        onSubmit: submitMock({ errors: [titleRequired, serverSaidNo, unknownField] }),
        onRender: (state) => {
          errors = state.errors;
        },
      });
      click(SUBMIT);
      await see(TITLE_ERROR);
      await see('Server said no');
      await see('Not a field');
      await expectGone(/^Description error:/);
      await expectGone('Title is required');
      expect(errors).toEqual([serverSaidNo, unknownField]);
    },
  },
  {
    name: 'a field error clears when that field changes, and only that field',
    run: async (adapter) => {
      const tooShort: ErrorItem = { id: 2, field: 'Description', value: 'Too short' };
      renderForm({ adapter, onSubmit: submitMock({ errors: [titleRequired, tooShort] }) });
      click(SUBMIT);
      await see(TITLE_ERROR);
      await see(DESCRIPTION_ERROR);
      change('Title', 'Fixed');
      await expectGone(TITLE_ERROR);
      await see(DESCRIPTION_ERROR);
    },
  },
  {
    name: 'field and form errors clear when the form submits again',
    run: async (adapter) => {
      const second = deferred();
      const { onSubmit } = renderForm({
        adapter,
        onSubmit: submitMock({ errors: [titleRequired, serverSaidNo] }, second.promise),
      });
      click(SUBMIT);
      await see(TITLE_ERROR);
      await see('idle');
      click(SUBMIT);
      await see('submitting');
      await expectGone(TITLE_ERROR);
      await act(() => Promise.resolve(second.resolve(undefined)));
      await see('idle');
      await expectGone(TITLE_ERROR_START);
      await expectGone('Server said no');
      expect(onSubmit).toHaveBeenCalledTimes(2);
    },
  },
  {
    name: 'isSubmitting is true while the onSubmit promise is pending',
    run: async (adapter) => {
      const pending = deferred();
      renderForm({ adapter, onSubmit: submitMock(pending.promise) });
      await see('idle');
      click(SUBMIT);
      await see('submitting');
      await expectGone('idle');
      await act(() => Promise.resolve(pending.resolve(undefined)));
      await see('idle');
      await expectGone('submitting');
    },
  },
  {
    name: 'a new defaultValues identity gives clean fields their new values and keeps edits and errors',
    run: async (adapter) => {
      const tooShort: ErrorItem = { id: 1, field: 'Description', value: 'Too short' };
      const { rerender } = renderForm({ adapter, onSubmit: submitMock({ errors: [tooShort] }) });
      change('Title', 'New');
      click(SUBMIT);
      await see(DESCRIPTION_ERROR);
      rerender({ ...DEFAULTS, Title: 'Fresh', Description: 'Fresh desc' });
      await expectValueSoon('Description', 'Fresh desc');
      await see('Description clean');
      expectValue('Title', 'New');
      await see('form dirty:Title');
      await see(DESCRIPTION_ERROR);
      change('Title', 'Fresh');
      await see('form clean:');
      change('Description', 'Desc');
      await see('form dirty:Description');
    },
  },
  {
    name: 'a new identity with equal content keeps the edit',
    run: async (adapter) => {
      const { rerender } = renderForm({ adapter });
      change('Title', 'New');
      await see('form dirty:Title');
      rerender({ ...DEFAULTS }, <p>{RERENDERED}</p>);
      await see(RERENDERED);
      expectValue('Title', 'New');
      await see('form dirty:Title');
    },
  },
  {
    name: 'a rerender with the same defaultValues object keeps the edits',
    run: async (adapter) => {
      const defaultValues: Values = { ...DEFAULTS };
      const { rerender } = renderForm({ adapter, defaultValues });
      change('Title', 'New');
      await see('form dirty:Title');
      rerender(defaultValues, <p>{RERENDERED}</p>);
      await see(RERENDERED);
      expectValue('Title', 'New');
      await see('form dirty:Title');
    },
  },
  {
    name: 'reset(values) sets the values and the new clean baseline',
    run: async (adapter) => {
      renderForm({
        adapter,
        onSubmit: submitMock({ errors: [titleRequired] }),
        actions: { Reset: (state) => state.reset({ ...DEFAULTS, Title: 'Reset' }) },
      });
      change('Title', 'New');
      click(SUBMIT);
      await see(TITLE_ERROR);
      click('Reset');
      await expectValueSoon('Title', 'Reset');
      await see('form clean:');
      await see('Title clean');
      await expectGone(TITLE_ERROR);
      change('Title', 'Old');
      await see('form dirty:Title');
      change('Title', 'Reset');
      await see('form clean:');
    },
  },
  {
    name: 'setErrors(items) shows items as a submit result does and replaces earlier ones',
    run: async (adapter) => {
      const { onSubmit } = renderForm({
        adapter,
        actions: {
          'Set errors': (state) => state.setErrors([titleRequired, serverSaidNo]),
          'Clear errors': (state) => state.setErrors([]),
        },
      });
      click('Set errors');
      await see(TITLE_ERROR);
      await see('Server said no');
      await expectGone('Title is required');
      expect(onSubmit).not.toHaveBeenCalled();
      click('Clear errors');
      await expectGone(TITLE_ERROR_START);
      await expectGone('Server said no');
    },
  },
  {
    name: 'setValues(values) sets the named fields, measured against the last reset',
    run: async (adapter) => {
      const { onSubmit } = renderForm({
        adapter,
        actions: {
          'Set value': (state) => state.setValues({ Title: 'Set' }),
          'Set back': (state) => state.setValues({ Title: 'Old' }),
        },
      });
      change('Description', 'Edited');
      click('Set value');
      await see('form dirty:Description,Title');
      expectValue('Title', 'Set');
      expectValue('Description', 'Edited');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({
        values: { Title: 'Set', Description: 'Edited', MenuTitle: 'Menu' },
        dirtyNames: ['Description', 'Title'],
      });
      click('Set back');
      await see('form dirty:Description');
      await see('Title clean');
    },
  },
  {
    name: 'useFieldValue reads a sibling and follows its changes',
    run: async (adapter) => {
      renderForm({ adapter, extra: <Mirror name="Title" /> });
      await see('Mirror: Old');
      change('Title', 'New');
      await see('Mirror: New');
    },
  },
  {
    name: 'useFormValues returns every value by name and follows changes',
    run: async (adapter) => {
      let latest: Values = {};
      renderForm({
        adapter,
        extra: (
          <ValuesProbe
            onValues={(values) => {
              latest = values;
            }}
          />
        ),
      });
      expect(latest).toEqual(DEFAULTS);
      change('Title', 'New');
      await see('form dirty:Title');
      expect(latest).toEqual(EDITED);
    },
  },
  {
    name: 'a name with a dot or brackets is one flat field everywhere',
    run: async (adapter) => {
      const flat = { 'Meta.Title': 'A', 'Tags[]': 'x', Plain: 'p' };
      const edited = { ...flat, 'Meta.Title': 'B' };
      const badTag: ErrorItem = { id: 1, field: 'Tags[]', value: 'Bad tag' };
      let latest: Values = {};
      let errors: ErrorItem[] = [serverSaidNo];
      const { onSubmit } = renderForm({
        adapter,
        defaultValues: flat,
        fields: ['Meta.Title', 'Tags[]'],
        onSubmit: submitMock({ errors: [badTag] }),
        onRender: (state) => {
          errors = state.errors;
        },
        extra: (
          <>
            <Mirror name="Meta.Title" />
            <ValuesProbe
              onValues={(values) => {
                latest = values;
              }}
            />
          </>
        ),
      });
      change('Meta.Title', 'B');
      await see('Mirror: B');
      await see('form dirty:Meta.Title');
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({ values: edited, dirtyNames: ['Meta.Title'] });
      await see('Tags[] error: Bad tag');
      expect(latest).toEqual(edited);
      expect(errors).toEqual([]);
    },
  },
  {
    name: 'a submit after setErrors still calls onSubmit and clears the errors',
    run: async (adapter) => {
      const { onSubmit } = renderForm({
        adapter,
        actions: { 'Set errors': (state) => state.setErrors([titleRequired, serverSaidNo]) },
      });
      click('Set errors');
      await see(TITLE_ERROR);
      click(SUBMIT);
      expect(await submitted(onSubmit)).toEqual({ values: DEFAULTS, dirtyNames: [] });
      expect(onSubmit).toHaveBeenCalledTimes(1);
      await expectGone(TITLE_ERROR_START);
      await expectGone('Server said no');
      await see('idle');
    },
  },
  {
    name: 'a submit after a reset that cleared a field error still calls onSubmit',
    run: async (adapter) => {
      const { onSubmit } = renderForm({
        adapter,
        onSubmit: submitMock({ errors: [titleRequired] }),
        actions: { Reset: (state) => state.reset({ ...DEFAULTS, Title: 'Reset' }) },
      });
      click(SUBMIT);
      await see(TITLE_ERROR);
      await see('idle');
      click('Reset');
      await expectValueSoon('Title', 'Reset');
      await expectGone(TITLE_ERROR_START);
      click(SUBMIT);
      expect(await submitted(onSubmit, 2)).toEqual({
        values: { ...DEFAULTS, Title: 'Reset' },
        dirtyNames: [],
      });
      expect(onSubmit).toHaveBeenCalledTimes(2);
      await see('idle');
      await see('form clean:');
      await expectGone(TITLE_ERROR_START);
    },
  },
  ...mergeCases,
];
