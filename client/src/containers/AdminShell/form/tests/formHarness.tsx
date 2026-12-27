import { useState } from 'react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FormSchemaAnswer } from '../../../../contract/types';
import ApiMultiPicker from '../../../../fields/ApiMultiPicker';
import ApiSinglePicker from '../../../../fields/ApiSinglePicker';
import ApiUploadPicker from '../../../../fields/ApiUploadPicker';
import CheckboxField from '../../../../fields/CheckboxField';
import CheckboxSetField from '../../../../fields/CheckboxSetField';
import CurrencyField from '../../../../fields/CurrencyField';
import DateField from '../../../../fields/DateField';
import DatetimeField from '../../../../fields/DatetimeField';
import DropdownField from '../../../../fields/DropdownField';
import EmailField from '../../../../fields/EmailField';
import GroupedDropdownField from '../../../../fields/GroupedDropdownField';
import HeaderField from '../../../../fields/HeaderField';
import HtmlReadonlyField from '../../../../fields/HtmlReadonlyField';
import LabelField from '../../../../fields/LabelField';
import ListboxField from '../../../../fields/ListboxField';
import LiteralField from '../../../../fields/LiteralField';
import LookupField from '../../../../fields/LookupField';
import MoneyField from '../../../../fields/MoneyField';
import NumericField from '../../../../fields/NumericField';
import OptionsetField from '../../../../fields/OptionsetField';
import PasswordField from '../../../../fields/PasswordField';
import SearchableDropdownField from '../../../../fields/SearchableDropdownField';
import TextField from '../../../../fields/TextField';
import TextareaField from '../../../../fields/TextareaField';
import TimeField from '../../../../fields/TimeField';
import UnsupportedField from '../../../../fields/UnsupportedField';
import UrlField from '../../../../fields/UrlField';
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
  EmailField,
  UrlField,
  CurrencyField,
  MoneyField,
  HeaderField,
  LabelField,
  HtmlReadonlyField,
  LookupField,
  OptionsetField,
  GroupedDropdownField,
  DateField,
  TimeField,
  DatetimeField,
  SearchableDropdownField,
  ApiSinglePicker,
  ApiMultiPicker,
  ApiUploadPicker,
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

/** The edit forms hold fields that read through TanStack Query, so every host has a client */
export const QueryHost = ({ children }: { children: ReactNode }) => {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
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
  <QueryHost>
    <FormStateProvider defaultValues={buildDefaults(answer)} onSubmit={onSubmit}>
      {children}
    </FormStateProvider>
  </QueryHost>
);
