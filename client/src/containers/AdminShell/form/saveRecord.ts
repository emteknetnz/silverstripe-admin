import type { ApiRecord, FormField } from '../../../contract/types';
import { ApiError, callApi } from '../../../lib/api/api';
import type { FormValues } from '../../../lib/form/context';
import { collectLeaves } from './recordValues';

export type SaveTarget = {
  /** The record's address with no variant, which the operation addresses hang off */
  recordUrl: string;
  /** The address of the form variant that is saved */
  editUrl: string;
  token: { readonly current: string | null };
  /** Called after each request that changed the record, with the values it sent */
  onWrite: (values: FormValues) => void;
  /**
   * Called with each newer representation of the record, which sets `token`.
   * `operation` names the key whose operation the record was read after.
   */
  onRecord: (record: ApiRecord, operation?: string) => void;
};

/** The operation that sends each field that names one, by field name */
export const findOperations = (fields: FormField[]): ReadonlyMap<string, string> =>
  new Map(
    collectLeaves(fields).flatMap(({ name, data }) => {
      const { picker } = data;
      return picker !== undefined && 'operation' in picker && picker.operation !== undefined
        ? [[name, picker.operation] as const]
        : [];
    }),
  );

const requireRecord = (record: ApiRecord | null, url: string): ApiRecord => {
  if (record === null) {
    throw new Error(`The API sent no body for ${url}`);
  }
  return record;
};

// An answer such as `invalid_parent` names no field, and the user must see which choice was refused
const nameField = (error: unknown, name: string): unknown =>
  error instanceof ApiError
    ? new ApiError(
        error.status,
        error.errors.map((item) => ({ ...item, field: item.field ?? name })),
      )
    : error;

/**
 * Sends the changed values in the order of `specs/form-context.md` -> "The order of a save".
 * Returns the newest record, or null when there was nothing to send.
 */
export const saveRecord = async (
  { recordUrl, editUrl, token, onWrite, onRecord }: SaveTarget,
  body: FormValues,
  operations: ReadonlyMap<string, string>,
): Promise<ApiRecord | null> => {
  let newest: ApiRecord | null = null;
  const takeRecord = (record: ApiRecord, operation?: string) => {
    newest = record;
    onRecord(record, operation);
  };
  const patch = async (values: FormValues) => {
    if (Object.keys(values).length === 0) {
      return;
    }
    const etag = token.current;
    const patched = await callApi<ApiRecord>('PATCH', editUrl, {
      body: values,
      headers: etag === null ? {} : { 'If-Match': etag },
    });
    onWrite(values);
    takeRecord(requireRecord(patched, editUrl));
  };
  const { ClassName: className, ...rest } = body;
  // The first request, because it checks `If-Match` before anything is written
  await patch(Object.fromEntries(Object.entries(rest).filter(([name]) => !operations.has(name))));
  for (const [name, operation] of operations) {
    if (!(name in rest)) {
      continue;
    }
    try {
      await callApi('POST', `${recordUrl}:${operation}`, { body: { [name]: rest[name] } });
    } catch (error) {
      throw nameField(error, name);
    }
    onWrite({ [name]: rest[name] });
    // The answer of the operation has the token of the default form
    takeRecord(requireRecord(await callApi<ApiRecord>('GET', editUrl), editUrl), name);
  }
  // The API refuses any other key beside the class
  await patch('ClassName' in body ? { ClassName: className } : {});
  return newest;
};
