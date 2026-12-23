import type { ApiRecord, FormSchemaAnswer } from '../../contract/types';
import { callApi } from '../../lib/api/api';

const fetchBody = async <T>(url: string, signal: AbortSignal): Promise<T> => {
  const body = await callApi<T>('GET', url, { signal });
  if (body === null) {
    throw new Error(`The API sent no body for ${url}`);
  }
  return body;
};

// A refetch on focus or reconnect, or structural sharing, would reset an edited form
const keepFormState = {
  retry: false,
  structuralSharing: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const recordQueryOptions = (recordUrl: string) => ({
  ...keepFormState,
  queryKey: ['record', recordUrl],
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchBody<ApiRecord>(recordUrl, signal),
});

export const schemaQueryOptions = (schemaUrl: string) => ({
  ...keepFormState,
  queryKey: ['schema', schemaUrl],
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchBody<FormSchemaAnswer>(schemaUrl, signal),
});
