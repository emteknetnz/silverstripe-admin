import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useForm, useController, useWatch } from 'react-hook-form';
import { FormContextProvider } from './FormContext';

// React Hook Form reads names as paths, so the characters of a path are encoded
const encodeName = (name) => name.replace(/\./g, '__dot__').replace(/\[/g, '__lb__').replace(/\]/g, '__rb__');
const decodeName = (name) => name.replace(/__dot__/g, '.').replace(/__lb__/g, '[').replace(/__rb__/g, ']');

const mapKeys = (values, mapName) => Object.keys(values || {}).reduce(
  (result, key) => ({ ...result, [mapName(key)]: values[key] }),
  {}
);

const InternalContext = createContext(null);

const useInternal = () => useContext(InternalContext);

const useRhfField = (name) => {
  const { methods, mountedNames } = useInternal();
  const encoded = encodeName(name);
  const { field, fieldState } = useController({ name: encoded, control: methods.control });
  useEffect(() => {
    mountedNames.current.add(name);
  }, [name, mountedNames]);
  return {
    value: field.value,
    onChange: (value) => {
      methods.clearErrors(encoded);
      field.onChange(value);
    },
    onBlur: field.onBlur,
    error: fieldState.error ? fieldState.error.message : null,
    isDirty: fieldState.isDirty,
  };
};

const useRhfFieldValue = (name) => useWatch({ name: encodeName(name), control: useInternal().methods.control });

const useRhfFormValues = () => {
  const { methods } = useInternal();
  return mapKeys(useWatch({ control: methods.control }), decodeName);
};

const useRhfFormState = () => {
  const { isDirty, dirtyNames, isSubmitting, formErrors, submit, reset } = useInternal();
  return { isDirty, dirtyNames, isSubmitting, errors: formErrors, submit, reset };
};

const adapter = {
  useField: useRhfField,
  useFieldValue: useRhfFieldValue,
  useFormState: useRhfFormState,
  useFormValues: useRhfFormValues,
};

const RhfAdapter = ({ defaultValues, onSubmit, children }) => {
  const methods = useForm({ defaultValues: mapKeys(defaultValues, encodeName) });
  const [formErrors, setFormErrors] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const mountedNames = useRef(new Set());
  const previousDefaults = useRef(defaultValues);
  const { isDirty, dirtyFields } = methods.formState;
  const dirtyNames = Object.keys(dirtyFields).map(decodeName);

  useEffect(() => {
    if (previousDefaults.current === defaultValues) {
      return;
    }
    previousDefaults.current = defaultValues;
    methods.reset(mapKeys(defaultValues, encodeName));
    setFormErrors([]);
  }, [defaultValues]);

  const reset = (values) => {
    methods.reset(mapKeys(values, encodeName));
    setFormErrors([]);
  };

  const submit = async () => {
    setFormErrors([]);
    methods.clearErrors();
    setIsSubmitting(true);
    try {
      const values = mapKeys(methods.getValues(), decodeName);
      const names = Object.keys(methods.formState.dirtyFields).map(decodeName);
      const result = await onSubmit({ values, dirtyNames: names });
      const errors = (result && result.errors) || [];
      if (result && result.resetValues) {
        methods.reset(mapKeys(result.resetValues, encodeName));
      }
      const unmatched = errors.filter((error) => {
        const isKnown = error.field
          && (mountedNames.current.has(error.field) || Object.keys(defaultValues || {}).includes(error.field));
        if (isKnown) {
          methods.setError(encodeName(error.field), { type: 'server', message: error.value });
        }
        return !isKnown;
      });
      setFormErrors(unmatched);
    } finally {
      setIsSubmitting(false);
    }
  };

  const internal = { methods, mountedNames, isDirty, dirtyNames, isSubmitting, formErrors, submit, reset };

  return (
    <InternalContext.Provider value={internal}>
      <FormContextProvider adapter={adapter}>{children}</FormContextProvider>
    </InternalContext.Provider>
  );
};

RhfAdapter.propTypes = {
  defaultValues: PropTypes.object,
  onSubmit: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export default RhfAdapter;
