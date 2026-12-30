import type { ErrorItem } from '../../contract/types';
import { _t } from '../i18n';
import {
  REQUEST_ID_HEADER,
  apiCallFinished,
  apiCallStarted,
  createRequestId,
  probe,
} from '../probe';
import { getSudoHandler } from './sudo';

export class ApiError extends Error {
  readonly status: number;
  readonly errors: ErrorItem[];
  readonly code: string | undefined;

  constructor(status: number, errors: ErrorItem[]) {
    super(errors[0]?.value ?? '');
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.code = errors[0]?.code;
  }
}

type ApiConfig = { apiUrl: string; csrfToken: string; baseUrl: string };

let config: ApiConfig = { apiUrl: '', csrfToken: '', baseUrl: '/' };

export const configureApi = (next: ApiConfig): void => {
  config = { ...next };
};

export const getApiUrl = (): string => config.apiUrl;

const isErrorItems = (value: unknown): value is ErrorItem[] => Array.isArray(value);

const readErrors = async (response: Response): Promise<ErrorItem[]> => {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === 'object' && body !== null && 'errors' in body && isErrorItems(body.errors)) {
    return body.errors;
  }
  return [
    {
      type: 'error',
      code: 'unexpected_response',
      value: _t('Admin.UNEXPECTED_RESPONSE', 'The server sent an unexpected response.'),
      id: 0,
    },
  ];
};

// An aborted request is not a failed connection: its caller no longer wants the result
const fetchOrFail = async (url: string, init: RequestInit): Promise<Response> => {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted) {
      throw error;
    }
    throw new ApiError(0, [
      {
        type: 'error',
        code: 'connection_failed',
        value: _t('Admin.CONNECTION_FAILED', 'The server could not be reached. Try again.'),
        id: 0,
      },
    ]);
  }
};

export type CallApiOptions = {
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Resolve a successful answer as the unread `Response`, for a file; `T` is then `Response` */
  raw?: boolean;
};

const send = (
  method: string,
  url: string,
  options: CallApiOptions,
  requestId: string,
): Promise<Response> => {
  const { body, headers: extraHeaders = {}, signal } = options;
  const headers = new Headers({
    ...extraHeaders,
    Accept: 'application/json',
    [REQUEST_ID_HEADER]: requestId,
  });
  if (method !== 'GET' && method !== 'HEAD') {
    headers.set('X-SecurityID', config.csrfToken);
  }
  const init: RequestInit = {
    method,
    credentials: 'same-origin',
    headers,
    signal,
  };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
    init.body = JSON.stringify(body);
  }
  return fetchOrFail(url, init);
};

const refreshCsrfToken = async (): Promise<void> => {
  const response = await fetchOrFail(config.apiUrl, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  const root: unknown = await response.json().catch(() => null);
  if (
    typeof root === 'object' &&
    root !== null &&
    'csrfToken' in root &&
    typeof root.csrfToken === 'string'
  ) {
    config = { ...config, csrfToken: root.csrfToken };
  }
};

const request = async <T>(
  method: string,
  url: string,
  options: CallApiOptions,
): Promise<T | null> => {
  const startedAt = Date.now();
  const requestId = createRequestId();
  let response = await send(method, url, options, requestId);
  let errors = response.ok ? [] : await readErrors(response);
  if (response.status === 403 && errors[0]?.code === 'invalid_csrf_token') {
    await refreshCsrfToken();
    response = await send(method, url, options, requestId);
    errors = response.ok ? [] : await readErrors(response);
  }
  if (response.status === 403 && errors[0]?.code === 'sudo_required') {
    const confirmSudo = getSudoHandler();
    if (confirmSudo !== null && (await confirmSudo())) {
      response = await send(method, url, options, requestId);
      errors = response.ok ? [] : await readErrors(response);
    }
  }
  probe({
    type: 'api-call',
    requestId,
    method,
    url,
    status: response.status,
    ms: Date.now() - startedAt,
  });
  if (response.status === 401) {
    window.location.href = `${config.baseUrl}Security/login?BackURL=${encodeURIComponent(
      window.location.pathname + window.location.search,
    )}`;
  }
  if (!response.ok) {
    throw new ApiError(response.status, errors);
  }
  if (options.raw) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the caller names `T` as `Response`
    return response as T;
  }
  if (response.status === 204) {
    return null;
  }
  // The caller names the shape; the server contract owns its correctness.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the response body is untyped JSON
  return (await response.json()) as T;
};

export const callApi = async <T>(
  method: string,
  url: string,
  options: CallApiOptions = {},
): Promise<T | null> => {
  apiCallStarted();
  try {
    return await request<T>(method, url, options);
  } finally {
    apiCallFinished();
  }
};
