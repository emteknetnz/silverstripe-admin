/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
/* eslint-disable max-lines -- every case of a dialog of openModal(), which one command runs */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import { readFixture } from '../../../contract/tests/readFixture';
import type { PagedList } from '../../../contract/types';
import { RECORDS, ROOT, addressOf, flush } from '../../../esm/tests/shellHarness';
import { DirtyRegistryProvider, useDirtyRegistry, useReportDirty } from '../../../lib/form/dirty';
import { ListGrid } from '../grid/ListGrid';
import { RecordlessForm } from '../RecordlessForm';
import {
  PAGE_TEXT,
  QUESTION,
  RECORD_TITLE,
  RecordDialog,
  clickOpen,
  closeButton,
  findQuestion,
  fireBeforeUnload,
  mountShell,
  newOpened,
  noDialog,
  openButton,
  openRecordDialog,
  openTracked,
  pageTextBox,
  pressEscape,
  stubRecord,
  typeOnPage,
  waitForFocusIn,
  watchForQuestion,
  type Opened,
} from './modalHostHarness';
import { setUpApi } from './recordActionsHarness';
import { RECORD, answer, answerKey, stubApi } from './recordHarness';
import { externalAnswers, stubForm, valid } from './recordlessHarness';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const EDITED = 'Edited title';
const FAILED = 'This dialog could not be shown.';
const LEAVE_TEXT = 'You have unsaved changes. Leave this page?';

const Plain = () => <p>Plain content</p>;

const Dirty = () => {
  useReportDirty('inner', true);
  return <p>Dirty content</p>;
};

const Thrower = (): never => {
  throw new Error('boom');
};

const LateThrower = () => {
  const [isBroken, setBroken] = useState(false);
  useReportDirty('broken', true);
  if (isBroken) {
    throw new Error('boom');
  }
  return (
    <>
      <p>Working</p>
      <button type="button" onClick={() => setBroken(true)}>
        Break
      </button>
    </>
  );
};

const expectThrownError = () => {
  // React's message holds "boom" too, and each expectation uses up the first call that matches
  expectConsole('error', /The above error occurred/);
  expectConsole('error', /boom/);
};

const expectAlert = async (dialog: HTMLElement) => {
  const alert = await within(dialog).findByRole('alert');
  expect(alert.textContent).toBe(FAILED);
  expect(screen.getByText('screen A')).toBeTruthy();
  expect(pageTextBox().value).toBe(PAGE_TEXT);
};

test('a component that throws on its first render breaks its own dialog only', async () => {
  expectThrownError();
  const wasAsked = watchForQuestion();
  const shell = mountShell(Thrower, {}, { title: 'Broken' });
  typeOnPage();
  const dialog = await clickOpen(shell, 'Broken');
  await expectAlert(dialog);
  await shell.user.click(closeButton(dialog));
  await noDialog();
  await expect(shell.opened.closed).resolves.toBeUndefined();
  expect(wasAsked()).toBe(false);
  expect(pageTextBox().value).toBe(PAGE_TEXT);
  expect(fireBeforeUnload().defaultPrevented).toBe(true);
});

test('a component that throws on a later render does the same, and its lost form asks nothing', async () => {
  expectThrownError();
  const wasAsked = watchForQuestion();
  const shell = mountShell(LateThrower, {}, { title: 'Broken' });
  typeOnPage();
  const dialog = await clickOpen(shell, 'Broken');
  await within(dialog).findByText('Working');
  await shell.user.click(within(dialog).getByRole('button', { name: 'Break' }));
  await expectAlert(dialog);
  expect(within(dialog).queryByText('Working')).toBeNull();
  act(() => closeButton(dialog).focus());
  pressEscape();
  await noDialog();
  await expect(shell.opened.closed).resolves.toBeUndefined();
  expect(wasAsked()).toBe(false);
});

const NOTE_LABEL = 'Note';

const LinkedNote = () => {
  const [note, setNote] = useState('');
  return (
    <>
      <input
        aria-label={NOTE_LABEL}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <Link to="/b">to B</Link>
    </>
  );
};

