import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useController, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import type { ErrorItem } from '../../contract/types';
import {
  AdapterContext,
  type FormAdapter,
  type FormState,
  type FormStateProviderProps,
  type FormValues,
} from './context';
import { isSabotaged } from '../sabotage';
import { decodeName, encodeName } from './names';

type Internal = { methods: UseFormReturn; state: FormState; changed: Set<string> };

const InternalContext = createContext<Internal | null>(null);

const useInternal = (): Internal => {
  const internal = useContext(InternalContext);
  if (!internal) {
    throw new Error('The React Hook Form adapter hooks are used outside its provider');
  }
  return internal;
};

const mapKeys = (values: FormValues, mapName: (name: string) => string): FormValues =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [mapName(key), value]));

const adapter: FormAdapter = {
  useField: (name) => {
    const { methods, changed } = useInternal();
    const encoded = encodeName(name);
    const { field, fieldState } = useController({ name: encoded, control: methods.control });
    return {
      value: field.value,
      // RHF keeps a server error set by setError until it is cleared
      onChange: (value) => {
        methods.clearErrors(encoded);
        changed.add(encoded);
        field.onChange(value);
      },
      onBlur: field.onBlur,
      error: fieldState.error?.message ?? null,
      isDirty: fieldState.isDirty,
    };
  },
  useFieldValue: (name) => {
    const { methods } = useInternal();
    const value: unknown = useWatch({ name: encodeName(name), control: methods.control });
    return value;
  },
  useFormState: () => useInternal().state,
  useFormValues: () => {
    const { methods } = useInternal();
    const watched = useWatch({ control: methods.control });
    return useMemo(() => mapKeys(watched, decodeName), [watched]);
  },
};

export const ReactHookFormAdapter = ({
  defaultValues,
  onSubmit,
  children,
}: Omit<FormStateProviderProps, 'adapter'>) => {
  const methods = useForm({ defaultValues: mapKeys(defaultValues, encodeName) });
  const [formErrors, setFormErrors] = useState<ErrorItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const previousDefaults = useRef(defaultValues);
  // The values of the last reset plus those merged since: the form's saved values and the names it holds
  const baseline = useRef(mapKeys(defaultValues, encodeName));
  // Reading both subscribes this component to them
  const { isDirty: formIsDirty, dirtyFields } = methods.formState;
  // The names ever changed since the last reset, which only the sabotage switch reads
  const [changed] = useState(() => new Set<string>());
  // A field is dirty while its value differs from the saved values, so a change that is reverted is clean
  const selectDirtyNames = (fields: Record<string, unknown>): string[] => {
    // Jig sabotage switch, removed before the pull requests (see Sabotage)
    if (isSabotaged('rhf-dirty-keeps-reverted')) {
      return [...changed].map(decodeName);
    }
    return Object.keys(fields).map(decodeName);
  };
  const dirtyNames = selectDirtyNames(dirtyFields);
  // RHF's own flag deep-compares against the saved values, so a mounted input that registers a removed field again keeps it true
  const isDirty = formIsDirty && dirtyNames.length > 0;

  useEffect(() => {
    if (previousDefaults.current === defaultValues) {
      return;
    }
    previousDefaults.current = defaultValues;
    baseline.current = mapKeys(defaultValues, encodeName);
    changed.clear();
    methods.reset(baseline.current);
    setFormErrors([]);
  }, [defaultValues, methods, changed]);

  const setErrors = (items: ErrorItem[]) => {
    methods.clearErrors();
    const unmatched = items.filter((item) => {
      const isFieldError = item.field !== undefined && encodeName(item.field) in baseline.current;
      if (isFieldError) {
        methods.setError(encodeName(item.field ?? ''), { type: 'server', message: item.value });
      }
      return !isFieldError;
    });
    setFormErrors(unmatched);
  };

  const reset = (values: FormValues) => {
    baseline.current = mapKeys(values, encodeName);
    changed.clear();
    methods.reset(baseline.current);
    setFormErrors([]);
  };

  const mergeDefaults = (values: FormValues) => {
    // A held field that is dirty keeps its edit and its saved value, and one that already holds the value needs nothing
    const { dirtyFields } = methods.formState;
    const followed = Object.fromEntries(
      Object.entries(mapKeys(values, encodeName)).filter(
        ([name, value]) =>
          !(name in dirtyFields) &&
          !(name in baseline.current && Object.is(baseline.current[name], value)),
      ),
    );
    if (Object.keys(followed).length === 0) {
      return;
    }
    baseline.current = { ...baseline.current, ...followed };
    methods.reset(baseline.current, { keepDirtyValues: true, keepErrors: true });
  };

  const markSaved = (values: FormValues) => {
    const written = Object.entries(mapKeys(values, encodeName)).filter(
      ([name]) => name in baseline.current,
    );
    if (written.length === 0) {
      return;
    }
    baseline.current = { ...baseline.current, ...Object.fromEntries(written) };
    // RHF works the dirty fields out again, against the new saved values
    methods.reset(baseline.current, { keepValues: true, keepErrors: true });
  };

  const removeFields = (names: string[]) => {
    const encoded = names.map(encodeName).filter((name) => name in baseline.current);
    if (encoded.length === 0) {
      return;
    }
    baseline.current = Object.fromEntries(
      Object.entries(baseline.current).filter(([name]) => !encoded.includes(name)),
    );
    methods.unregister(encoded, { keepDefaultValue: false });
    methods.reset(baseline.current, { keepDirtyValues: true, keepErrors: true });
  };

  const setValues = (values: FormValues) => {
    Object.entries(values).forEach(([name, value]) => {
      methods.setValue(encodeName(name), value, { shouldDirty: true });
    });
  };

  const submit = async () => {
    setErrors([]);
    setIsSubmitting(true);
    try {
      const result = await onSubmit(
        {
          values: mapKeys(methods.getValues(), decodeName),
          dirtyNames: selectDirtyNames(methods.formState.dirtyFields),
        },
        markSaved,
      );
      setErrors((result && result.errors) || []);
    } finally {
      setIsSubmitting(false);
    }
  };

  const state: FormState = {
    isDirty,
    dirtyNames,
    isSubmitting,
    errors: formErrors,
    submit,
    reset,
    mergeDefaults,
    removeFields,
    setErrors,
    setValues,
  };

  return (
    <InternalContext.Provider value={{ methods, state, changed }}>
      <AdapterContext.Provider value={adapter}>{children}</AdapterContext.Provider>
    </InternalContext.Provider>
  );
};
