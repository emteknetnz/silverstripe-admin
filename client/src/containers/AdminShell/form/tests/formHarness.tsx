import type { ReactNode } from 'react';
import type { FormSchemaAnswer } from '../../../../contract/types';
import CheckboxField from '../../../../fields/CheckboxField';
import CheckboxSetField from '../../../../fields/CheckboxSetField';
import DropdownField from '../../../../fields/DropdownField';
import ListboxField from '../../../../fields/ListboxField';
import LiteralField from '../../../../fields/LiteralField';
import NumericField from '../../../../fields/NumericField';
import PasswordField from '../../../../fields/PasswordField';
import TextField from '../../../../fields/TextField';
import TextareaField from '../../../../fields/TextareaField';
import UnsupportedField from '../../../../fields/UnsupportedField';
import { FormStateProvider } from '../../../../lib/form/FormStateProvider';
import { useFormState } from '../../../../lib/form/hooks';
import type { Importer } from '../../../../lib/modules/moduleLoader';
import type { SubmitResult, Submission } from '../../../../lib/form/context';

const components: Record<string, unknown> = {
  TextField,
  TextareaField,
  CheckboxField,
  DropdownField,
  NumericField,
  LiteralField,
  CheckboxSetField,
  ListboxField,
  PasswordField,
  UnsupportedField,
  RelationGrid: () => null,
};

/** Maps /fields/<Name>.js, with or without a query, to the field component of that name. */
export const fieldImporter: Importer = (url) => {
  const name = /\/fields\/([A-Za-z]+)\.js/.exec(url)?.[1];
  const component = name ? components[name] : undefined;
  return component
    ? Promise.resolve({ default: component })
    : Promise.reject(new Error(`No test component for ${url}`));
};

export const buildDefaults = (answer: FormSchemaAnswer): Record<string, unknown> =>
  Object.fromEntries(answer.state.fields.map((entry) => [entry.name, entry.value ?? '']));

export const Submit = () => {
  const form = useFormState();
  return (
    <button type="button" onClick={() => void form.submit()}>
      {/* eslint-disable-next-line react/jsx-no-literals -- test text */}
      {'Send'}
    </button>
  );
};

export const FormHost = ({
  answer,
  onSubmit = () => Promise.resolve(undefined),
  children,
}: {
  answer: FormSchemaAnswer;
  onSubmit?: (submission: Submission) => Promise<SubmitResult>;
  children: ReactNode;
}) => (
  <FormStateProvider defaultValues={buildDefaults(answer)} onSubmit={onSubmit}>
    {children}
  </FormStateProvider>
);