test('a dialog holds a link, and stays with its typed text over the change of route', async () => {
  const shell = mountShell(LinkedNote, {}, { title: 'Linked' });
  const dialog = await clickOpen(shell, 'Linked');
  const note = within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Note' });
  fireEvent.change(note, { target: { value: 'Kept' } });
  await shell.user.click(within(dialog).getByRole('link', { name: 'to B' }));
  await screen.findByText('screen B');
  expect(screen.queryByText('screen A')).toBeNull();
  expect(shell.router.state.location.pathname).toBe('/b');
  await flush();
  expect(screen.getByRole('dialog', { name: 'Linked' })).toBe(dialog);
  expect(within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Note' }).value).toBe(
    'Kept',
  );
  expect(shell.opened.isSettled).toBe(false);
  await shell.user.click(closeButton(dialog));
  await noDialog();
  await expect(shell.opened.closed).resolves.toBeUndefined();
});

test('a dialog holds a list grid', async () => {
  const listUrl = addressOf(RECORDS);
  const entry = ROOT.modules.admin.resources[RECORDS];
  setUpApi();
  const api = stubApi({
    [answerKey('GET', listUrl)]: answer(readFixture<PagedList>('paged-list.fields-records')),
  });
  const shell = mountShell(
    ListGrid,
    {
      title: 'Records',
      listUrl,
      columns: entry.columns,
      editPath: '/fields-test/records',
      resource: 'admin/fields-records',
      list: { ...entry, extensions: [] },
    },
    { title: 'Pick a record' },
  );
  const dialog = await clickOpen(shell, 'Pick a record');
  expect(await within(dialog).findByText('First record')).toBeTruthy();
  expect(within(dialog).getByText('Second record')).toBeTruthy();
  expect(api.callsTo('GET', listUrl)).toHaveLength(1);
});

test.each([
  { name: 'sm', size: 'sm' as const },
  { name: 'lg', size: 'lg' as const },
  { name: 'xl', size: 'xl' as const },
  { name: 'no size', size: undefined },
])('size sets the width of the dialog: $name', async ({ size }) => {
  const shell = mountShell(Plain, {}, { title: 'Sized', size });
  const dialog = await clickOpen(shell, 'Sized');
  const frame = dialog.querySelector('.modal-dialog')!;
  for (const each of ['sm', 'lg', 'xl']) {
    expect(frame.classList.contains(`modal-${each}`)).toBe(each === size);
  }
});

type User = ReturnType<typeof userEvent.setup>;

const closers = {
  Escape: () => Promise.resolve(pressEscape()),
  'close button': async (dialog: HTMLElement, user: User) => user.click(closeButton(dialog)),
};

const stayAnswers = {
  Stay: async (question: HTMLElement, user: User) =>
    user.click(within(question).getByRole('button', { name: 'Stay' })),
  Escape: async (question: HTMLElement) => {
    await waitForFocusIn(question);
    pressEscape();
  },
};

test.each(
  (['Escape', 'close button'] as const).flatMap((way) =>
    (['Stay', 'Escape'] as const).map((reply) => ({ way, reply })),
  ),
)(
  'an edited record form asks before $way closes its dialog, and $reply in the question keeps the edit',
  async ({ way, reply }) => {
    const api = await stubRecord();
    const shell = mountShell(RecordDialog, {}, { title: RECORD_TITLE });
    const { dialog, titleBox } = await openRecordDialog(shell);
    fireEvent.change(titleBox, { target: { value: EDITED } });
    if (way === 'Escape') {
      act(() => titleBox.focus());
    }
    await closers[way](dialog, shell.user);
    const question = await findQuestion();
    expect(within(question).getAllByRole('button')).toHaveLength(2);
    expect(within(question).getByRole('button', { name: 'Close' })).toBeTruthy();
    expect(within(question).getByRole('button', { name: 'Stay' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: RECORD_TITLE })).toBe(dialog);
    await stayAnswers[reply](question, shell.user);
    await waitFor(() => expect(screen.queryByText(QUESTION)).toBeNull());
    await flush();
    expect(screen.queryByText(QUESTION)).toBeNull();
    expect(screen.getByRole('dialog', { name: RECORD_TITLE })).toBe(dialog);
    expect(titleBox.value).toBe(EDITED);
    expect(shell.opened.isSettled).toBe(false);
    expect(api.calls.filter((call) => call.method !== 'GET')).toEqual([]);
    await waitFor(() =>
      expect(document.activeElement).toBe(way === 'Escape' ? titleBox : closeButton(dialog)),
    );
    await closers[way](dialog, shell.user);
    expect(await findQuestion()).toBeTruthy();
  },
);

