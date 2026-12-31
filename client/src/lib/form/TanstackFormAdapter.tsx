import { useField, useForm, useSelector, type FormApi } from '@tanstack/react-form';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ErrorItem } from '../../contract/types';
import {
  AdapterContext,
  type FormAdapter,
  type FormState,
  type FormStateProviderProps,
  type FormValues,
} from './context';
import { copyContent, isSameContent, pickChanged } from './content';
import { useSubmitHolds } from './hooks';
import { decodeName, encodeName } from './names';
import { isSabotaged } from '../sabotage';

type Form = FormApi<
  FormValues,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  unknown
>;
type Internal = { form: Form; state: FormState };

const InternalContext = createContext<Internal | null>(null);

const useInternal = (): Internal => {
  const internal = useContext(InternalContext);
  if (!internal) {
    throw new Error('The TanStack Form adapter hooks are used outside its provider');
  }
  return internal;
};

const mapKeys = (values: FormValues, mapName: (name: string) => string): FormValues =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [mapName(key), value]));

/** A copy of the field meta without the named keys, each kept entry copied, as the derived field meta needs to see the change */
const copyWithout = <T extends object>(record: Partial<Record<string, T>>, names: string[]) => {
  const copy: Partial<Record<string, T>> = {};
  Object.entries(record).forEach(([name, entry]) => {
    if (!names.includes(name) && entry !== undefined) {
      copy[name] = { ...entry };
    }
  });
  return copy;
};

// A field is dirty while its value differs from the values of the last reset, so a change that is reverted is clean
const selectDirtyNames = (form: Form): string[] =>
  Object.entries(form.state.fieldMeta)
    .filter(([, meta]) => {
      // Jig sabotage switch, removed before the pull requests (see Sabotage)
      if (isSabotaged('dirty-keeps-reverted')) {
        return meta?.isDirty === true;
      }
      return meta?.isDefaultValue === false;
    })
    .map(([name]) => decodeName(name));

// An error left in errorMap.onServer stops handleSubmit from submitting, so clear every one before a submit
const clearServerErrors = (form: Form) => {
  Object.keys(form.state.fieldMeta).forEach((name) => {
    form.setFieldMeta(name, (meta) => ({
      ...meta,
      errorMap: { ...meta.errorMap, onServer: undefined },
    }));
  });
};

/** Gives the form new saved values and the values to show, and drops the fields named in `gone` */
const rebase = (form: Form, saved: FormValues, values: FormValues, gone: string[] = []) => {
  // The new saved values go in first, so no field is dirty for a render that should not be
  form.update({ ...form.options, defaultValues: saved });
  form.baseStore.setState((current) => ({
    ...current,
    values,
    // The derived field meta reuses its last result when each kept entry is the same object, so copyWithout copies them
    fieldMetaBase:
      gone.length === 0 ? current.fieldMetaBase : copyWithout(current.fieldMetaBase, gone),
  }));
};

const adapter: FormAdapter = {
  useField: (name) => {
    const { form } = useInternal();
    const encoded = encodeName(name);
    const field = useField({ form, name: encoded });
    const { value, meta } = field.state;
    const firstError: unknown = meta.errors[0];
    return {
      value,
      // TanStack Form runs no validator on change, so a server error stays until it is cleared here
      onChange: (next) => {
        form.setFieldMeta(encoded, (current) => ({
          ...current,
          errorMap: { ...current.errorMap, onServer: undefined },
        }));
        field.handleChange(next);
      },
      onBlur: field.handleBlur,
      error: typeof firstError === 'string' ? firstError : null,
      isDirty: !meta.isDefaultValue,
    };
  },
  useFieldValue: (name) => {
    const { form } = useInternal();
    const encoded = encodeName(name);
    const value: unknown = useSelector(form.store, (state) => state.values[encoded]);
    return value;
  },
  useFormState: () => useInternal().state,
  useFormValues: () => {
    const { form } = useInternal();
    const values = useSelector(form.store, (state) => state.values);
    return useMemo(() => mapKeys(values, decodeName), [values]);
  },
};

