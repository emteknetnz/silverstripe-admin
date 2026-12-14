import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createContractValidator } from './validate.ts';

type ProbeResult = { code: 0 | 1 | 2; lines: string[] };

export const probeDocument = (
    schema: string,
    filePath: string,
    schemaDir?: string,
): ProbeResult => {
    const fail = (message: string): ProbeResult => ({
        code: 2,
        lines: [message.replace(/\s*\n\s*/g, ' ')],
    });
    const validator = createContractValidator(schemaDir);
    if (!validator.schemaNames.includes(schema)) {
        return fail(
            `Unknown contract schema "${schema}". Known schemas: ${validator.schemaNames.join(', ')}`,
        );
    }
    let data: unknown;
    try {
        data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (error) {
        return fail(
            `Cannot read ${filePath} as JSON: ${error instanceof Error ? error.message : String(error)}`,
        );
    }
    const errors = validator.validate(schema, data);
    if (errors.length === 0) {
        return { code: 0, lines: ['valid'] };
    }
    return {
        code: 1,
        lines: errors.map(
            (error) => `${error.path} [${error.keyword}] ${error.message}`,
        ),
    };
};

if (
    process.argv[1] &&
    import.meta.url === pathToFileURL(process.argv[1]).href
) {
    const [schema, filePath] = process.argv.slice(2);
    if (!schema || !filePath) {
        process.stderr.write(
            'Usage: yarn contract:probe <schema> <file.json>\n',
        );
        process.exit(2);
    }
    const result = probeDocument(schema, filePath);
    process.stdout.write(`${result.lines.join('\n')}\n`);
    process.exit(result.code);
}
