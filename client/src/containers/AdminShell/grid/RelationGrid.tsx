import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { LightItem, Relation } from '../../../contract/types';
import { callApi, getApiUrl } from '../../../lib/api/api';
import type { FieldProps } from '../../../fields/types';
import { _t, inject } from '../../../lib/i18n';
import { RelationAdd, RelationEditDialog } from './RelationDialogs';
import { ListGridRowActions, type RowAction } from './ListGridRowActions';
import {
  ListBulkActions,
  ListToolbarItems,
  useListPoints,
  useSelection,
  type ListBulkAction,
} from './ListBulk';
import { ListTable } from './ListTable';
import { ListSearch, toPlaceholders, UnsupportedMarkers } from './ListToolbar';
import { RelationGridEditor, type CellRenderer } from './RelationGridEditor';
import { RelationLink } from './RelationLink';
import relationEditorSupport from './relation-editor-support.json';
import { toErrorMessages, toRowLabel } from './listText';
import { useList, useLocalListState } from './useList';

const PAGE_SIZE = 20;

const placeholders = toPlaceholders(relationEditorSupport);

const isRelation = (value: unknown): value is Relation =>
  typeof value === 'object' &&
  value !== null &&
  'list' in value &&
  typeof value.list === 'string' &&
  'columns' in value &&
  Array.isArray(value.columns);

/** A relation grid: lists the rows of `data.relation` and removes or unlinks them through the relation routes */
export const RelationGrid = ({ data }: FieldProps) => {
  const { relation } = data;
  if (!isRelation(relation)) {
    throw new Error('The RelationGrid field has no data.relation');
  }
  return <RelationTable relation={relation} />;
};

