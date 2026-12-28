import type { CSSProperties, ReactNode } from 'react';
import type { ItemInstance } from '@headless-tree/core';
import StatusBadge from '../../../components/StatusBadge/StatusBadge';
import { _t, inject } from '../../../lib/i18n';
import { getStatusLabel } from '../../../lib/modules/statusLabel';
import type { TreeItemNode } from './useTreeData';

export type TreeItemRowProps = {
  node: TreeItemNode;
  item: ItemInstance<TreeItemNode>;
  style: CSSProperties;
  label: ReactNode;
  isCurrent: boolean;
  /** Absent when the tree has no selection */
  isSelected?: boolean;
  isDraggable: boolean;
  onClick: () => void;
  onToggle: () => void;
};

const TreeItemRow = ({
  node,
  item,
  style,
  label,
  isCurrent,
  isSelected,
  isDraggable,
  onClick,
  onToggle,
}: TreeItemRowProps) => {
  const { status } = node.item.meta;
  const toggleName = node.isExpanded
    ? _t('Admin.TREE_COLLAPSE', 'Collapse {title}')
    : _t('Admin.TREE_EXPAND', 'Expand {title}');

  // The library's props count positions among the loaded items, always set aria-selected and toggle on click
  return (
    <div
      {...item.getProps()}
      draggable={isDraggable}
      className="tree__row"
      style={style}
      aria-level={node.level}
      aria-posinset={node.posInSet}
      aria-setsize={node.setSize}
      aria-expanded={node.hasChildren ? node.isExpanded : undefined}
      aria-selected={isSelected}
      aria-current={isCurrent ? 'true' : undefined}
      aria-busy={node.isLoading || undefined}
      onClick={() => {
        item.setFocused();
        onClick();
      }}
      onFocus={() => item.setFocused()}
    >
      {node.hasChildren ? (
        <button
          type="button"
          tabIndex={-1}
          className={`tree__toggle tree__toggle--${node.isExpanded ? 'open' : 'closed'}`}
          aria-label={inject(toggleName, { title: node.title })}
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
        />
      ) : (
        <span className="tree__toggle" />
      )}
      {label}
      {status && status !== 'published' && (
        <StatusBadge
          status={status === 'draft' || status === 'modified' ? status : undefined}
          text={getStatusLabel(status)}
        />
      )}
    </div>
  );
};

export default TreeItemRow;
