import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { dragAndDropFeature, hotkeysCoreFeature, syncDataLoaderFeature } from '@headless-tree/core';
import { useTree } from '@headless-tree/react';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import { _t } from '../../../lib/i18n';
import { canDropAt, getMove } from './dropTarget';
import type { MovePosition } from './dropTarget';
import TreeItemRow from './TreeItemRow';
import { useTreeData } from './useTreeData';
import type { TreeItem, TreeItemNode } from './useTreeData';

export type TreeProps = {
  listUrl: string;
  label: string;
  queryKeyPrefix?: string[];
  /** Filter name to value, sent with every read */
  filter?: Record<string, string>;
  activeId?: number | null;
  /** The IDs from the root down to the parent of `activeId` */
  ancestors?: number[];
  /** Only with `selectionMode` `'none'` */
  onAction?: (item: TreeItem) => void;
  renderLabel?: (item: TreeItem) => ReactNode;
  selectionMode?: 'none' | 'single' | 'multiple';
  selectedIds?: number[];
  onSelectionChange?: (ids: number[], item: TreeItem) => void;
  /** Items are draggable only when this is present at the first render */
  onMove?: (dragged: TreeItemNode, target: TreeItemNode, position: MovePosition) => void;
};

const ROW_HEIGHT = 32;
const ROOT_KEY = 'root';
// In step with the indent of a row in Tree.css, `--ss-space-3` in pixels
const INDENT = 20;

// The library asks for the data of its root, and of an item that it still holds after the row has gone
const PLACEHOLDER: TreeItemNode = {
  id: 0,
  title: '',
  level: 0,
  hasChildren: true,
  isExpanded: true,
  isLoading: false,
  posInSet: 1,
  setSize: 1,
  parentId: 0,
  item: { ID: 0, Title: '', meta: { hasChildren: true } },
};

