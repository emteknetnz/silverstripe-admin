import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ApiRecord } from '../../../../contract/types';
import type { RecordActionsProps } from '../../../../esm/library';
import { flush, json } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { ModalHost } from '../../ModalHost';
import { inTurn, renderHeld } from '../../tests/recordActionsHarness';
import {
  CREATE_URL,
  EDIT,
  RECORD,
  RECORD_URL,
  answer,
  answerKey,
  defer,
  editAnswers,
  makeListProbe,
  renderEdit,
  seedFieldFiles,
  stubApi,
  type Answers,
} from '../../tests/recordHarness';
import { useRecordOperations } from '../useRecordOperations';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TITLE = getFixtureField('Title');
const REFUSAL = 'The operation was refused.';
const RUN = 'Run operation';
const ASK = 'Ask';
const NOTIFY = 'Notify';
const OPERATION_URL = `${CREATE_URL}/${RECORD.ID}`;
const PUBLISH_URL = `${OPERATION_URL}:publish`;
const ROLLBACK_URL = `${OPERATION_URL}:rollback`;

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const open = async (
  recordActions: ComponentType<RecordActionsProps>,
  overrides: Answers = {},
  extra?: ReactNode,
) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({ ...editAnswers(), ...overrides });
  renderEdit({ recordUrl: RECORD_URL, recordActions }, extra);
  await screen.findByRole('textbox', { name: TITLE.title });
  await screen.findByRole('button', { name: /^(Run operation|Ask|Notify)$/ });
  return api;
};

type OperationHostOptions = {
  name: string;
  body?: Record<string, unknown>;
  onChanged: (name: string) => void;
  report?: (answer: unknown) => void;
};

const makeOperationHost = ({ name, body, onChanged, report }: OperationHostOptions) => {
  const Host = ({ record, tools }: RecordActionsProps) => {
    const { runOperation } = useRecordOperations({ record, listUrl: CREATE_URL, onChanged });
    return (
      <button
        type="button"
        onClick={() =>
          void tools.run(name, async () => {
            const answered = await runOperation(name, body);
            report?.(answered);
          })
        }
      >
        {RUN}
      </button>
    );
  };
  return Host;
};

const REFUSED = {
  status: 'error',
  errors: [{ type: 'error', code: 'forbidden', value: REFUSAL }],
};

test('an operation clears the errors before it is sent, and tells the host and the list only after a success', async () => {
  const onChanged = vi.fn();
  const report = vi.fn();
  const held = defer();
  const ListProbe = makeListProbe(['list', CREATE_URL]);
  const api = await open(
    makeOperationHost({ name: 'publish', onChanged, report }),
    {
      [answerKey('POST', PUBLISH_URL)]: inTurn(answer(REFUSED, 403), () => held.pending),
    },
    <ListProbe />,
  );
  expect(await screen.findByText('list reads 1')).toBeTruthy();
  click(RUN);
  expect(await screen.findByText(REFUSAL)).toBeTruthy();
  await flush();
  expect(onChanged).not.toHaveBeenCalled();
  expect(report).not.toHaveBeenCalled();
  expect(screen.getByText('list reads 1')).toBeTruthy();
  click(RUN);
  await waitFor(() => expect(api.callsTo('POST', PUBLISH_URL)).toHaveLength(2));
  expect(screen.queryByText(REFUSAL)).toBeNull();
  expect(onChanged).not.toHaveBeenCalled();
  held.release(json(200, { ...RECORD, Title: 'From the operation' }));
  await waitFor(() => expect(report).toHaveBeenCalledTimes(1));
  expect(onChanged.mock.calls).toEqual([['publish']]);
  expect(report).toHaveBeenCalledWith(expect.objectContaining({ Title: 'From the operation' }));
  expect(await screen.findByText('list reads 2')).toBeTruthy();
  expect(api.callsTo('POST', PUBLISH_URL).map((call) => call.body)).toEqual([{}, {}]);
});

test('an operation sends the body it is given', async () => {
  const onChanged = vi.fn();
  const api = await open(makeOperationHost({ name: 'rollback', body: { version: 3 }, onChanged }), {
    [answerKey('POST', ROLLBACK_URL)]: answer(RECORD),
  });
  click(RUN);
  await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
  await flush();
  const posts = api.calls.filter((call) => call.method === 'POST');
  expect(posts.map((call) => [call.path, call.body])).toEqual([
    [new URL(ROLLBACK_URL, 'http://x').pathname, { version: 3 }],
  ]);
  expect(onChanged.mock.calls).toEqual([['rollback']]);
});

