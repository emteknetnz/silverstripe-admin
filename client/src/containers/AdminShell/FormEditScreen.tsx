import { useId, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiRecord, FormSchemaAnswer } from '../../contract/types';
import { ApiError, callApi, getApiUrl } from '../../lib/api/api';
import { useDirtyRegistry } from '../../lib/form/dirty';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import type { FormValues, SubmitResult, Submission } from '../../lib/form/context';
import { _t } from '../../lib/i18n';
import { useExtensions, type Extension } from '../../lib/modules/extensions';
import { useToasts } from '../ToastsContainer/ToastsContainer';
import { LayoutEntries } from './form/LayoutEntries';
import { DirtyReporter, FormSlot, SaveBar } from './form/RecordSaveBar';
import {
  buildDefaultValues,
  collectLeaves,
  isSendable,
  makeReadOnly,
  omitField,
  toFormValue,
} from './form/recordValues';
import { SchemaForm } from './form/SchemaForm';
import { recordQueryOptions, schemaQueryOptions } from './recordQueries';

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
  onSaved?: (record: ApiRecord) => void;
  onDeleted?: () => void;
};

type SavedValues = { schema: FormSchemaAnswer; values: FormValues };

type RecordFormProps = {
  recordUrl: string | null;
  schemaUrl: string;
  createUrl: string;
  schema: FormSchemaAnswer;
  record: ApiRecord | null;
  extensions: readonly Extension[];
  className?: string;
  canDelete: boolean;
  isReadOnly: boolean;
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
  canDelete,
  isReadOnly,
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
          onTakeToken={takeToken}
          onReload={reload}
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
  const answer = schemaQuery.data;
  const schema = useMemo(() => {
    const kept = answer && omitFieldName !== null ? omitField(answer, omitFieldName) : answer;
    return kept && isReadOnly ? makeReadOnly(kept) : kept;
  }, [answer, omitFieldName, isReadOnly]);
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
      recordUrl={recordUrl}
      schemaUrl={readUrl}
      createUrl={createUrl ?? ''}
      schema={schema}
      record={record}
      extensions={extensions}
      className={className}
      canDelete={canDelete}
      isReadOnly={isReadOnly}
      onSaved={onSaved}
      onDeleted={onDeleted}
    />
  );
};

export default FormEditScreen;
