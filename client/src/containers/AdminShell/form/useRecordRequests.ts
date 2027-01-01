import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import type { ApiRecord, ErrorItem, FormSchemaAnswer } from '../../../contract/types';
import { ApiError, callApi } from '../../../lib/api/api';
import type {
  FormValues,
  GetTypedSince,
  MarkSaved,
  SubmitResult,
  Submission,
} from '../../../lib/form/context';
import { _t } from '../../../lib/i18n';
import { useToasts } from '../../ToastsContainer/ToastsContainer';
import {
  fetchBody,
  recordQueryOptions,
  removeOtherVariants,
  schemaQueryOptions,
  withVariant,
} from '../recordQueries';
import { createRecordToken } from './recordToken';
import { buildDefaultValues, findSendableNames, toFormValue } from './recordValues';
import { findOperations, saveRecord } from './saveRecord';

export type RecordRequestOptions = {
  recordUrl: string | null;
  schemaUrl: string;
  createUrl: string;
  /** The list a save or a delete changes: the record's resource */
  listUrl: string;
  /** The schema as the form shows it */
  schema: FormSchemaAnswer;
  /** Makes of a schema answer the schema as the form shows it */
  shapeSchema: (answer: FormSchemaAnswer) => FormSchemaAnswer;
  record: ApiRecord | null;
  defaultValues: FormValues;
  variant?: string;
  className?: string;
  /** Marks the form of a created record clean */
  onCreated: () => void;
  onSaved?: (record: ApiRecord, edits: FormValues) => void;
  onWritten?: (record: ApiRecord | null) => void;
  onReread?: (record: ApiRecord, startedAt: number) => void;
};

/** The record and the schema that a read gave, for the form to take over */
export type StoredForm = {
  values: FormValues;
  /** Puts both answers in the cache and takes the token */
  apply: () => void;
};

const toErrorItems = (error: unknown): ErrorItem[] =>
  error instanceof ApiError
    ? error.errors
    : [
        {
          type: 'error',
          code: 'request_failed',
          value: error instanceof Error ? error.message : String(error),
          id: 0,
        },
      ];