test('Close in the question drops the edit', async () => {
  const api = await stubRecord();
  const shell = mountShell(RecordDialog, {}, { title: RECORD_TITLE });
  const { titleBox } = await openRecordDialog(shell);
  fireEvent.change(titleBox, { target: { value: EDITED } });
  act(() => titleBox.focus());
  pressEscape();
  const question = await findQuestion();
  await shell.user.click(within(question).getByRole('button', { name: 'Close' }));
  await noDialog();
  await expect(shell.opened.closed).resolves.toBeUndefined();
  expect(api.calls.filter((call) => call.method !== 'GET')).toEqual([]);
  await waitFor(() => expect(document.activeElement).toBe(openButton()));
  expect(fireBeforeUnload().defaultPrevented).toBe(false);
  expect(screen.getByText('screen A')).toBeTruthy();
  const reopened = await openRecordDialog(shell);
  expect(reopened.titleBox.value).toBe(RECORD.Title);
});

test.each([
  { name: 'nothing typed', values: [] },
  { name: 'a value put back', values: [EDITED, String(RECORD.Title)] },
])('a clean record form closes with no question: $name', async ({ values }) => {
  await stubRecord();
  const wasAsked = watchForQuestion();
  const shell = mountShell(RecordDialog, {}, { title: RECORD_TITLE });
  const { titleBox } = await openRecordDialog(shell);
  for (const value of values) {
    fireEvent.change(titleBox, { target: { value } });
  }
  act(() => titleBox.focus());
  pressEscape();
  await noDialog();
  await expect(shell.opened.closed).resolves.toBeUndefined();
  expect(wasAsked()).toBe(false);
});

type ClosableProps = { onClose: () => void; onReady: (close: () => void) => void };

const Closable = ({ onClose, onReady }: ClosableProps) => {
  useReportDirty('inner', true);
  useEffect(() => onReady(onClose), [onClose, onReady]);
  return (
    <button type="button" onClick={onClose}>
      Done
    </button>
  );
};

test('onClose() from the content never asks', async () => {
  const wasAsked = watchForQuestion();
  const shell = mountShell(Closable, { onReady: vi.fn() }, { title: 'Closable' });
  const dialog = await clickOpen(shell, 'Closable');
  await shell.user.click(within(dialog).getByRole('button', { name: 'Done' }));
  await noDialog();
  await expect(shell.opened.closed).resolves.toBeUndefined();
  expect(wasAsked()).toBe(false);
  expect(fireBeforeUnload().defaultPrevented).toBe(false);
});

test('onClose() while the question shows closes both', async () => {
  let closeFromContent: () => void = () => {};
  const onReady = (close: () => void) => {
    closeFromContent = close;
  };
  const shell = mountShell(Closable, { onReady }, { title: 'Closable' });
  const dialog = await clickOpen(shell, 'Closable');
  await shell.user.click(closeButton(dialog));
  await findQuestion();
  act(() => closeFromContent());
  await noDialog();
  expect(screen.queryByText(QUESTION)).toBeNull();
  await expect(shell.opened.closed).resolves.toBeUndefined();
  await waitFor(() => expect(document.activeElement).toBe(openButton()));
});

