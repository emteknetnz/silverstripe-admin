import { screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import type { FormSchemaAnswer } from '../../../contract/types';
import {
  EDIT,
  RECORD,
  RECORD_URL,
  answer,
  answerKey,
  defer,
  findField,
  seedFieldFiles,
  stubApi,
  withExtraField,
  type Answers,
} from './recordHarness';
import { inTurn, renderHeld, withEtag } from './recordActionsHarness';
import {
  CONFLICT,
  CONFLICT_TEXT,
  GET_RECORD,
  GET_SCHEMA,
  PATCH_RECORD,
  RefreshRunAction,
  alertWith,
  click,
  findAlertWith,
  findDescriptionBox,
  findTitleBox,
  release,
  reply,
  titleBox,
  type,
  waitNotBusy,
} from './formEditTypingHarness';

export const MOVE_URL = `${RECORD_URL}:move`;
export const POST_MOVE = answerKey('POST', MOVE_URL);
export const OTHER_CLASS = 'App\\Other';

type Values = {
  Title: string;
  Description: string | null;
  ParentID: string;
  Name: string;
  ClassName?: string;
};

export const START: Values = {
  Title: 'First record',
  Description: 'The first record',
  ParentID: '6',
  Name: 'old.txt',
};

/** The edit schema with a location that an operation sends, and a file name */
const makeSchema = (etag: string, values: Values): FormSchemaAnswer => {
  let schema = withExtraField(EDIT, { name: 'ParentID', title: 'Location', value: '6' });
  const location = findField(schema.schema.fields, 'ParentID');
  if (!location) {
    throw new Error('The schema has no ParentID field');
  }
  // A new object, because the copy shares `data` with Title
  location.data = {
    ...location.data,
    picker: {
      kind: 'tree',
      list: RECORD_URL.slice(0, RECORD_URL.lastIndexOf('/')),
      multiple: false,
      operation: 'move',
      selected: [],
    },
  };
  schema = withExtraField(schema, { name: 'Name', title: 'File name', value: START.Name });
  if (values.ClassName !== undefined) {
    schema = withExtraField(schema, {
      name: 'ClassName',
      title: 'Class name',
      value: values.ClassName,
    });
  }
  Object.entries(values).forEach(([name, value]) => {
    const state = schema.state.fields.find((entry) => entry.name === name);
    if (!state) {
      throw new Error(`The schema has no ${name} state`);
    }
    state.value = value;
  });
  return { ...schema, etag };
};

/** What a schema read and a record read answer once the stored record holds these values */
export const version = (etag: string, changes: Partial<Values> = {}) => {
  const values = { ...START, ...changes };
  return { schema: makeSchema(etag, values), record: withEtag({ ...RECORD, ...values }, etag) };
};

export const written = (etag: string, changes: Partial<Values> = {}) =>
  answer(version(etag, changes).record);
export const refused = answer(CONFLICT, 412);
export const MOVED = version('"content"').record;

type Setup = {
  opened?: Partial<Values>;
  /** The record reads after the opening one */
  records?: ReturnType<typeof version>[];
  /** The schema reads after the opening one */
  schemas?: ReturnType<typeof version>[];
  patches?: Answers[string][];
  overrides?: Answers;
  isRefreshable?: boolean;
};

export const open = async ({
  opened = {},
  records = [],
  schemas = [],
  patches = [refused],
  overrides = {},
  isRefreshable = false,
}: Setup) => {
  await seedFieldFiles(EDIT);
  const move = defer();
  const first = version('"t1"', opened);
  const api = stubApi({
    [GET_SCHEMA]: inTurn(answer(first.schema), ...schemas.map((next) => answer(next.schema))),
    [GET_RECORD]: inTurn(answer(first.record), ...records.map((next) => answer(next.record))),
    [PATCH_RECORD]: inTurn(...patches),
    [POST_MOVE]: () => move.pending,
    ...overrides,
  });
  const { client } = renderHeld({
    recordUrl: RECORD_URL,
    recordActions: isRefreshable ? RefreshRunAction : undefined,
  });
  await findTitleBox();
  await findDescriptionBox();
  await screen.findByRole('textbox', { name: 'Location' });
  await screen.findByRole('textbox', { name: 'File name' });
  if (first.schema.state.fields.some((entry) => entry.name === 'ClassName')) {
    await screen.findByRole('textbox', { name: 'Class name' });
  }
  return { api, move, client };
};

/** The reads after a move: the record with `"t3"`, then the schema with `"t4"` */
export const after = (changes: Partial<Values>) => ({
  records: [version('"t3"', changes)],
  schemas: [version('"t4"', changes)],
});

type Api = ReturnType<typeof stubApi>;

export const box = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
export const patchesOf = (api: Api) => api.callsTo('PATCH', RECORD_URL);
export const tokens = (api: Api) => patchesOf(api).map((call) => call.headers.get('If-Match'));
export const lastBody = (api: Api) => patchesOf(api).at(-1)?.body;
export const writes = (api: Api) =>
  api.calls.filter((call) => call.method !== 'GET').map((call) => [call.method, call.body]);
export const waitPatches = (api: Api, count: number) =>
  waitFor(() => expect(patchesOf(api)).toHaveLength(count));
export const waitMoves = (api: Api, count: number) =>
  waitFor(() => expect(api.callsTo('POST', MOVE_URL)).toHaveLength(count));

const releaseMove = async (move: ReturnType<typeof defer>) => {
  await release(move, reply(MOVED));
};

/** Saves, types in the fields while the move runs, then lets the save end */
export const saveAndType = async (
  api: Api,
  move: ReturnType<typeof defer>,
  typed: Record<string, string>,
) => {
  click('Save');
  await waitMoves(api, 1);
  Object.entries(typed).forEach(([name, value]) => type(box(name), value));
  await releaseMove(move);
  await waitNotBusy();
};

export const saveNext = async (api: Api, count: number) => {
  click('Save');
  await waitPatches(api, count);
  await waitNotBusy();
};

export const saveIntoConflict = async (api: Api, count: number) => {
  click('Save');
  await waitPatches(api, count);
  await findAlertWith(CONFLICT_TEXT);
  await waitNotBusy();
};

export const STORED_AFTER_MOVE = { Title: 'One', ParentID: '7', Description: 'Elsewhere' };

/** A save of a title and a location that ends in a conflict on the next save */
export const conflictAfterMove = async (
  extra: Pick<Setup, 'records' | 'schemas' | 'patches'> = {},
) => {
  const read = after(STORED_AFTER_MOVE);
  const view = await open({
    records: [...read.records, ...(extra.records ?? [])],
    schemas: [...read.schemas, ...(extra.schemas ?? [])],
    patches: [written('"t2"', { Title: 'One' }), refused, ...(extra.patches ?? [])],
  });
  type(titleBox(), 'One');
  type(box('Location'), '7');
  await saveAndType(view.api, view.move, { Description: 'Typed text' });
  expect(alertWith(CONFLICT_TEXT)).toBeNull();
  await saveIntoConflict(view.api, 2);
  return view;
};
