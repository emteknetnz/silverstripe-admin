import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { callApi, ApiError } from '../api';
import RhfAdapter from '../RhfAdapter';
import SchemaForm from '../SchemaForm';
import ErrorList from '../ErrorList';
import { useFormState } from '../FormContext';
import { normaliseFields, buildDefaultValues } from '../schemaFields';

const FormErrors = () => <ErrorList errors={useFormState().errors} />;

// A served child form can have no actions, so the dialog supplies the Save it needs
const FallbackSave = () => {
  const { submit, isSubmitting } = useFormState();
  return <button type="button" className="btn btn-primary" disabled={isSubmitting} onClick={() => submit()}>Save</button>;
};

const queryOptions = { gcTime: 0, structuralSharing: false, refetchOnWindowFocus: false, refetchOnReconnect: false };

/** The form of one child of a relation: PATCH with recordUrl, POST to createUrl without. */
const RelationForm = ({ schemaUrl, recordUrl, createUrl, className, onSaved }) => {
  const { data, error } = useQuery({
    queryKey: ['relation-form', 'schema', schemaUrl],
    queryFn: () => callApi('GET', schemaUrl),
    ...queryOptions,
  });
  const { data: record, error: recordError } = useQuery({
    queryKey: ['relation-form', 'record', recordUrl],
    queryFn: () => callApi('GET', recordUrl),
    enabled: Boolean(recordUrl),
    ...queryOptions,
  });
  const defaultValues = useMemo(
    () => (data ? buildDefaultValues(normaliseFields(data.schema.fields, data.state && data.state.fields)) : {}),
    [data]
  );

  const submit = async ({ values, dirtyNames }) => {
    if (recordUrl && dirtyNames.length === 0) {
      return {};
    }
    const changed = dirtyNames.reduce((result, name) => ({ ...result, [name]: values[name] }), {});
    try {
      if (recordUrl) {
        const etag = record.meta && record.meta.etag;
        await callApi('PATCH', recordUrl, changed, etag ? { 'If-Match': etag } : {});
      } else {
        await callApi('POST', createUrl, { ClassName: className, ...changed });
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
        return { errors: caught.errors };
      }
      throw caught;
    }
    onSaved();
    return {};
  };

  const failure = error || recordError;
  if (failure) {
    return <p role="alert">{failure.message}</p>;
  }
  if (!data || (recordUrl && !record)) {
    return <p>Loading</p>;
  }
  return (
    <RhfAdapter defaultValues={defaultValues} onSubmit={submit}>
      <SchemaForm schema={data.schema} state={data.state} />
      <FormErrors />
      {!(data.schema.actions && data.schema.actions.length) && <FallbackSave />}
    </RhfAdapter>
  );
};

RelationForm.propTypes = {
  schemaUrl: PropTypes.string.isRequired,
  recordUrl: PropTypes.string,
  createUrl: PropTypes.string,
  className: PropTypes.string,
  onSaved: PropTypes.func.isRequired,
};

export default RelationForm;
