import type { FieldState, FormField, FormSchemaAnswer } from '../../../contract/types';
import { FieldSchemaContext, type FieldSchema } from '../../../lib/form/context';
import { useField, useFormState } from '../../../lib/form/hooks';
import type { Importer } from '../../../lib/modules/moduleLoader';
import FormAlert from '../../../components/FormAlert/FormAlert';
import { FieldComponent } from '../FieldComponent';
import { FormFieldHolder } from './FormFieldHolder';
import {
  Composite,
  FieldGroup,
  FileComposite,
  SelectionGroup,
  ToggleComposite,
} from './Composites';
import { collectLeaves, isStructural } from './recordValues';
import { ShowWhen } from './ShowWhen';
import { TabSet } from './TabSet';

export type SchemaFormProps = { schema: FormSchemaAnswer; importer?: Importer; record?: string };

export type RenderProps = {
  formId: string;
  states: FieldState[];
  importer?: Importer;
  record?: string;
};

export const toText = (text: FormField['title']): string | null =>
  typeof text === 'string' ? text : null;

const noop = () => undefined;

// These two show their own title, so a holder's label would show it twice
const NO_HOLDER = ['HeaderField', 'LabelField'];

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
}) => {
  // The state entry carries what the schema may not, such as editor options that hold URLs
  const data = { ...field.data, ...entry?.data };
  if (field.component && NO_HOLDER.includes(field.component)) {
    return (
      <FieldComponent
        field={field}
        importer={importer}
        record={record}
        source={entry?.source}
        data={data}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        message={error}
        readOnly={field.readOnly}
        describedBy={undefined}
      />
    );
  }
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
            record={record}
            source={entry?.source}
            data={data}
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

const ValueLeaf = ({ field, states, importer, record }: RenderProps & { field: FormField }) => {
  const { value, onChange, onBlur, error } = useField(field.name);
  const entry = states.find((state) => state.id === field.id);
  return (
    <ShowWhen data={field.data} error={error}>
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
    </ShowWhen>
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
    <ShowWhen data={field.data} error={null}>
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
    </ShowWhen>
  );
};

// A hidden field, such as a group's ID, has nothing to show and no component to load
const LeafField = (props: RenderProps & { field: FormField }) => {
  if (props.field.schemaType === 'Hidden') {
    return null;
  }
  return isStructural(props.field) ? <StructuralLeaf {...props} /> : <ValueLeaf {...props} />;
};

export const Fields = ({ fields, ...rest }: RenderProps & { fields: FormField[] }) => (
  <>
    {fields.map((field) => {
      if (field.data.layout) {
        return null;
      }
      if (field.component === 'Tabs') {
        return <TabSet key={field.id} field={field} {...rest} />;
      }
      if (field.component === 'CompositeField' || field.component === 'DependentCompositeField') {
        return <Composite key={field.id} field={field} {...rest} />;
      }
      if (field.component === 'FieldGroup') {
        return <FieldGroup key={field.id} field={field} {...rest} />;
      }
      if (field.component === 'ToggleCompositeField') {
        return <ToggleComposite key={field.id} field={field} {...rest} />;
      }
      if (field.component === 'SelectionGroup') {
        return <SelectionGroup key={field.id} field={field} {...rest} />;
      }
      if (field.children) {
        return field.componentFile ? (
          <FileComposite key={field.id} field={field} {...rest} />
        ) : (
          <Fields key={field.id} fields={field.children} {...rest} />
        );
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
