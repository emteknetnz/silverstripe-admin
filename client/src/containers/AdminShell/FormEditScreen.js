import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { callApi, ApiError } from './api';
import RhfAdapter from './RhfAdapter';
import SchemaForm from './SchemaForm';
import ErrorList from './ErrorList';
import LayoutEntries from './LayoutEntries';
import { useFormState } from './FormContext';
import { normaliseFields, buildDefaultValues } from './schemaFields';

const FormStatus = () => {
  const { errors, isDirty, isSubmitting, submit } = useFormState();
  return (
    <>
      <ErrorList errors={errors} />
      <button type="button" className="btn btn-primary" disabled={!isDirty || isSubmitting} onClick={() => submit()}>
        Save
      </button>
    </>
  );
};

const FormEditScreen = ({ recordUrl, variant, onSaved }) => {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const query = variant ? `?variant=${encodeURIComponent(variant)}` : '';
  const schemaUrl = `${recordUrl}/schema${query}`;
  const patchUrl = `${recordUrl}${query}`;
  const { data, isLoading, error } = useQuery({
    queryKey: ['schema', schemaUrl],
    queryFn: () => callApi('GET', schemaUrl, undefined, { 'X-Formschema-Request': 'schema,state' }),
    structuralSharing: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const defaultValues = useMemo(
    () => (data ? buildDefaultValues(normaliseFields(data.schema.fields, data.state && data.state.fields)) : {}),
    [data]
  );

  const submit = async ({ values, dirtyNames }) => {
    const body = dirtyNames.reduce((result, name) => ({ ...result, [name]: values[name] }), {});
    if (dirtyNames.length === 0) {
      return {};
    }
    setNotice('');
    try {
      await callApi('PATCH', patchUrl, body);
    } catch (caught) {
      if (caught instanceof ApiError) {
        return { errors: caught.errors };
      }
      throw caught;
    }
    await queryClient.invalidateQueries({ queryKey: ['schema', schemaUrl] });
    queryClient.invalidateQueries({ queryKey: ['list'] });
    setNotice('Saved');
    if (onSaved) {
      onSaved();
    }
    return {};
  };

  if (isLoading) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  return (
    <RhfAdapter defaultValues={defaultValues} onSubmit={submit}>
      <SchemaForm schema={data.schema} state={data.state} />
      {notice && <p role="status">{notice}</p>}
      <FormStatus />
      <LayoutEntries fields={data.schema.fields} />
    </RhfAdapter>
  );
};

FormEditScreen.propTypes = {
  recordUrl: PropTypes.string.isRequired,
  variant: PropTypes.string,
  onSaved: PropTypes.func,
};

export default FormEditScreen;
