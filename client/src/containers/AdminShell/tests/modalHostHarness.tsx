/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ComponentType } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { expect, vi } from 'vitest';
import type { ApiRoot, Menu } from '../../../contract/types';
import { readFixture } from '../../../contract/tests/readFixture';
import { useReportDirty } from '../../../lib/form/dirty';
import { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { ApiRootContext } from '../ApiRootContext';
import { FormEditScreen } from '../FormEditScreen';
import { Layout } from '../Layout';
import { openModal } from '../services';
import { setUpApi } from './recordActionsHarness';
import { EDIT, RECORD_URL, editAnswers, seedFieldFiles, stubApi } from './recordHarness';

export const QUESTION = 'You have unsaved changes. Close without saving?';
export const PAGE_TEXT = 'Typed on the page';

// jsdom has no Request, and the data router needs one.
class StubRequest {
  readonly url: string;
  readonly method: string;
  readonly signal: AbortSignal | null | undefined;
  readonly headers: Headers;

  constructor(input: unknown, init?: RequestInit) {
    this.url = String(input);
    this.method = init?.method ?? 'GET';
    this.signal = init?.signal;
    this.headers = new Headers(init?.headers);
  }
}

const PAGE_TEXT_LABEL = 'Page text';

const ScreenA = ({ onOpen }: { onOpen: () => void }) => {
  const [text, setText] = useState('');
  useReportDirty('page', text !== '');
  return (
    <>
      <p>screen A</p>
      <button type="button" onClick={onOpen}>
        Open
      </button>
      <input
        aria-label={PAGE_TEXT_LABEL}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </>
  );
};

export type DialogOptions = { title: string; size?: 'sm' | 'lg' | 'xl' };

export type Opened = { closed: Promise<void>; isSettled: boolean };

/** Calls openModal() and follows its promise, so that a rejection is never left unhandled */
export const openTracked = <P extends object>(
  opened: Opened,
  Component: ComponentType<P & { onClose: () => void }>,
  props: P,
  options: DialogOptions,
) => {
  const closed = openModal(Component, props, options);
  const settle = () => {
    opened.isSettled = true;
  };
  closed.then(settle, settle);
  opened.closed = closed;
};

export const newOpened = (): Opened => ({ closed: Promise.resolve(), isSettled: false });

/** Renders the shell layout on screen A, whose "Open" button opens the component in a dialog */
export const mountShell = <P extends object>(
  Component: ComponentType<P & { onClose: () => void }>,
  props: P,
  options: DialogOptions,
) => {
  vi.stubGlobal('Request', StubRequest);
  const opened = newOpened();
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <Layout menu={readFixture<Menu>('menu.shell')} routerBase="" />,
        children: [
          {
            path: 'a',
            element: <ScreenA onOpen={() => openTracked(opened, Component, props, options)} />,
          },
          { path: 'b', element: <p>screen B</p> },
        ],
      },
    ],
    {
      initialEntries: ['/a'],
      future: {
        v7_relativeSplatPath: true,
        v7_fetcherPersist: true,
        v7_normalizeFormMethod: true,
        v7_partialHydration: true,
        v7_skipActionErrorRevalidation: true,
      },
    },
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ApiRootContext.Provider value={readFixture<ApiRoot>('api-root.shell')}>
        <ToastsProvider>
          <RouterProvider router={router} future={{ v7_startTransition: true }} />
        </ToastsProvider>
      </ApiRootContext.Provider>
    </QueryClientProvider>,
  );
  return { opened, router, user: userEvent.setup() };
};

type Shell = ReturnType<typeof mountShell>;

export const openButton = () => screen.getByRole('button', { name: 'Open' });

export const pageTextBox = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Page text' });

export const typeOnPage = () => fireEvent.change(pageTextBox(), { target: { value: PAGE_TEXT } });

export const clickOpen = async ({ user }: Shell, name: string) => {
  await user.click(openButton());
  return screen.findByRole('dialog', { name });
};

export const fireBeforeUnload = (): Event => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event;
};

// user-event sends keyCode 0 and reactstrap closes on keyCode 27, so the key press is fired by hand
export const pressEscape = () => {
  const key = { key: 'Escape', code: 'Escape', keyCode: 27 };
  fireEvent.keyDown(document.activeElement!, key);
  fireEvent.keyUp(document.activeElement!, key);
};

export const waitForFocusIn = (dialog: HTMLElement) =>
  waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

export const closeButton = (dialog: HTMLElement) =>
  within(dialog).getByRole('button', { name: 'Close' });

export const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

/** The question dialog, once it shows */
export const findQuestion = async () => {
  const text = await screen.findByText(QUESTION);
  const dialog = text.closest<HTMLElement>('[role="dialog"]');
  expect(dialog).not.toBeNull();
  expect(screen.getByRole('dialog', { name: 'Unsaved changes' })).toBe(dialog);
  return dialog!;
};

/** Watches the document, and answers whether the question was in it at any time since this call */
export const watchForQuestion = () => {
  let wasShown = false;
  const check = (records: MutationRecord[]) => {
    wasShown ||= records.some((record) =>
      [record.target, ...record.addedNodes].some((node) => node.textContent?.includes(QUESTION)),
    );
  };
  const observer = new MutationObserver(check);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => {
    check(observer.takeRecords());
    observer.disconnect();
    return wasShown;
  };
};

export const RecordDialog = () => <FormEditScreen recordUrl={RECORD_URL} />;

export const RECORD_TITLE = 'Edit record';

export const stubRecord = async () => {
  await seedFieldFiles(EDIT);
  setUpApi();
  return stubApi(editAnswers());
};

/** Opens the record dialog and waits for its "Title" box */
export const openRecordDialog = async (shell: Shell) => {
  const dialog = await clickOpen(shell, RECORD_TITLE);
  const titleBox = await within(dialog).findByRole<HTMLInputElement>('textbox', { name: 'Title' });
  await waitForFocusIn(dialog);
  return { dialog, titleBox };
};
