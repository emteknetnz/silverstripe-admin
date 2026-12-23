import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiRecord, FormField, FormSchemaAnswer } from '../../contract/types';
import { ApiError, callApi } from '../../lib/api/api';
import { useDirtyRegistry, useReportDirty } from '../../lib/form/dirty';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import { useFormState, useFormValues } from '../../lib/form/hooks';
import type { FormValues, SubmitResult, Submission } from '../../lib/form/context';
import { _t } from '../../lib/i18n';
import { logError } from '../../lib/probe';
import { applyExtensions, useExtensions, type Extension } from '../../lib/modules/extensions';
import { useToasts } from '../ToastsContainer/ToastsContainer';
import { isRowActions, type RowAction } from './grid/ListGridRowActions';
import { DeleteDialog } from './form/DeleteDialog';
import { ErrorList } from './form/ErrorList';
import { LayoutEntries } from './form/LayoutEntries';
import { SchemaForm } from './form/SchemaForm';
import { recordQueryOptions, schemaQueryOptions } from './recordQueries';
import { Slot } from './Slot';

export type FormEditScreenProps = {
  /** The absolute address of the record to edit, or null to create one */
  recordUrl: string | null;
  /** Create mode: the new-record schema's address, `<createUrl>/new/schema` when not given */
  schemaUrl?: string;
  /** Create mode: the address a create posts to */
  createUrl?: string;
  /** Create mode: the class a create makes, sent as `context[class]` and as `ClassName` */
  className?: string;
  onSaved?: (record: ApiRecord) => void;
  onDeleted?: () => void;
};

type SavedValues = { schema: FormSchemaAnswer; values: FormValues };

const collectLeaves = (fields: FormField[]): FormField[] =>
  fields.flatMap((field) => (field.children ? collectLeaves(field.children) : [field]));

const isSendable = (field: FormField): boolean =>
  !field.readOnly &&
  !field.data.layout &&
  field.name !== 'ID' &&
  field.name !== 'SecurityID' &&
  !field.name.startsWith('action_');

const toFormValue = (value: unknown): unknown =>
  value === null || value === undefined ? '' : value;

const buildDefaultValues = (answer: FormSchemaAnswer): FormValues =>
  Object.fromEntries(
    collectLeaves(answer.schema.fields).map((field) => [
      field.name,
      toFormValue(answer.state.fields.find((entry) => entry.name === field.name)?.value),
    ]),
  );

const DirtyReporter = ({ id }: { id: string }) => {
  const { isDirty } = useFormState();
  useReportDirty(id, isDirty);
  return null;
};

type FormSlotProps = { name: string; urls: string[] | undefined; record: ApiRecord | null };

/** One named slot, with the live values and dirty flag of the form around it */
const FormSlot = ({ name, urls, record }: FormSlotProps) => {
  const values = useFormValues();
  const { isDirty } = useFormState();
  return <Slot key={name} urls={urls ?? []} slotProps={{ record, values, dirty: isDirty }} />;
};

type SaveBarProps = {
  extensions: readonly Extension[];
  record: ApiRecord | null;
  actionUrls: string[] | undefined;
  isCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  conflict: boolean;
  onTakeToken: () => Promise<void>;
  onReload: () => Promise<void>;
  onDelete: () => Promise<void>;
};

