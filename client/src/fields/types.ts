import type { FormField } from '../contract/types';

/** The props of every field component file: the schema field's own keys plus the form context's. */
export type FieldProps = Omit<FormField, 'source'> & {
  value: unknown;
  onChange: (value: unknown) => void;
  onBlur: () => void;
  message: string | null;
  readOnly: boolean;
};