test('a dirty page behind a clean dialog asks nothing when the dialog closes', async () => {
  const wasAsked = watchForQuestion();
  const shell = mountShell(Plain, {}, { title: 'Clean' });
  typeOnPage();
  const dialog = await clickOpen(shell, 'Clean');
  await waitForFocusIn(dialog);
  pressEscape();
  await noDialog();
  await expect(shell.opened.closed).resolves.toBeUndefined();
  expect(wasAsked()).toBe(false);
  expect(pageTextBox().value).toBe(PAGE_TEXT);
  expect(fireBeforeUnload().defaultPrevented).toBe(true);
});

test('leaving the page with a dirty dialog asks, and Leave keeps the dialog', async () => {
  await stubRecord();
  const shell = mountShell(RecordDialog, {}, { title: RECORD_TITLE });
  const { dialog, titleBox } = await openRecordDialog(shell);
  fireEvent.change(titleBox, { target: { value: EDITED } });
  await waitFor(() => expect(fireBeforeUnload().defaultPrevented).toBe(true));
  const leaveQuestion = async () => {
    await act(async () => {
      await shell.router.navigate('/b');
    });
    const text = await screen.findByText(LEAVE_TEXT);
    expect(shell.router.state.location.pathname).toBe('/a');
    return text.closest<HTMLElement>('[role="dialog"]')!;
  };
  const first = await leaveQuestion();
  await shell.user.click(within(first).getByRole('button', { name: 'Stay' }));
  await waitFor(() => expect(screen.queryByText(LEAVE_TEXT)).toBeNull());
  expect(shell.router.state.location.pathname).toBe('/a');
  expect(titleBox.value).toBe(EDITED);
  const second = await leaveQuestion();
  await shell.user.click(within(second).getByRole('button', { name: 'Leave' }));
  await screen.findByText('screen B');
  expect(shell.router.state.location.pathname).toBe('/b');
  await waitFor(() => expect(screen.queryByText(LEAVE_TEXT)).toBeNull());
  expect(screen.getByRole('dialog', { name: RECORD_TITLE })).toBe(dialog);
  expect(within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Title' }).value).toBe(
    EDITED,
  );
});

const FirstDialog = ({ second }: { second: Opened }) => {
  useReportDirty('first', true);
  return (
    <button type="button" onClick={() => openTracked(second, Plain, {}, { title: 'Second' })}>
      Open second
    </button>
  );
};

test('Escape closes the top one of two dialogs only', async () => {
  const second = newOpened();
  const shell = mountShell(FirstDialog, { second }, { title: 'First' });
  const firstDialog = await clickOpen(shell, 'First');
  const openSecond = within(firstDialog).getByRole('button', { name: 'Open second' });
  await shell.user.click(openSecond);
  await waitForFocusIn(await screen.findByRole('dialog', { name: 'Second' }));
  pressEscape();
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Second' })).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(openSecond));
  await expect(second.closed).resolves.toBeUndefined();
  expect(screen.getByRole('dialog', { name: 'First' })).toBe(firstDialog);
  expect(shell.opened.isSettled).toBe(false);
  expect(screen.queryByText(QUESTION)).toBeNull();
  pressEscape();
  await findQuestion();
  expect(screen.getByRole('dialog', { name: 'First' })).toBe(firstDialog);
});

const LinkDialog = ({ onClose }: { onClose: () => void }) => (
  <RecordlessForm
    name="editor-external-link"
    submitLabel="Insert link"
    onCancel={onClose}
    onSubmit={onClose}
  />
);

test('a record-less form in a dialog closes on Escape with no question', async () => {
  await stubForm(externalAnswers(valid({})));
  const wasAsked = watchForQuestion();
  const shell = mountShell(LinkDialog, {}, { title: 'Link to external URL' });
  const dialog = await clickOpen(shell, 'Link to external URL');
  const description = await within(dialog).findByRole('textbox', { name: 'Link description' });
  await waitForFocusIn(dialog);
  act(() => description.focus());
  fireEvent.change(description, { target: { value: 'Docs' } });
  expect(fireBeforeUnload().defaultPrevented).toBe(false);
  pressEscape();
  await noDialog();
  await expect(shell.opened.closed).resolves.toBeUndefined();
  expect(wasAsked()).toBe(false);
});

