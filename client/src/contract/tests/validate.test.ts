// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { createContractValidator } from '../validate';

const here = path.dirname(fileURLToPath(import.meta.url));
const samplesDir = path.resolve(
    here,
    '../../../../tests/contract/samples/error',
);

const readSample = (file: string): unknown =>
    JSON.parse(fs.readFileSync(path.join(samplesDir, file), 'utf8')) as unknown;

const pathAndKeyword = (result: { path: string; keyword: string }[]) =>
    result.map(({ path: errorPath, keyword }) => ({
        path: errorPath,
        keyword,
    }));

test.each([
    ['invalid.const.status-not-error.json', '/status', 'const'],
    ['invalid.minItems.empty-errors.json', '/errors', 'minItems'],
    ['invalid.required.missing-code.json', '/errors/0', 'required'],
    [
        'invalid.additionalProperties.extra-key.json',
        '/errors/0',
        'additionalProperties',
    ],
    ['invalid.const.type-not-error.json', '/errors/0/type', 'const'],
    ['invalid.type.html-value.json', '/errors/0/value', 'type'],
])(
    '%s gives one error at the exact path and keyword',
    (file, errorPath, keyword) => {
        const result = createContractValidator().validate(
            'error',
            readSample(file),
        );
        expect(pathAndKeyword(result)).toEqual([{ path: errorPath, keyword }]);
    },
);

test('the required error names the missing key', () => {
    const result = createContractValidator().validate(
        'error',
        readSample('invalid.required.missing-code.json'),
    );
    expect(result).toEqual([
        {
            path: '/errors/0',
            keyword: 'required',
            message: "must have required property 'code'",
        },
    ]);
});

test('the additionalProperties message ends with the extra key', () => {
    const result = createContractValidator().validate(
        'error',
        readSample('invalid.additionalProperties.extra-key.json'),
    );
    expect(result).toEqual([
        {
            path: '/errors/0',
            keyword: 'additionalProperties',
            message: 'must NOT have additional properties: detail',
        },
    ]);
});

test('an error at the document root has the path /', () => {
    const result = createContractValidator().validate(
        'error',
        'not an envelope',
    );
    expect(result).toEqual([
        { path: '/', keyword: 'type', message: 'must be object' },
    ]);
});

test('all errors are reported, not only the first', () => {
    const result = createContractValidator().validate('error', {
        status: 'error',
        errors: [{ type: 'error', value: 'x', detail: 'y' }],
    });
    expect(result).toHaveLength(2);
    expect(pathAndKeyword(result)).toEqual(
        expect.arrayContaining([
            { path: '/errors/0', keyword: 'required' },
            { path: '/errors/0', keyword: 'additionalProperties' },
        ]),
    );
});

const baseItem = { type: 'error', code: 'not_found', value: 'Not found.' };

test.each([
    [
        'an empty code',
        [{ ...baseItem, code: '' }],
        [{ path: '/errors/0/code', keyword: 'minLength' }],
    ],
    [
        'a numeric field',
        [{ ...baseItem, field: 3 }],
        [{ path: '/errors/0/field', keyword: 'type' }],
    ],
    [
        'a fractional index',
        [{ ...baseItem, index: 1.5 }],
        [{ path: '/errors/0/index', keyword: 'type' }],
    ],
    [
        'a string id',
        [{ ...baseItem, id: '12' }],
        [{ path: '/errors/0/id', keyword: 'type' }],
    ],
    ['row 0', [{ ...baseItem, row: 0 }], []],
    [
        'a code outside the spec table',
        [{ ...baseItem, code: 'mfa_custom_code' }],
        [],
    ],
    [
        'two items',
        [
            baseItem,
            { type: 'error', code: 'forbidden', value: 'No.', field: 'Title' },
        ],
        [],
    ],
])('error item rules: %s', (_label, errors, expected) => {
    const result = createContractValidator().validate('error', {
        status: 'error',
        errors,
    });
    expect(pathAndKeyword(result)).toEqual(expected);
});

test('an unknown schema name throws an error that names it', () => {
    expect(() =>
        createContractValidator().validate('no-such-schema', {}),
    ).toThrow(/no-such-schema/);
});

test('schemaDir points the validator at another folder', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'));
    try {
        fs.writeFileSync(
            path.join(dir, 'thing.schema.json'),
            '{"$schema":"https://json-schema.org/draft/2020-12/schema","$id":"https://schemas.silverstripe.org/admin/contract/thing.schema.json","title":"Thing","type":"object","properties":{"a":{"type":"string"}},"required":["a"],"additionalProperties":false}',
        );
        const validator = createContractValidator(dir);
        expect(validator.schemaNames).toContain('thing');
        expect(validator.schemaNames).not.toContain('error');
        expect(validator.validate('thing', { a: 'x' })).toEqual([]);
        expect(validator.validate('thing', {})).toEqual([
            {
                path: '/',
                keyword: 'required',
                message: "must have required property 'a'",
            },
        ]);
        expect(() => validator.validate('error', {})).toThrow(/error/);
        expect(createContractValidator().schemaNames).toContain('error');
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
