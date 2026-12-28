import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { LightItem, Relation } from '../../../contract/types';
import { callApi, getApiUrl } from '../../../lib/api/api';
import type { FieldProps } from '../../../fields/types';
import { _t, inject } from '../../../lib/i18n';
import { RelationAdd, RelationEditDialog, RelationViewDialog } from './RelationDialogs';
import { useListContext } from './ListContext';
import { ListGridRowActions, type RowAction } from './ListGridRowActions';
import {
  ListBulkActions,
  ListToolbarItems,
  useListPoints,
  useSelection,
  type ListBulkAction,
} from './ListBulk';
import { ListTable } from './ListTable';
import { ListSearch, selectMarkers, toPlaceholders, UnsupportedMarkers } from './ListToolbar';
import { RelationGridEditor, type CellRenderer } from './RelationGridEditor';
import { RelationLink } from './RelationLink';
import { useBulkRemove } from './useBulkRemove';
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
export const RelationGrid = ({ data, readOnly }: FieldProps) => {
  const { relation } = data;
  if (!isRelation(relation)) {
    throw new Error('The RelationGrid field has no data.relation');
  }
  // The View dialog sets the field's flag, while data.relation says only whether the user can edit the child
  return <RelationTable relation={{ ...relation, readOnly: readOnly || relation.readOnly }} />;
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
  const [viewing, setViewing] = useState<{ id: number; label: string } | null>(null);
  const [status, setStatus] = useState('');
  const [removeErrors, setRemoveErrors] = useState<string[]>([]);
  const captionRef = useRef<HTMLElement | null>(null);
  // The editor's function that drops the editable fields of rows that are gone
  const forgetRows = useRef<(ids: number[]) => void>(() => undefined);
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
    onSuccess: async (_body, { ID, label }) => {
      forgetRows.current([ID]);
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

  const context = useListContext(list, { q, sort }, selection);

  const bulkRemove = useBulkRemove({
    list,
    columns,
    remove,
    forgetRows,
    clearSelection: selection.clear,
    captionRef,
    pendingFocusRef: pendingFocus,
    setStatus,
    setRemoveErrors,
    selectedCount: selection.rows.length,
  });

  // A read-only grid shows no selection control, so no extension adds a bulk action either
  const coreBulkActions: ListBulkAction[] =
    bulk.includes('remove') && !readOnly ? [bulkRemove.coreAction] : [];
  const points = useListPoints(extensions, relation, context, coreBulkActions, [], !readOnly);
  const bulkActions = readOnly
    ? []
    : bulkRemove.isAsking
      ? bulkRemove.askActions
      : points.bulkActions;

  const invalidateList = () => {
    void queryClient.invalidateQueries({ queryKey: ['list', list] }, { cancelRefetch: false });
  };

  const closeEdit = () => {
    if (editing) {
      pendingFocus.current = `${editing.id}:edit`;
    }
    setEditing(null);
  };

  const closeView = () => {
    if (viewing) {
      pendingFocus.current = `${viewing.id}:view`;
    }
    setViewing(null);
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
    if (readOnly) {
      return [
        {
          name: 'view',
          label: _t('RelationGrid.VIEW', 'View'),
          onClick: () => setViewing({ id: item.ID, label: toRowLabel(item, columns) }),
        },
      ];
    }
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
      renderActions={(item, index) => (
        <ListGridRowActions
          item={item}
          actions={toActions(item, index)}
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
      rowStart={points.rowStart}
      afterRows={points.afterRows}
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
            <ListSearch
              hasPlaceholder
              q={q}
              onSearch={(text) => setState({ offset: 0, q: text })}
            />
            {canCreate && !readOnly && <RelationAdd relation={relation} onSaved={invalidateList} />}
            {canLink && !readOnly && (
              <RelationLink
                relation={relation}
                linkedIds={data.items.map(({ ID }) => ID)}
                onLinked={(label) => {
                  invalidateList();
                  captionRef.current?.focus();
                  setStatus(inject(_t('RelationGrid.LINKED', 'Linked {label}'), { label }));
                }}
              />
            )}
            <ListToolbarItems items={points.toolbarItems} context={context} />
            <UnsupportedMarkers
              names={selectMarkers(placeholders, {
                resource: relation.resource,
                isVersioned: relation.versioned,
              })}
            />
          </div>
          {removeErrors.length > 0 && (
            <div role="alert">
              {removeErrors.map((message, index) => (
                <p key={index}>{message}</p>
              ))}
            </div>
          )}
          <ListBulkActions
            actions={bulkActions}
            rows={selection.rows}
            context={context}
            registerButton={(name, element) => registerButton(`bulk:${name}`, element)}
          />
          {editable.length > 0 && !readOnly ? (
            <RelationGridEditor
              list={list}
              columns={columns}
              editable={editable}
              items={data.items}
              forgetRows={forgetRows}
              onStatus={setStatus}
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
          omitFieldName={relation.foreignKey}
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
      {viewing && (
        <RelationViewDialog
          recordUrl={`${getApiUrl()}/${resource}/${viewing.id}`}
          label={viewing.label}
          omitFieldName={relation.foreignKey}
          onClose={closeView}
        />
      )}
    </div>
  );
};
