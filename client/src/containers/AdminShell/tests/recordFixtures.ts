import type {
  ApiRecord,
  ErrorEnvelope,
  ErrorItem,
  FormField,
  FormSchemaAnswer,
} from '../../../contract/types';
import { readFixture } from '../../../contract/tests/readFixture';
import { FIELDS, RECORDS, addressOf, json } from '../../../esm/tests/shellHarness';

export const RECORD = readFixture<ApiRecord>('record.fields-record');
export const PATCHED = readFixture<ApiRecord>('record.fields-record-patched');
export const CREATED = readFixture<ApiRecord>('record.fields-record-created');
export const EDIT = readFixture<FormSchemaAnswer>('form-schema.fields-record-edit');
export const NEW = readFixture<FormSchemaAnswer>('form-schema.fields-record-new');
export const VALIDATION = readFixture<ErrorEnvelope>('error.validation');
export const RECORD_URL = `${addressOf(RECORDS)}/${RECORD.ID}`;
export const SCHEMA_URL = `${RECORD_URL}/schema`;
export const NEW_SCHEMA_URL = `${addressOf(RECORDS)}/new/schema`;
export const CREATE_URL = addressOf(RECORDS);
export const CLASS_NAME = RECORD.meta.className;
export const RESOURCE_TITLE = FIELDS.resources?.[0].title ?? '';

type Answer = () => Response | Promise<Response>;
export type Answers = Record<string, Answer>;

export const pathOf = (url: string): string => new URL(url, 'http://x').pathname;

export const answerKey = (method: string, url: string): string => `${method} ${pathOf(url)}`;

export const answer =
  (body: unknown, status = 200): Answer =>
  () =>
    json(status, body);

/** The answers of an edit screen: the record and its schema */
export const editAnswers = (): Answers => ({
  [answerKey('GET', RECORD_URL)]: answer(RECORD),
  [answerKey('GET', SCHEMA_URL)]: answer(EDIT),
});

/** The one answer of a create screen: the new-record schema */
export const createAnswers = (): Answers => ({
  [answerKey('GET', NEW_SCHEMA_URL)]: answer(NEW),
});

export const withIds = (errors: ErrorItem[]): ErrorItem[] =>
  errors.map((item, index) => ({ ...item, id: index + 1 }));

export const collectFiles = (fields: FormField[]): string[] =>
  fields.flatMap((field) => [
    ...(field.componentFile ? [field.componentFile] : []),
    ...collectFiles(field.children ?? []),
  ]);

const emptyImporter = () => Promise.resolve({ default: () => null });

/** Puts the field files of the schemas in the cache of the module copies loaded after a module reset */
export const seedFreshFieldFiles = async (...schemas: FormSchemaAnswer[]) => {
  const { loadModule } = await import('../../../lib/modules/moduleLoader');
  const { fieldImporter } = await import('../form/tests/formHarness');
  await Promise.all(
    schemas
      .flatMap((schema) => collectFiles(schema.schema.fields))
      // A layout entry file is no field file, so it gets an empty component
      .map((url) =>
        loadModule(url, /\/fields\/[A-Za-z]+\.js/.test(url) ? fieldImporter : emptyImporter),
      ),
  );
  await Promise.all(
    (RECORD.meta.slots?.['form-top'] ?? []).map((url) =>
      loadModule(url, () => Promise.resolve({ default: () => null })),
    ),
  );
};