const SaveBar = ({
  extensions,
  record,
  actionUrls,
  isCreate,
  canEdit,
  canDelete,
  conflict,
  onTakeToken,
  onReload,
  onDelete,
}: SaveBarProps) => {
  const { errors, isDirty, isSubmitting, submit, setErrors } = useFormState();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const statusRef = useRef<HTMLDivElement>(null);
  const errorListRef = useRef<HTMLDivElement>(null);
  const submitAndReport = async () => {
    setAnnouncement('');
    await submit();
    setAttempt((count) => count + 1);
  };
  // After a submit has rendered its errors, focus the first problem and announce field errors
  useEffect(() => {
    if (attempt === 0) {
      return;
    }
    const firstInvalid =
      statusRef.current?.parentElement?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (firstInvalid) {
      firstInvalid.focus();
      setAnnouncement(
        errors.length === 0 ? _t('Admin.FIELD_ERRORS', 'Some fields need attention.') : '',
      );
    } else {
      errorListRef.current?.focus();
    }
    // Only a finished submit moves focus, not each later change of the errors
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  const saveAction = {
    name: 'save',
    label: _t('Admin.SAVE', 'Save'),
    onClick: () => void submitAndReport(),
    disabled: isSubmitting || (!isCreate && !isDirty),
  };
  const actions = applyExtensions<RowAction[]>(
    extensions,
    'updateFormActions',
    canEdit ? [saveAction] : [],
    [record],
    isRowActions,
  );
  // A failed Overwrite or Delete shows as the form's own error
  const reportFailure = async (work: () => Promise<void>) => {
    try {
      await work();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.errors);
      } else {
        logError('A record action failed', error);
      }
    }
  };
  return (
    <>
      <ErrorList ref={errorListRef} errors={errors} />
      {conflict && (
        <div role="alert" className="alert alert-warning">
          <p>{_t('Admin.EDIT_CONFLICT', 'This record changed since you opened it.')}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void reportFailure(onReload)}
          >
            {_t('Admin.RELOAD', 'Reload')}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              void reportFailure(async () => {
                await onTakeToken();
                await submitAndReport();
              })
            }
          >
            {_t('Admin.OVERWRITE', 'Overwrite')}
          </button>
        </div>
      )}
      {actions.map(({ name, label, onClick, disabled }) => (
        <button
          key={name}
          type="button"
          className="btn btn-primary"
          aria-disabled={disabled ? true : undefined}
          onClick={disabled ? undefined : onClick}
        >
          {label}
        </button>
      ))}
      <div ref={statusRef} role="status">
        {announcement}
      </div>
      {canDelete && (
        <button
          type="button"
          className="btn btn-outline-danger"
          onClick={() => setConfirmingDelete(true)}
        >
          {_t('Admin.DELETE', 'Delete')}
        </button>
      )}
      <FormSlot name="actions" urls={actionUrls} record={record} />
      {confirmingDelete && (
        <DeleteDialog
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() =>
            void reportFailure(async () => {
              try {
                await onDelete();
              } finally {
                setConfirmingDelete(false);
              }
            })
          }
        />
      )}
    </>
  );
};

type RecordFormProps = {
  recordUrl: string | null;
  schemaUrl: string;
  createUrl: string;
  schema: FormSchemaAnswer;
  record: ApiRecord | null;
  extensions: readonly Extension[];
  className?: string;
  onSaved?: (record: ApiRecord) => void;
  onDeleted?: () => void;
};

