import type { QueryClient } from '@tanstack/react-query';
import type { ApiRecord, FormSchemaAnswer } from '../../contract/types';
import { callApi } from '../../lib/api/api';

export const fetchBody = async <T>(url: string, signal?: AbortSignal): Promise<T> => {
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

/** The address of a form variant of a record or its schema, the address itself for the default form */
export const withVariant = (url: string, variant: string | undefined): string =>
  variant === undefined
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}${new URLSearchParams({ variant })}`;

const isFormOf = (url: unknown, formUrl: string): boolean =>
  typeof url === 'string' && (url === formUrl || url.startsWith(`${formUrl}?`));

/** Removes the cached record and schema of the other variants of a record that nothing reads */
export const removeOtherVariants = (
  queryClient: QueryClient,
  recordUrl: string,
  variant: string | undefined,
): void => {
  const forms = [
    { key: 'record', url: recordUrl },
    { key: 'schema', url: `${recordUrl}/schema` },
  ];
  forms.forEach(({ key, url }) => {
    queryClient.removeQueries({
      queryKey: [key],
      type: 'inactive',
      predicate: ({ queryKey }) =>
        queryKey[1] !== withVariant(url, variant) && isFormOf(queryKey[1], url),
    });
  });
};
