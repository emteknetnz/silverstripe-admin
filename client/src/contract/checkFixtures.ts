import fs from 'node:fs';
import path from 'node:path';
import { createContractValidator } from './validate';

export type FixtureFailure = {
    file: string;
    path: string;
    keyword: string;
    message: string;
};

export const checkFixtures = (
    fixtureDir: string,
    schemaDir?: string,
): FixtureFailure[] => {
    const contract = createContractValidator(schemaDir);
    const failures: FixtureFailure[] = [];
    for (const file of fs.readdirSync(fixtureDir).sort()) {
        if (!file.endsWith('.json')) {
            continue;
        }
        const schema = file.slice(0, file.indexOf('.'));
        if (!contract.schemaNames.includes(schema)) {
            failures.push({
                file,
                path: '/',
                keyword: 'fixture-name',
                message: `No contract schema "${schema}" for this file name`,
            });
            continue;
        }
        let data: unknown;
        try {
            data = JSON.parse(
                fs.readFileSync(path.join(fixtureDir, file), 'utf8'),
            );
        } catch (error) {
            failures.push({
                file,
                path: '/',
                keyword: 'json',
                message: error instanceof Error ? error.message : String(error),
            });
            continue;
        }
        for (const error of contract.validate(schema, data)) {
            failures.push({ file, ...error });
        }
    }
    return failures;
};
