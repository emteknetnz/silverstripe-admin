import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Tree } from '../Tree';
import {
  answerRoutes,
  childrenRequest,
  createList,
  drag,
  findItem,
  getItem,
  LIST_URL,
  LOWER,
  MIDDLE,
  mockProperty,
  mockSize,
  readRequests,
  renderTree,
  restoreProperties,
  rootRequest,
  UPPER,
} from './treeHarness';

vi.mock('../../../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../lib/api/api')>()),
  callApi: vi.fn(),
}));

beforeEach(() => {
  mockSize(20000);
  mockProperty('getBoundingClientRect', {
    value: () => ({ top: 0, left: 0, width: 800, height: 100, right: 800, bottom: 100 }),
  });
});

afterEach(() => {
  cleanup();
  restoreProperties();
});

const dragItem = (from: string, to: string, clientY: number) =>
  drag(getItem(from), getItem(to), clientY);

const expectDraggable = (title: string) => {
  expect(getItem(title).getAttribute('draggable')).toBe('true');
};

/** Pages 1, 2 and 3, where page 2 has the children 21 and 22 */
const answerBranch = () => {
  const root = createList([1, 2, 3], { parents: [2] });
  const children = createList([21, 22]);
  answerRoutes([
    [rootRequest(), () => root],
    [childrenRequest(2), () => children],
  ]);
  return [...root.items, ...children.items];
};

const renderBranch = async ({ isOpen }: { isOpen: boolean }) => {
  const items = answerBranch();
  const onMove = vi.fn();
  renderTree({ onMove });
  await findItem('Page 1');
  if (isOpen) {
    fireEvent.click(screen.getByRole('button', { name: 'Expand Page 2' }));
    await findItem('Page 21');
  }
  const readItem = (id: number) => items.find((item) => item.ID === id);
  return { onMove, readItem };
};

type Position = 'before' | 'after' | 'inside';

const expectMove = (
  { onMove, readItem }: Awaited<ReturnType<typeof renderBranch>>,
  [draggedId, targetId, position]: [number, number, Position],
  { parentId = 0, posInSet = draggedId }: { parentId?: number; posInSet?: number } = {},
) => {
  expect(onMove).toHaveBeenCalledTimes(1);
  expect(onMove.mock.calls[0]).toEqual([
    expect.objectContaining({ id: draggedId, parentId, posInSet, item: readItem(draggedId) }),
    expect.objectContaining({ id: targetId, item: readItem(targetId) }),
    position,
  ]);
};

test.each([
  { from: 3, to: 1, clientY: UPPER, move: [3, 1, 'before'] as const },
  { from: 1, to: 3, clientY: LOWER, move: [1, 3, 'after'] as const },
  { from: 3, to: 2, clientY: UPPER, move: [3, 1, 'after'] as const },
  { from: 1, to: 3, clientY: MIDDLE, move: [1, 3, 'inside'] as const },
])(
  'a root item dragged from $from to $to at $clientY calls onMove with $move',
  async ({ from, to, clientY, move }) => {
    const branch = await renderBranch({ isOpen: false });
    await dragItem(`Page ${from}`, `Page ${to}`, clientY);
    expectMove(branch, [...move]);
    expect(readRequests()).toEqual([rootRequest()]);
  },
);

test.each([
  { from: 1, to: 21, clientY: LOWER, move: [1, 21, 'after'] as const, dragged: {} },
  { from: 3, to: 21, clientY: UPPER, move: [3, 21, 'before'] as const, dragged: {} },
  {
    from: 21,
    to: 1,
    clientY: UPPER,
    move: [21, 1, 'before'] as const,
    dragged: { parentId: 2, posInSet: 1 },
  },
])(
  'an item dragged into or out of an open branch from $from to $to calls onMove with $move',
  async ({ from, to, clientY, move, dragged }) => {
    const branch = await renderBranch({ isOpen: true });
    await dragItem(`Page ${from}`, `Page ${to}`, clientY);
    expectMove(branch, [...move], dragged);
  },
);

test('a drop on the item itself or on a descendant calls nothing', async () => {
  const branch = await renderBranch({ isOpen: true });
  expectDraggable('Page 1');
  expectDraggable('Page 2');

  await dragItem('Page 1', 'Page 1', MIDDLE);
  expect(await dragItem('Page 2', 'Page 21', MIDDLE)).toBe(false);
  expect(await dragItem('Page 2', 'Page 21', UPPER)).toBe(false);
  expect(branch.onMove).not.toHaveBeenCalled();

  expect(await dragItem('Page 1', 'Page 3', LOWER)).toBe(true);
  expectMove(branch, [1, 3, 'after']);
});

test('a drop that leaves the item where it is calls nothing', async () => {
  const branch = await renderBranch({ isOpen: true });
  expectDraggable('Page 1');
  expectDraggable('Page 21');

  await dragItem('Page 1', 'Page 2', UPPER);
  await dragItem('Page 21', 'Page 2', MIDDLE);
  expect(branch.onMove).not.toHaveBeenCalled();

  await dragItem('Page 22', 'Page 2', MIDDLE);
  expectMove(branch, [22, 2, 'inside'], { parentId: 2, posInSet: 2 });
});

test('a drop on the empty space of the tree calls nothing', async () => {
  const branch = await renderBranch({ isOpen: false });
  expectDraggable('Page 1');

  await drag(getItem('Page 1'), screen.getByRole('tree'), MIDDLE);
  expect(branch.onMove).not.toHaveBeenCalled();

  await dragItem('Page 1', 'Page 3', LOWER);
  expectMove(branch, [1, 3, 'after']);
});

test('a place before a first loaded item that is not the first of its branch is refused', async () => {
  const root = createList([1, 2], { parents: [2] });
  const children = createList([201, 202], { offset: 200, total: 202 });
  answerRoutes([
    [rootRequest({ at: '2' }), () => root],
    [childrenRequest(2, { at: '202' }), () => children],
  ]);
  const onMove = vi.fn();
  renderTree({ onMove, activeId: 202, ancestors: [2] });
  await findItem('Page 202');
  expectDraggable('Page 1');

  expect(await dragItem('Page 1', 'Page 201', UPPER)).toBe(false);
  expect(onMove).not.toHaveBeenCalled();

  expect(await dragItem('Page 1', 'Page 201', LOWER)).toBe(true);
  const items = [...root.items, ...children.items];
  expectMove({ onMove, readItem: (id) => items.find((item) => item.ID === id) }, [1, 201, 'after']);
});

test('rows are draggable only with onMove', async () => {
  const titles = ['Page 1', 'Page 2', 'Page 3', 'Page 21', 'Page 22'];
  await renderBranch({ isOpen: true });
  titles.forEach(expectDraggable);
  cleanup();

  answerBranch();
  const { container } = renderTree();
  await findItem('Page 1');
  fireEvent.click(screen.getByRole('button', { name: 'Expand Page 2' }));
  await findItem('Page 21');
  expect(container.querySelectorAll('[draggable="true"]')).toHaveLength(0);
});

test.each([
  { change: 'arrives', before: undefined, after: vi.fn() },
  { change: 'goes', before: vi.fn(), after: undefined },
])(
  'the rows stay, and none is draggable, when onMove $change after the first render',
  async ({ before, after }) => {
    answerBranch();
    const { container, rerender } = renderTree({ onMove: before });
    await findItem('Page 1');

    rerender(<Tree listUrl={LIST_URL} label="Pages" onMove={after} />);

    expect(screen.getAllByRole('treeitem')).toHaveLength(3);
    expect(container.querySelectorAll('[draggable="true"]')).toHaveLength(0);
  },
);
