import { useCallback, useId, useMemo, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiRecord, FormSchemaAnswer } from '../../contract/types';
import { callApi, getApiUrl } from '../../lib/api/api';
import { useDirtyRegistry } from '../../lib/form/dirty';
import type { FormValues } from '../../lib/form/context';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import { _t } from '../../lib/i18n';
import { useExtensions, type Extension } from '../../lib/modules/extensions';
import { LayoutEntries } from './form/LayoutEntries';
import type { RecordActionsProps } from './form/recordActions';
import {
  DirtyReporter,
  FormSlot,
  ReadOnlyHandover,
  SaveBar,
  TypedEditsHandover,
} from './form/RecordSaveBar';
import {
  buildDefaultValues,
  findSendableNames,
  makeReadOnly,
  omitField,
} from './form/recordValues';
import { SchemaForm } from './form/SchemaForm';
import { useInitialRecord, type InitialRecord } from './form/useInitialRecord';
import { useRecordRequests } from './form/useRecordRequests';
import { recordQueryOptions, schemaQueryOptions, withVariant } from './recordQueries';

export type FormEditScreenProps = {
  /** The absolute address of the record to edit, or null to create one */
  recordUrl: string | null;
  /** Create mode: the new-record schema's address, `<createUrl>/new/schema` when not given */
  schemaUrl?: string;
  /** Create mode: the address a create posts to */
  createUrl?: string;
  /** Create mode: the class a create makes, sent as `context[class]` and as `ClassName` */
  className?: string;
  /** Edit mode: false leaves out the Delete button, which the record's `can.delete` would show */
  canDelete?: boolean;
  /** The name of a field to leave out of the form, so it renders no field of that name and sends no such key */
  omitFieldName?: string | null;
  /** Renders every field read-only and gives the save bar no actions */
  isReadOnly?: boolean;
  /** The form variant to read and save or create, the default form without it */
  variant?: string;
  /** Edit mode: an answer that the host has just read for the address that this form reads */
  initialRecord?: InitialRecord;
  /** Edit mode: the text of Save while the form is clean */
  savedLabel?: string;
  /** Edit mode: actions on the saved record, rendered in the save bar inside the form */
  recordActions?: ComponentType<RecordActionsProps>;
  /** `edits` holds the text typed during a create, always `{}` in edit mode */
  onSaved?: (record: ApiRecord, edits: FormValues) => void;
  /**
   * Edit mode: called once after each save that wrote at least one step, also when a later step was refused.
   * `record` is the newest that the save got, of the form's variant.
   */
  onWritten?: (record: ApiRecord | null) => void;
  /**
   * Edit mode: called when the form takes over a record that it read again, as after Reload.
   * `startedAt` is when that read began.
   */
  onReread?: (record: ApiRecord, startedAt: number) => void;
  onDeleted?: () => void;
};

type RecordFormProps = {
  recordUrl: string | null;
  schemaUrl: string;
  createUrl: string;
  schema: FormSchemaAnswer;
  shapeSchema: (answer: FormSchemaAnswer) => FormSchemaAnswer;
  record: ApiRecord | null;
  extensions: readonly Extension[];
  className?: string;
  canDelete: boolean;
  isReadOnly: boolean;
  variant?: string;
  savedLabel?: string;
  recordActions?: ComponentType<RecordActionsProps>;
  onSaved?: (record: ApiRecord, edits: FormValues) => void;
  onWritten?: (record: ApiRecord | null) => void;
  onReread?: (record: ApiRecord, startedAt: number) => void;
  onDeleted?: () => void;
};

