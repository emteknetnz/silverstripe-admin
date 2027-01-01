import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ComponentType, type ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import type { RecordActionsProps } from '../../../../esm/library';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { ApiError } from '../../../../lib/api/api';
import { useFormState } from '../../../../lib/form/hooks';
import {
  EDIT,
  RECORD_URL,
  editAnswers,
  renderEdit,
  seedFieldFiles,
  stubApi,
} from '../../tests/recordHarness';
import { createDeferred } from '../../tree/tests/treeHarness';
import RecordActionButtons from '../RecordActionButtons';
import { isRecordScreenActions, type RecordScreenAction } from '../RecordScreenAction';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TITLE = getFixtureField('Title');
const MORE = 'More options';
const FACTS = 'Some facts';
const REFUSAL = 'The operation was refused.';

const button = (name: string) => screen.getByRole('button', { name });
const queryButton = (name: string) => screen.queryByRole('button', { name });

const open = async (recordActions: ComponentType<RecordActionsProps>) => {
  await seedFieldFiles(EDIT);
  stubApi(editAnswers());
  renderEdit({ recordUrl: RECORD_URL, recordActions });
  await screen.findByRole('textbox', { name: TITLE.title });
};

const makeHost = (actions: RecordScreenAction[], information?: ReactNode) => {
  const Host = ({ tools }: RecordActionsProps) => (
    <RecordActionButtons actions={actions} tools={tools} information={information} />
  );
  return Host;
};

