import React, { createContext, useContext } from 'react';

const AdapterContext = createContext(null);
const FieldSchemaContext = createContext({});

const useAdapter = () => {
  const adapter = useContext(AdapterContext);
  if (!adapter) {
    throw new Error('A form hook was used outside a form context. Render the field inside a form adapter');
  }
  return adapter;
};

const useField = (name) => {
  const field = useAdapter().useField(name);
  const schema = useContext(FieldSchemaContext)[name];
  return { ...field, schema };
};

const useFieldValue = (name) => useAdapter().useFieldValue(name);

const useFormState = () => useAdapter().useFormState();

const useFormValues = () => useAdapter().useFormValues();

const FormContextProvider = ({ adapter, children }) => (
  <AdapterContext.Provider value={adapter}>{children}</AdapterContext.Provider>
);

export { FormContextProvider, FieldSchemaContext, useField, useFieldValue, useFormState, useFormValues };
