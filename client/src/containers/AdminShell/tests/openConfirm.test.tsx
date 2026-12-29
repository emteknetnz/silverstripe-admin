/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { ModalHost } from '../ModalHost';
import { openConfirm } from '../openConfirm';

afterEach(cleanup);

const NO_MODAL_SHELL = 'The admin shell is not mounted, so openModal() cannot open a modal';
const QUESTION = { title: 'Unpublish page', message: 'Are you sure?', confirmLabel: 'Do it' };

type Options = Parameters<typeof openConfirm>[0];

const ask = async (options: Options = QUESTION) => {
  render(<ModalHost />);
  let answer!: Promise<boolean>;
  act(() => {
    answer = openConfirm(options);
  });
  const dialog = await screen.findByRole('dialog');
  return { answer, dialog };
};

const clickButton = (name: string) =>
  userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));

// user-event sends keyCode 0 and reactstrap closes on keyCode 27, so the key press is fired by hand
const pressEscape = () => {
  const key = { key: 'Escape', code: 'Escape', keyCode: 27 };
  fireEvent.keyDown(document.activeElement!, key);
  fireEvent.keyUp(document.activeElement!, key);
};

const waitForNoDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

test('openConfirm() shows the question and answers true only when the confirm button is used', async () => {
  const { answer, dialog } = await ask();
  let isSettled = false;
  void answer.then(() => {
    isSettled = true;
  });
  expect(within(dialog).getByRole('heading', { name: 'Unpublish page' })).toBeTruthy();
  expect(within(dialog).getByText('Are you sure?')).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Do it' })).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Close' })).toBeTruthy();
  await act(async () => {
    await Promise.resolve();
  });
  expect(isSettled).toBe(false);
  await clickButton('Do it');
  await expect(answer).resolves.toBe(true);
  await waitForNoDialog();
});

test('openConfirm() names its dialog by its title and has one heading', async () => {
  await ask();
  const dialog = screen.getByRole('dialog', { name: 'Unpublish page' });
  expect(within(dialog).getAllByRole('heading')).toHaveLength(1);
  expect(within(dialog).getAllByRole('button', { name: 'Close' })).toHaveLength(1);
});

test.each([
  { way: 'the Cancel button', dismiss: () => clickButton('Cancel') },
  { way: 'the close button', dismiss: () => clickButton('Close') },
  { way: 'Escape', dismiss: () => Promise.resolve(pressEscape()) },
])('openConfirm() answers false for $way', async ({ dismiss }) => {
  const { answer } = await ask();
  await dismiss();
  await expect(answer).resolves.toBe(false);
  await waitForNoDialog();
});

test('openConfirm() shows the line breaks of its message and no markup', async () => {
  const message = 'First line\n\n<b>Second</b> line';
  const { dialog } = await ask({ ...QUESTION, message });
  expect(dialog.querySelectorAll('br')).toHaveLength(2);
  expect(dialog.querySelectorAll('b')).toHaveLength(0);
  const copy = document.createElement('div');
  copy.append(dialog.cloneNode(true));
  copy.querySelectorAll('br').forEach((lineBreak) => lineBreak.replaceWith('\n'));
  expect(copy.textContent).toContain(message);
});

const Opener = ({ onAsk }: { onAsk: (answer: Promise<boolean>) => void }) => (
  <>
    <button type="button" onClick={() => onAsk(openConfirm(QUESTION))}>
      Open
    </button>
    <ModalHost />
  </>
);

test.each([
  { way: 'the confirm button', reply: () => clickButton('Do it') },
  { way: 'Cancel', reply: () => clickButton('Cancel') },
  { way: 'Escape', reply: () => Promise.resolve(pressEscape()) },
])('focus returns to the element that opened the dialog after $way', async ({ reply }) => {
  let answer: Promise<boolean> | undefined;
  render(
    <Opener
      onAsk={(result) => {
        answer = result;
      }}
    />,
  );
  const opener = screen.getByRole('button', { name: 'Open' });
  await userEvent.click(opener);
  const dialog = await screen.findByRole('dialog');
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  await reply();
  await answer;
  await waitForNoDialog();
  await waitFor(() => expect(document.activeElement).toBe(opener));
});

test.each([
  { name: 'a dangerous question', isDangerous: true },
  { name: 'a question by default', isDangerous: undefined },
])('the confirm button of $name has the matching look', async ({ isDangerous }) => {
  const { dialog } = await ask({ ...QUESTION, isDangerous });
  const confirm = within(dialog).getByRole('button', { name: 'Do it' });
  expect(confirm.classList.contains('btn-danger')).toBe(isDangerous === true);
});

test('openConfirm() rejects after the modal host unmounts', async () => {
  const { unmount } = render(<ModalHost />);
  unmount();
  await expect(openConfirm(QUESTION)).rejects.toThrow(NO_MODAL_SHELL);
});