test('the major actions show first, and More options holds the information before its actions', async () => {
  const action = (name: string, label: string, group?: 'major' | 'more'): RecordScreenAction => ({
    name,
    label,
    onClick: vi.fn(),
    ...(group ? { group } : {}),
  });
  await open(
    makeHost(
      [
        action('later', 'Later', 'more'),
        action('first', 'First', 'major'),
        action('plain', 'Plain'),
        action('last', 'Last', 'more'),
      ],
      <p>{FACTS}</p>,
    ),
  );
  const names = () =>
    screen
      .getAllByRole('button')
      .map((item) => item.textContent ?? '')
      .filter((name) => ['First', 'Plain', MORE, 'Later', 'Last'].includes(name));
  await screen.findByRole('button', { name: 'First' });
  expect(names()).toEqual(['First', 'Plain', MORE]);
  expect(screen.queryByText(FACTS)).toBeNull();
  await userEvent.click(button(MORE));
  expect(names()).toEqual(['First', 'Plain', MORE, 'Later', 'Last']);
  expect(
    screen.getByText(FACTS).compareDocumentPosition(button('Later')) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test.each<{ name: string; information: ReactNode; hasMore: boolean; isShown: boolean }>([
  { name: 'no information', information: undefined, hasMore: false, isShown: false },
  { name: 'null information', information: null, hasMore: false, isShown: false },
  { name: 'information', information: <p>{FACTS}</p>, hasMore: false, isShown: true },
  { name: 'a more action', information: undefined, hasMore: true, isShown: true },
])('More options with $name shows: $isShown', async ({ information, hasMore, isShown }) => {
  const actions: RecordScreenAction[] = [
    { name: 'first', label: 'First', group: 'major', onClick: vi.fn() },
  ];
  if (hasMore) {
    actions.push({ name: 'later', label: 'Later', group: 'more', onClick: vi.fn() });
  }
  await open(makeHost(actions, information));
  await screen.findByRole('button', { name: 'First' });
  expect(queryButton(MORE) !== null).toBe(isShown);
});

test('an action that becomes disabled keeps the focus and does nothing', async () => {
  const onPublished = vi.fn();
  const Host = ({ tools }: RecordActionsProps) => {
    const [isDone, setDone] = useState(false);
    const action: RecordScreenAction = isDone
      ? { name: 'publish', label: 'Published', disabled: true, onClick: onPublished }
      : { name: 'publish', label: 'Publish', onClick: () => setDone(true) };
    return <RecordActionButtons actions={[action]} tools={tools} />;
  };
  await open(Host);
  const publish = await screen.findByRole('button', { name: 'Publish' });
  await userEvent.click(publish);
  await userEvent.click(publish);
  const published = button('Published');
  expect(published).toBe(publish);
  expect(published.getAttribute('aria-disabled')).toBe('true');
  expect(published.hasAttribute('disabled')).toBe(false);
  expect(document.activeElement).toBe(published);
  expect(onPublished).not.toHaveBeenCalled();
});

test.each<{ group: 'major' | 'more' }>([{ group: 'major' }, { group: 'more' }])(
  'an action of the group $group is busy until its promise settles, and two clicks run it once',
  async ({ group }) => {
    const work = createDeferred<void>();
    const onSend = vi.fn(() => work.promise);
    await open(
      makeHost([
        { name: 'send', label: 'Send', group, onClick: onSend },
        { name: 'other', label: 'Other', group: 'major', onClick: vi.fn() },
      ]),
    );
    await screen.findByRole('button', { name: 'Other' });
    if (group === 'more') {
      await userEvent.click(button(MORE));
    }
    await userEvent.click(button('Send'));
    if (group === 'more') {
      expect(button(MORE).getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(button(MORE));
      await userEvent.click(button(MORE));
    }
    await userEvent.click(button('Send'));
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(button('Send').getAttribute('aria-busy')).toBe('true');
    expect(button('Send').getAttribute('aria-disabled')).toBe('true');
    expect(button('Send').hasAttribute('disabled')).toBe(false);
    expect(button('Other').getAttribute('aria-busy')).toBeNull();
    work.resolve();
    await waitFor(() => expect(button('Send').getAttribute('aria-busy')).toBeNull());
    expect(button('Send').getAttribute('aria-disabled')).toBeNull();
    if (group === 'major') {
      await userEvent.click(button('Send'));
      expect(onSend).toHaveBeenCalledTimes(2);
    }
  },
);

test('an action that returns no promise is never busy', async () => {
  const onSend = vi.fn(() => undefined);
  await open(makeHost([{ name: 'send', label: 'Send', onClick: onSend }]));
  const send = await screen.findByRole('button', { name: 'Send' });
  await userEvent.click(send);
  await userEvent.click(send);
  expect(onSend).toHaveBeenCalledTimes(2);
  expect(send.getAttribute('aria-busy')).toBeNull();
  expect(send.getAttribute('aria-disabled')).toBeNull();
});

test("a refusal shows as the form's error and the button is usable again", async () => {
  const onSend = vi.fn(() =>
    Promise.reject(new ApiError(422, [{ id: 1, type: 'error', value: REFUSAL }])),
  );
  await open(makeHost([{ name: 'send', label: 'Send', onClick: onSend }]));
  await userEvent.click(await screen.findByRole('button', { name: 'Send' }));
  expect(await screen.findByText(REFUSAL)).toBeTruthy();
  await waitFor(() => expect(button('Send').getAttribute('aria-busy')).toBeNull());
  expect(button('Send').getAttribute('aria-disabled')).toBeNull();
});

test('the buttons follow new actions', async () => {
  const onPublish = vi.fn();
  const Host = ({ tools }: RecordActionsProps) => {
    const { isDirty } = useFormState();
    const actions: RecordScreenAction[] = isDirty
      ? [
          { name: 'publish', label: 'Publish', onClick: onPublish },
          { name: 'unpublish', label: 'Unpublish', group: 'more', onClick: vi.fn() },
        ]
      : [
          { name: 'publish', label: 'Published', disabled: true, onClick: vi.fn() },
          { name: 'archive', label: 'Archive', group: 'more', onClick: vi.fn() },
        ];
    return <RecordActionButtons actions={actions} tools={tools} />;
  };
  await open(Host);
  await userEvent.click(await screen.findByRole('button', { name: MORE }));
  expect(button('Published').getAttribute('aria-disabled')).toBe('true');
  expect(button('Archive')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox', { name: TITLE.title }), {
    target: { value: 'Typed title' },
  });
  const publish = await screen.findByRole('button', { name: 'Publish' });
  expect(publish.getAttribute('aria-disabled')).toBeNull();
  expect(queryButton('Published')).toBeNull();
  expect(queryButton('Archive')).toBeNull();
  expect(button('Unpublish')).toBeTruthy();
  expect(button(MORE).getAttribute('aria-expanded')).toBe('true');
  await userEvent.click(publish);
  expect(onPublish).toHaveBeenCalledTimes(1);
});

const WHOLE = { name: 'share', label: 'Share', onClick: () => undefined };

test.each<{ name: string; value: unknown; isWhole: boolean }>([
  { name: 'an empty list', value: [], isWhole: true },
  { name: 'a whole action', value: [WHOLE], isWhole: true },
  {
    name: 'a disabled more action',
    value: [{ ...WHOLE, group: 'more', disabled: true }],
    isWhole: true,
  },
  { name: 'nothing', value: undefined, isWhole: false },
  { name: 'no array', value: WHOLE, isWhole: false },
  { name: 'a null item', value: [null], isWhole: false },
  { name: 'no onClick', value: [{ name: 'share', label: 'Share' }], isWhole: false },
  { name: 'a label that is no string', value: [{ ...WHOLE, label: 1 }], isWhole: false },
  { name: 'a name that is no string', value: [{ ...WHOLE, name: 1 }], isWhole: false },
  {
    name: 'a second item with no function',
    value: [WHOLE, { ...WHOLE, onClick: 'x' }],
    isWhole: false,
  },
])('isRecordScreenActions is $isWhole for $name', ({ value, isWhole }) => {
  expect(isRecordScreenActions(value)).toBe(isWhole);
});