const RelationTable = ({ relation }: { relation: Relation }) => {
  const {
    list,
    columns,
    title,
    readOnly,
    remove,
    canCreate,
    canLink,
    resource,
    bulk,
    extensions,
    editable,
    sort: sortColumn,
  } = relation;
  const state = useLocalListState();
  const { offset, sort, q, setState } = state;
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ id: number; label: string } | null>(null);
  const [status, setStatus] = useState('');
  const [removeErrors, setRemoveErrors] = useState<string[]>([]);
  const captionRef = useRef<HTMLElement>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  // The moved row's button to focus once the list has been read again
  const pendingMove = useRef<{ id: number; name: string } | null>(null);
  const queryClient = useQueryClient();
  const { data, error, isFetching } = useList({ listUrl: list, state, pageSize: PAGE_SIZE });
  const selection = useSelection(data?.items ?? []);

  useEffect(() => {
    if (pendingFocus.current !== null) {
      buttonRefs.current.get(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
    if (pendingMove.current !== null && !isFetching) {
      const { id, name } = pendingMove.current;
      pendingMove.current = null;
      const moved = buttonRefs.current.get(`${id}:${name}`);
      const other = buttonRefs.current.get(`${id}:${name === 'moveUp' ? 'moveDown' : 'moveUp'}`);
      (moved && !moved.disabled ? moved : other)?.focus();
    }
  });

  const removal = useMutation({
    mutationFn: ({ ID }: { ID: number; label: string }) => callApi('DELETE', `${list}/${ID}`),
    onSuccess: async (_body, { label }) => {
      setConfirmingId(null);
      captionRef.current?.focus();
      setStatus(
        remove === 'unlink'
          ? inject(_t('RelationGrid.UNLINKED', 'Unlinked {label}'), { label })
          : inject(_t('ListGrid.DELETED', 'Deleted {label}'), { label }),
      );
      await queryClient.invalidateQueries({ queryKey: ['list', list] });
    },
    onError: (failure) => setRemoveErrors(toErrorMessages(failure)),
  });

  const move = useMutation({
    mutationFn: ({ items }: { items: Array<Record<string, number>>; id: number; name: string }) =>
      callApi('PATCH', list, { body: { items } }),
    onSuccess: async (_body, { id, name }) => {
      const reading = queryClient.invalidateQueries({ queryKey: ['list', list] });
      pendingMove.current = { id, name };
      await reading;
    },
    onError: (failure) => setRemoveErrors(toErrorMessages(failure)),
  });

  const removeRows = async (rows: readonly LightItem[]) => {
    setRemoveErrors([]);
    const results = await Promise.allSettled(
      rows.map((item) => callApi('DELETE', `${list}/${item.ID}`)),
    );
    const failures: string[] = [];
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
    // When every row failed, the selection stays so the focused button stays enabled
    if (removed > 0) selection.clear();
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

  // A read-only grid shows no selection control, so no extension adds a bulk action either
  const coreBulkActions: ListBulkAction[] =
    bulk.includes('remove') && !readOnly
      ? [
          {
            name: 'remove',
            label:
              remove === 'unlink'
                ? _t('RelationGrid.UNLINK_SELECTED', 'Unlink selected')
                : _t('RelationGrid.DELETE_SELECTED', 'Delete selected'),
            onClick: (rows) => void removeRows(rows),
          },
        ]
      : [];
  const points = useListPoints(extensions, relation, coreBulkActions);
  const bulkActions = readOnly ? [] : points.bulkActions;

  const invalidateList = () => {
    void queryClient.invalidateQueries({ queryKey: ['list', list] }, { cancelRefetch: false });
  };

  const closeEdit = () => {
    if (editing) {
      pendingFocus.current = `${editing.id}:edit`;
    }
    setEditing(null);
  };

  const ask = (id: number) => {
    setRemoveErrors([]);
    setConfirmingId(id);
    pendingFocus.current = `${id}:cancel`;
  };

  const cancel = (id: number) => {
    setRemoveErrors([]);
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

  // The positions on screen are the relation's own order only when nothing sorts or filters them
  const canMove = sortColumn !== null && sort === '' && q === '';

  const moveRow = (items: LightItem[], index: number, other: number, name: string) => {
    setRemoveErrors([]);
    const [moved, neighbour] = [items[index], items[other]];
    move.mutate({
      id: moved.ID,
      name,
      items: [
        { ID: moved.ID, [sortColumn ?? '']: offset + other + 1 },
        { ID: neighbour.ID, [sortColumn ?? '']: offset + index + 1 },
      ],
    });
  };

  const toMoveActions = (items: LightItem[], index: number): RowAction[] => [
    {
      name: 'moveUp',
      label: _t('RelationGrid.MOVE_UP', 'Move up'),
      disabled: index === 0,
      onClick: () => moveRow(items, index, index - 1, 'moveUp'),
    },
    {
      name: 'moveDown',
      label: _t('RelationGrid.MOVE_DOWN', 'Move down'),
      disabled: index === items.length - 1,
      onClick: () => moveRow(items, index, index + 1, 'moveDown'),
    },
  ];

  const toActions = (item: LightItem, index: number): RowAction[] => {
    if (confirmingId === item.ID) {
      return [
        {
          name: 'confirm',
          label:
            remove === 'unlink'
              ? _t('RelationGrid.CONFIRM_UNLINK', 'Confirm unlink')
              : _t('ListGrid.CONFIRM_DELETE', 'Confirm delete'),
          onClick: () => {
            setRemoveErrors([]);
            removal.mutate({ ID: item.ID, label: toRowLabel(item, columns) });
          },
        },
        {
          name: 'cancel',
          label: _t('SilverStripe\\Forms\\GridField\\GridFieldDetailForm.CancelBtn', 'Cancel'),
          onClick: () => cancel(item.ID),
        },
      ];
    }
    return [
      {
        name: 'edit',
        label: _t('SilverStripe\\Forms\\GridField\\GridFieldEditButton.EDIT', 'Edit'),
        onClick: () => setEditing({ id: item.ID, label: toRowLabel(item, columns) }),
      },
      {
        name: 'delete',
        label:
          remove === 'unlink'
            ? _t('RelationGrid.UNLINK', 'Unlink')
            : _t('SilverStripe\\Forms\\GridField\\GridFieldDeleteAction.Delete', 'Delete'),
        onClick: () => ask(item.ID),
      },
      ...(canMove && data ? toMoveActions(data.items, index) : []),
    ];
  };

  const table = (page: { items: LightItem[]; total: number }, renderCell?: CellRenderer) => (
    <ListTable
      title={title}
      columns={columns}
      items={page.items}
      offset={offset}
      sort={sort}
      total={page.total}
      pageSize={PAGE_SIZE}
      onPage={(next) => setState({ offset: next })}
      onSort={(next) => setState({ offset: 0, sort: next })}
      renderActions={(item, index) =>
        readOnly ? null : (
          <ListGridRowActions
            item={item}
            actions={toActions(item, index)}
            isConfirming={confirmingId === item.ID}
            registerButton={registerButton}
          />
        )
      }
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
      captionRef={captionRef}
      renderCell={renderCell}
    />
  );

  return (
    <div className="list-grid relation-grid">
      <div role="status" className="list-grid__status">
        {status}
      </div>
      {error && (
        <div role="alert">
          {toErrorMessages(error).map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
      )}
      {!error && !data && <p>{_t('Admin.LOADING', 'Loading...')}</p>}
      {!error && data && (
        <>
          <div className="list-screen__toolbar">
            <ListSearch q={q} onSearch={(text) => setState({ offset: 0, q: text })} />
            {canCreate && !readOnly && <RelationAdd relation={relation} onSaved={invalidateList} />}
            {canLink && !readOnly && <RelationLink relation={relation} onLinked={invalidateList} />}
            <ListToolbarItems items={points.toolbarItems} />
            <UnsupportedMarkers names={placeholders} />
          </div>
          {removeErrors.length > 0 && (
            <div role="alert">
              {removeErrors.map((message, index) => (
                <p key={index}>{message}</p>
              ))}
            </div>
          )}
          <ListBulkActions actions={bulkActions} rows={selection.rows} />
          {editable.length > 0 && !readOnly ? (
            <RelationGridEditor
              list={list}
              columns={columns}
              editable={editable}
              items={data.items}
            >
              {(renderCell) => table(data, renderCell)}
            </RelationGridEditor>
          ) : (
            table(data)
          )}
        </>
      )}
      {editing && (
        <RelationEditDialog
          recordUrl={`${getApiUrl()}/${resource}/${editing.id}`}
          label={editing.label}
          onClose={closeEdit}
          onSaved={() => {
            invalidateList();
            closeEdit();
          }}
          onDeleted={() => {
            invalidateList();
            setEditing(null);
            // The row's Edit button is gone, so focus goes to the caption, as after a remove
            setTimeout(() => captionRef.current?.focus());
          }}
        />
      )}
    </div>
  );
};
