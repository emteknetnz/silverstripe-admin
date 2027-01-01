import { callApi } from './api';

/** Sends one file to an upload address, as the part `file` of a form body */
export const uploadFile = <T>(
  address: string,
  file: File,
  options: { signal?: AbortSignal } = {},
): Promise<T | null> => {
  const body = new FormData();
  body.append('file', file);
  return callApi<T>('POST', address, { body, signal: options.signal });
};
