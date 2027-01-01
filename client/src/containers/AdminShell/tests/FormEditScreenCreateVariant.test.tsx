import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import { click, saveButton, type, waitNotBusy } from './formEditTypingHarness';
import { inTurn, renderHeld } from './recordActionsHarness';
import {
  CLASS_NAME,
  CREATED,
  CREATE_URL,
  NEW,
  NEW_SCHEMA_URL,
  VALIDATION,
  answer,
  answerKey,
  createAnswers,
  makeListProbe,
  pathOf,
  seedFieldFiles,
  stubApi,
  type Answers,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TITLE = getFixtureField('Title', 'form-schema.fields-record-new');
const POST_CREATE = answerKey('POST', CREATE_URL);
const PROPS = {
  recordUrl: null,
  createUrl: CREATE_URL,
  className: CLASS_NAME,
  variant: 'file-editor',
};

const findTitle = () => screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });

const open = async (
  props: Parameters<typeof renderHeld>[0] = PROPS,
  overrides: Answers = {},
  options: Parameters<typeof renderHeld>[1] = {},
) => {
  await seedFieldFiles(NEW);
  const api = stubApi({
    ...createAnswers(),
    [POST_CREATE]: answer(CREATED, 201),
    ...overrides,
  });
  const view = renderHeld(props, options);
  const titleBox = await findTitle();
  return { api, titleBox, ...view };
};

type Api = ReturnType<typeof stubApi>;

const posts = (api: Api) => api.callsTo('POST', CREATE_URL);
const reads = (api: Api) => api.calls.filter((call) => call.method === 'GET');

test('create mode reads the schema of the variant, beside the class and the parent', async () => {
  const schemaUrl = `${NEW_SCHEMA_URL}?${new URLSearchParams({ 'context[parent]': '2' })}`;
  const { api } = await open({ ...PROPS, schemaUrl });
  expect(api.calls).toHaveLength(1);
  expect(api.calls[0].method).toBe('GET');
  expect(api.calls[0].path).toBe(pathOf(NEW_SCHEMA_URL));
  expect(api.calls[0].url.split('?')).toHaveLength(2);
  const query = [...new URL(api.calls[0].url, 'http://x').searchParams];
  expect(query.sort(([a], [b]) => a.localeCompare(b))).toEqual([
    ['context[class]', CLASS_NAME],
    ['context[parent]', '2'],
    ['variant', 'file-editor'],
  ]);
});

test('create mode without schemaUrl and className has the variant as the only query', async () => {
  const { api } = await open({ recordUrl: null, createUrl: CREATE_URL, variant: 'file-editor' });
  expect(api.calls.map((call) => [call.method, call.url])).toEqual([
    ['GET', `${NEW_SCHEMA_URL}?variant=file-editor`],
  ]);
});

test('a create posts to the address of the variant, also after a refusal', async () => {
  const onSaved = vi.fn();
  const { api, titleBox } = await open(
    { ...PROPS, onSaved },
    { [POST_CREATE]: inTurn(answer(VALIDATION, 422), answer(CREATED, 201)) },
  );
  type(titleBox, 'New title');
  click('Save');
  await screen.findByText(VALIDATION.errors[0].value ?? '');
  await waitNotBusy();
  click('Save');
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(onSaved).toHaveBeenCalledWith(CREATED, {});
  const sent = posts(api);
  expect(sent).toHaveLength(2);
  sent.forEach((post) => {
    expect(post.url).toBe(`${CREATE_URL}?variant=file-editor`);
    expect(post.body).toEqual({ ClassName: CLASS_NAME, Title: 'New title' });
    expect(post.headers.has('If-Match')).toBe(false);
  });
});

test('a create with a variant reads the list of createUrl again', async () => {
  const ListProbe = makeListProbe(['list', CREATE_URL, 0]);
  await open(PROPS, {}, { extra: <ListProbe /> });
  await screen.findByText('list reads 1');
  click('Save');
  expect(await screen.findByText('list reads 2')).toBeTruthy();
});

test('the create form rendered again with another variant is another form', async () => {
  const { api, titleBox, rerender } = await open();
  type(titleBox, 'Typed title');
  rerender({ ...PROPS, variant: 'other' });
  await waitFor(() => expect(reads(api)).toHaveLength(2));
  await waitFor(() =>
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: TITLE.title }).value).toBe(''),
  );
  expect(new URL(reads(api)[1].url, 'http://x').searchParams.get('variant')).toBe('other');
  expect(saveButton().getAttribute('aria-busy')).toBeNull();
  click('Save');
  await waitFor(() => expect(posts(api)).toHaveLength(1));
  expect(posts(api)[0].url).toBe(`${CREATE_URL}?variant=other`);
  expect(posts(api)[0].body).toEqual({ ClassName: CLASS_NAME });
});
