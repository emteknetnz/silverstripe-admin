/* eslint-disable react/jsx-no-literals -- the host of the lines is no product text */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSyncExternalStore, type ComponentType } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { ModalHost } from '../../../containers/AdminShell/ModalHost';
import { openModal } from '../../../containers/AdminShell/services';
import { DirtyRegistryProvider } from '../../form/dirty';
import {
  A,
  B,
  C,
  D,
  FOLDER,
  createFile,
  loadLines,
  loadQueueModule,
  stubUploads,
  type Item,
  type LinesProps,
  type Queue,
} from './uploadHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const REFUSED = 'Extension is not allowed';
const CANCEL = 'Cancel upload';
const REMOVE = 'Remove';
const UPLOADING = 'Uploading...';

const Host = ({ queue, Lines }: { queue: Queue; Lines: ComponentType<LinesProps> }) => {
  const items = useSyncExternalStore(queue.subscribe, queue.getItems);
  return (
    <>
      <Lines uploads={{ items, cancel: queue.cancel, remove: queue.remove }} />
      <button type="button">Beside</button>
    </>
  );
};

const setUp = async () => {
  const uploads = stubUploads();
  const Lines = await loadLines();
  const { createUploadQueue } = await loadQueueModule();
  return { uploads, Lines, queue: createUploadQueue() };
};

const add = (queue: Queue, names: string[]) => act(() => queue.add(names.map(createFile), FOLDER));

const queryLine = (name: string) =>
  screen.queryAllByRole('listitem').find((line) => within(line).queryByText(name) !== null);

const getLine = (name: string): HTMLElement => {
  const line = queryLine(name);
  if (line === undefined) {
    throw new Error(`There is no line of ${name}`);
  }
  return line;
};

const getBeside = () => screen.getByRole('button', { name: 'Beside' });

const clickIn = (name: string, button: string) =>
  userEvent.click(within(getLine(name)).getByRole('button', { name: button }));

test('the live region is there before the first line', async () => {
  const { Lines, queue } = await setUp();
  render(<Host queue={queue} Lines={Lines} />);
  const status = screen.getByRole('status');
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);

  add(queue, [A]);
  expect(screen.getByRole('status')).toBe(status);
  expect(status.contains(getLine(A))).toBe(true);
});

test('each item has the line of its status', async () => {
  const Lines = await loadLines();
  const cancel = vi.fn<(key: string) => void>();
  const remove = vi.fn<(key: string) => void>();
  const item = (key: string, name: string, status: Item['status'], message = ''): Item => ({
    key,
    name,
    address: FOLDER,
    status,
    message,
  });
  const items = [
    item('k1', A, 'waiting'),
    item('k2', B, 'uploading'),
    item('k3', C, 'failed', REFUSED),
  ];
  const { rerender } = render(<Lines uploads={{ items, cancel, remove }} />);

  const lines = screen.getAllByRole('listitem');
  expect(lines.map((line) => within(line).getByText(/^[abc]\.txt$/).textContent)).toStrictEqual([
    A,
    B,
    C,
  ]);
  expect(screen.getAllByText(UPLOADING)).toHaveLength(1);
  within(getLine(B)).getByText(UPLOADING);
  const readButtons = (name: string) =>
    within(getLine(name))
      .getAllByRole('button')
      .map((button) => button.textContent);
  expect([A, B, C].map(readButtons)).toStrictEqual([[CANCEL], [CANCEL], [REMOVE]]);
  const alerts = screen.getAllByRole('alert');
  expect(alerts).toHaveLength(1);
  expect(alerts[0].textContent).toBe(REFUSED);
  expect(getLine(C).contains(alerts[0])).toBe(true);

  await clickIn(A, CANCEL);
  await clickIn(B, CANCEL);
  await clickIn(C, REMOVE);
  expect(cancel.mock.calls).toStrictEqual([['k1'], ['k2']]);
  expect(remove.mock.calls).toStrictEqual([['k3']]);

  rerender(<Lines uploads={{ items: [item('k2', B, 'failed', 'Too large')], cancel, remove }} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(within(getLine(B)).getByRole('alert').textContent).toBe('Too large');
  expect(readButtons(B)).toStrictEqual([REMOVE]);
  expect(screen.queryByText(UPLOADING)).toBeNull();
});

test('the lines follow the queue, and an answer leaves the focus beside them', async () => {
  const { uploads, Lines, queue } = await setUp();
  render(<Host queue={queue} Lines={Lines} />);
  add(queue, [A, B, C, D]);
  getBeside().focus();
  expect(within(getLine(D)).queryByText(UPLOADING)).toBeNull();

  await uploads.succeed(A);
  expect(queryLine(A)).toBeUndefined();
  within(getLine(D)).getByText(UPLOADING);
  expect(document.activeElement).toBe(getBeside());

  await uploads.refuse(B, REFUSED);
  expect(within(getLine(B)).getByRole('alert').textContent).toBe(REFUSED);
  within(getLine(B)).getByRole('button', { name: REMOVE });
  expect(document.activeElement).toBe(getBeside());

  await clickIn(C, CANCEL);
  expect(queryLine(C)).toBeUndefined();
  expect(uploads.isAborted(C)).toBe(true);
  await clickIn(B, REMOVE);
  expect(queryLine(B)).toBeUndefined();
});

test('the lines are there again after the screen left', async () => {
  const { uploads, Lines, queue } = await setUp();
  const first = render(<Host queue={queue} Lines={Lines} />);
  add(queue, [A, B]);
  first.unmount();
  expect([A, B].filter(uploads.isAborted)).toStrictEqual([]);

  await uploads.succeed(A);
  await uploads.refuse(B, REFUSED);
  render(<Host queue={queue} Lines={Lines} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(within(getLine(B)).getByRole('alert').textContent).toBe(REFUSED);
});

test('the lines work in a dialog of `openModal()`', async () => {
  const { uploads, Lines, queue } = await setUp();
  const DialogHost = () => <Host queue={queue} Lines={Lines} />;
  render(
    <DirtyRegistryProvider>
      <ModalHost />
    </DirtyRegistryProvider>,
  );
  act(() => {
    void openModal(DialogHost, {}, { title: 'Upload files', size: 'lg' });
  });
  const dialog = await screen.findByRole('dialog', { name: 'Upload files' });

  add(queue, [A, B]);
  expect(dialog.contains(getLine(A))).toBe(true);
  expect(dialog.contains(getLine(B))).toBe(true);
  getBeside().focus();
  await uploads.succeed(A);
  await uploads.refuse(B, REFUSED);
  expect(queryLine(A)).toBeUndefined();
  expect(dialog.contains(within(getLine(B)).getByRole('alert'))).toBe(true);
  expect(document.activeElement).toBe(getBeside());

  await clickIn(B, REMOVE);
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  expect(screen.getByRole('dialog', { name: 'Upload files' })).toBe(dialog);
});

test('a line that goes with its focused button leaves the focus on the lines', async () => {
  const { Lines, queue } = await setUp();
  render(<Host queue={queue} Lines={Lines} />);
  add(queue, [A, B]);

  await clickIn(A, CANCEL);
  expect(document.activeElement).toBe(screen.getByRole('status'));
});

test('a line that goes does not take the focus from beside the lines', async () => {
  const { Lines, queue } = await setUp();
  render(<Host queue={queue} Lines={Lines} />);
  add(queue, [A]);
  within(getLine(A)).getByRole('button', { name: CANCEL }).focus();
  getBeside().focus();

  act(() => queue.getItems().forEach((item) => queue.cancel(item.key)));
  expect(document.activeElement).toBe(getBeside());
});
