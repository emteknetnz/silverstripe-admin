import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

export type ContractError = {
    path: string;
    keyword: string;
    message: string;
};

type ContractValidator = {
    schemaNames: string[];
    validate: (name: string, data: unknown) => ContractError[];
};

const SUFFIX = '.schema.json';

const defaultSchemaDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../../contract',
);

export const createContractValidator = (
    schemaDir: string = defaultSchemaDir,
): ContractValidator => {
    const ajv = new Ajv2020({
        allErrors: true,
        strict: true,
        allowUnionTypes: true,
        strictRequired: false,
    });
    ajv.addVocabulary(['tsType']);
    const schemaNames: string[] = [];
    for (const file of fs.readdirSync(schemaDir).sort()) {
        if (!file.endsWith(SUFFIX)) {
            continue;
        }
        const schema = JSON.parse(
            fs.readFileSync(path.join(schemaDir, file), 'utf8'),
        ) as unknown;
        if (typeof schema !== 'object' || schema === null) {
            throw new Error(
                `The contract schema file ${file} is not an object`,
            );
        }
        ajv.addSchema(schema);
        schemaNames.push(file.slice(0, -SUFFIX.length));
    }
    const validate = (name: string, data: unknown): ContractError[] => {
        if (!schemaNames.includes(name)) {
            throw new Error(
                `Unknown contract schema "${name}". Known schemas: ${schemaNames.join(', ')}`,
            );
        }
        const check = ajv.getSchema(
            `https://schemas.silverstripe.org/admin/contract/${name}${SUFFIX}`,
        );
        if (!check) {
            throw new Error(`The contract schema "${name}" has no $id`);
        }
        if (check(data)) {
            return [];
        }
        return (check.errors ?? []).map((error) => {
            const params = error.params as { additionalProperty?: string };
            const extra =
                error.keyword === 'additionalProperties'
                    ? `: ${params.additionalProperty ?? ''}`
                    : '';
            return {
                path: error.instancePath || '/',
                keyword: error.keyword,
                message: `${error.message ?? ''}${extra}`,
            };
        });
    };
    return { schemaNames, validate };
};
