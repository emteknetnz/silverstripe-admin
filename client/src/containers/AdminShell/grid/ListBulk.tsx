import { useState } from 'react';
import type { LightItem } from '../../../contract/types';
import { applyExtensions, useExtensions } from '../../../lib/modules/extensions';
import { isRowActions } from './ListGridRowActions';
import { settleAction, type ListContext } from './ListContext';
import type { ListCellItem } from './ListTable';

/** A toolbar item or bulk action of a list: the shape of a row action, with its own click argument */
export type ListToolbarItem = {
  name: string;
  label: string;
  onClick: () => void | Promise<void | false>;
  disabled?: boolean;
};
export type ListBulkAction = {
  name: string;
  label: string;
  onClick: (rows: readonly LightItem[]) => void | Promise<void | false>;
  disabled?: boolean;
};

const isToolbarItems = (value: unknown): value is ListToolbarItem[] => isRowActions(value);
const isBulkActions = (value: unknown): value is ListBulkAction[] => isRowActions(value);

const isCellItems = (value: unknown): value is ListCellItem[] =>
  Array.isArray(value) &&
  value.every(
    (item: unknown) =>
      typeof item === 'object' &&
      item !== null &&
      'name' in item &&
      typeof item.name === 'string' &&
      'content' in item,
  );

/**
 * The toolbar items and bulk actions of a list, from the extensions of the listed class.
 * Both are empty until every extension has loaded, so the core list never shows before a changed one.
 * A list whose host gives no `coreBulkActions` has none, and no extension adds one.
 * The table points apply the list's own extensions too; a read-only grid passes `hasTablePoints` false.
 */
export const useListPoints = (
  extensionUrls: string[],
  list: unknown,
  context: ListContext,
  coreBulkActions: ListBulkAction[] | undefined,
  coreToolbarItems: ListToolbarItem[] = [],
  hasTablePoints = true,
) => {
  const extensions = useExtensions(extensionUrls);
  if (extensions === null) {
    return { toolbarItems: [], bulkActions: [], rowStart: undefined, afterRows: [] };
  }
  return {
    rowStart: hasTablePoints
      ? (row: LightItem) =>
          applyExtensions<ListCellItem[]>(
            extensions,
            'updateListRowStart',
            [],
            [row, context],
            isCellItems,
          )
      : undefined,
    afterRows: hasTablePoints
      ? applyExtensions<ListCellItem[]>(
          extensions,
          'updateListAfterRows',
          [],
          [context],
          isCellItems,
        )
      : [],
    toolbarItems: applyExtensions<ListToolbarItem[]>(
      extensions,
      'updateListToolbar',
      coreToolbarItems,
      [list, context],
      isToolbarItems,
    ),
    bulkActions:
      coreBulkActions === undefined
        ? []
        : applyExtensions(
            extensions,
            'updateBulkActions',
            coreBulkActions,
            [list, context],
            isBulkActions,
          ),
  };
};

/** The checked rows of the page shown, kept by ID. A new `resetKey` unchecks them all */
export const useSelection = (items: LightItem[], resetKey = '') => {
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<number>>(new Set());
  const [checkedKey, setCheckedKey] = useState(resetKey);
  // Set during render, so no frame shows the old selection against the new key
  if (checkedKey !== resetKey) {
    setCheckedKey(resetKey);
    setCheckedIds(new Set());
  }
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

export const ListToolbarItems = ({
  items,
  context,
}: {
  items: ListToolbarItem[];
  context: ListContext;
}) => (
  <>
    {items.map((item) => (
      <button
        key={item.name}
        type="button"
        className="btn btn-secondary"
        disabled={item.disabled}
        onClick={() => void settleAction(item.onClick(), context)}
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
  context: ListContext;
  /** Called with each button's action name and element, so a grid can move focus to one */
  registerButton?: (name: string, element: HTMLButtonElement | null) => void;
};

/** The bulk buttons, which stay disabled while no row is checked */
export const ListBulkActions = ({
  actions,
  rows,
  context,
  registerButton,
}: ListBulkActionsProps) =>
  actions.length === 0 ? null : (
    <div className="list-grid__bulk">
      {actions.map((action) => (
        <button
          key={action.name}
          ref={(element) => registerButton?.(action.name, element)}
          type="button"
          className="btn btn-secondary"
          disabled={action.disabled === true || rows.length === 0}
          onClick={() => void settleAction(action.onClick(rows), context, true)}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
