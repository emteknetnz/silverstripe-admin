import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ModalBody, ModalFooter } from 'reactstrap';
import type { ErrorItem, FormField, FormSchemaAnswer } from '../../contract/types';
import { ApiError, callApi, getApiUrl } from '../../lib/api/api';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import type { FormValues, SubmitResult, Submission } from '../../lib/form/context';
import { useFormState } from '../../lib/form/hooks';
import { _t } from '../../lib/i18n';
import { ErrorList } from './form/ErrorList';
import { buildDefaultValues, collectLeaves, toFormValue } from './form/recordValues';
import { SchemaForm } from './form/SchemaForm';
import { schemaQueryOptions } from './recordQueries';

export type RecordlessFormProps = {
  /** The API name of the form, such as editor-external-link */
  name: string;
  /** Sent as context[<key>] on both routes */
  context?: Record<string, string>;
  /** Initial values that win over those of the schema */
  values?: Record<string, unknown>;
  /** Extra keys for the data of a field, by field name */
  fieldData?: Record<string, Record<string, unknown>>;
  submitLabel: string;
  /** Gets what :validate answered, with `{}` for no attributes. The caller closes the dialog */
  onSubmit: (values: Record<string, unknown>, attributes: Record<string, string | number>) => void;
  onCancel: () => void;
};

type ValidateAnswer = {
  values: Record<string, unknown>;
  attributes?: Record<string, string | number>;
};

type ContentProps = Omit<RecordlessFormProps, 'name' | 'context'> & {
  schemaUrl: string;
  validateUrl: string;
};

// Sorted, so a context with the same keys and values gives the same address
const buildQuery = (context: Record<string, string>): string => {
  const params = new URLSearchParams(
    Object.entries(context)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([key, value]) => [`context[${key}]`, value]),
  ).toString();
  return params === '' ? '' : `?${params}`;
};

const addFieldData = (
  answer: FormSchemaAnswer,
  fieldData: Record<string, Record<string, unknown>>,
): FormSchemaAnswer => {
  const extras = new Map(Object.entries(fieldData));
  const names = new Map(collectLeaves(answer.schema.fields).map((field) => [field.id, field.name]));
  const addToFields = (fields: FormField[]): FormField[] =>
    fields.map((field) => ({
      ...field,
      data: { ...field.data, ...extras.get(field.name) },
      ...(field.children ? { children: addToFields(field.children) } : {}),
    }));
  return {
    ...answer,
    schema: { ...answer.schema, actions: [], fields: addToFields(answer.schema.fields) },
    // The state's data wins over the schema's, so the extra keys go there too
    state: {
      ...answer.state,
      fields: answer.state.fields.map((entry) => ({
        ...entry,
        data: { ...entry.data, ...extras.get(names.get(entry.id) ?? '') },
      })),
    },
  };
};

const toErrorItem = (error: unknown): ErrorItem => ({
  type: 'error',
  code: 'request_failed',
  value: error instanceof Error ? error.message : String(error),
  id: 0,
});

type FormBodyProps = Pick<ContentProps, 'fieldData' | 'submitLabel' | 'onCancel'> & {
  schema: FormSchemaAnswer;
};

const FormBody = ({ schema, fieldData = {}, submitLabel, onCancel }: FormBodyProps) => {
  const { submit, errors } = useFormState();
  const isSubmittingRef = useRef(false);
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    // A ref, because two submits can arrive before React renders again
    if (isSubmittingRef.current) {
      return;
    }
    isSubmittingRef.current = true;
    void submit().finally(() => {
      isSubmittingRef.current = false;
    });
  };
  return (
    <form noValidate onSubmit={handleSubmit}>
      <ModalBody>
        <ErrorList errors={errors} />
        <SchemaForm schema={addFieldData(schema, fieldData)} />
      </ModalBody>
      <ModalFooter>
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          {_t('Admin.CANCEL', 'Cancel')}
        </button>
      </ModalFooter>
    </form>
  );
};

const LoadedForm = ({
  schema,
  validateUrl,
  values,
  onSubmit,
  ...bodyProps
}: Omit<ContentProps, 'schemaUrl'> & { schema: FormSchemaAnswer }) => {
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  // Kept from the first render, because a new default object would reset what the user typed
  const [defaultValues] = useState<FormValues>(() =>
    Object.fromEntries(
      Object.entries(buildDefaultValues(schema)).map(([name, value]) => [
        name,
        values && Object.hasOwn(values, name) ? toFormValue(values[name]) : value,
      ]),
    ),
  );

  const validate = async (submission: Submission): Promise<SubmitResult> => {
    const body = Object.fromEntries(
      collectLeaves(schema.schema.fields)
        .filter((field) => !field.readOnly && !field.disabled)
        .filter((field) => Object.hasOwn(submission.values, field.name))
        .map((field) => [field.name, submission.values[field.name]]),
    );
    let accepted: ValidateAnswer;
    try {
      const answer = await callApi<ValidateAnswer>('POST', validateUrl, { body });
      if (answer === null) {
        throw new Error(`The API sent no body for ${validateUrl}`);
      }
      accepted = answer;
    } catch (error) {
      return { errors: error instanceof ApiError ? error.errors : [toErrorItem(error)] };
    }
    if (isMountedRef.current) {
      onSubmit(accepted.values, accepted.attributes ?? {});
    }
    return undefined;
  };

  return (
    <FormStateProvider defaultValues={defaultValues} onSubmit={validate}>
      <FormBody schema={schema} {...bodyProps} />
    </FormStateProvider>
  );
};

const FormContent = ({ schemaUrl, values, ...props }: ContentProps) => {
  const [initialValues] = useState(values);
  // No answer outlives the form, so a dialog that opens again reads the form again
  const { data, error } = useQuery({
    ...schemaQueryOptions(schemaUrl),
    gcTime: 0,
    staleTime: Infinity,
  });
  if (data) {
    return <LoadedForm schema={data} values={initialValues} {...props} />;
  }
  return (
    <>
      <ModalBody>
        {error ? <p role="alert">{error.message}</p> : <p>{_t('Admin.LOADING', 'Loading...')}</p>}
      </ModalBody>
      <ModalFooter>
        <button type="button" className="btn btn-secondary" onClick={props.onCancel}>
          {_t('Admin.CANCEL', 'Cancel')}
        </button>
      </ModalFooter>
    </>
  );
};

/** A form with no record, in the body and footer of a dialog that openModal() opened */
export const RecordlessForm = ({ name, context = {}, ...props }: RecordlessFormProps) => {
  const formUrl = `${getApiUrl()}/admin/forms/${name}`;
  const query = buildQuery(context);
  const schemaUrl = `${formUrl}/schema${query}`;
  return (
    // Another name or context is another form, with no value, error or answer of the one before
    <FormContent
      key={schemaUrl}
      schemaUrl={schemaUrl}
      validateUrl={`${formUrl}:validate${query}`}
      {...props}
    />
  );
};

export default RecordlessForm;
