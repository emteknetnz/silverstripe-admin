import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
import { copyContent, isSameContent, pickChanged } from './content';
import { useSubmitHolds } from './hooks';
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

/** Gives the form new saved values, and sets each field that `next` gives another value than it holds */
const rebase = (methods: UseFormReturn, saved: FormValues, next: FormValues) => {
  // RHF works the dirty fields out again, against the new saved values
  methods.reset(saved, { keepValues: true, keepErrors: true });
  const current = methods.getValues();
  Object.entries(next)
    .filter(([name, value]) => !isSameContent(current[name], value))
    .forEach(([name, value]) => methods.setValue(name, value, { shouldDirty: true }));
};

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
  const holds = useSubmitHolds();
  // A submit that waited for a held request calls the handler of the newest render
  const latestOnSubmit = useRef(onSubmit);
  useLayoutEffect(() => {
    latestOnSubmit.current = onSubmit;
  });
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
    const saved = mapKeys(defaultValues, encodeName);
    const previous = baseline.current;
    const current = methods.getValues();
    const gone = Object.keys(previous).filter((name) => !(name in saved));
    const next = Object.fromEntries(
      Object.entries(saved).map(([name, value]) => {
        const isEdited = name in previous && !isSameContent(current[name], previous[name]);
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        const keepsEdit = isEdited && !isSabotaged('save-drops-typed');
        return [name, keepsEdit ? current[name] : value];
      }),
    );
    gone.forEach((name) => changed.delete(name));
    methods.unregister(gone, { keepDefaultValue: false });
    baseline.current = saved;
    rebase(methods, saved, next);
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

  const markSaved = (values: FormValues, sent: FormValues) => {
    const written = Object.entries(mapKeys(values, encodeName)).filter(
      ([name]) => name in baseline.current,
    );
    if (written.length === 0) {
      return;
    }
    const current = methods.getValues();
    const next = Object.fromEntries(
      written.filter(([name]) => isSameContent(current[name], sent[name])),
    );
    baseline.current = { ...baseline.current, ...Object.fromEntries(written) };
    rebase(methods, baseline.current, next);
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
      if (holds.isHeld() && !(await holds.wait())) {
        return;
      }
      const sent: FormValues = Object.fromEntries(
        Object.entries(methods.getValues()).map(([name, value]) => [name, copyContent(value)]),
      );
      const result = await latestOnSubmit.current(
        {
          values: mapKeys(sent, decodeName),
          dirtyNames: selectDirtyNames(methods.formState.dirtyFields),
        },
        (values) => markSaved(values, sent),
        () => mapKeys(pickChanged(methods.getValues(), sent), decodeName),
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
