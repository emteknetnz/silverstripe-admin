import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormSchemaAnswer } from '../../../contract/types';
import { flush } from '../../../esm/tests/shellHarness';
import {
  EDIT,
  RECORD,
  RECORD_URL,
  SCHEMA_URL,
  answer,
  seedFieldFiles,
  stubApi,
  withExtraField,
} from './recordHarness';
import { inTurn, renderHeld, withEtag } from './recordActionsHarness';
import {
  CONFLICT_TEXT,
  GET_RECORD,
  GET_SCHEMA,
  PATCH_RECORD,
  RefreshRunAction,
  alertWith,
  click,
  findTitleBox,
  patched,
  saveButton,
  stored,
  titleBox,
  type,
  waitNotBusy,
} from './formEditTypingHarness';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const STORED_TITLE = 'First record';
const CONTENT_TITLE = 'Page content';
const FIRST_ADDRESS = '/assets/one/a.png';
const SECOND_ADDRESS = '/assets/a.png';
const THIRD_ADDRESS = '/assets/b/a.png';
const TYPED_CONTENT = `<p>Typed [image src="${FIRST_ADDRESS}" id="5"]</p>`;

const html = (address: string) => `<p>[image src="${address}" id="5"]</p>`;

const schemaOf = (title: string, etag: string, content: string): FormSchemaAnswer =>
  withExtraField(stored(title, etag), { name: 'Content', title: CONTENT_TITLE, value: content });

const recordOf = (title: string, etag: string, content: string) => ({
  ...withEtag({ ...RECORD, Title: title }, etag),
  Content: content,
});

const savedOf = (title: string, etag: string, content: string) => ({
  ...patched(title, etag),
  Content: content,
});

const contentBox = () => screen.getByRole<HTMLInputElement>('textbox', { name: CONTENT_TITLE });

const open = async (
  schemas: FormSchemaAnswer[],
  records: ReturnType<typeof recordOf>[],
  saves: ReturnType<typeof savedOf>[] = [],
) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({
    [GET_SCHEMA]: inTurn(...schemas.map((next) => answer(next))),
    [GET_RECORD]: inTurn(...records.map((next) => answer(next))),
    ...(saves.length ? { [PATCH_RECORD]: inTurn(...saves.map((next) => answer(next))) } : {}),
  });
  renderHeld({ recordUrl: RECORD_URL, recordActions: RefreshRunAction });
  await findTitleBox();
  await screen.findByRole('textbox', { name: CONTENT_TITLE });
  return api;
};

const refreshUntil = async (content: string) => {
  click('Refresh');
  await waitFor(() => expect(contentBox().value).toBe(content));
  await flush();
  await waitNotBusy();
};

const save = async (api: ReturnType<typeof stubApi>, count: number) => {
  click('Save');
  await waitFor(() => expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(count));
  await flush();
  await waitNotBusy();
};

const firstSchema = () => schemaOf(STORED_TITLE, '"t1"', html(FIRST_ADDRESS));
const movedSchema = () => schemaOf(STORED_TITLE, '"t1"', html(SECOND_ADDRESS));
const firstRecord = () => recordOf(STORED_TITLE, '"t1"', html(FIRST_ADDRESS));
const movedRecord = () => recordOf(STORED_TITLE, '"t1"', html(SECOND_ADDRESS));

test('an edit in another field stays over a reread with a new address, and the saves pass without the content', async () => {
  const api = await open(
    [
      firstSchema(),
      movedSchema(),
      schemaOf('Typed title', '"t2"', html(SECOND_ADDRESS)),
      schemaOf('Typed title', '"t2"', html(THIRD_ADDRESS)),
      schemaOf('Typed again', '"t3"', html(THIRD_ADDRESS)),
    ],
    [firstRecord(), movedRecord(), recordOf('Typed title', '"t2"', html(THIRD_ADDRESS))],
    [
      savedOf('Typed title', '"t2"', html(SECOND_ADDRESS)),
      savedOf('Typed again', '"t3"', html(THIRD_ADDRESS)),
    ],
  );
  type(titleBox(), 'Typed title');
  await refreshUntil(html(SECOND_ADDRESS));
  expect(titleBox().value).toBe('Typed title');
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
  await save(api, 1);
  type(titleBox(), 'Typed again');
  await refreshUntil(html(THIRD_ADDRESS));
  expect(titleBox().value).toBe('Typed again');
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
  await save(api, 2);
  const patches = api.callsTo('PATCH', RECORD_URL);
  expect(patches.map((call) => call.headers.get('If-Match'))).toEqual(['"t1"', '"t2"']);
  expect(patches.map((call) => call.body)).toEqual([
    { Title: 'Typed title' },
    { Title: 'Typed again' },
  ]);
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
  expect(saveButton().getAttribute('aria-disabled')).toBe('true');
});

test('an edit in the content itself stays over a reread with a new address, and the save passes', async () => {
  const api = await open(
    [firstSchema(), movedSchema(), schemaOf(STORED_TITLE, '"t2"', TYPED_CONTENT)],
    [firstRecord(), movedRecord()],
    [savedOf(STORED_TITLE, '"t2"', TYPED_CONTENT)],
  );
  type(contentBox(), TYPED_CONTENT);
  click('Refresh');
  await waitFor(() => expect(api.callsTo('GET', SCHEMA_URL)).toHaveLength(2));
  await flush();
  await waitNotBusy();
  expect(contentBox().value).toBe(TYPED_CONTENT);
  await save(api, 1);
  const patches = api.callsTo('PATCH', RECORD_URL);
  expect(patches.map((call) => call.headers.get('If-Match'))).toEqual(['"t1"']);
  expect(patches.map((call) => call.body)).toEqual([{ Content: TYPED_CONTENT }]);
  expect(await screen.findByText('Saved')).toBeTruthy();
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
});

test('a reread with a new address leaves a clean form clean', async () => {
  const api = await open([firstSchema(), movedSchema()], [firstRecord(), movedRecord()]);
  await refreshUntil(html(SECOND_ADDRESS));
  expect(saveButton().getAttribute('aria-disabled')).toBe('true');
  expect(api.callsTo('PATCH', RECORD_URL)).toHaveLength(0);
});
