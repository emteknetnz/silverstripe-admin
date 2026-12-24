import type { FormField } from '../contract/types';

/** The props of every field component file: the schema field's own keys plus the form context's. */
export type FieldProps = Omit<FormField, 'source'> & {
  value: unknown;
  onChange: (value: unknown) => void;
  onBlur: () => void;
  message: string | null;
  readOnly: boolean;
  /** The IDs of the elements that describe the control, set as its `aria-describedby`. */
  describedBy: string | undefined;
  /** The record's API path below `/admin/api/`, such as `framework/members/3`; undefined on a new record */
  record?: string;
};
