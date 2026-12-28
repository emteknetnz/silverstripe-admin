import type { DragTarget } from '@headless-tree/core';
import type { TreeItemNode } from './useTreeData';

export type MovePosition = 'before' | 'after' | 'inside';

export type Move = { target: TreeItemNode; position: MovePosition };

/** False only before a first loaded item that is not the first of its branch */
export const canDropAt = (target: DragTarget<TreeItemNode>) => {
  if (!('childIndex' in target) || target.insertionIndex > 0) {
    return true;
  }
  const first = target.item.getChildren()[0];
  return !first || first.getItemData().posInSet === 1;
};

/** The move that a drop asks for, or null when the drop is not a move */
export const getMove = (dragged: TreeItemNode, target: DragTarget<TreeItemNode>): Move | null => {
  const parent = target.item.getItemData();
  if (!('childIndex' in target)) {
    // The library reports a drop on the empty space of the container as its root item, which has the ID 0
    const isUnchanged = dragged.parentId === parent.id && dragged.posInSet === 1;
    return parent.id === 0 || isUnchanged ? null : { target: parent, position: 'inside' };
  }
  const children = target.item.getChildren().map((child) => child.getItemData());
  const siblings = children.filter((child) => child.id !== dragged.id);
  const from = children.findIndex((child) => child.id === dragged.id);
  // `insertionIndex` does not count the dragged item, so an unchanged place has its index among the children
  if (siblings.length === 0 || from === target.insertionIndex) {
    return null;
  }
  return target.insertionIndex > 0
    ? { target: siblings[target.insertionIndex - 1], position: 'after' }
    : { target: siblings[0], position: 'before' };
};
