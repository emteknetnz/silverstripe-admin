import { useState } from 'react';
import type { FieldState, FormField, FormSchemaAnswer } from '../../../contract/types';
import { FieldSchemaContext, type FieldSchema } from '../../../lib/form/context';
import { useField, useFormState } from '../../../lib/form/hooks';
import type { Importer } from '../../../lib/modules/moduleLoader';
import FormAlert from '../../../components/FormAlert/FormAlert';
import { FieldComponent } from '../FieldComponent';
import { FormFieldHolder } from './FormFieldHolder';
import './SchemaForm.css';

export type SchemaFormProps = { schema: FormSchemaAnswer; importer?: Importer };

type RenderProps = { states: FieldState[]; importer?: Importer };

const toText = (text: FormField['title']): string | null =>
  typeof text === 'string' ? text : null;

const collectLeaves = (fields: FormField[]): FormField[] =>
  fields.flatMap((field) => (field.children ? collectLeaves(field.children) : [field]));

const LeafField = ({ field, states, importer }: RenderProps & { field: FormField }) => {
  const { value, onChange, onBlur, error } = useField(field.name);
  const entry = states.find((state) => state.id === field.id);
  return (
    <FormFieldHolder
      id={field.id}
      title={field.title}
      description={field.description}
      rightTitle={field.rightTitle}
      message={error}
    >
      {(describedBy) => (
        <>
          <FieldComponent
            field={field}
            importer={importer}
            source={entry?.source}
            value={value}
            onChange={onChange}
            onBlur={onBlur}
            message={error}
            readOnly={field.readOnly}
            describedBy={describedBy}
          />
          {entry?.message ? (
            <FormAlert type={entry.message.type} value={entry.message.value} />
          ) : null}
        </>
      )}
    </FormFieldHolder>
  );
};

const TabSet = ({ tabs, ...rest }: RenderProps & { tabs: FormField[] }) => {
  const [active, setActive] = useState(0);
  return (
    <div className="schema-form__tabs">
      <div role="tablist" className="nav nav-tabs">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${tab.id}-tab`}
            aria-selected={index === active}
            aria-controls={`${tab.id}-panel`}
            className={`nav-link${index === active ? ' active' : ''}`}
            onClick={() => setActive(index)}
          >
            {toText(tab.title) ?? tab.name}
          </button>
        ))}
      </div>
      {tabs.map((tab, index) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${tab.id}-panel`}
          aria-labelledby={`${tab.id}-tab`}
          hidden={index !== active}
        >
          <Fields fields={tab.children ?? []} {...rest} />
        </div>
      ))}
    </div>
  );
};

const Fields = ({ fields, ...rest }: RenderProps & { fields: FormField[] }) => (
  <>
    {fields.map((field) => {
      if (field.data.layout) {
        return null;
      }
      if (field.component === 'Tabs') {
        return <TabSet key={field.id} tabs={field.children ?? []} {...rest} />;
      }
      if (field.children) {
        return <Fields key={field.id} fields={field.children} {...rest} />;
      }
      return <LeafField key={field.id} field={field} {...rest} />;
    })}
  </>
);

export const SchemaForm = ({ schema, importer }: SchemaFormProps) => {
  const { submit } = useFormState();
  const states = schema.state.fields;
  const fieldSchemas: Record<string, FieldSchema> = Object.fromEntries(
    collectLeaves(schema.schema.fields).map((field) => [field.name, { ...field }]),
  );
  return (
    <FieldSchemaContext.Provider value={fieldSchemas}>
      {schema.state.messages.map((message, index) => (
        <FormAlert key={index} type={message.type} value={message.value} />
      ))}
      <Fields fields={schema.schema.fields} states={states} importer={importer} />
      {schema.schema.actions.map((action) => (
        <button
          key={action.name}
          type="button"
          className="btn btn-primary"
          onClick={() => void submit()}
        >
          {toText(action.title) ?? action.name}
        </button>
      ))}
    </FieldSchemaContext.Provider>
  );
};

export default SchemaForm;