test("an answer that comes after the form's actions unmounted still tells the host and the list", async () => {
  const onChanged = vi.fn();
  const held = defer();
  const ListProbe = makeListProbe(['list', CREATE_URL]);
  await seedFieldFiles(EDIT);
  const api = stubApi({
    ...editAnswers(),
    [answerKey('POST', PUBLISH_URL)]: () => held.pending,
  });
  const view = renderHeld(
    {
      recordUrl: RECORD_URL,
      recordActions: makeOperationHost({ name: 'publish', onChanged }),
    },
    { extra: <ListProbe /> },
  );
  await screen.findByRole('textbox', { name: TITLE.title });
  expect(await screen.findByText('list reads 1')).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: RUN }));
  await waitFor(() => expect(api.callsTo('POST', PUBLISH_URL)).toHaveLength(1));
  view.rerender({ recordUrl: RECORD_URL });
  expect(screen.queryByRole('button', { name: RUN })).toBeNull();
  held.release(json(200, RECORD));
  await waitFor(() => expect(onChanged.mock.calls).toEqual([['publish']]));
  expect(await screen.findByText('list reads 2')).toBeTruthy();
});

type ConfirmRow = {
  name: string;
  confirm: Record<string, string> | undefined;
  message?: string;
  question?: string;
  choice?: 'Unpublish' | 'Cancel';
  result: boolean;
};

test.each<ConfirmRow>([
  { name: 'no confirm key', confirm: undefined, result: true },
  { name: 'a message for another action', confirm: { archive: 'Archive it?' }, result: true },
  {
    name: 'the record message, accepted',
    confirm: { unpublish: 'Take it off?' },
    question: 'Take it off?',
    choice: 'Unpublish',
    result: true,
  },
  {
    name: 'the record message, cancelled',
    confirm: { unpublish: 'Take it off?' },
    question: 'Take it off?',
    choice: 'Cancel',
    result: false,
  },
  {
    name: 'an own message over the record one',
    confirm: { unpublish: 'Take it off?' },
    message: 'My own words',
    question: 'My own words',
    choice: 'Unpublish',
    result: true,
  },
  {
    name: 'an own message only',
    confirm: undefined,
    message: 'My own words',
    question: 'My own words',
    choice: 'Unpublish',
    result: true,
  },
])(
  'isConfirmed with $name answers $result',
  async ({ confirm, message, question, choice, result }) => {
    const report = vi.fn();
    const options = message === undefined ? undefined : { message };
    const Host = ({ record }: RecordActionsProps) => {
      const { isConfirmed } = useRecordOperations({
        record,
        listUrl: CREATE_URL,
        onChanged: () => undefined,
      });
      return (
        <button
          type="button"
          onClick={() => void isConfirmed('unpublish', 'Unpublish', options).then(report)}
        >
          {ASK}
        </button>
      );
    };
    const record = { ...RECORD, meta: { ...RECORD.meta, confirm } };
    const api = await open(Host, { [answerKey('GET', RECORD_URL)]: answer(record) }, <ModalHost />);
    click(ASK);
    if (question !== undefined && choice !== undefined) {
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByRole('heading', { name: 'Unpublish' })).toBeTruthy();
      expect(within(dialog).getByRole('button', { name: 'Unpublish' })).toBeTruthy();
      expect(dialog.textContent).toContain(question);
      const other = question === 'My own words' ? 'Take it off?' : 'My own words';
      expect(dialog.textContent).not.toContain(other);
      await flush();
      expect(report).not.toHaveBeenCalled();
      fireEvent.click(within(dialog).getByRole('button', { name: choice }));
    }
    await waitFor(() => expect(report).toHaveBeenCalled());
    await flush();
    expect(report.mock.calls).toEqual([[result]]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.calls.filter((call) => call.method === 'POST')).toEqual([]);
  },
);

const NAMED: ApiRecord = {
  ...RECORD,
  meta: { ...RECORD.meta, typeTitle: 'Landing page', title: 'About us' },
};
const UNNAMED: ApiRecord = {
  ...RECORD,
  meta: { ...RECORD.meta, typeTitle: undefined, title: undefined },
};

test.each([
  { name: 'a type and a title', other: NAMED, text: 'Published Landing page "About us"' },
  { name: 'neither', other: UNNAMED, text: 'Published  ""' },
])('notify names the record it is given, with $name', async ({ other, text }) => {
  const Host = ({ record }: RecordActionsProps) => {
    const { notify } = useRecordOperations({
      record,
      listUrl: CREATE_URL,
      onChanged: () => undefined,
    });
    return (
      <button type="button" onClick={() => notify('Published {name} "{title}"', other)}>
        {NOTIFY}
      </button>
    );
  };
  await open(Host);
  click(NOTIFY);
  // The text queries collapse spaces, and a second space stands where the name is empty
  const notice = await screen.findByText(text, { normalizer: (content) => content });
  expect(notice.textContent).toBe(text);
});
