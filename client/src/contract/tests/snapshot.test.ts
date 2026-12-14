// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, vi } from 'vitest';
import { buildSnapshot } from '../snapshot';

vi.setConfig({ testTimeout: 60_000 });

const errorCodesPath = path.resolve(
    import.meta.dirname,
    '../../../../contract/error-codes.json',
);
const snapshotPath = path.resolve(
    import.meta.dirname,
    '../../../../tests/contract/snapshot.txt',
);

const sectionLines = (text: string, heading: string): string[] => {
    const lines = text.split('\n');
    const start = lines.indexOf(heading);
    const rest = lines.slice(start + 1);
    const end = rest.indexOf('');
    return end === -1 ? rest : rest.slice(0, end);
};

const isErrorCodes = (value: unknown): value is Record<string, string[]> =>
    typeof value === 'object' && value !== null;

const readErrorCodes = (): Record<string, string[]> => {
    const parsed: unknown = JSON.parse(fs.readFileSync(errorCodesPath, 'utf8'));
    if (!isErrorCodes(parsed)) {
        throw new Error('error-codes.json is not an object');
    }
    return parsed;
};

test('buildSnapshot() equals the committed snapshot file', () => {
    expect(buildSnapshot()).toBe(fs.readFileSync(snapshotPath, 'utf8'));
});

test('the snapshot has the exact section layout with an empty routes section', () => {
    const text = buildSnapshot();
    expect(
        text.startsWith(
            '# exports\nBackButton\nButton\nModalCloseButton\n_t\nbootShell\ninject\nsprintf\n\n# error codes\n400 invalid_json\n400 invalid_stage\n',
        ),
    ).toBe(true);
    expect(text.endsWith('\n500 server_error\n\n# routes\n')).toBe(true);
    expect(text.split('\n').filter((line) => line.startsWith('# '))).toEqual([
        '# exports',
        '# error codes',
        '# routes',
    ]);
});

test('the exports section is exactly the seven library names', () => {
    expect(sectionLines(buildSnapshot(), '# exports')).toEqual([
        'BackButton',
        'Button',
        'ModalCloseButton',
        '_t',
        'bootShell',
        'inject',
        'sprintf',
    ]);
});

test('every code in error-codes.json appears once, in file order', () => {
    const json = readErrorCodes();
    const expected = Object.entries(json).flatMap(([status, codes]) =>
        codes.map((code) => `${status} ${code}`),
    );
    const text = buildSnapshot();
    const lines = text.split('\n');
    expect(expected).toHaveLength(35);
    expect(sectionLines(text, '# error codes')).toEqual(expected);
    for (const entry of expected) {
        expect(lines.filter((line) => line === entry)).toHaveLength(1);
    }
});

test('buildSnapshot() is deterministic and does not write the file', () => {
    const before = fs.readFileSync(snapshotPath, 'utf8');
    const first = buildSnapshot();
    const second = buildSnapshot();
    expect(second).toBe(first);
    expect(fs.readFileSync(snapshotPath, 'utf8')).toBe(before);
});
