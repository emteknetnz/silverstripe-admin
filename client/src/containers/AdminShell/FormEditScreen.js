import React, { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { callApi, ApiError } from './api';
import RhfAdapter from './RhfAdapter';
import SchemaForm from './SchemaForm';
import ErrorList from './ErrorList';
import LayoutEntries from './LayoutEntries';
import Slot from './Slot';
import { useFormState, useFormValues } from './FormContext';
import { applyExtensions, useExtensions } from './extensions';
import { normaliseFields, buildDefaultValues } from './schemaFields';

const FormSlot = ({ name, record }) => {
  const values = useFormValues();
  const { isDirty } = useFormState();
  return <Slot urls={record.meta.slots[name] || []} slotProps={{ record, values, dirty: isDirty }} />;
};

FormSlot.propTypes = {
  name: PropTypes.string.isRequired,
  record: PropTypes.object.isRequired,
};

const FormStatus = ({ record, extensions }) => {
  const { errors, isDirty, isSubmitting, submit } = useFormState();
  const coreActions = [{ name: 'save', label: 'Save', onClick: () => submit(), disabled: !isDirty || isSubmitting }];
  const actions = applyExtensions(extensions, 'updateRecordActions', coreActions, record);
  return (
    <>
      <ErrorList errors={errors} />
      {actions.map(({ name, label, onClick, disabled }) => (
        <button key={name} type="button" className="btn btn-primary" disabled={disabled} onClick={onClick}>
          {label}
        </button>
      ))}
      <FormSlot name="actions" record={record} />
    </>
  );
};

FormStatus.propTypes = {
  record: PropTypes.object,
  extensions: PropTypes.arrayOf(PropTypes.object).isRequired,
};

const ConflictNotice = ({ url, onReload, onFresh }) => {
  const { submit } = useFormState();
  const overwrite = async () => {
    onFresh(await callApi('GET', url));
    submit();
  };
  return (
    <div role="alert">
      <p>This record changed since you opened it.</p>
      <button type="button" className="btn btn-secondary" onClick={onReload}>Reload</button>
      <button type="button" className="btn btn-danger" onClick={overwrite}>Overwrite</button>
    </div>
  );
};

ConflictNotice.propTypes = {
  url: PropTypes.string.isRequired,
  onReload: PropTypes.func.isRequired,
  onFresh: PropTypes.func.isRequired,
};

const FormEditScreen = ({ recordUrl, variant, onSaved }) => {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const [conflict, setConflict] = useState(false);
  const tokenRef = useRef(null);
  const query = variant ? `?variant=${encodeURIComponent(variant)}` : '';
  const schemaUrl = `${recordUrl}/schema${query}`;
  const patchUrl = `${recordUrl}${query}`;
  const { data, isLoading, error } = useQuery({
    queryKey: ['schema', schemaUrl],
    queryFn: () => callApi('GET', schemaUrl),
    structuralSharing: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { data: record, isLoading: isRecordLoading } = useQuery({
    queryKey: ['record', patchUrl],
    queryFn: () => callApi('GET', patchUrl),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useEffect(() => {
    if (data) {
      tokenRef.current = data.etag || null;
    }
  }, [data]);
  const extensions = useExtensions(record ? record.meta.extensions : undefined);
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
    setConflict(false);
    let saved;
    try {
      const headers = tokenRef.current ? { 'If-Match': tokenRef.current } : {};
      saved = await callApi('PATCH', patchUrl, body, headers);
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.status === 412) {
          setConflict(true);
          return {};
        }
        return { errors: caught.errors };
      }
      throw caught;
    }
    tokenRef.current = (saved.meta && saved.meta.etag) || null;
    queryClient.setQueryData(['record', patchUrl], saved);
    queryClient.invalidateQueries({ queryKey: ['list'] });
    if (Object.keys(body).includes('ClassName')) {
      // A new class has a different form, so only a new schema describes it
      await queryClient.invalidateQueries({ queryKey: ['schema', schemaUrl] });
    }
    setNotice('Saved');
    if (onSaved) {
      onSaved();
    }
    const resolveResetValue = (name) => {
      if (saved[name] === null) {
        return '';
      }
      return name in saved ? saved[name] : defaultValues[name];
    };
    const resetValues = Object.keys(defaultValues).reduce(
      (result, name) => ({ ...result, [name]: resolveResetValue(name) }),
      {}
    );
    return { resetValues };
  };

  const takeFresh = (fresh) => {
    tokenRef.current = (fresh.meta && fresh.meta.etag) || null;
    setConflict(false);
  };

  const reload = () => {
    setConflict(false);
    queryClient.invalidateQueries({ queryKey: ['record', patchUrl] });
    queryClient.invalidateQueries({ queryKey: ['schema', schemaUrl] });
  };

  if (isLoading || isRecordLoading || (record && !extensions)) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  return (
    <RhfAdapter defaultValues={defaultValues} onSubmit={submit}>
      <FormSlot name="form-top" record={record} />
      <SchemaForm schema={data.schema} state={data.state} />
      <FormSlot name="form-bottom" record={record} />
      {notice && <p role="status">{notice}</p>}
      {conflict && <ConflictNotice onReload={reload} onFresh={takeFresh} url={patchUrl} />}
      <FormStatus record={record} extensions={extensions || []} />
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
