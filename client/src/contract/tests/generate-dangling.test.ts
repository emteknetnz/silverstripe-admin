// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import { generateTypes } from '../generateTypes';

const withSchema = async <T>(
    schema: string,
    run: (dir: string) => Promise<T>,
): Promise<T> => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'));
    try {
        fs.writeFileSync(path.join(dir, 'thing.schema.json'), schema);
        return await run(dir);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
};

test('a titled inline subschema makes generateTypes(folder) throw naming the missing type', async () => {
    await withSchema(
        '{"$schema":"https://json-schema.org/draft/2020-12/schema","$id":"https://schemas.silverstripe.org/admin/contract/thing.schema.json","title":"Thing","type":"object","properties":{"inner":{"title":"Inner","type":"object","properties":{"a":{"type":"string"}},"additionalProperties":false}},"additionalProperties":false}',
        async (dir) => {
            await expect(generateTypes(dir)).rejects.toThrow(
                /^types\.ts does not typecheck: [\s\S]*\bInner\b/,
            );
        },
    );
});

test('generateTypes(folder) reads the given folder and resolves for a clean schema', async () => {
    await withSchema(
        '{"$schema":"https://json-schema.org/draft/2020-12/schema","$id":"https://schemas.silverstripe.org/admin/contract/thing.schema.json","title":"Thing","type":"object","properties":{"inner":{"$ref":"#/$defs/inner"}},"additionalProperties":false,"$defs":{"inner":{"title":"Inner","type":"object","properties":{"a":{"type":"string"}},"additionalProperties":false}}}',
        async (dir) => {
            const text = await generateTypes(dir);
            expect(text).toMatch(/^export interface Thing\b/m);
            expect(text).toMatch(/^export interface Inner\b/m);
            expect(text).not.toMatch(/^export (?:interface|type) Menu\b/m);
        },
    );
});
