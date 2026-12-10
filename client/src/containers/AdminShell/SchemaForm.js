import React, { Suspense, useState } from 'react';
import PropTypes from 'prop-types';
import Injector from 'lib/Injector';
import { FieldSchemaContext, useField, useFormState } from './FormContext';
import { normaliseFields, flattenLeaves, isStructural, isStoreComponent } from './schemaFields';
import UnsupportedField from './fields/UnsupportedField';
import ComponentBoundary from './ComponentBoundary';
import { lazyComponent } from './moduleLoader';

const escapeHtml = (text) => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// The component of a field that names none, by schemaType, as FormBuilder.getComponentForDataType() maps it
const COMPONENT_BY_SCHEMA_TYPE = {
  Integer: 'NumberField',
  Decimal: 'NumberField',
  String: 'TextField',
  Text: 'TextField',
  Date: 'DateField',
  Time: 'TimeField',
  Datetime: 'DatetimeField',
  Hidden: 'HiddenField',
  SingleSelect: 'SingleSelectField',
  Custom: 'GridField',
  Boolean: 'CheckboxField',
  MultiSelect: 'CheckboxSetField',
};

const getComponentName = (field) => field.component || COMPONENT_BY_SCHEMA_TYPE[field.schemaType];

const componentCache = {};

const getInjectedComponent = (componentName) => {
  if (!componentName || isStoreComponent(componentName)) {
    return UnsupportedField;
  }
  if (!componentCache[componentName]) {
    try {
      componentCache[componentName] = Injector.component.get(componentName);
    } catch (error) {
      componentCache[componentName] = UnsupportedField;
    }
  }
  return componentCache[componentName];
};

// React rejects a style string, and the server sends attributes.style as one (min-width: 400px;)
const normaliseAttributes = (attributes) => {
  if (!attributes || typeof attributes.style !== 'string') {
    return attributes;
  }
  const style = attributes.style.split(';').filter((rule) => rule.includes(':')).reduce((result, rule) => {
    const [property, ...rest] = rule.split(':');
    const key = property.trim().replace(/-([a-z])/g, (match, letter) => letter.toUpperCase());
    return { ...result, [key]: rest.join(':').trim() };
  }, {});
  return { ...attributes, style };
};

const LeafField = ({ field, getFieldComponent }) => {
  const { value, onChange, onBlur, error } = useField(field.name);
  const props = {
    ...field,
    attributes: normaliseAttributes(field.attributes),
    value,
    onBlur,
    message: error ? { type: 'error', value: escapeHtml(error) } : null,
    onChange: (event, payload) => onChange(payload ? payload.value : event),
  };
  if (field.componentFile) {
    const FileComponent = lazyComponent(field.componentFile);
    return (
      <ComponentBoundary url={field.componentFile} fallback={<UnsupportedField {...props} />}>
        <Suspense fallback="Loading...">
          <FileComponent {...props} />
        </Suspense>
      </ComponentBoundary>
    );
  }
  const Component = getFieldComponent(getComponentName(field), field);
  return <Component {...props} />;
};

const Tabs = ({ tabs, renderChildren }) => {
  const [active, setActive] = useState(0);
  const current = tabs[active] || tabs[0];
  return (
    <div className="shell-tabs">
      <div role="tablist" className="nav nav-tabs">
        {tabs.map((tab, index) => (
          <button
            key={tab.id || tab.name}
            type="button"
            role="tab"
            aria-selected={index === active}
            className={`nav-link${index === active ? ' active' : ''}`}
            onClick={() => setActive(index)}
          >
            {tab.title || tab.name}
          </button>
        ))}
      </div>
      <div role="tabpanel">{current ? renderChildren(current.children || []) : null}</div>
    </div>
  );
};

const SchemaForm = ({ schema, state, getFieldComponent }) => {
  const { submit } = useFormState();
  const lookup = getFieldComponent || getInjectedComponent;
  const fields = normaliseFields(schema.fields, state && state.fields);
  const schemas = flattenLeaves(fields).reduce((map, field) => ({ ...map, [field.name]: field }), {});

  const renderFields = (list) => list.map((field) => {
    if (field.data && field.data.layout) {
      return null;
    }
    if (field.component === 'Tabs') {
      return <Tabs key={field.id || field.name} tabs={field.children || []} renderChildren={renderFields} />;
    }
    if (isStructural(field)) {
      return (
        <div key={field.id || field.name} className="form__fieldgroup">
          {renderFields(field.children)}
        </div>
      );
    }
    if (getComponentName(field) === 'HiddenField') {
      return null;
    }
    return <LeafField key={field.id || field.name} field={field} getFieldComponent={lookup} />;
  });

  return (
    <FieldSchemaContext.Provider value={schemas}>
      <div className="form__fieldgroup-wrapper">{renderFields(fields)}</div>
      {(schema.actions || []).map((action) => (
        <button key={action.name} type="button" className="btn btn-primary" onClick={() => submit()}>
          {action.title}
        </button>
      ))}
    </FieldSchemaContext.Provider>
  );
};

SchemaForm.propTypes = {
  schema: PropTypes.shape({
    fields: PropTypes.array,
    actions: PropTypes.array,
  }).isRequired,
  state: PropTypes.shape({
    fields: PropTypes.array,
  }),
  getFieldComponent: PropTypes.func,
};

export default SchemaForm;
