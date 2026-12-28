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
    (codes) => Array.isArray(codes) && codes.every((code) => typeof code === 'string'),
  );

interface Library {
  program: ts.Program;
  checker: ts.TypeChecker;
  exportSymbols: { name: string; symbol: ts.Symbol; target: ts.Symbol }[];
}

const openLibrary = (libraryPath: string): Library => {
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
  const exportSymbols = checker.getExportsOfModule(moduleSymbol).map((symbol) => ({
    name: symbol.getName(),
    symbol,
    target: symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol,
  }));
  return { program, checker, exportSymbols };
};

const compareNames = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const isTypeReference = (type: ts.Type): type is ts.TypeReference => 'target' in type;

const isTypeOnly = (target: ts.Symbol): boolean => !(target.flags & ts.SymbolFlags.Value);

// An interface prints as its own name, so its own members are written out by hand.
const createDescriber = (program: ts.Program, checker: ts.TypeChecker) => {
  const isExternal = (symbol: ts.Symbol): boolean =>
    (symbol.declarations ?? []).every((declaration) => {
      const file = declaration.getSourceFile();
      return (
        program.isSourceFileFromExternalLibrary(file) ||
        program.isSourceFileDefaultLibrary(file) ||
        file.fileName.includes('/node_modules/')
      );
    });

  const ownProperties = (type: ts.Type): ts.Symbol[] =>
    checker.getPropertiesOfType(type).filter((property) => !isExternal(property));

  const describe = (symbol: ts.Symbol): string => {
    const declared = checker.getDeclaredTypeOfSymbol(symbol);
    if (!(symbol.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.Class))) {
      return checker.typeToString(
        declared,
        undefined,
        ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.InTypeAlias,
      );
    }
    const members = [
      ...ownProperties(declared).map(
        (property) =>
          `${property.getName()}${property.flags & ts.SymbolFlags.Optional ? '?' : ''}: ${checker.typeToString(checker.getTypeOfSymbol(property), undefined, ts.TypeFormatFlags.NoTruncation)}`,
      ),
      ...checker
        .getIndexInfosOfType(declared)
        .map(
          (info) =>
            `[key: ${checker.typeToString(info.keyType)}]: ${checker.typeToString(info.type, undefined, ts.TypeFormatFlags.NoTruncation)}`,
        ),
    ];
    return `{ ${members.map((member) => `${member}; `).join('')}}`;
  };

  return { isExternal, ownProperties, describe };
};

const formatExports = ({ program, checker, exportSymbols }: Library): string[] => {
  const { describe } = createDescriber(program, checker);
  return exportSymbols
    .map(({ name, target }) => {
      // A type-only export is written out one level: its plain declared type prints as its own name.
      const isType = isTypeOnly(target);
      const type = isType
        ? checker.getDeclaredTypeOfSymbol(target)
        : checker.getTypeOfSymbol(target);
      const flags = isType
        ? ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.InTypeAlias
        : ts.TypeFormatFlags.NoTruncation;
      const text =
        isType && target.flags & ts.SymbolFlags.Interface
          ? describe(target)
          : checker.typeToString(type, undefined, flags);
      return { name, line: `${isType ? 'type ' : ''}${name}: ${text}` };
    })
    .sort((a, b) => compareNames(a.name, b.name))
    .map(({ line }) => line);
};

// Writes out the named types that the export lines use, so a change inside one changes the snapshot.
// Types from node_modules (and the TypeScript lib) print by name and are not walked into.
const formatReferencedTypes = ({ program, checker, exportSymbols }: Library): string[] => {
  const exported = new Set(exportSymbols.map(({ target }) => target));
  const seenTypes = new Set<ts.Type>();
  const written = new Map<ts.Symbol, string>();

  const { isExternal, ownProperties, describe } = createDescriber(program, checker);

  const namedSymbolOf = (type: ts.Type): ts.Symbol | undefined => {
    if (type.aliasSymbol) {
      return type.aliasSymbol;
    }
    const symbol = type.getSymbol();
    return symbol && symbol.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.Class)
      ? symbol
      : undefined;
  };

  const typeArgumentsOf = (type: ts.Type): readonly ts.Type[] =>
    type.aliasTypeArguments ?? (isTypeReference(type) ? checker.getTypeArguments(type) : []);

  const walkStructure = (type: ts.Type): void => {
    if (type.isUnionOrIntersection()) {
      type.types.forEach(visit);
    }
    if (!(type.flags & ts.TypeFlags.Object)) {
      return;
    }
    ownProperties(type).forEach((property) => visit(checker.getTypeOfSymbol(property)));
    [ts.SignatureKind.Call, ts.SignatureKind.Construct].forEach((kind) =>
      checker.getSignaturesOfType(type, kind).forEach((signature) => {
        signature.getParameters().forEach((parameter) => visit(checker.getTypeOfSymbol(parameter)));
        visit(checker.getReturnTypeOfSignature(signature));
      }),
    );
    checker.getIndexInfosOfType(type).forEach((info) => {
      visit(info.keyType);
      visit(info.type);
    });
  };

  const visit = (type: ts.Type): void => {
    if (seenTypes.has(type)) {
      return;
    }
    seenTypes.add(type);
    typeArgumentsOf(type).forEach(visit);
    const named = namedSymbolOf(type);
    if (!named) {
      walkStructure(type);
      return;
    }
    if (isExternal(named) || exported.has(named) || written.has(named)) {
      return;
    }
    written.set(named, `type ${named.getName()}: ${describe(named)}`);
    walkStructure(checker.getDeclaredTypeOfSymbol(named));
  };

  exportSymbols.forEach(({ target }) => {
    const type = isTypeOnly(target)
      ? checker.getDeclaredTypeOfSymbol(target)
      : checker.getTypeOfSymbol(target);
    seenTypes.add(type);
    walkStructure(type);
  });

  return [...written.entries()]
    .map(([symbol, line]) => ({ name: symbol.getName(), line }))
    .sort((a, b) => compareNames(a.name, b.name))
    .map(({ line }) => line);
};

export const readExports = (libraryPath: string): string[] =>
  formatExports(openLibrary(libraryPath));

export const readReferencedTypes = (libraryPath: string): string[] =>
  formatReferencedTypes(openLibrary(libraryPath));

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
// The generator copies the section as it is and says so when it writes; RouteSourcesTest checks it.
const readRoutes = (): string[] => {
  const lines = fs.readFileSync(snapshotPath, 'utf8').split('\n');
  const start = lines.indexOf('# routes');
  return start === -1 ? [''] : lines.slice(start + 1);
};

export const buildSnapshot = (): string => {
  const library = openLibrary(libraryPath);
  return [
    '# exports',
    ...formatExports(library),
    '',
    '# referenced types',
    ...formatReferencedTypes(library),
    '',
    '# error codes',
    ...readErrorCodes(),
    '',
    '# routes',
    ...readRoutes(),
  ].join('\n');
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(snapshotPath, buildSnapshot());
  process.stdout.write(
    'snapshot: the # routes section is copied as it is; RouteSourcesTest checks it\n',
  );
}