const RecordForm = ({
  recordUrl,
  schemaUrl,
  createUrl,
  schema,
  record,
  extensions,
  className,
  onSaved,
  onDeleted,
}: RecordFormProps) => {
  const isCreate = record === null;
  const queryClient = useQueryClient();
  const { toast } = useToasts();
  const { clear } = useDirtyRegistry();
  const dirtyId = useId();
  // The list a save or a delete changes: the record's resource
  const listUrl = recordUrl === null ? createUrl : recordUrl.slice(0, recordUrl.lastIndexOf('/'));
  const token = useRef({ schema, etag: schema.etag ?? null });
  const [conflict, setConflict] = useState(false);
  const [saved, setSaved] = useState<SavedValues | null>(null);
  const baseValues = useMemo(() => buildDefaultValues(schema), [schema]);
  const defaultValues = saved?.schema === schema ? saved.values : baseValues;
  const sendable = useMemo(
    () =>
      new Set(
        collectLeaves(schema.schema.fields)
          .filter(isSendable)
          .map((field) => field.name),
      ),
    [schema],
  );
  // A new schema answer brings a new token
  const currentEtag = () =>
    token.current.schema === schema ? token.current.etag : (schema.etag ?? null);
  const slots = (isCreate ? schema.meta?.slots : record.meta.slots) ?? {};

  const pickBody = ({ values, dirtyNames }: Submission): FormValues =>
    Object.fromEntries(
      dirtyNames.filter((name) => sendable.has(name)).map((name) => [name, values[name]]),
    );

  const submitCreate = async (body: FormValues): Promise<SubmitResult> => {
    const created = await callApi<ApiRecord>('POST', createUrl, {
      body: {
        ...(className === undefined ? {} : { ClassName: className }),
        ...body,
      },
    });
    if (created === null) {
      return undefined;
    }
    void queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
    // The form never resets after a create, and the host moves away from it at once
    flushSync(() => clear(dirtyId));
    onSaved?.(created);
    return undefined;
  };

  const submitEdit = async (
    body: FormValues,
    current: ApiRecord,
    editUrl: string,
  ): Promise<SubmitResult> => {
    if (Object.keys(body).length === 0) {
      return undefined;
    }
    const etag = currentEtag();
    const patched = await callApi<ApiRecord>('PATCH', editUrl, {
      body,
      headers: etag === null ? {} : { 'If-Match': etag },
    });
    if (patched === null) {
      return undefined;
    }
    token.current = { schema, etag: patched.meta.etag ?? null };
    setConflict(false);
    queryClient.setQueryData(recordQueryOptions(editUrl).queryKey, patched);
    void queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
    toast({ text: _t('Admin.SAVED', 'Saved') });
    if (patched.meta.className === current.meta.className) {
      setSaved({
        schema,
        values: Object.fromEntries(
          Object.entries(defaultValues).map(([name, value]) => [
            name,
            name in patched ? toFormValue(patched[name]) : value,
          ]),
        ),
      });
    } else {
      // A new class has a different form
      await queryClient.invalidateQueries({ queryKey: schemaQueryOptions(schemaUrl).queryKey });
    }
    onSaved?.(patched);
    return undefined;
  };

  const onSubmit = async (submission: Submission): Promise<SubmitResult> => {
    try {
      const body = pickBody(submission);
      return record === null || recordUrl === null
        ? await submitCreate(body)
        : await submitEdit(body, record, recordUrl);
    } catch (error) {
      if (error instanceof ApiError) {
        // The conflict alert takes the place of the error list for this
        if (error.status === 412 && error.code === 'edit_conflict') {
          setConflict(true);
          return { errors: [] };
        }
        return { errors: error.errors };
      }
      throw error;
    }
  };

  const reload = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: schemaQueryOptions(schemaUrl).queryKey }),
      queryClient.invalidateQueries({ queryKey: recordQueryOptions(recordUrl ?? '').queryKey }),
    ]);
    setConflict(false);
  };

  const takeToken = async () => {
    const fresh = await callApi<ApiRecord>('GET', recordUrl ?? '');
    token.current = { schema, etag: fresh?.meta.etag ?? null };
  };

  const remove = async () => {
    await callApi('DELETE', recordUrl ?? '');
    void queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
    flushSync(() => clear(dirtyId));
    onDeleted?.();
  };

  return (
    <FormStateProvider defaultValues={defaultValues} onSubmit={onSubmit}>
      <DirtyReporter id={dirtyId} />
      <FormSlot name="form-top" urls={slots['form-top']} record={record} />
      <SchemaForm schema={{ ...schema, schema: { ...schema.schema, actions: [] } }} />
      <FormSlot name="form-bottom" urls={slots['form-bottom']} record={record} />
      <SaveBar
        extensions={extensions}
        record={record}
        actionUrls={slots.actions}
        isCreate={isCreate}
        canEdit={record?.meta.can.edit !== false}
        canDelete={record?.meta.can.delete === true}
        conflict={conflict}
        onTakeToken={takeToken}
        onReload={reload}
        onDelete={remove}
      />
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
  onSaved,
  onDeleted,
}: FormEditScreenProps) => {
  const isEdit = recordUrl !== null;
  const newSchemaUrl = schemaUrl ?? `${createUrl ?? ''}/new/schema`;
  const classQuery =
    className === undefined
      ? ''
      : `${newSchemaUrl.includes('?') ? '&' : '?'}${new URLSearchParams({ 'context[class]': className })}`;
  const readUrl = isEdit ? `${recordUrl}/schema` : `${newSchemaUrl}${classQuery}`;
  const recordQuery = useQuery({ ...recordQueryOptions(recordUrl ?? ''), enabled: isEdit });
  const schemaQuery = useQuery(schemaQueryOptions(readUrl));
  const record = isEdit ? (recordQuery.data ?? null) : null;
  const meta = isEdit ? recordQuery.data?.meta : schemaQuery.data?.meta;
  const extensions = useExtensions(meta?.extensions ?? []);
  const error = recordQuery.error ?? schemaQuery.error;

  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  if (!schemaQuery.data || (isEdit && record === null) || extensions === null) {
    return <p>{_t('Admin.LOADING', 'Loading...')}</p>;
  }
  return (
    <RecordForm
      recordUrl={recordUrl}
      schemaUrl={readUrl}
      createUrl={createUrl ?? ''}
      schema={schemaQuery.data}
      record={record}
      extensions={extensions}
      className={className}
      onSaved={onSaved}
      onDeleted={onDeleted}
    />
  );
};

export default FormEditScreen;
