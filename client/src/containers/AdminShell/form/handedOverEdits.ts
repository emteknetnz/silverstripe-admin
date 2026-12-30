import type { QueryClient } from '@tanstack/react-query';
import type { FormValues } from '../../../lib/form/context';

// In memory only, because typed text can be private and a reload must not bring it back
const held = new WeakMap<QueryClient, Map<string, FormValues>>();

/** Keeps the text typed during a create for the edit form of the new record */
export const handOverEdits = (queryClient: QueryClient, recordUrl: string, edits: FormValues) => {
  if (Object.keys(edits).length === 0) {
    return;
  }
  const byUrl = held.get(queryClient) ?? new Map<string, FormValues>();
  held.set(queryClient, byUrl.set(recordUrl, edits));
};

/** Gives the edits kept for a record once, `{}` when there are none */
export const takeHandedOverEdits = (queryClient: QueryClient, recordUrl: string): FormValues => {
  const byUrl = held.get(queryClient);
  const edits = byUrl?.get(recordUrl) ?? {};
  byUrl?.delete(recordUrl);
  return edits;
};
