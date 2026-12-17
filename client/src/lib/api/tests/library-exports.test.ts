import { useQuery, useQueryClient } from '@tanstack/react-query';
import { expect, test } from 'vitest';
import * as library from '../../../esm/library';
import { ApiError, callApi } from '../api';

test('the library exports the shell own callApi and ApiError', () => {
    expect(library.callApi).toBe(callApi);
    expect(library.ApiError).toBe(ApiError);
});

test('the library exports the shell own useQuery and useQueryClient', () => {
    expect(library.useQuery).toBe(useQuery);
    expect(library.useQueryClient).toBe(useQueryClient);
});
