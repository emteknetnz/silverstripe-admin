/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { PAGES, installShell, resetShellDom, restoreShell } from '../../../esm/tests/shellHarness';
import ToastsContainer, { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { ModalHost } from '../ModalHost';
import { openModal, toast } from '../services';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const NO_TOAST_SHELL = 'The admin shell is not mounted, so toast() cannot show a notice';
const NO_MODAL_SHELL = 'The admin shell is not mounted, so openModal() cannot open a modal';

const Probe = ({ greeting, onClose }: { greeting: string; onClose: () => void }) => (
  <div>
    <p>{greeting}</p>
    <button type="button" onClick={onClose}>
      Done
    </button>
  </div>
);

const renderToasts = () =>
  render(
    <ToastsProvider>
      <ToastsContainer />
    </ToastsProvider>,
  );

test('toast() shows its message as a notice in the notice area', async () => {
  renderToasts();
  act(() => toast('Saved'));
  const message = await screen.findByText('Saved');
  expect(message.getAttribute('role')).toBe('alert');
  expect(message.closest('.toast')?.classList.contains('toast--notice')).toBe(true);
});

test('toast() shows markup as plain text', async () => {
  renderToasts();
  act(() => toast('<b>Bold</b>'));
  await screen.findByText('<b>Bold</b>');
  expect(document.querySelector('.toasts b')).toBeNull();
});

test('toast() throws the not mounted error when no shell was ever mounted', async () => {
  vi.resetModules();
  const { toast: freshToast } = await import('../services');
  expect(() => freshToast('Saved')).toThrow(new Error(NO_TOAST_SHELL));
});

test('toast() throws the not mounted error after the provider unmounts', () => {
  const { unmount } = renderToasts();
  unmount();
  expect(() => toast('Saved')).toThrow(new Error(NO_TOAST_SHELL));
});

test('openModal() renders the component with its props in a dialog and resolves when it calls onClose', async () => {
  render(<ModalHost />);
  let isSettled = false;
  let closed!: Promise<void>;
  act(() => {
    closed = openModal(Probe, { greeting: 'Hello' }, { title: 'Greeting' });
  });
  void closed.then(() => {
    isSettled = true;
  });
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Hello')).toBeTruthy();
  await act(async () => {
    await Promise.resolve();
  });
  expect(isSettled).toBe(false);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
  await expect(closed).resolves.toBeUndefined();
  await waitFor(() => expect(screen.queryByText('Hello')).toBeNull());
});

test('Escape closes the modal and resolves its promise', async () => {
  render(<ModalHost />);
  let closed!: Promise<void>;
  act(() => {
    closed = openModal(Probe, { greeting: 'Hello' }, { title: 'Greeting' });
  });
  await screen.findByRole('dialog');
  // user-event sends keyCode 0 and reactstrap closes on keyCode 27, so the key press is fired by hand
  fireEvent.keyUp(document.activeElement!, { key: 'Escape', code: 'Escape', keyCode: 27 });
  await expect(closed).resolves.toBeUndefined();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.queryByText('Hello')).toBeNull();
});

test('openModal() returns a rejected promise when no shell was ever mounted', async () => {
  vi.resetModules();
  const { openModal: freshOpen } = await import('../services');
  const result = freshOpen(Probe, { greeting: 'Hello' }, { title: 'Greeting' });
  expect(result).toBeInstanceOf(Promise);
  const error: unknown = await result.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(Error);
  expect(error instanceof Error ? error.message : null).toBe(NO_MODAL_SHELL);
  expect(screen.queryByText('Hello')).toBeNull();
});

test('openModal() rejects after the modal host unmounts', async () => {
  const { unmount } = render(<ModalHost />);
  unmount();
  const result = openModal(Probe, { greeting: 'Hello' }, { title: 'Greeting' });
  await expect(result).rejects.toThrow(NO_MODAL_SHELL);
});

test('openModal() names the dialog by its title, which is its one heading', async () => {
  render(<ModalHost />);
  let closed!: Promise<void>;
  act(() => {
    closed = openModal(Probe, { greeting: 'Hello' }, { title: 'Say <b>hello</b>' });
  });
  const dialog = await screen.findByRole('dialog', { name: 'Say <b>hello</b>' });
  const headings = within(dialog).getAllByRole('heading');
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toContain('Say <b>hello</b>');
  expect(within(dialog).getAllByRole('button', { name: 'Close' })).toHaveLength(1);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  await expect(closed).resolves.toBeUndefined();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('the booted shell registers both services, reached through the library', async () => {
  resetShellDom();
  try {
    installShell(PAGES.url);
    const library = await import('../../../esm/library');
    act(() => {
      library.bootShell();
    });
    await screen.findByRole('navigation');
    act(() => library.toast('From an extension'));
    await screen.findByText('From an extension');
    let closed!: Promise<void>;
    act(() => {
      closed = library.openModal(
        Probe,
        { greeting: 'Hello from the shell' },
        { title: 'Greeting' },
      );
    });
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Hello from the shell')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    await expect(closed).resolves.toBeUndefined();
  } finally {
    restoreShell();
  }
});
