import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import PropTypes from 'prop-types';
import { AssistiveTreeDescription, useTree } from '@headless-tree/react';
import {
  dragAndDropFeature,
  hotkeysCoreFeature,
  keyboardDragAndDropFeature,
  syncDataLoaderFeature,
} from '@headless-tree/core';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import { useTreeData, ROOT_ID } from './useTreeData';

const ROW_HEIGHT = 32;
const TREE_ROOT = 'root';

const HeadlessTree = ({
  listUrl, label, queryKeyPrefix, activeId, ancestors, onAction, renderLabel, onMove,
  selectionMode = 'none', selectedIds = [], onSelectionChange,
}) => {
  const { nodes, expand, collapse, loadMore, isLoading, error } = useTreeData({
    listUrl, queryKeyPrefix, activeId, ancestors,
  });
  const scrollRef = useRef(null);
  const virtualizerRef = useRef(null);
  const treeRef = useRef(null);

  const { nodeById, childIds, expandedIds } = useMemo(() => {
    const byId = { [TREE_ROOT]: {} };
    const children = { [TREE_ROOT]: [] };
    nodes.filter((node) => !node.type).forEach((node) => {
      byId[node.id] = node;
      const key = node.parentId === ROOT_ID ? TREE_ROOT : node.parentId;
      children[key] = [...(children[key] || []), node.id];
    });
    return { nodeById: byId, childIds: children, expandedIds: nodes.filter((node) => node.isExpanded).map((node) => node.id) };
  }, [nodes]);

  // The drag and drop features come only with onMove, so a picker's items are never draggable
  const features = onMove
    ? [syncDataLoaderFeature, hotkeysCoreFeature, dragAndDropFeature, keyboardDragAndDropFeature]
    : [syncDataLoaderFeature];

  const isSelecting = selectionMode === 'single' || selectionMode === 'multiple';
  const chooseNode = (node) => {
    if (!onSelectionChange) {
      return;
    }
    if (selectionMode === 'single') {
      onSelectionChange([node.id]);
    } else {
      onSelectionChange(selectedIds.includes(node.id) ? selectedIds.filter((id) => id !== node.id) : [...selectedIds, node.id]);
    }
  };

  const syncExpanded = (next) => {
    next.filter((id) => !expandedIds.includes(id)).forEach(expand);
    expandedIds.filter((id) => !next.includes(id)).forEach(collapse);
  };

  // Turns the library's drop target into the dragged node, a target node and a position
  const handleDrop = async (draggedId, target) => {
    const dragged = nodeById[draggedId];
    if (!dragged || !onMove) {
      return;
    }
    if (!('childIndex' in target)) {
      await onMove(dragged, nodeById[target.item.getId()], 'inside');
      return;
    }
    const siblings = target.item.getChildren().filter((child) => child.getId() !== draggedId);
    if (target.insertionIndex > 0) {
      await onMove(dragged, nodeById[siblings[target.insertionIndex - 1].getId()], 'after');
    } else if (siblings.length) {
      await onMove(dragged, nodeById[siblings[0].getId()], 'before');
    }
  };

  const tree = useTree({
    rootItemId: TREE_ROOT,
    features,
    dataLoader: { getItem: (id) => nodeById[id], getChildren: (id) => childIds[id] || [] },
    getItemName: (item) => item.getItemData().title,
    isItemFolder: (item) => item.getItemData().hasChildren,
    state: { expandedItems: expandedIds },
    setExpandedItems: syncExpanded,
    onPrimaryAction: (item) => (isSelecting ? chooseNode(item.getItemData()) : onAction && onAction(item.getItemData().item)),
    // The default only drops into a folder, but any page can take a first child. The library itself refuses
    // a drop onto the dragged item or one of its descendants.
    canDrop: () => true,
    onDrop: (items, target) => handleDrop(items[0].getId(), target),
    scrollToItem: (item) => virtualizerRef.current
      && virtualizerRef.current.scrollToIndex(nodes.findIndex((node) => node.id === item.getId())),
  });

  treeRef.current = tree;
  const containerProps = tree.getContainerProps(label);
  const setContainer = useCallback((element) => {
    scrollRef.current = element;
    treeRef.current.registerElement(element);
  }, []);

  const focusedId = tree.getState().focusedItem;
  const focusedIndex = nodes.findIndex((node) => node.id === focusedId);
  const virtualizer = useVirtualizer({
    count: nodes.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
    useFlushSync: false,
    getItemKey: (index) => (nodes[index].type ? `loadMore-${nodes[index].parentId}` : nodes[index].id),
    // A virtualised-out row would lose DOM focus, so the focused row stays rendered
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      return focusedIndex < 0 || indexes.includes(focusedIndex)
        ? indexes
        : [...indexes, focusedIndex].sort((a, b) => a - b);
    },
  });
  virtualizerRef.current = virtualizer;

  const hasRevealed = useRef(false);
  useEffect(() => {
    const activeIndex = nodes.findIndex((node) => node.id === activeId);
    if (activeId && activeIndex >= 0 && !hasRevealed.current) {
      hasRevealed.current = true;
      virtualizer.scrollToIndex(activeIndex);
    }
  }, [nodes, activeId]);

  const handleKeyDown = (event) => {
    // With drag and drop the library binds the arrow keys, Home and End, and Enter while dragging
    if (onMove && event.key !== 'Enter') {
      return;
    }
    const focusedItem = tree.getFocusedItem();
    if (event.target !== focusedItem.getElement()) {
      return;
    }
    const isFolder = focusedItem.isFolder();
    const focus = (target) => {
      if (target) {
        target.setFocused();
        tree.updateDomFocus();
      }
    };
    const items = tree.getItems();
    const handlers = {
      ArrowDown: () => focus(focusedItem.getItemBelow()),
      ArrowUp: () => focus(focusedItem.getItemAbove()),
      ArrowRight: () => {
        if (!isFolder) {
          return;
        }
        if (focusedItem.isExpanded()) {
          focus(focusedItem.getChildren()[0]);
        } else {
          focusedItem.expand();
        }
      },
      ArrowLeft: () => {
        if (isFolder && focusedItem.isExpanded()) {
          focusedItem.collapse();
        } else if (focusedItem.getItemMeta().level > 0) {
          focus(focusedItem.getParent());
        }
      },
      Home: () => focus(items[0]),
      End: () => focus(items[items.length - 1]),
      Enter: () => (isSelecting ? chooseNode(nodeById[focusedItem.getId()]) : onAction && onAction(nodeById[focusedItem.getId()].item)),
    };
    if (handlers[event.key]) {
      event.preventDefault();
      handlers[event.key]();
    }
  };

  if (error) {
    return <p role="alert">{error.message}</p>;
  }

  return (
    <div
      {...containerProps}
      ref={setContainer}
      className="tree"
      aria-label={label}
      aria-busy={isLoading || undefined}
      aria-multiselectable={selectionMode === 'multiple' ? 'true' : undefined}
      onKeyDown={handleKeyDown}
    >
      {onMove && <AssistiveTreeDescription tree={tree} />}
      <div className="tree__rows" style={{ height: virtualizer.getTotalSize() }}>
        {onMove && <div className="tree__dragline" style={tree.getDragLineStyle()} />}
        {virtualizer.getVirtualItems().map((row) => {
          const node = nodes[row.index];
          const rowStyle = { '--tree-level': node.level - 1, transform: `translateY(${row.start}px)`, height: row.size };
          if (node.type === 'loadMore') {
            return (
              <div key={row.key} role="treeitem" aria-level={node.level} className="tree__row" style={rowStyle}>
                <button type="button" onClick={() => loadMore(node.parentId)}>Load more</button>
              </div>
            );
          }
          const item = tree.getItemInstance(node.id);
          return (
            <div
              {...item.getProps()}
              key={row.key}
              aria-level={node.level}
              aria-posinset={node.posInSet}
              aria-setsize={node.setSize}
              aria-expanded={node.hasChildren ? node.isExpanded : undefined}
              {...(isSelecting ? {
                'aria-selected': String(selectedIds.includes(node.id)),
                // Replaces the library's click, which would also toggle the branch: the toggle is its own target here
                onClick: () => {
                  item.setFocused();
                  chooseNode(node);
                },
              } : {})}
              aria-current={node.id === activeId ? 'true' : undefined}
              aria-busy={node.isLoading || undefined}
              onFocus={() => item.setFocused()}
              className={`tree__row tree__row--${node.item.meta.status || 'unknown'}`}
              style={rowStyle}
            >
              <span
                aria-hidden="true"
                onClick={isSelecting && node.hasChildren ? (event) => {
                  event.stopPropagation();
                  if (node.isExpanded) {
                    item.collapse();
                  } else {
                    item.expand();
                  }
                } : undefined}
                className={`tree__toggle${node.hasChildren ? ` tree__toggle--${node.isExpanded ? 'open' : 'closed'}` : ''}`}
              />
              {renderLabel ? renderLabel(node.item) : node.title}
            </div>
          );
        })}
      </div>
    </div>
  );
};

HeadlessTree.propTypes = {
  listUrl: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  queryKeyPrefix: PropTypes.array,
  activeId: PropTypes.number,
  ancestors: PropTypes.arrayOf(PropTypes.number),
  onAction: PropTypes.func,
  renderLabel: PropTypes.func,
  onMove: PropTypes.func,
  selectionMode: PropTypes.oneOf(['none', 'single', 'multiple']),
  selectedIds: PropTypes.arrayOf(PropTypes.number),
  onSelectionChange: PropTypes.func,
};


export default HeadlessTree;
