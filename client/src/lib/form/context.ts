import { createContext, type ReactNode } from 'react';
import type { ErrorItem } from '../../contract/types';

export type FormValues = Record<string, unknown>;

export type Submission = { values: FormValues; dirtyNames: string[] };

export type SubmitResult = { errors?: ErrorItem[] } | void;

export type FormStateProviderProps = {
  defaultValues: FormValues;
  onSubmit: (submission: Submission) => Promise<SubmitResult>;
  adapter?: 'react-hook-form' | 'tanstack-form';
  children: ReactNode;
};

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