/** A hierarchy resource as a virtualised tree. The container's height is `--tree-height` */
export const Tree = ({
  listUrl,
  label,
  queryKeyPrefix,
  filter,
  activeId = null,
  ancestors,
  onAction,
  renderLabel,
  selectionMode = 'none',
  selectedIds = [],
  onSelectionChange,
  onMove,
}: TreeProps) => {
  const { nodes, expand, collapse, loadMore, isLoading, error } = useTreeData({
    listUrl,
    queryKeyPrefix,
    filter,
    activeId,
    ancestors,
  });
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const scrollToRowRef = useRef<(id: string) => void>(() => {});
  // Held from the first render, because the library reads `features` only when it creates the tree
  const [hasDragAndDrop] = useState(onMove !== undefined);

  // The library rebuilds when `expandedKeys` is a new array, so it must only change with the rows
  const { nodeByKey, childKeys, expandedKeys } = useMemo(() => {
    const byKey = new Map<string, TreeItemNode>();
    const children = new Map<string, string[]>();
    const expanded: string[] = [];
    nodes.forEach((node) => {
      if ('type' in node) {
        return;
      }
      const key = String(node.id);
      const parentKey = node.parentId === 0 ? ROOT_KEY : String(node.parentId);
      byKey.set(key, node);
      children.set(parentKey, [...(children.get(parentKey) ?? []), key]);
      if (node.isExpanded) {
        expanded.push(key);
      }
    });
    return { nodeByKey: byKey, childKeys: children, expandedKeys: expanded };
  }, [nodes]);

  const tree = useTree<TreeItemNode>({
    rootItemId: ROOT_KEY,
    features: hasDragAndDrop
      ? [syncDataLoaderFeature, hotkeysCoreFeature, dragAndDropFeature]
      : [syncDataLoaderFeature, hotkeysCoreFeature],
    indent: INDENT,
    // The default refuses a drop onto an item without children
    canDrop: (_items, target) => canDropAt(target),
    onDrop: (items, target) => {
      const dragged = items[0].getItemData();
      const move = getMove(dragged, target);
      if (move) {
        onMove?.(dragged, move.target, move.position);
      }
    },
    dataLoader: {
      getItem: (key) => nodeByKey.get(key) ?? PLACEHOLDER,
      getChildren: (key) => childKeys.get(key) ?? [],
    },
    getItemName: (item) => item.getItemData().title,
    isItemFolder: (item) => item.getItemData().hasChildren,
    state: { expandedItems: expandedKeys },
    // Only the library's keys come through here
    setExpandedItems: (updater) => {
      const next = typeof updater === 'function' ? updater(expandedKeys) : updater;
      next.filter((key) => !expandedKeys.includes(key)).forEach((key) => expand(Number(key)));
      expandedKeys.filter((key) => !next.includes(key)).forEach((key) => collapse(Number(key)));
    },
    scrollToItem: (item) => scrollToRowRef.current(item.getId()),
  });

  const setContainer = useCallback(
    (element: HTMLDivElement | null) => {
      scrollRef.current = element;
      tree.registerElement(element);
    },
    [tree],
  );

  const focusedKey = tree.getState().focusedItem;
  const focusedIndex = nodes.findIndex(
    (node) => !('type' in node) && String(node.id) === focusedKey,
  );
  // The React Compiler cannot memoise the virtualiser, so it skips this component
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: nodes.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
    useFlushSync: false,
    getItemKey: (index) => {
      const node = nodes[index];
      return 'type' in node ? `loadMore-${node.parentId}` : node.id;
    },
    // A virtualised-out row would lose DOM focus, so the focused row stays rendered
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      return focusedIndex < 0 || indexes.includes(focusedIndex)
        ? indexes
        : [...indexes, focusedIndex].sort((a, b) => a - b);
    },
  });

  useEffect(() => {
    scrollToRowRef.current = (key) => {
      const index = nodes.findIndex((node) => !('type' in node) && String(node.id) === key);
      if (index >= 0) {
        virtualizer.scrollToIndex(index);
      }
    };
  }, [nodes, virtualizer]);

  // Once for each active item, so that a later read never moves the tree from where the user scrolled
  const revealedRef = useRef<number | null>(null);
  useEffect(() => {
    const index = nodes.findIndex((node) => !('type' in node) && node.id === activeId);
    if (index >= 0 && revealedRef.current !== activeId) {
      revealedRef.current = activeId;
      virtualizer.scrollToIndex(index);
    }
  }, [nodes, activeId, virtualizer]);

  const isSelecting = selectionMode !== 'none';

  const chooseNode = (node: TreeItemNode) => {
    if (selectionMode === 'single') {
      onSelectionChange?.([node.id], node.item);
      return;
    }
    const ids = selectedIds.includes(node.id)
      ? selectedIds.filter((id) => id !== node.id)
      : [...selectedIds, node.id];
    onSelectionChange?.(ids, node.item);
  };

  // A click never closes a branch: only the expand button does
  const activateNode = (node: TreeItemNode) => {
    onAction?.(node.item);
    if (node.hasChildren) {
      expand(node.id);
    }
  };

  return (
    <>
      {error && <p role="alert">{error.message}</p>}
      <div
        {...tree.getContainerProps(label)}
        ref={setContainer}
        className="tree"
        aria-busy={isLoading || undefined}
        aria-multiselectable={selectionMode === 'multiple' ? true : undefined}
      >
        {hasDragAndDrop && (
          // Sticky, because the library measures the line from the visible top of the tree
          <div className="tree__dragline-anchor">
            <div className="tree__dragline" style={tree.getDragLineStyle(-1, 0) as CSSProperties} />
          </div>
        )}
        <div className="tree__rows" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((row) => {
            const node = nodes[row.index];
            const style = {
              '--tree-level': node.level - 1,
              transform: `translateY(${row.start}px)`,
              height: row.size,
            } as CSSProperties;
            if ('type' in node) {
              return (
                <div
                  key={row.key}
                  role="treeitem"
                  aria-level={node.level}
                  aria-selected={isSelecting ? false : undefined}
                  className="tree__row"
                  style={style}
                >
                  <span className="tree__toggle" />
                  <button type="button" onClick={() => loadMore(node.parentId)}>
                    {_t('Admin.TREE_LOAD_MORE', 'Load more')}
                  </button>
                </div>
              );
            }
            return (
              <TreeItemRow
                key={row.key}
                node={node}
                item={tree.getItemInstance(String(node.id))}
                style={style}
                label={renderLabel ? renderLabel(node.item) : node.title}
                isCurrent={node.id === activeId}
                isSelected={isSelecting ? selectedIds.includes(node.id) : undefined}
                isDraggable={hasDragAndDrop && onMove !== undefined}
                onClick={() => (isSelecting ? chooseNode(node) : activateNode(node))}
                onToggle={() => (node.isExpanded ? collapse(node.id) : expand(node.id))}
              />
            );
          })}
        </div>
      </div>
    </>
  );
};
