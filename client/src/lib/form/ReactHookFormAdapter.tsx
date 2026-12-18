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
import { decodeName, encodeName } from './names';

type Internal = { methods: UseFormReturn; state: FormState };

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
    const { methods } = useInternal();
    const encoded = encodeName(name);
    const { field, fieldState } = useController({ name: encoded, control: methods.control });
    return {
      value: field.value,
      // RHF keeps a server error set by setError until it is cleared
      onChange: (value) => {
        methods.clearErrors(encoded);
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
  // Reading both subscribes this component to them
  const { isDirty, dirtyFields } = methods.formState;
  const dirtyNames = Object.keys(dirtyFields).map(decodeName);

  useEffect(() => {
    if (previousDefaults.current === defaultValues) {
      return;
    }
    previousDefaults.current = defaultValues;
    methods.reset(mapKeys(defaultValues, encodeName));
    setFormErrors([]);
  }, [defaultValues, methods]);

  const setErrors = (items: ErrorItem[]) => {
    methods.clearErrors();
    const unmatched = items.filter((item) => {
      const isFieldError = item.field !== undefined && item.field in defaultValues;
      if (isFieldError) {
        methods.setError(encodeName(item.field ?? ''), { type: 'server', message: item.value });
      }
      return !isFieldError;
    });
    setFormErrors(unmatched);
  };

  const reset = (values: FormValues) => {
    methods.reset(mapKeys(values, encodeName));
    setFormErrors([]);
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
      const result = await onSubmit({
        values: mapKeys(methods.getValues(), decodeName),
        dirtyNames: Object.keys(methods.formState.dirtyFields).map(decodeName),
      });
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
    setErrors,
    setValues,
  };

  return (
    <InternalContext.Provider value={{ methods, state }}>
      <AdapterContext.Provider value={adapter}>{children}</AdapterContext.Provider>
    </InternalContext.Provider>
  );
};