export const TanstackFormAdapter = ({
  defaultValues,
  onSubmit,
  children,
}: Omit<FormStateProviderProps, 'adapter'>) => {
  const [formErrors, setFormErrors] = useState<ErrorItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const previousDefaults = useRef(defaultValues);
  const holds = useSubmitHolds();
  // The names the form holds: those of the last reset and those merged since
  const held = useRef(new Set(Object.keys(defaultValues)));
  // useForm applies its defaultValues option on every render, so it must hold the values of the last reset
  const [baseline, setBaseline] = useState(() => mapKeys(defaultValues, encodeName));

  const setErrors = (items: ErrorItem[], target: Form) => {
    clearServerErrors(target);
    const unmatched = items.filter((item) => {
      const isFieldError = item.field !== undefined && held.current.has(item.field);
      if (isFieldError) {
        target.setFieldMeta(encodeName(item.field ?? ''), (meta) => ({
          ...meta,
          errorMap: { ...meta.errorMap, onServer: item.value },
        }));
      }
      return !isFieldError;
    });
    setFormErrors(unmatched);
  };

  const markSaved = (values: FormValues, sent: FormValues, target: Form) => {
    const written = mapKeys(
      Object.fromEntries(Object.entries(values).filter(([name]) => held.current.has(name))),
      encodeName,
    );
    if (Object.keys(written).length === 0) {
      return;
    }
    const current = target.state.values;
    const taken = Object.entries(written).filter(([name]) =>
      isSameContent(current[name], sent[name]),
    );
    const saved = { ...target.options.defaultValues, ...written };
    setBaseline(saved);
    rebase(target, saved, { ...current, ...Object.fromEntries(taken) });
  };

  const form: Form = useForm({
    defaultValues: baseline,
    onSubmit: async ({ value, formApi }) => {
      const sent: FormValues = Object.fromEntries(
        Object.entries(value).map(([name, item]) => [name, copyContent(item)]),
      );
      const result = await onSubmit(
        { values: mapKeys(sent, decodeName), dirtyNames: selectDirtyNames(formApi) },
        (written) => markSaved(written, sent, formApi),
        () => mapKeys(pickChanged(formApi.state.values, sent), decodeName),
      );
      setErrors((result && result.errors) || [], formApi);
    },
  });
  const dirtyNames = useSelector(form.store, () => selectDirtyNames(form));

  useEffect(() => {
    if (previousDefaults.current === defaultValues) {
      return;
    }
    previousDefaults.current = defaultValues;
    held.current = new Set(Object.keys(defaultValues));
    const saved = mapKeys(defaultValues, encodeName);
    // Not `form.options`, which `useForm` copies once and never again
    const previous = baseline;
    const current = form.state.values;
    const gone = Object.keys(previous).filter((name) => !(name in saved));
    const values = Object.fromEntries(
      Object.entries(saved).map(([name, value]) => {
        const isEdited = name in previous && !isSameContent(current[name], previous[name]);
        return [name, isEdited ? current[name] : value];
      }),
    );
    setBaseline(saved);
    rebase(form, saved, values, gone);
  }, [defaultValues, form, baseline]);

  const state: FormState = {
    isDirty: dirtyNames.length > 0,
    dirtyNames,
    isSubmitting,
    errors: formErrors,
    submit: async () => {
      setErrors([], form);
      setIsSubmitting(true);
      try {
        if (holds.isHeld() && !(await holds.wait())) {
          return;
        }
        await form.handleSubmit();
      } finally {
        setIsSubmitting(false);
      }
    },
    reset: (values) => {
      held.current = new Set(Object.keys(values));
      const next = mapKeys(values, encodeName);
      setBaseline(next);
      form.reset(next);
      setFormErrors([]);
    },
    mergeDefaults: (values) => {
      // A held field that is dirty keeps its edit and its saved value, and one that already holds the value needs nothing
      const dirty = selectDirtyNames(form);
      const followed = mapKeys(
        Object.fromEntries(
          Object.entries(values).filter(
            ([name, value]) =>
              !dirty.includes(name) &&
              !(held.current.has(name) && Object.is(baseline[encodeName(name)], value)),
          ),
        ),
        encodeName,
      );
      if (Object.keys(followed).length === 0) {
        return;
      }
      Object.keys(values).forEach((name) => held.current.add(name));
      setBaseline((current) => ({ ...current, ...followed }));
      // The new saved values go in first, so the followed fields are never dirty for a render
      form.update({
        ...form.options,
        defaultValues: { ...form.options.defaultValues, ...followed },
      });
      form.baseStore.setState((current) => ({
        ...current,
        values: { ...current.values, ...followed },
      }));
    },
    removeFields: (names) => {
      const dropped = names.filter((name) => held.current.has(name)).map(encodeName);
      if (dropped.length === 0) {
        return;
      }
      names.forEach((name) => held.current.delete(name));
      const without = (record: FormValues): FormValues =>
        Object.fromEntries(Object.entries(record).filter(([name]) => !dropped.includes(name)));
      setBaseline(without);
      form.update({ ...form.options, defaultValues: without(form.options.defaultValues ?? {}) });
      form.baseStore.setState((current) => ({
        ...current,
        values: without(current.values),
        // The derived field meta reuses its last result when each kept entry is the same object, so copyWithout copies them
        fieldMetaBase: copyWithout(current.fieldMetaBase, dropped),
      }));
    },
    setErrors: (items) => setErrors(items, form),
    setValues: (values) => {
      Object.entries(values).forEach(([name, value]) => {
        form.setFieldValue(encodeName(name), value);
      });
    },
  };

  return (
    <InternalContext.Provider value={{ form, state }}>
      <AdapterContext.Provider value={adapter}>{children}</AdapterContext.Provider>
    </InternalContext.Provider>
  );
};