/** The requests of a record form: the save, and the reads that follow it or that an action asks for */
export const useRecordRequests = ({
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
  onCreated,
  onSaved,
  onWritten,
  onReread,
}: RecordRequestOptions) => {
  const queryClient = useQueryClient();
  const { toast } = useToasts();
  const [token] = useState(() => createRecordToken(schema.etag ?? null, defaultValues));
  const isRefused = useRef(false);
  // Counts the reads and writes, so an answer to a read that a newer one overtook is dropped
  const readCount = useRef(0);
  const [conflict, setConflict] = useState(false);
  // A new schema answer brings its token, also one that reaches the form through the cache
  useLayoutEffect(() => {
    token.takeSchema(schema);
  }, [token, schema]);
  const setEditedNames = useCallback(
    (names: readonly string[]) => token.setEditedNames(names),
    [token],
  );

  // Read only in edit mode, where `recordUrl` is set
  const editUrl = withVariant(recordUrl ?? '', variant);
  const recordKey = recordQueryOptions(editUrl).queryKey;
  const schemaKey = schemaQueryOptions(schemaUrl).queryKey;

  // The addresses of the record's other forms, whose cached answers a change makes old
  const removeOthers = () => {
    if (recordUrl !== null) {
      removeOtherVariants(queryClient, recordUrl, variant);
    }
  };

  /** Runs a read, and gives null when a newer read or a write began meanwhile */
  const readNewest = async <T>(read: () => Promise<T>, keys: QueryKey[]): Promise<T | null> => {
    readCount.current += 1;
    const count = readCount.current;
    const answer = await read();
    // A refetch in flight must not put an older answer over this one
    await Promise.all(keys.map((queryKey) => queryClient.cancelQueries({ queryKey, exact: true })));
    return count === readCount.current ? answer : null;
  };

  const takeSchema = (answer: FormSchemaAnswer) => {
    token.takeSchema(shapeSchema(answer));
    queryClient.setQueryData(schemaKey, answer);
  };

  // A plain request, because the error state of the schema query would replace the form
  const rereadSchema = async (): Promise<SubmitResult> => {
    try {
      const answer = await readNewest(() => fetchBody<FormSchemaAnswer>(schemaUrl), [schemaKey]);
      if (answer !== null) {
        takeSchema(answer);
      }
      return undefined;
    } catch (error) {
      return { errors: toErrorItems(error) };
    }
  };

  const readStored = async (): Promise<StoredForm | null> => {
    const startedAt = Date.now();
    const answers = await readNewest(
      () => Promise.all([fetchBody<ApiRecord>(editUrl), fetchBody<FormSchemaAnswer>(schemaUrl)]),
      [recordKey, schemaKey],
    );
    if (answers === null) {
      return null;
    }
    const [fresh, answer] = answers;
    return {
      values: buildDefaultValues(shapeSchema(answer)),
      apply: () => {
        queryClient.setQueryData(recordKey, fresh);
        takeSchema(answer);
        removeOthers();
        if (fresh !== null) {
          onReread?.(fresh, startedAt);
        }
      },
    };
  };

  const refreshRecord = async () => {
    (await readStored())?.apply();
  };

  const reloadRecord = async (): Promise<StoredForm | null> => {
    const stored = await readStored();
    return (
      stored && {
        ...stored,
        apply: () => {
          // Reload drops the edits, so no change is left to protect
          token.forget();
          stored.apply();
          setConflict(false);
        },
      }
    );
  };

  // Not through the record query, whose error state would replace the edited form
  const takeToken = async () => {
    const startedAt = Date.now();
    const fresh = await callApi<ApiRecord>('GET', editUrl);
    token.takeRecord(fresh, Object.keys(defaultValues));
    if (fresh !== null) {
      queryClient.setQueryData(recordKey, fresh);
      onReread?.(fresh, startedAt);
    }
  };

  const submitCreate = async (
    body: FormValues,
    getTypedSince: GetTypedSince,
  ): Promise<SubmitResult> => {
    const created = await callApi<ApiRecord>('POST', withVariant(createUrl, variant), {
      body: {
        ...(className === undefined ? {} : { ClassName: className }),
        ...body,
      },
    });
    if (created === null) {
      return undefined;
    }
    void queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
    onCreated();
    onSaved?.(created, getTypedSince());
    return undefined;
  };

  const submitEdit = async (
    body: FormValues,
    markSaved: MarkSaved,
    getTypedSince: GetTypedSince,
  ): Promise<SubmitResult> => {
    const operations = findOperations(schema.schema.fields);
    // What the record holds for each key that a step of this save wrote
    const written: FormValues = {};
    let newest: ApiRecord | null;
    // Also set by a save that a later step refuses
    let latest: ApiRecord | null = null;
    try {
      newest = await saveRecord(
        {
          recordUrl: recordUrl ?? '',
          editUrl,
          token,
          onWrite: (values) => {
            readCount.current += 1;
            Object.assign(written, values);
          },
          onRecord: (next, operation) => {
            // The server may store a value in another form than the one that was sent
            Object.keys(written)
              .filter((name) => name in next)
              .forEach((name) => {
                written[name] = toFormValue(next[name]);
              });
            const names = Object.keys(defaultValues);
            if (operation === undefined) {
              token.takeRecord(next, names);
            } else {
              // The key that this operation sent is never compared
              const typed = Object.keys(getTypedSince()).filter((name) => name !== operation);
              token.takeReread(next, names, Object.keys(written), typed);
            }
            queryClient.setQueryData(recordKey, next);
            latest = next;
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
        onWritten?.(latest);
      }
    }
    if (newest === null) {
      return undefined;
    }
    const saved: ApiRecord = newest;
    markSaved({
      ...written,
      ...Object.fromEntries(
        Object.keys(defaultValues)
          .filter((name) => name in saved)
          .map((name) => [name, toFormValue(saved[name])]),
      ),
    });
    toast({ text: _t('Admin.SAVED', 'Saved') });
    // The stored values can change the form, such as the read-only content of a virtual page
    const failure = await rereadSchema();
    onSaved?.(saved, {});
    return failure;
  };

  const pickBody = ({ values, dirtyNames }: Submission): FormValues => {
    const sendable = findSendableNames(schema);
    return Object.fromEntries(
      dirtyNames.filter((name) => sendable.has(name)).map((name) => [name, values[name]]),
    );
  };

  const onSubmit = async (
    submission: Submission,
    markSaved: MarkSaved,
    getTypedSince: GetTypedSince,
  ): Promise<SubmitResult> => {
    isRefused.current = false;
    try {
      const body = pickBody(submission);
      return record === null || recordUrl === null
        ? await submitCreate(body, getTypedSince)
        : await submitEdit(body, markSaved, getTypedSince);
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

  return {
    conflict,
    isRefused: () => isRefused.current,
    onSubmit,
    takeToken,
    refreshRecord,
    reloadRecord,
    setEditedNames,
  };
};
