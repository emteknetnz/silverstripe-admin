import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import fieldHolder from 'components/FieldHolder/FieldHolder';
import { callApi, ApiError } from '../api';
import RhfAdapter from '../RhfAdapter';
import SchemaForm from '../SchemaForm';
import ErrorList from '../ErrorList';
import { useFormState } from '../FormContext';
import { normaliseFields, buildDefaultValues } from '../schemaFields';

const LINKS_URL = '/admin/api/linkfield/links';

// The schema of a LinkField names a type by its short code only, so the class is built from it: see Link::getShortCode() in linkfield
const getClassName = (typeKey) => {
  const names = { sitetree: 'SiteTree', external: 'External', email: 'Email', phone: 'Phone', file: 'File' };
  return `SilverStripe\\LinkField\\Models\\${names[typeKey]}Link`;
};

const CreateButton = () => {
  const { errors, isSubmitting, submit } = useFormState();
  return (
    <>
      <ErrorList errors={errors} />
      <button type="button" className="btn btn-secondary" disabled={isSubmitting} onClick={() => submit()}>
        Create link
      </button>
    </>
  );
};

const NewLinkForm = ({ typeKey, onCreated }) => {
  const className = getClassName(typeKey);
  const schemaUrl = `${LINKS_URL}/new/schema?context[class]=${encodeURIComponent(className)}`;
  const { data, isLoading, error } = useQuery({
    queryKey: ['link-schema', className],
    queryFn: () => callApi('GET', schemaUrl, undefined, { 'X-Formschema-Request': 'schema,state' }),
    structuralSharing: false,
  });
  const defaultValues = useMemo(
    () => (data ? buildDefaultValues(normaliseFields(data.schema.fields, data.state && data.state.fields)) : {}),
    [data]
  );
  const submit = async ({ values, dirtyNames }) => {
    const body = dirtyNames.reduce((result, name) => ({ ...result, [name]: values[name] }), { ClassName: className });
    try {
      onCreated(await callApi('POST', LINKS_URL, body));
    } catch (caught) {
      if (caught instanceof ApiError) {
        return { errors: caught.errors };
      }
      throw caught;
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
      <CreateButton />
    </RhfAdapter>
  );
};

/**
 * Crude link editor. Creating a link is its own POST, and the owner's Save then references it with the ID in the value.
 */
const LinkField = ({ id, value, onChange, readOnly, disabled, types: typeMap }) => {
  const linkId = Number(value) || 0;
  const [typeKey, setTypeKey] = useState('');
  const current = useQuery({
    queryKey: ['link', linkId],
    queryFn: () => callApi('GET', `${LINKS_URL}/${linkId}`),
    enabled: linkId > 0,
  });
  const types = Object.values(typeMap || {}).filter((type) => type.allowed);
  const isEditable = !readOnly && !disabled;
  const select = (link) => {
    onChange(null, { id, value: link.ID });
    setTypeKey('');
  };

  return (
    <div id={id} className="link-field">
      <span>{linkId ? (current.data && current.data.LinkText) || `Link ${linkId}` : 'No link'}</span>
      {isEditable && (
        <select name="LinkType" aria-label="Link type" value={typeKey} onChange={(event) => setTypeKey(event.target.value)}>
          <option value="">Add a link of type</option>
          {types.map((type) => <option key={type.key} value={type.key}>{type.title}</option>)}
        </select>
      )}
      {isEditable && typeKey && <NewLinkForm typeKey={typeKey} onCreated={select} />}
    </div>
  );
};

LinkField.propTypes = {
  id: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func,
  readOnly: PropTypes.bool,
  disabled: PropTypes.bool,
  types: PropTypes.object,
};

NewLinkForm.propTypes = {
  typeKey: PropTypes.string.isRequired,
  onCreated: PropTypes.func.isRequired,
};

export default fieldHolder(LinkField);
