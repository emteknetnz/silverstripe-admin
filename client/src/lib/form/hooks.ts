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
import { HoldsContext, type Holds } from './holds';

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

const useHolds = (hookName: string): Holds => {
  const holds = useContext(HoldsContext);
  if (!holds) {
    throw new Error(`${hookName} is used outside a form`);
  }
  return holds;
};

/** For the host of a form, which waits for what its fields hold */
export const useSubmitHolds = (): Holds => useHolds('useSubmitHolds');

/** For a field: hand it the promise of a request that will change its value, and the submit waits for it */
export const useSubmitHold = (): Holds['hold'] => useHolds('useSubmitHold').hold;
