import { useState } from 'react';
import type { FieldState, FormField, FormSchemaAnswer } from '../../../contract/types';
import { FieldSchemaContext, type FieldSchema } from '../../../lib/form/context';
import { useField, useFormState } from '../../../lib/form/hooks';
import type { Importer } from '../../../lib/modules/moduleLoader';
import FormAlert from '../../../components/FormAlert/FormAlert';
import { FieldComponent } from '../FieldComponent';
import { FormFieldHolder } from './FormFieldHolder';
import { isStructural } from './recordValues';

export type SchemaFormProps = { schema: FormSchemaAnswer; importer?: Importer; record?: string };

type RenderProps = {
  formId: string;
  states: FieldState[];
  importer?: Importer;
  record?: string;
};

const toText = (text: FormField['title']): string | null =>
  typeof text === 'string' ? text : null;

const collectLeaves = (fields: FormField[]): FormField[] =>
  fields.flatMap((field) => (field.children ? collectLeaves(field.children) : [field]));

const noop = () => undefined;

const LeafHolder = ({
  field,
  entry,
  importer,
  record,
  value,
  onChange,
  onBlur,
  error,
}: {
  field: FormField;
  entry: FieldState | undefined;
  importer?: Importer;
  record?: string;
  value: unknown;
  onChange: (value: unknown) => void;
  onBlur: () => void;
  error: string | null;
}) => (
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
          record={record}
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

const ValueLeaf = ({ field, states, importer, record }: RenderProps & { field: FormField }) => {
  const { value, onChange, onBlur, error } = useField(field.name);
  const entry = states.find((state) => state.id === field.id);
  return (
    <LeafHolder
      field={field}
      entry={entry}
      importer={importer}
      record={record}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
    />
  );
};

// A structural leaf has no key in the form's values, so it takes its own state entry
const StructuralLeaf = ({
  field,
  states,
  importer,
  record,
}: RenderProps & { field: FormField }) => {
  const entry = states.find((state) => state.id === field.id);
  return (
    <LeafHolder
      field={field}
      entry={entry}
      importer={importer}
      record={record}
      value={entry?.value}
      onChange={noop}
      onBlur={noop}
      error={null}
    />
  );
};

// A hidden field, such as a group's ID, has nothing to show and no component to load
const LeafField = (props: RenderProps & { field: FormField }) => {
  if (props.field.schemaType === 'Hidden') {
    return null;
  }
  return isStructural(props.field) ? <StructuralLeaf {...props} /> : <ValueLeaf {...props} />;
};

const TabSet = ({ tabs, ...rest }: RenderProps & { tabs: FormField[] }) => {
  const [active, setActive] = useState(0);
  // The form's ID prefixes the tab IDs, as it does the field IDs, so two forms on a page share none
  const prefix = `${rest.formId}_`;
  return (
    <div className="schema-form__tabs">
      <div role="tablist" className="nav nav-tabs">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${prefix}${tab.id}-tab`}
            aria-selected={index === active}
            aria-controls={`${prefix}${tab.id}-panel`}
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
          id={`${prefix}${tab.id}-panel`}
          aria-labelledby={`${prefix}${tab.id}-tab`}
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

export const SchemaForm = ({ schema, importer, record }: SchemaFormProps) => {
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
      <Fields
        fields={schema.schema.fields}
        formId={schema.schema.id}
        states={states}
        importer={importer}
        record={record}
      />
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