const RecordForm = ({
  recordUrl,
  schemaUrl,
  createUrl,
  schema,
  shapeSchema,
  record,
  extensions,
  className,
  canDelete,
  isReadOnly,
  variant,
  savedLabel,
  recordActions,
  onSaved,
  onWritten,
  onReread,
  onDeleted,
}: RecordFormProps) => {
  const isCreate = record === null;
  const queryClient = useQueryClient();
  const { clear } = useDirtyRegistry();
  const dirtyId = useId();
  // The list a save or a delete changes: the record's resource
  const listUrl = recordUrl === null ? createUrl : recordUrl.slice(0, recordUrl.lastIndexOf('/'));
  const defaultValues = useMemo(() => buildDefaultValues(schema), [schema]);
  const sendable = useMemo(() => findSendableNames(schema), [schema]);
  const slots = (isCreate ? schema.meta?.slots : record.meta.slots) ?? {};
  const { conflict, isRefused, onSubmit, takeToken, refreshRecord, reloadRecord, setEditedNames } =
    useRecordRequests({
      recordUrl,
      schemaUrl,
      createUrl,
      listUrl,
      schema,
      shapeSchema,
      record,
      defaultValues,
      variant,
      className,
      // The form never resets after a create, and the host moves away from it at once
      onCreated: () => flushSync(() => clear(dirtyId)),
      onSaved,
      onWritten,
      onReread,
    });

  const discardChanges = () => flushSync(() => clear(dirtyId));

  const remove = async () => {
    await callApi('DELETE', recordUrl ?? '');
    void queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
    discardChanges();
    onDeleted?.();
  };

  return (
    <FormStateProvider defaultValues={defaultValues} onSubmit={onSubmit}>
      <DirtyReporter id={dirtyId} onDirtyNames={setEditedNames} />
      <ReadOnlyHandover defaultValues={defaultValues} sendable={sendable} />
      {recordUrl !== null && !isReadOnly && (
        <TypedEditsHandover
          recordUrl={recordUrl}
          defaultValues={defaultValues}
          sendable={sendable}
        />
      )}
      <FormSlot name="form-top" urls={slots['form-top']} record={record} />
      <SchemaForm
        schema={{ ...schema, schema: { ...schema.schema, actions: [] } }}
        record={recordUrl === null ? undefined : recordUrl.slice(getApiUrl().length + 1)}
      />
      <FormSlot name="form-bottom" urls={slots['form-bottom']} record={record} />
      {!isReadOnly && (
        <SaveBar
          extensions={extensions}
          record={record}
          actionUrls={slots.actions}
          isCreate={isCreate}
          canEdit={record?.meta.can.edit !== false}
          canDelete={canDelete && record?.meta.can.delete === true}
          conflict={conflict}
          savedLabel={savedLabel}
          recordActions={recordActions}
          isRefused={isRefused}
          onTakeToken={takeToken}
          onRefresh={refreshRecord}
          onReload={reloadRecord}
          onDiscard={discardChanges}
          onDelete={remove}
        />
      )}
      <LayoutEntries schema={schema} />
    </FormStateProvider>
  );
};

/**
 * One record form in two modes: edit (`recordUrl` set) reads the record and its schema and saves with PATCH,
 * create (`recordUrl` null) reads the new-record schema and saves with POST.
 */
export const FormEditScreen = ({
  recordUrl,
  schemaUrl,
  createUrl,
  className,
  canDelete = true,
  omitFieldName = null,
  isReadOnly = false,
  variant,
  initialRecord,
  savedLabel,
  recordActions,
  onSaved,
  onWritten,
  onReread,
  onDeleted,
}: FormEditScreenProps) => {
  const isEdit = recordUrl !== null;
  const newSchemaUrl = schemaUrl ?? `${createUrl ?? ''}/new/schema`;
  const classQuery =
    className === undefined
      ? ''
      : `${newSchemaUrl.includes('?') ? '&' : '?'}${new URLSearchParams({ 'context[class]': className })}`;
  const readUrl = isEdit
    ? withVariant(`${recordUrl}/schema`, variant)
    : withVariant(`${newSchemaUrl}${classQuery}`, variant);
  const editUrl = withVariant(recordUrl ?? '', variant);
  const isTaken = useInitialRecord(editUrl, isEdit ? initialRecord : undefined);
  const recordQuery = useQuery({
    ...recordQueryOptions(editUrl),
    enabled: isEdit,
    refetchOnMount: !isTaken,
  });
  const schemaQuery = useQuery(schemaQueryOptions(readUrl));
  const answer = schemaQuery.data;
  const shapeSchema = useCallback(
    (source: FormSchemaAnswer) => {
      const kept = omitFieldName === null ? source : omitField(source, omitFieldName);
      return isReadOnly ? makeReadOnly(kept) : kept;
    },
    [omitFieldName, isReadOnly],
  );
  const schema = useMemo(() => answer && shapeSchema(answer), [answer, shapeSchema]);
  const record = isEdit ? (recordQuery.data ?? null) : null;
  const meta = isEdit ? recordQuery.data?.meta : schemaQuery.data?.meta;
  const extensions = useExtensions(meta?.extensions ?? []);
  const error = recordQuery.error ?? schemaQuery.error;

  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  if (!schema || (isEdit && record === null) || extensions === null) {
    return <p>{_t('Admin.LOADING', 'Loading...')}</p>;
  }
  return (
    <RecordForm
      // Another record, schema or variant is another form, with no edit, token or alert of the one before
      key={readUrl}
      recordUrl={recordUrl}
      schemaUrl={readUrl}
      createUrl={createUrl ?? ''}
      schema={schema}
      shapeSchema={shapeSchema}
      record={record}
      extensions={extensions}
      className={className}
      canDelete={canDelete}
      isReadOnly={isReadOnly}
      variant={variant}
      savedLabel={savedLabel}
      recordActions={recordActions}
      onSaved={onSaved}
      onWritten={onWritten}
      onReread={onReread}
      onDeleted={onDeleted}
    />
  );
};

export default FormEditScreen;
