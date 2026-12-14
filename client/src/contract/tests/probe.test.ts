// @vitest-environment node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, vi } from 'vitest';
import { probeDocument } from '../probe';

const here = path.dirname(fileURLToPath(import.meta.url));
const samplesDir = path.resolve(
    here,
    '../../../../tests/contract/samples/error',
);
const probePath = path.resolve(here, '../probe.ts');
const requiredLine = "/errors/0 [required] must have required property 'code'";

const withTempDir = <T>(run: (dir: string) => T): T => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'));
    try {
        return run(dir);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
};

const runCli = (...args: string[]) =>
    spawnSync(
        process.execPath,
        ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', probePath, ...args],
        { encoding: 'utf8' },
    );

test('a valid document gives code 0 and the single line "valid"', () => {
    expect(
        probeDocument(
            'error',
            path.join(samplesDir, 'valid.spec-example.json'),
        ),
    ).toEqual({ code: 0, lines: ['valid'] });
});

test('a document missing a required key gives code 1 and one [required] line', () => {
    expect(
        probeDocument(
            'error',
            path.join(samplesDir, 'invalid.required.missing-code.json'),
        ),
    ).toEqual({ code: 1, lines: [requiredLine] });
});

test('every error of an invalid document gets its own line', () => {
    withTempDir((dir) => {
        const file = path.join(dir, 'two-errors.json');
        fs.writeFileSync(
            file,
            '{"status":"error","errors":[{"type":"error","value":"x","detail":"y"}]}',
        );
        const result = probeDocument('error', file);
        expect(result.code).toBe(1);
        expect(result.lines).toHaveLength(2);
        expect(result.lines).toEqual(
            expect.arrayContaining([
                requiredLine,
                '/errors/0 [additionalProperties] must NOT have additional properties: detail',
            ]),
        );
    });
});

test('an unknown schema name gives code 2 and a one-line message naming it', () => {
    const result = probeDocument(
        'no-such-schema',
        path.join(samplesDir, 'valid.spec-example.json'),
    );
    expect(result.code).toBe(2);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toContain('no-such-schema');
    expect(result.lines[0]).not.toContain('\n');
});

test('a file that is not valid JSON gives code 2 and a one-line message naming the file', () => {
    withTempDir((dir) => {
        const file = path.join(dir, 'bad.json');
        fs.writeFileSync(file, '{"status": "error",');
        const result = probeDocument('error', file);
        expect(result.code).toBe(2);
        expect(result.lines).toHaveLength(1);
        expect(result.lines[0]).toContain(file);
        expect(result.lines[0]).not.toContain('\n');
    });
});

test('a missing file gives code 2 and a one-line message naming the file', () => {
    const file = path.join(samplesDir, 'no-such-file.json');
    const result = probeDocument('error', file);
    expect(result.code).toBe(2);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toContain(file);
    expect(result.lines[0]).not.toContain('\n');
});

test('the schemaDir argument points the probe at another schema folder', () => {
    withTempDir((dir) => {
        fs.writeFileSync(
            path.join(dir, 'thing.schema.json'),
            '{"$schema":"https://json-schema.org/draft/2020-12/schema","$id":"https://schemas.silverstripe.org/admin/contract/thing.schema.json","title":"Thing","type":"object","properties":{"a":{"type":"string"}},"required":["a"],"additionalProperties":false}',
        );
        fs.writeFileSync(path.join(dir, 'doc.json'), '{"a":"x"}');
        fs.writeFileSync(path.join(dir, 'empty.json'), '{}');
        expect(probeDocument('thing', path.join(dir, 'doc.json'), dir)).toEqual(
            { code: 0, lines: ['valid'] },
        );
        expect(
            probeDocument('thing', path.join(dir, 'empty.json'), dir),
        ).toEqual({
            code: 1,
            lines: ["/ [required] must have required property 'a'"],
        });
        expect(
            probeDocument('error', path.join(dir, 'doc.json'), dir).code,
        ).toBe(2);
    });
});

test('the CLI runs under plain Node and exits 1 with one [required] line', () => {
    const result = runCli(
        'error',
        path.join(samplesDir, 'invalid.required.missing-code.json'),
    );
    expect(result.status).toBe(1);
    expect(result.stdout.trim().split('\n')).toEqual([requiredLine]);
    expect(result.stderr).toBe('');
});

test('the CLI prints "valid" and exits 0 for a valid document', () => {
    const result = runCli(
        'error',
        path.join(samplesDir, 'valid.spec-example.json'),
    );
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('valid');
    expect(result.stderr).toBe('');
});

test('importing probe.ts does not run the CLI', async () => {
    const exit = vi.spyOn(process, 'exit');
    try {
        const probe = await import('../probe');
        expect(exit).not.toHaveBeenCalled();
        expect(probe.probeDocument).toBeTypeOf('function');
    } finally {
        exit.mockRestore();
    }
});