test.each([
  { name: 'a clean one closed with Escape', Component: Plain, isAsked: false },
  { name: 'an edited one closed through the question', Component: Dirty, isAsked: true },
])(
  'the promise resolves after the dialog is gone and the focus is back: $name',
  async ({ Component, isAsked }) => {
    const shell = mountShell(Component, {}, { title: 'Ordered' });
    const dialog = await clickOpen(shell, 'Ordered');
    await waitForFocusIn(dialog);
    let atResolve: { focused: Element | null; dialogs: number } | null = null;
    void shell.opened.closed.then(() => {
      atResolve = {
        focused: document.activeElement,
        dialogs: document.querySelectorAll('[role="dialog"]').length,
      };
    });
    if (isAsked) {
      await shell.user.click(closeButton(dialog));
      const question = await findQuestion();
      await shell.user.click(within(question).getByRole('button', { name: 'Close' }));
    } else {
      pressEscape();
    }
    await waitFor(() => expect(atResolve).not.toBeNull());
    expect(atResolve).toEqual({ focused: openButton(), dialogs: 0 });
  },
);

test('the library gives a dialog its body and footer', async () => {
  const library = await import('../../../esm/library');
  expect(library).toHaveProperty('DialogBody');
  expect(library).toHaveProperty('DialogFooter');
  const { DialogBody, DialogFooter } = library;
  const Framed = () => (
    <>
      <DialogBody>Body text</DialogBody>
      <DialogFooter>
        <button type="button">Go</button>
      </DialogFooter>
    </>
  );
  const shell = mountShell(Framed, {}, { title: 'Framed' });
  const dialog = await clickOpen(shell, 'Framed');
  expect(within(dialog).getByText('Body text').closest('.modal-body')).not.toBeNull();
  expect(
    within(dialog).getByRole('button', { name: 'Go' }).closest('.modal-footer'),
  ).not.toBeNull();
});

const stateOf = (label: string, isDirty: boolean) => `${label} ${isDirty ? 'dirty' : 'clean'}`;

const OuterProbe = () => <p>{stateOf('outer', useDirtyRegistry().isDirty)}</p>;

const InnerProbe = () => {
  const { isDirty, clear } = useDirtyRegistry();
  return (
    <>
      <p>{stateOf('inner', isDirty)}</p>
      <button type="button" onClick={() => clear('dialog')}>
        Clear inner
      </button>
    </>
  );
};

const Reporter = ({ id, isDirty }: { id: string; isDirty: boolean }) => {
  useReportDirty(id, isDirty);
  return null;
};

type ScopesProps = { isPageDirty?: boolean; isDialogDirty?: boolean; hasInner?: boolean };

const Scopes = ({ isPageDirty = false, isDialogDirty = false, hasInner = true }: ScopesProps) => (
  <DirtyRegistryProvider>
    <OuterProbe />
    <Reporter id="page" isDirty={isPageDirty} />
    {hasInner && (
      <DirtyRegistryProvider>
        <InnerProbe />
        <Reporter id="dialog" isDirty={isDialogDirty} />
      </DirtyRegistryProvider>
    )}
  </DirtyRegistryProvider>
);

const expectStates = (outer: string, inner: string) => {
  expect(screen.getByText(`outer ${outer}`)).toBeTruthy();
  expect(screen.getByText(`inner ${inner}`)).toBeTruthy();
};

test('a registry inside another one is a scope that passes its reports on', async () => {
  const user = userEvent.setup();
  const view = render(<Scopes />);
  expectStates('clean', 'clean');
  view.rerender(<Scopes isPageDirty />);
  expectStates('dirty', 'clean');
  view.rerender(<Scopes isDialogDirty />);
  expectStates('dirty', 'dirty');
  await user.click(screen.getByRole('button', { name: 'Clear inner' }));
  expectStates('clean', 'clean');
  view.unmount();
  const fresh = render(<Scopes isDialogDirty />);
  expectStates('dirty', 'dirty');
  fresh.rerender(<Scopes isDialogDirty hasInner={false} />);
  expect(screen.getByText('outer clean')).toBeTruthy();
});
