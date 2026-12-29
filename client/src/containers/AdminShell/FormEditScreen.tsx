import { useId, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiRecord, FormSchemaAnswer } from '../../contract/types';
import { ApiError, callApi, getApiUrl } from '../../lib/api/api';
import { useDirtyRegistry } from '../../lib/form/dirty';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import type { FormValues, MarkSaved, SubmitResult, Submission } from '../../lib/form/context';
import { _t } from '../../lib/i18n';
import { useExtensions, type Extension } from '../../lib/modules/extensions';
import { useToasts } from '../ToastsContainer/ToastsContainer';
import { LayoutEntries } from './form/LayoutEntries';
import type { RecordActionsProps } from './form/recordActions';
import { DirtyReporter, FormSlot, SaveBar } from './form/RecordSaveBar';
import {
  buildDefaultValues,
  collectLeaves,
  isSendable,
  makeReadOnly,
  omitField,
  toFormValue,
} from './form/recordValues';
import { findOperations, saveRecord } from './form/saveRecord';
import { SchemaForm } from './form/SchemaForm';
import {
  recordQueryOptions,
  removeOtherVariants,
  schemaQueryOptions,
  withVariant,
} from './recordQueries';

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
  /** Edit mode: the form variant to read and save, the default form without it */
  variant?: string;
  /** Edit mode: the text of Save while the form is clean */
  savedLabel?: string;
  /** Edit mode: actions on the saved record, rendered in the save bar inside the form */
  recordActions?: ComponentType<RecordActionsProps>;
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
  variant?: string;
  savedLabel?: string;
  recordActions?: ComponentType<RecordActionsProps>;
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
  variant,
  savedLabel,
  recordActions,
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
  const token = useRef(schema.etag ?? null);
  const isRefused = useRef(false);
  // A new schema answer brings a new token
  useLayoutEffect(() => {
    token.current = schema.etag ?? null;
  }, [schema]);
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
  const slots = (isCreate ? schema.meta?.slots : record.meta.slots) ?? {};

  const pickBody = ({ values, dirtyNames }: Submission): FormValues =>
    Object.fromEntries(
      dirtyNames.filter((name) => sendable.has(name)).map((name) => [name, values[name]]),
    );

  // The addresses of the record's other forms, whose cached answers a change makes old
  const removeOthers = () => {
    if (recordUrl !== null) {
      removeOtherVariants(queryClient, recordUrl, variant);
    }
  };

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
    markSaved: MarkSaved,
  ): Promise<SubmitResult> => {
    const operations = findOperations(schema.schema.fields);
    // What the record holds for each key that a step of this save wrote
    const written: FormValues = {};
    let newest: ApiRecord | null;
    try {
      newest = await saveRecord(
        {
          recordUrl: recordUrl ?? '',
          editUrl,
          token,
          onWrite: (values) => Object.assign(written, values),
          onRecord: (next) => {
            // The server may store a value in another form than the one that was sent
            Object.keys(written)
              .filter((name) => name in next)
              .forEach((name) => {
                written[name] = toFormValue(next[name]);
              });
            queryClient.setQueryData(recordQueryOptions(editUrl).queryKey, next);
          },
        },
        body,
        operations,
      );
    } catch (error) {
      // Else a value that is put back to its old saved value counts as clean and is never sent
      markSaved(written);
      throw error;
    } finally {
      // A save that stops part of the way still changed the record
      if (Object.keys(written).length > 0) {
        setConflict(false);
        removeOthers();
        void queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
      }
    }
    if (newest === null) {
      return undefined;
    }
    const saved = newest;
    toast({ text: _t('Admin.SAVED', 'Saved') });
    // An operation can change more than its own key, and a new class has a different form
    const isReread =
      Object.keys(body).some((name) => operations.has(name)) ||
      saved.meta.className !== current.meta.className;
    if (isReread) {
      await queryClient.invalidateQueries({ queryKey: schemaQueryOptions(schemaUrl).queryKey });
    } else {
      setSaved({
        schema,
        values: Object.fromEntries(
          Object.entries(defaultValues).map(([name, value]) => [
            name,
            name in saved ? toFormValue(saved[name]) : value,
          ]),
        ),
      });
    }
    onSaved?.(saved);
    return undefined;
  };

  const onSubmit = async (submission: Submission, markSaved: MarkSaved): Promise<SubmitResult> => {
    isRefused.current = false;
    try {
      const body = pickBody(submission);
      return record === null || recordUrl === null
        ? await submitCreate(body)
        : await submitEdit(body, record, withVariant(recordUrl, variant), markSaved);
    } catch (error) {
      if (error instanceof ApiError) {
        isRefused.current = true;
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

  // Read only in edit mode, where `recordUrl` is set
  const editUrl = withVariant(recordUrl ?? '', variant);

  const reload = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: schemaQueryOptions(schemaUrl).queryKey }),
      queryClient.invalidateQueries({ queryKey: recordQueryOptions(editUrl).queryKey }),
    ]);
    setConflict(false);
    removeOthers();
  };

  // Not through the record query, whose error state would replace the edited form
  const takeToken = async () => {
    const fresh = await callApi<ApiRecord>('GET', editUrl);
    token.current = fresh?.meta.etag ?? null;
    if (fresh !== null) {
      queryClient.setQueryData(recordQueryOptions(editUrl).queryKey, fresh);
    }
  };

  const refreshRecord = async () => {
    await takeToken();
    removeOthers();
  };

  const discardChanges = () => flushSync(() => clear(dirtyId));

  const remove = async () => {
    await callApi('DELETE', recordUrl ?? '');
    void queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
    discardChanges();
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
          savedLabel={savedLabel}
          recordActions={recordActions}
          isRefused={() => isRefused.current}
          onTakeToken={takeToken}
          onRefresh={refreshRecord}
          onReload={reload}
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
  savedLabel,
  recordActions,
  onSaved,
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
    : `${newSchemaUrl}${classQuery}`;
  const recordQuery = useQuery({
    ...recordQueryOptions(withVariant(recordUrl ?? '', variant)),
    enabled: isEdit,
  });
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
      // Another variant is another form, with no edit or alert of the one before
      key={variant ?? ''}
      recordUrl={recordUrl}
      schemaUrl={readUrl}
      createUrl={createUrl ?? ''}
      schema={schema}
      record={record}
      extensions={extensions}
      className={className}
      canDelete={canDelete}
      isReadOnly={isReadOnly}
      variant={variant}
      savedLabel={savedLabel}
      recordActions={recordActions}
      onSaved={onSaved}
      onDeleted={onDeleted}
    />
  );
};

export default FormEditScreen;
