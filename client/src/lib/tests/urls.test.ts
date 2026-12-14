import { expect, test } from 'vitest';
import { joinUrlPaths } from '../urls';

test.each([
    { paths: ['some', 'path'], expected: 'some/path' },
    { paths: ['some/', 'path'], expected: 'some/path' },
    { paths: ['some', '/path'], expected: 'some/path' },
    { paths: ['some/', '/path'], expected: 'some/path' },
    { paths: ['/some', 'path/'], expected: '/some/path/' },
    {
        paths: ['some/path', 'another-path'],
        expected: 'some/path/another-path',
    },
    {
        paths: ['some', 'path', 'another', 'path'],
        expected: 'some/path/another/path',
    },
    { paths: ['some-path'], expected: 'some-path' },
    { paths: ['/some-path/'], expected: '/some-path/' },
    { paths: ['/', 'some-path', '/'], expected: '/some-path/' },
    {
        paths: ['https://www.example.com/', 'some-path?arg=val#some-id'],
        expected: 'https://www.example.com/some-path?arg=val#some-id',
    },
    { paths: [], expected: '' },
])('joinUrlPaths joins $paths as "$expected"', ({ paths, expected }) => {
    expect(joinUrlPaths(...paths)).toBe(expected);
});
