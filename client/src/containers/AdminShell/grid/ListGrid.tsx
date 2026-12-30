import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiRoot, LightItem } from '../../../contract/types';
import { callApi } from '../../../lib/api/api';
import { _t, inject } from '../../../lib/i18n';
import { toErrorMessages, toRowLabel } from './listText';
import { ListGridRowActions, type RowAction } from './ListGridRowActions';
import { ListBulkActions, useListPoints, useSelection, type ListBulkAction } from './ListBulk';
import { useListContext } from './ListContext';
import { ListTable, toCellText, type Column } from './ListTable';
import { useList, useUrlListState } from './useList';
import { ListToolbar } from './ListToolbar';
import { useListExportPrint } from './ListExportPrint';

const PAGE_SIZE = 20;

export type ListGridProps = {
  title: string;
  listUrl: string;
  columns: Column[];
  /** The router path of the resource, which the edit pages sit under */
  editPath: string;
  /** The resource address, `<module>/<resource>` */
  resource: string;
  /** The API root's resource entry of the list, which holds the list's extensions */
  list: ApiRoot['modules'][string]['resources'][string];
  /** The list filters of every read, the export and the print */
  filter?: Record<string, string>;
  /** The core list that `updateBulkActions` receives */
  bulkActions?: ListBulkAction[];
  /** Where "Add" goes, `<editPath>/new` when not given; `null` shows no add link */
  addPath?: string | null;
  /** The content of one cell; `undefined` keeps the grid's own */
  renderCell?: (item: LightItem, column: Column, index: number) => ReactNode | undefined;
  /** Whether the unsupported markers show */
  hasUnsupportedMarkers?: boolean;
};

