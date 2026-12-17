import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ErrorItem } from '../../../contract/types';
import { apiCallFinished, inFlight } from '../../probe';
import { ApiError, callApi, configureApi } from '../api';

const fetchMock = vi.fn<typeof fetch>();

const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });

const noContent = () => new Response(null, { status: 204 });

const envelope = (code: string, value: string, extra = {}) => ({
    status: 'error',
    errors: [{ type: 'error', code, value, ...extra }],
});

const rootBody = { csrfToken: 'tok-2', config: {}, modules: {} };

const initOf = (call: number): RequestInit => {
    const init = fetchMock.mock.calls[call]?.[1];
    if (!init) {
        throw new Error(`fetch call ${call} had no init`);
    }
    return init;
};

const headersOf = (call: number) => new Headers(initOf(call).headers);

const urlOf = (call: number) => fetchMock.mock.calls[call]?.[0];

const drain = () => {
    while (inFlight() > 0) {
        apiCallFinished();
    }
};

beforeEach(() => {
    drain();
    configureApi({ apiUrl: '/admin/api', csrfToken: 'tok-1' });
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    drain();
});

test('ApiError carries status, errors, code and message from the first item', () => {
    const errors: ErrorItem[] = [
        {
            type: 'error',
            code: 'validation_failed',
            value: 'Title is required',
            field: 'Title',
            id: 0,
        },
        {
            type: 'error',
            code: 'value_not_allowed',
            value: 'Second',
            field: 'Stock',
            id: 0,
        },
    ];
    const error = new ApiError(422, errors);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(422);
    expect(error.errors).toEqual(errors);
    expect(error.code).toBe('validation_failed');
    expect(error.message).toBe('Title is required');
});

test('ApiError with no items has no code and an empty message', () => {
    const error = new ApiError(500, []);
    expect(error.status).toBe(500);
    expect(error.errors).toEqual([]);
    expect(error.code).toBeUndefined();
    expect(error.message).toBe('');
});

test('a GET sends the common headers, no token and no body, and resolves the JSON', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { items: [{ ID: 1 }] }));
    const result = await callApi('GET', '/admin/api/app/products');
    expect(result).toEqual({ items: [{ ID: 1 }] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(urlOf(0)).toBe('/admin/api/app/products');
    expect(initOf(0).method).toBe('GET');
    expect(initOf(0).credentials).toBe('same-origin');
    expect(headersOf(0).get('Accept')).toBe('application/json');
    expect(headersOf(0).get('X-Request-Id')).toMatch(/^[0-9a-f]{16}$/);
    expect(headersOf(0).get('X-SecurityID')).toBeNull();
    expect(initOf(0).body).toBeUndefined();
});

test('HEAD sends no token', async () => {
    fetchMock.mockResolvedValueOnce(noContent());
    const result = await callApi('HEAD', '/admin/api/app/products');
    expect(result).toBeNull();
    expect(headersOf(0).get('X-SecurityID')).toBeNull();
    expect(initOf(0).method).toBe('HEAD');
});

test.each([
    {
        method: 'POST',
        url: '/admin/api/app/products',
        body: { Title: 'Kettle', Stock: 2 },
        response: () => json(201, { ID: 3 }),
        expected: { ID: 3 },
    },
    {
        method: 'PATCH',
        url: '/admin/api/app/products/3',
        body: { Stock: 5 },
        response: () => json(200, { ID: 3 }),
        expected: { ID: 3 },
    },
    {
        method: 'DELETE',
        url: '/admin/api/app/products/3',
        body: undefined,
        response: noContent,
        expected: null,
    },
])(
    '$method sends the stored token and the JSON body',
    async ({ method, url, body, response, expected }) => {
        fetchMock.mockResolvedValueOnce(response());
        const result = await callApi(method, url, body);
        expect(result).toEqual(expected);
        expect(initOf(0).method).toBe(method);
        expect(initOf(0).credentials).toBe('same-origin');
        expect(headersOf(0).get('X-SecurityID')).toBe('tok-1');
        expect(headersOf(0).get('X-Request-Id')).toMatch(/^[0-9a-f]{16}$/);
        expect(headersOf(0).get('Accept')).toBe('application/json');
        if (body === undefined) {
            expect(initOf(0).body).toBeUndefined();
        } else {
            expect(initOf(0).body).toBe(JSON.stringify(body));
            expect(headersOf(0).get('Content-Type')).toBe('application/json');
        }
    },
);

test('configureApi replaces the token', async () => {
    configureApi({ apiUrl: '/admin/api', csrfToken: 'tok-other' });
    fetchMock.mockResolvedValueOnce(noContent());
    await callApi('POST', '/admin/api/x', {});
    expect(headersOf(0).get('X-SecurityID')).toBe('tok-other');
});

const stubLocation = () =>
    vi.stubGlobal('location', {
        pathname: '/admin/products/app-products/',
        search: '?page=2&q=a b',
        href: 'http://localhost:3000/admin/products/app-products/?page=2&q=a%20b',
    });

