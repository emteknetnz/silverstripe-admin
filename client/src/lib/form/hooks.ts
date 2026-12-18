import { useContext } from 'react';
import {
  AdapterContext,
  FieldSchemaContext,
  type FieldSchema,
  type FieldState,
  type FormAdapter,
  type FormState,
  type FormValues,
} from './context';

const useAdapter = (hookName: string): FormAdapter => {
  const adapter = useContext(AdapterContext);
  if (!adapter) {
    throw new Error(`${hookName} is used outside a form`);
  }
  return adapter;
};

export const useField = (name: string): FieldState & { schema: FieldSchema | undefined } => {
  const adapter = useAdapter('useField');
  const field = adapter.useField(name);
  const schema = useContext(FieldSchemaContext)[name];
  return { ...field, schema };
};

export const useFieldValue = (name: string): unknown =>
  useAdapter('useFieldValue').useFieldValue(name);

export const useFormState = (): FormState => useAdapter('useFormState').useFormState();

export const useFormValues = (): FormValues => useAdapter('useFormValues').useFormValues();