export const ListGrid = ({
  title,
  listUrl,
  columns,
  editPath,
  resource,
  list,
  filter,
  bulkActions: coreBulkActions = [],
  addPath = `${editPath}/new`,
  renderCell: renderHostCell,
  hasUnsupportedMarkers = true,
}: ListGridProps) => {
  const { search: listSearch } = useLocation();
  const state = useUrlListState();
  const { offset, sort, q, setState } = state;
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  const [deleteErrors, setDeleteErrors] = useState<string[]>([]);
  const captionRef = useRef<HTMLElement | null>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data, error } = useList({ listUrl, state, pageSize: PAGE_SIZE, filter });
  const exportPrint = useListExportPrint({ listUrl, title, columns, sort, q, filter });
  const filterParams = new URLSearchParams(filter);
  filterParams.sort();
  const selection = useSelection(data?.items ?? [], filterParams.toString());
  const context = useListContext(listUrl, { q, sort }, selection);
  const { toolbarItems, bulkActions, rowStart, afterRows } = useListPoints(
    list.extensions,
    list,
    context,
    coreBulkActions,
    exportPrint.items,
  );

  useEffect(() => {
    if (pendingFocus.current !== null) {
      buttonRefs.current.get(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  });

  const deletion = useMutation({
    mutationFn: ({ ID }: { ID: number; label: string }) => callApi('DELETE', `${listUrl}/${ID}`),
    onSuccess: async (_body, { label }) => {
      setConfirmingId(null);
      captionRef.current?.focus();
      setStatus(inject(_t('ListGrid.DELETED', 'Deleted {label}'), { label }));
      await queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
    },
    onError: (failure) => setDeleteErrors(toErrorMessages(failure)),
  });

  const startDelete = (id: number) => {
    setDeleteErrors([]);
    setConfirmingId(id);
    pendingFocus.current = `${id}:cancel`;
  };

  const cancelDelete = (id: number) => {
    setDeleteErrors([]);
    setConfirmingId(null);
    pendingFocus.current = `${id}:delete`;
  };

  const registerButton = (key: string, element: HTMLButtonElement | null) => {
    if (element) {
      buttonRefs.current.set(key, element);
    } else {
      buttonRefs.current.delete(key);
    }
  };

  const toActions = (item: LightItem): RowAction[] => {
    if (confirmingId === item.ID) {
      return [
        {
          name: 'confirm',
          label: _t('ListGrid.CONFIRM_DELETE', 'Confirm delete'),
          onClick: () => {
            setDeleteErrors([]);
            deletion.mutate({ ID: item.ID, label: toRowLabel(item, columns) });
          },
        },
        {
          name: 'cancel',
          label: _t('SilverStripe\\Forms\\GridField\\GridFieldDetailForm.CancelBtn', 'Cancel'),
          onClick: () => cancelDelete(item.ID),
        },
      ];
    }
    const actions: RowAction[] = [];
    const open = () => void navigate(`${editPath}/${item.ID}`, { state: { listSearch } });
    actions.push(
      item.meta.can?.edit
        ? {
            name: 'edit',
            label: _t('SilverStripe\\Forms\\GridField\\GridFieldEditButton.EDIT', 'Edit'),
            onClick: open,
          }
        : {
            name: 'view',
            label: _t('SilverStripe\\Forms\\GridField\\GridFieldViewButton.VIEW', 'View'),
            onClick: open,
          },
    );
    if (item.meta.can?.delete) {
      actions.push({
        name: 'delete',
        label: _t('SilverStripe\\Forms\\GridField\\GridFieldDeleteAction.Delete', 'Delete'),
        onClick: () => startDelete(item.ID),
      });
    }
    return actions;
  };

  const renderCell = (item: LightItem, column: Column, index: number) => {
    const custom = renderHostCell?.(item, column, index);
    if (custom !== undefined) {
      return custom;
    }
    return index === 0 ? (
      <Link to={`${editPath}/${item.ID}`} state={{ listSearch }}>
        {toCellText(item[column.name])}
      </Link>
    ) : (
      toCellText(item[column.name])
    );
  };

  const alertMessages = [...deleteErrors, ...exportPrint.errors];
  const statusElement = (
    <div role="status" className="list-grid__status">
      {status}
    </div>
  );
  if (error) {
    return (
      <>
        <div role="alert">
          {toErrorMessages(error).map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
        {statusElement}
      </>
    );
  }
  if (!data) {
    return (
      <>
        <p>{_t('Admin.LOADING', 'Loading...')}</p>
        {statusElement}
      </>
    );
  }
  return (
    <div className="list-grid">
      {statusElement}
      {exportPrint.printContainer}
      {alertMessages.length > 0 && (
        <div role="alert">
          {alertMessages.map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
      )}
      <ListToolbar
        q={q}
        canCreate={data.can?.create === true}
        addPath={addPath}
        items={toolbarItems}
        context={context}
        resource={resource}
        isVersioned={list.versioned}
        hasUnsupportedMarkers={hasUnsupportedMarkers}
        onSearch={(text) => setState({ offset: 0, q: text })}
      />
      <ListBulkActions actions={bulkActions} rows={selection.rows} context={context} />
      <ListTable
        title={title}
        columns={columns}
        items={data.items}
        offset={offset}
        sort={sort}
        total={data.total}
        pageSize={PAGE_SIZE}
        onPage={(next) => setState({ offset: next })}
        onSort={(next) => setState({ offset: 0, sort: next })}
        renderCell={renderCell}
        renderActions={(item) => (
          <ListGridRowActions
            item={item}
            actions={toActions(item)}
            context={context}
            isConfirming={confirmingId === item.ID}
            registerButton={registerButton}
          />
        )}
        selection={
          bulkActions.length > 0
            ? {
                isChecked: selection.isChecked,
                areAllChecked: selection.areAllChecked,
                label: (item) => toRowLabel(item, columns),
                onToggle: selection.toggle,
                onToggleAll: selection.toggleAll,
              }
            : undefined
        }
        rowStart={rowStart}
        afterRows={afterRows}
        captionRef={captionRef}
      />
    </div>
  );
};
