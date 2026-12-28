import { createTree, syncDataLoaderFeature } from '@headless-tree/core';
import type { DragTarget, ItemInstance } from '@headless-tree/core';
import { expect, test } from 'vitest';
import { canDropAt, getMove } from '../dropTarget';
import type { TreeItemNode } from '../useTreeData';

const createNode = (
  id: number,
  parentId: number,
  posInSet: number,
  overrides: Partial<TreeItemNode> = {},
): TreeItemNode => ({
  id,
  title: `Page ${id}`,
  level: parentId === 0 ? 1 : 2,
  hasChildren: false,
  isExpanded: false,
  isLoading: false,
  posInSet,
  setSize: 3,
  parentId,
  item: { ID: id, Title: `Page ${id}`, meta: { hasChildren: false } },
  ...overrides,
});

const rootData = createNode(0, 0, 1, { level: 0, hasChildren: true, isExpanded: true });
const node1 = createNode(1, 0, 1);
const node2 = createNode(2, 0, 2, { hasChildren: true, isExpanded: true });
const node3 = createNode(3, 0, 3);
const node21 = createNode(21, 2, 1);
const node22 = createNode(22, 2, 2);
const node23 = createNode(23, 2, 3);
const node201 = createNode(201, 2, 201, { setSize: 202 });
const node202 = createNode(202, 2, 202, { setSize: 202 });

/** A library tree of pages 1, 2 and 3, with page 2 open on the given children */
const createPageTree = (children: TreeItemNode[] = [node21, node22, node23]) => {
  const nodes = new Map([node1, node2, node3, ...children].map((node) => [String(node.id), node]));
  const childKeys = new Map([
    ['root', ['1', '2', '3']],
    ['2', children.map((node) => String(node.id))],
  ]);
  const tree = createTree<TreeItemNode>({
    rootItemId: 'root',
    features: [syncDataLoaderFeature],
    dataLoader: {
      getItem: (key) => nodes.get(key) ?? rootData,
      getChildren: (key) => childKeys.get(key) ?? [],
    },
    getItemName: (item) => item.getItemData().title,
    isItemFolder: (item) => item.getItemData().hasChildren,
    initialState: { expandedItems: ['2'] },
  });
  tree.setMounted(true);
  tree.rebuildTree();
  return {
    root: tree.getRootItem(),
    item: (id: number) => tree.getItemInstance(String(id)),
  };
};

type PageTree = ReturnType<typeof createPageTree>;

// `childIndex` counts the dragged item and `insertionIndex` does not
const ordered = (
  item: ItemInstance<TreeItemNode>,
  childIndex: number,
  insertionIndex: number,
): DragTarget<TreeItemNode> => ({
  item,
  childIndex,
  insertionIndex,
  dragLineIndex: 0,
  dragLineLevel: 0,
});

test.each([
  { name: 'on a leaf', dragged: node1, over: 3, target: node3 },
  { name: 'on its parent, as the second child', dragged: node22, over: 2, target: node2 },
])('a drop $name is a move inside it', ({ dragged, over, target }) => {
  const { item } = createPageTree();
  expect(getMove(dragged, { item: item(over) })).toEqual({ target, position: 'inside' });
});

test.each([
  {
    name: 'from below',
    dragged: node3,
    drop: ({ root }: PageTree) => ordered(root, 1, 1),
    target: node1,
  },
  {
    name: 'from above, to the middle',
    dragged: node1,
    drop: ({ root }: PageTree) => ordered(root, 2, 1),
    target: node2,
  },
  {
    name: 'from above, to the end',
    dragged: node1,
    drop: ({ root }: PageTree) => ordered(root, 3, 2),
    target: node3,
  },
  {
    name: 'to the end of another branch',
    dragged: node1,
    drop: ({ item }: PageTree) => ordered(item(2), 3, 3),
    target: node23,
  },
])('a drop between items $name is a move after the sibling above', ({ dragged, drop, target }) => {
  expect(getMove(dragged, drop(createPageTree()))).toEqual({ target, position: 'after' });
});

test.each([
  {
    name: 'the root',
    dragged: node3,
    drop: ({ root }: PageTree) => ordered(root, 0, 0),
    target: node1,
  },
  {
    name: 'another branch',
    dragged: node1,
    drop: ({ item }: PageTree) => ordered(item(2), 0, 0),
    target: node21,
  },
])('a drop at the start of $name is a move before its first item', ({ dragged, drop, target }) => {
  expect(getMove(dragged, drop(createPageTree()))).toEqual({ target, position: 'before' });
});

test.each([
  {
    name: 'above itself',
    dragged: node2,
    drop: ({ root }: PageTree) => ordered(root, 1, 1),
  },
  {
    name: 'below itself',
    dragged: node2,
    drop: ({ root }: PageTree) => ordered(root, 2, 1),
  },
  {
    name: 'first, where it is already first',
    dragged: node1,
    drop: ({ root }: PageTree) => ordered(root, 0, 0),
  },
  {
    name: 'last, where it is already last',
    dragged: node3,
    drop: ({ root }: PageTree) => ordered(root, 3, 2),
  },
  {
    name: 'inside its parent, where it is already first',
    dragged: node21,
    drop: ({ item }: PageTree) => ({ item: item(2) }),
  },
])('a drop $name is not a move', ({ dragged, drop }) => {
  expect(getMove(dragged, drop(createPageTree()))).toBeNull();
});

test('a drop of an only child below itself is not a move', () => {
  const { item } = createPageTree([node21]);
  expect(getMove(node21, ordered(item(2), 1, 0))).toBeNull();
});

test('a drop on the empty space is not a move, though the place is allowed', () => {
  const { root } = createPageTree();
  expect(getMove(node2, { item: root })).toBeNull();
  expect(canDropAt({ item: root })).toBe(true);
});

test('only the place before a first loaded item with posInSet above 1 is refused', () => {
  const partial = createPageTree([node201, node202]);
  expect(canDropAt(ordered(partial.item(2), 0, 0))).toBe(false);
  expect(canDropAt(ordered(partial.item(2), 1, 1))).toBe(true);
  expect(canDropAt({ item: partial.item(2) })).toBe(true);

  const whole = createPageTree();
  expect(canDropAt(ordered(whole.item(2), 0, 0))).toBe(true);
  expect(canDropAt(ordered(whole.root, 0, 0))).toBe(true);
});