test('401 redirects to the login page with the back URL and rejects', async () => {
    stubLocation();
    fetchMock.mockResolvedValueOnce(
        json(401, envelope('unauthenticated', 'Not logged in')),
    );
    const error: unknown = await callApi(
        'GET',
        '/admin/api/app/products',
    ).catch((caught: unknown) => caught);
    expect(window.location.href).toBe(
        '/Security/login?BackURL=%2Fadmin%2Fproducts%2Fapp-products%2F%3Fpage%3D2%26q%3Da%20b',
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, code: 'unauthenticated' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
});

const queueCsrfRetry = () => {
    fetchMock
        .mockResolvedValueOnce(
            json(403, envelope('invalid_csrf_token', 'Bad token')),
        )
        .mockResolvedValueOnce(json(200, rootBody))
        .mockResolvedValueOnce(json(200, { ID: 7 }));
};

test('403 invalid_csrf_token refetches the root, stores the new token and resends once', async () => {
    queueCsrfRetry();
    fetchMock.mockResolvedValueOnce(noContent());
    const result = await callApi('PATCH', '/admin/api/app/products/7', {
        Stock: 1,
    });
    await callApi('POST', '/admin/api/app/products', { Title: 'B' });
    expect(result).toEqual({ ID: 7 });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(urlOf(0)).toBe('/admin/api/app/products/7');
    expect(headersOf(0).get('X-SecurityID')).toBe('tok-1');
    expect(urlOf(1)).toBe('/admin/api');
    expect(initOf(1).method ?? 'GET').toBe('GET');
    expect(urlOf(2)).toBe('/admin/api/app/products/7');
    expect(initOf(2).method).toBe('PATCH');
    expect(initOf(2).body).toBe(JSON.stringify({ Stock: 1 }));
    expect(headersOf(2).get('X-SecurityID')).toBe('tok-2');
    expect(headersOf(3).get('X-SecurityID')).toBe('tok-2');
});

test('a second invalid_csrf_token throws, with no further retry', async () => {
    fetchMock
        .mockResolvedValueOnce(
            json(403, envelope('invalid_csrf_token', 'Bad token')),
        )
        .mockResolvedValueOnce(json(200, rootBody))
        .mockResolvedValueOnce(
            json(403, envelope('invalid_csrf_token', 'Still bad')),
        )
        .mockResolvedValue(
            json(500, envelope('server_error', 'should not be called')),
        );
    const error: unknown = await callApi('POST', '/admin/api/app/products', {
        Title: 'A',
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
        status: 403,
        code: 'invalid_csrf_token',
        message: 'Still bad',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
});

test('403 sudo_required throws without resending', async () => {
    fetchMock.mockResolvedValue(
        json(403, envelope('sudo_required', 'Sudo mode is required')),
    );
    const error: unknown = await callApi(
        'DELETE',
        '/admin/api/app/products/1',
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 403, code: 'sudo_required' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
});

test.each([
    {
        name: '403 forbidden',
        method: 'PATCH',
        status: 403,
        errors: [{ type: 'error', code: 'forbidden', value: 'Not allowed' }],
    },
    {
        name: '404 not_found',
        method: 'GET',
        status: 404,
        errors: [{ type: 'error', code: 'not_found', value: 'Not found' }],
    },
    {
        name: '422 with two items',
        method: 'POST',
        status: 422,
        errors: [
            {
                type: 'error',
                code: 'validation_failed',
                value: 'Title is required',
                field: 'Title',
            },
            {
                type: 'error',
                code: 'value_not_allowed',
                value: 'Bad',
                field: 'Category',
            },
        ],
    },
    {
        name: '500 server_error',
        method: 'GET',
        status: 500,
        errors: [
            { type: 'error', code: 'server_error', value: 'Server error' },
        ],
    },
])(
    '$name throws its ApiError with the envelope items',
    async ({ method, status, errors }) => {
        fetchMock.mockResolvedValue(json(status, { status: 'error', errors }));
        const error: unknown = await callApi(
            method,
            '/admin/api/app/products',
            method === 'GET' ? undefined : {},
        ).catch((caught: unknown) => caught);
        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({
            status,
            code: errors[0]?.code,
            message: errors[0]?.value,
            errors,
        });
        expect(fetchMock).toHaveBeenCalledTimes(1);
    },
);

test('the probe counter rises during a call and falls back after success', async () => {
    let resolve: (response: Response) => void = () => {};
    fetchMock.mockReturnValueOnce(
        new Promise<Response>((done) => {
            resolve = done;
        }),
    );
    const pending = callApi('GET', '/admin/api/x');
    expect(inFlight()).toBe(1);
    resolve(json(200, {}));
    await pending;
    expect(inFlight()).toBe(0);
});

test('the probe counter falls back after an error response', async () => {
    fetchMock.mockResolvedValueOnce(
        json(422, envelope('validation_failed', 'x')),
    );
    await callApi('GET', '/admin/api/x').catch(() => {});
    expect(inFlight()).toBe(0);
});

test('the probe counter falls back after a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(callApi('GET', '/admin/api/x')).rejects.toBeDefined();
    expect(inFlight()).toBe(0);
});

test('a 401 leaves the probe counter at 0', async () => {
    stubLocation();
    fetchMock.mockResolvedValueOnce(
        json(401, envelope('unauthenticated', 'Not logged in')),
    );
    await callApi('GET', '/admin/api/app/products').catch(() => {});
    expect(inFlight()).toBe(0);
});

test('a CSRF retry leaves the probe counter at 0', async () => {
    queueCsrfRetry();
    await callApi('PATCH', '/admin/api/app/products/7', { Stock: 1 });
    expect(inFlight()).toBe(0);
});
