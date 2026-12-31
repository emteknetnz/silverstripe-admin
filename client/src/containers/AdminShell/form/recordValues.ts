import type { FormField, FormSchemaAnswer } from '../../../contract/types';
import type { FormValues } from '../../../lib/form/context';

/** A selection group is the one container with a value, so it is a leaf and its children are leaves too */
export const collectLeaves = (fields: FormField[]): FormField[] =>
  fields.flatMap((field) => {
    if (!field.children) {
      return [field];
    }
    const children = collectLeaves(field.children);
    return field.component === 'SelectionGroup' ? [field, ...children] : children;
  });

const filterFields = (fields: FormField[], name: string): FormField[] =>
  fields
    .filter((field) => field.name !== name)
    .map((field) =>
      field.children ? { ...field, children: filterFields(field.children, name) } : field,
    );

/** The answer without the field of that name, at any depth */
export const omitField = (answer: FormSchemaAnswer, name: string): FormSchemaAnswer => ({
  ...answer,
  schema: { ...answer.schema, fields: filterFields(answer.schema.fields, name) },
});

const markReadOnly = (fields: FormField[]): FormField[] =>
  fields.map((field) => ({
    ...field,
    readOnly: true,
    ...(field.children ? { children: markReadOnly(field.children) } : {}),
  }));

/** The answer with every field read-only, at any depth */
export const makeReadOnly = (answer: FormSchemaAnswer): FormSchemaAnswer => ({
  ...answer,
  schema: { ...answer.schema, fields: markReadOnly(answer.schema.fields) },
});

export const isSendable = (field: FormField): boolean =>
  !field.readOnly &&
  !field.data.layout &&
  field.name !== 'ID' &&
  field.name !== 'SecurityID' &&
  !field.name.startsWith('action_');

/** The names of the fields of the answer that a save can send */
export const findSendableNames = (answer: FormSchemaAnswer): ReadonlySet<string> =>
  new Set(
    collectLeaves(answer.schema.fields)
      .filter(isSendable)
      .map((field) => field.name),
  );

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
