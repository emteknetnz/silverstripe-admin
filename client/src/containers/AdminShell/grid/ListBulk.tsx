import { useState } from 'react';
import type { LightItem } from '../../../contract/types';
import { applyExtensions, useExtensions } from '../../../lib/modules/extensions';
import { isRowActions } from './ListGridRowActions';

/** A toolbar item or bulk action of a list: the shape of a row action, with its own click argument */
export type ListToolbarItem = {
  name: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
};
export type ListBulkAction = {
  name: string;
  label: string;
  onClick: (rows: readonly LightItem[]) => void;
  disabled?: boolean;
};

const isToolbarItems = (value: unknown): value is ListToolbarItem[] => isRowActions(value);
const isBulkActions = (value: unknown): value is ListBulkAction[] => isRowActions(value);

/**
 * The toolbar items and bulk actions of a list, from the extensions of the listed class.
 * Both are empty until every extension has loaded, so the core list never shows before a changed one.
 */
export const useListPoints = (
  extensionUrls: string[],
  list: unknown,
  coreBulkActions: ListBulkAction[],
  coreToolbarItems: ListToolbarItem[] = [],
) => {
  const extensions = useExtensions(extensionUrls);
  if (extensions === null) {
    return { toolbarItems: [], bulkActions: [] };
  }
  return {
    toolbarItems: applyExtensions<ListToolbarItem[]>(
      extensions,
      'updateListToolbar',
      coreToolbarItems,
      [list],
      isToolbarItems,
    ),
    bulkActions: applyExtensions(
      extensions,
      'updateBulkActions',
      coreBulkActions,
      [list],
      isBulkActions,
    ),
  };
};

/** The checked rows of the page shown, kept by ID */
export const useSelection = (items: LightItem[]) => {
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<number>>(new Set());
  const isChecked = (item: LightItem) => checkedIds.has(item.ID);
  const areAllChecked = items.length > 0 && items.every(isChecked);
  const toggle = (item: LightItem) => {
    const next = new Set(checkedIds);
    if (!next.delete(item.ID)) {
      next.add(item.ID);
    }
    setCheckedIds(next);
  };
  const toggleAll = () => {
    const next = new Set(checkedIds);
    for (const item of items) {
      if (areAllChecked) {
        next.delete(item.ID);
      } else {
        next.add(item.ID);
      }
    }
    setCheckedIds(next);
  };
  return {
    isChecked,
    areAllChecked,
    toggle,
    toggleAll,
    rows: items.filter(isChecked),
    clear: () => setCheckedIds(new Set()),
  };
};

export const ListToolbarItems = ({ items }: { items: ListToolbarItem[] }) => (
  <>
    {items.map((item) => (
      <button
        key={item.name}
        type="button"
        className="btn btn-secondary"
        disabled={item.disabled}
        onClick={() => item.onClick()}
      >
        {item.label}
      </button>
    ))}
  </>
);

export type ListBulkActionsProps = {
  actions: ListBulkAction[];
  /** The checked rows, in the order of the table */
  rows: readonly LightItem[];
};

/** The bulk buttons, which stay disabled while no row is checked */
export const ListBulkActions = ({ actions, rows }: ListBulkActionsProps) =>
  actions.length === 0 ? null : (
    <div className="list-grid__bulk">
      {actions.map((action) => (
        <button
          key={action.name}
          type="button"
          className="btn btn-secondary"
          disabled={action.disabled === true || rows.length === 0}
          onClick={() => action.onClick(rows)}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
