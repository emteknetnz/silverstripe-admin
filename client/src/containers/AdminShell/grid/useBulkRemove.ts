import { useState, type MutableRefObject, type RefObject } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { LightItem } from '../../../contract/types';
import { callApi } from '../../../lib/api/api';
import { _t, inject } from '../../../lib/i18n';
import type { Column } from './ListTable';
import type { ListBulkAction } from './ListBulk';
import { toErrorMessages, toRowLabel } from './listText';

export type BulkRemoveOptions = {
  list: string;
  columns: Column[];
  remove: 'delete' | 'unlink';
  /** The editor's function that drops the editable fields of rows that are gone */
  forgetRows: MutableRefObject<(ids: number[]) => void>;
  clearSelection: () => void;
  captionRef: RefObject<HTMLElement | null>;
  /** The key of the button to focus after the next render */
  pendingFocusRef: MutableRefObject<string | null>;
  setStatus: (text: string) => void;
  setRemoveErrors: (messages: string[]) => void;
  /** How many rows are checked; the ask ends when none is */
  selectedCount: number;
};

/** The bulk remove of a relation grid: "Unlink selected" at once, "Delete selected" after an in-place ask */
export const useBulkRemove = ({
  list,
  columns,
  remove,
  forgetRows,
  clearSelection,
  captionRef,
  pendingFocusRef,
  setStatus,
  setRemoveErrors,
  selectedCount,
}: BulkRemoveOptions) => {
  const queryClient = useQueryClient();
  const [isAsking, setIsAsking] = useState(false);

  // The bulk buttons are disabled with no row checked, so Cancel could not be used
  if (isAsking && selectedCount === 0) {
    setIsAsking(false);
  }

  const removeRows = async (rows: readonly LightItem[]) => {
    setRemoveErrors([]);
    const results = await Promise.allSettled(
      rows.map((item) => callApi('DELETE', `${list}/${item.ID}`)),
    );
    const failures: string[] = [];
    forgetRows.current(
      rows.filter((_row, index) => results[index].status === 'fulfilled').map(({ ID }) => ID),
    );
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        const [message] = toErrorMessages(
          result.reason instanceof Error ? result.reason : new Error(String(result.reason)),
        );
        failures.push(
          inject(_t('RelationGrid.BULK_FAILED_ROW', '{label}: {message}'), {
            label: toRowLabel(rows[index], columns),
            message,
          }),
        );
      }
    });
    const removed = rows.length - failures.length;
    setRemoveErrors(failures);
    // When every row failed, the selection and the ask stay so the focused button stays enabled
    if (removed > 0) {
      clearSelection();
      setIsAsking(false);
    }
    await queryClient.invalidateQueries({ queryKey: ['list', list] });
    if (removed > 0) {
      captionRef.current?.focus();
      setStatus(
        inject(
          remove === 'unlink'
            ? _t('RelationGrid.BULK_UNLINKED', 'Unlinked {count} items')
            : _t('RelationGrid.BULK_DELETED', 'Deleted {count} items'),
          { count: String(removed) },
        ),
      );
    }
  };

  const label =
    remove === 'unlink'
      ? _t('RelationGrid.UNLINK_SELECTED', 'Unlink selected')
      : _t('RelationGrid.DELETE_SELECTED', 'Delete selected');

  const coreAction: ListBulkAction = {
    name: 'remove',
    label,
    onClick: (rows) => {
      if (remove === 'unlink') {
        void removeRows(rows);
        return;
      }
      setRemoveErrors([]);
      setIsAsking(true);
      pendingFocusRef.current = 'bulk:cancel';
    },
  };

  const askActions: ListBulkAction[] = [
    {
      name: 'confirm',
      label: _t('RelationGrid.CONFIRM_DELETE_SELECTED', 'Confirm delete selected'),
      onClick: (rows) => void removeRows(rows),
    },
    {
      name: 'cancel',
      label: _t('SilverStripe\\Forms\\GridField\\GridFieldDetailForm.CancelBtn', 'Cancel'),
      onClick: () => {
        setRemoveErrors([]);
        setIsAsking(false);
        pendingFocusRef.current = 'bulk:remove';
      },
    },
  ];

  return { isAsking, coreAction, askActions };
};
