import type { FieldState, FormField, FormSchemaAnswer } from '../../contract/types';
import { readFixture } from '../../contract/tests/readFixture';

const findField = (fields: FormField[], name: string): FormField | undefined => {
  for (const field of fields) {
    if (field.name === name) {
      return field;
    }
    const found = findField(field.children ?? [], name);
    if (found) {
      return found;
    }
  }
  return undefined;
};

/** Returns a leaf field of a recorded form schema, its state entry and its title as a string. */
export const getFixtureField = (
  name: string,
  fixture = 'form-schema.fields-record-edit',
): { field: FormField; state: FieldState; title: string } => {
  const answer = readFixture<FormSchemaAnswer>(fixture);
  const field = findField(answer.schema.fields, name);
  const state = answer.state.fields.find((entry) => entry.id === field?.id);
  if (!field || !state || typeof field.title !== 'string') {
    throw new Error(`Fixture ${fixture} has no field ${name} with a state entry and a text title`);
  }
  return { field, state, title: field.title };
};
