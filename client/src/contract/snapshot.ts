import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const here = path.dirname(fileURLToPath(import.meta.url));
const libraryPath = path.resolve(here, '../esm/library.ts');
const errorCodesPath = path.resolve(here, '../../../contract/error-codes.json');
const snapshotPath = path.resolve(here, '../../../tests/contract/snapshot.txt');

const isErrorCodes = (value: unknown): value is Record<string, string[]> =>
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every(
        (codes) =>
            Array.isArray(codes) &&
            codes.every((code) => typeof code === 'string'),
    );

const readExports = (): string[] => {
    const program = ts.createProgram([libraryPath], {
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        skipLibCheck: true,
        noEmit: true,
        types: [],
    });
    const checker = program.getTypeChecker();
    const source = program.getSourceFile(libraryPath);
    const moduleSymbol = source && checker.getSymbolAtLocation(source);
    if (!moduleSymbol) {
        throw new Error(`Cannot read the exports of ${libraryPath}`);
    }
    return checker
        .getExportsOfModule(moduleSymbol)
        .map((symbol) => symbol.getName())
        .sort();
};

const readErrorCodes = (): string[] => {
    const parsed: unknown = JSON.parse(fs.readFileSync(errorCodesPath, 'utf8'));
    if (!isErrorCodes(parsed)) {
        throw new Error('error-codes.json is not a map of status to codes');
    }
    return Object.entries(parsed).flatMap(([status, codes]) =>
        codes.map((code) => `${status} ${code}`),
    );
};

// The routes come from the real route list, which the PHP checks own and RouteSourcesTest keeps sorted.
const readRoutes = (): string[] => {
    const lines = fs.readFileSync(snapshotPath, 'utf8').split('\n');
    const start = lines.indexOf('# routes');
    return start === -1 ? [''] : lines.slice(start + 1);
};

export const buildSnapshot = (): string =>
    [
        '# exports',
        ...readExports(),
        '',
        '# error codes',
        ...readErrorCodes(),
        '',
        '# routes',
        ...readRoutes(),
    ].join('\n');

if (
    process.argv[1] &&
    import.meta.url === pathToFileURL(process.argv[1]).href
) {
    fs.writeFileSync(snapshotPath, buildSnapshot());
}
