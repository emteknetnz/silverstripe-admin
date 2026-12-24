import type { FormField, FormSchemaAnswer } from '../../../contract/types';
import type { FormValues } from '../../../lib/form/context';

export const collectLeaves = (fields: FormField[]): FormField[] =>
  fields.flatMap((field) => (field.children ? collectLeaves(field.children) : [field]));

export const isSendable = (field: FormField): boolean =>
  !field.readOnly &&
  !field.data.layout &&
  field.name !== 'ID' &&
  field.name !== 'SecurityID' &&
  !field.name.startsWith('action_');

export const toFormValue = (value: unknown): unknown =>
  value === null || value === undefined ? '' : value;

export const isStructural = (field: FormField): boolean => field.schemaType === 'Structural';

export const buildDefaultValues = (answer: FormSchemaAnswer): FormValues =>
  Object.fromEntries(
    collectLeaves(answer.schema.fields)
      .filter((field) => !isStructural(field))
      .map((field) => [
        field.name,
        toFormValue(answer.state.fields.find((entry) => entry.id === field.id)?.value),
      ]),
  );
