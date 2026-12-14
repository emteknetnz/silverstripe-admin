import { afterEach, expect, test, vi } from 'vitest';
import { decodeQuery, fileSize, getFileExtension } from '../DataFormat';

afterEach(() => {
    vi.unstubAllGlobals();
});

test('decodeQuery decodes a flat key', () => {
    expect(decodeQuery('?foo=1')).toEqual({ foo: '1' });
});

test('decodeQuery decodes a nested key, PHP style', () => {
    expect(decodeQuery('?foo[bar]=1')).toEqual({ foo: { bar: '1' } });
});

test('decodeQuery nests deeply and merges sibling nested keys', () => {
    expect(decodeQuery('?a[b][c]=1')).toEqual({ a: { b: { c: '1' } } });
    expect(decodeQuery('?a[b]=1&a[c]=2')).toEqual({ a: { b: '1', c: '2' } });
});

test.each([
    { query: 'foo=1', expected: { foo: '1' } },
    { query: '', expected: {} },
    { query: '?', expected: {} },
])(
    'decodeQuery accepts the query "$query" with or without a leading "?"',
    ({ query, expected }) => {
        expect(decodeQuery(query)).toEqual(expected);
    },
);

test.each([
    {
        query: '?filter%5Bname%5D=a%20b&page=2',
        expected: { filter: { name: 'a b' }, page: '2' },
    },
    { query: '?q=a+b', expected: { q: 'a b' } },
    { query: '?x=%26%3D', expected: { x: '&=' } },
    { query: '?a', expected: { a: '' } },
    { query: '?a=', expected: { a: '' } },
])(
    'decodeQuery decodes percent-encoding, plus and empty values in "$query"',
    ({ query, expected }) => {
        expect(decodeQuery(query)).toEqual(expected);
    },
);

test.each([
    { size: 200, expected: '200 bytes' },
    { size: 200 * 1024, expected: '200 KB' },
    { size: 2.76 * 1024 * 1024, expected: '2.8 MB' },
    { size: 200 * 1024 * 1024, expected: '200 MB' },
    { size: 2.76 * 1024 * 1024 * 1024, expected: '2.8 GB' },
])('fileSize formats $size as $expected', ({ size, expected }) => {
    expect(fileSize(size)).toBe(expected);
});

test.each([
    { size: 0, expected: '0 bytes' },
    { size: 1023, expected: '1023 bytes' },
    { size: 1024, expected: '1 KB' },
    { size: 1536, expected: '1.5 KB' },
    { size: 10240, expected: '10 KB' },
    { size: 1048576, expected: '1 MB' },
    { size: 1073741824, expected: '1 GB' },
])(
    'fileSize at the unit boundary $size gives $expected',
    ({ size, expected }) => {
        expect(fileSize(size)).toBe(expected);
    },
);

test('fileSize of a non-number size gives the translated "N/A"', () => {
    expect(fileSize(NaN)).toBe('N/A');
    const stub = vi.fn(() => 'Keine');
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    expect(fileSize(NaN)).toBe('Keine');
    expect(stub).toHaveBeenCalledWith('Admin.NO_SIZE', 'N/A');
});

test.each([
    { filename: 'a.jpg', expected: 'jpg' },
    { filename: 'a.tar.gz', expected: 'gz' },
    { filename: 'noext', expected: '' },
])('getFileExtension of $filename is "$expected"', ({ filename, expected }) => {
    expect(getFileExtension(filename)).toBe(expected);
});
