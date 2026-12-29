import { createContext, type ComponentType, type ReactNode } from 'react';
import type { ErrorItem } from '../../contract/types';

export type FormValues = Record<string, unknown>;

export type Submission = { values: FormValues; dirtyNames: string[] };

export type SubmitResult = { errors?: ErrorItem[] } | void;

/**
 * Makes these the saved values of the fields they name and keeps every value and error,
 * for a submit that wrote some of the values and then failed
 */
export type MarkSaved = (values: FormValues) => void;

export type FormStateProviderProps = {
  defaultValues: FormValues;
  onSubmit: (submission: Submission, markSaved: MarkSaved) => Promise<SubmitResult>;
  adapter?: FormAdapterComponent;
  children: ReactNode;
};

/** A component that runs one form library and provides the hooks' adapter context. */
export type FormAdapterComponent = ComponentType<Omit<FormStateProviderProps, 'adapter'>>;

export type FieldState = {
  value: unknown;
  onChange: (value: unknown) => void;
  onBlur: () => void;
  error: string | null;
  isDirty: boolean;
};

export type FieldSchema = Record<string, unknown>;

export type FormState = {
  isDirty: boolean;
  dirtyNames: string[];
  isSubmitting: boolean;
  errors: ErrorItem[];
  submit: () => Promise<void>;
  reset: (values: FormValues) => void;
  mergeDefaults: (values: FormValues) => void;
  removeFields: (names: string[]) => void;
  setErrors: (items: ErrorItem[]) => void;
  setValues: (values: FormValues) => void;
};

/** What an adapter gives the hooks. Each member is a hook, called under a provider the adapter renders. */
export type FormAdapter = {
  useField: (name: string) => FieldState;
  useFieldValue: (name: string) => unknown;
  useFormState: () => FormState;
  useFormValues: () => FormValues;
};

export const AdapterContext = createContext<FormAdapter | null>(null);

export const FieldSchemaContext = createContext<Record<string, FieldSchema>>({});
