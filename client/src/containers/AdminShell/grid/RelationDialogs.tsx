import { useEffect, useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ModalBody } from 'reactstrap';
import type { ApiRecord, Relation, TypeList } from '../../../contract/types';
import { callApi, getApiUrl } from '../../../lib/api/api';
import { useDirtyRegistry } from '../../../lib/form/dirty';
import { _t, inject } from '../../../lib/i18n';
import { FormEditScreen } from '../FormEditScreen';
import { handOverEdits } from '../form/handedOverEdits';
import { GuardedModal } from '../GuardedModal';
import { toRowLabel } from './listText';

export type RelationEditDialogProps = {
  recordUrl: string;
  label: string;
  omitFieldName: string | null;
  onClose: () => void;
  /** After each save that wrote something, also one that leaves the dialog open */
  onSaved: () => void;
  onDeleted: () => void;
};

type EditFormProps = Omit<RelationEditDialogProps, 'label'>;

/** The child's form, which closes its dialog after a save that left no unsaved changes */
const EditForm = ({ recordUrl, omitFieldName, onClose, onSaved, onDeleted }: EditFormProps) => {
  const { isDirty } = useDirtyRegistry();
  // The number of saves so far, and the number that the form has had the time to render
  const [saves, setSaves] = useState(0);
  const [rendered, setRendered] = useState(0);
  const handled = useRef(0);

  useEffect(() => {
    // The form's new schema comes on a timer of the query cache, which is queued before this one
    const timer = setTimeout(() => setRendered(saves));
    return () => clearTimeout(timer);
  }, [saves]);

  useEffect(() => {
    if (handled.current === rendered) {
      return;
    }
    handled.current = rendered;
    if (!isDirty) {
      onClose();
    }
  }, [rendered, isDirty, onClose]);

  return (
    <FormEditScreen
      recordUrl={recordUrl}
      omitFieldName={omitFieldName}
      onSaved={() => setSaves((count) => count + 1)}
      // Also a save that stops part of the way changed the row
      onWritten={onSaved}
      onDeleted={onDeleted}
    />
  );
};

/** The edit screen of one child on its own record address, in a modal */
export const RelationEditDialog = ({
  recordUrl,
  label,
  omitFieldName,
  onClose,
  onSaved,
  onDeleted,
}: RelationEditDialogProps) => (
  <GuardedModal
    onClosed={onClose}
    title={inject(_t('RelationGrid.EDIT_TITLE', 'Edit {label}'), { label })}
  >
    <ModalBody>
      <EditForm
        recordUrl={recordUrl}
        omitFieldName={omitFieldName}
        onClose={onClose}
        onSaved={onSaved}
        onDeleted={onDeleted}
      />
    </ModalBody>
  </GuardedModal>
);

export type RelationViewDialogProps = {
  recordUrl: string;
  label: string;
  omitFieldName: string | null;
  onClose: () => void;
};

/** The child's screen read-only on its own record address, in a modal */
export const RelationViewDialog = ({
  recordUrl,
  label,
  omitFieldName,
  onClose,
}: RelationViewDialogProps) => (
  <GuardedModal
    onClosed={onClose}
    title={inject(_t('RelationGrid.VIEW_TITLE', 'View {label}'), { label })}
  >
    <ModalBody>
      <FormEditScreen recordUrl={recordUrl} omitFieldName={omitFieldName} isReadOnly />
    </ModalBody>
  </GuardedModal>
);

export type RelationAddProps = {
  relation: Relation;
  onSaved: () => void;
};

type AddDialog = {
  /** Another each time "Add" opens, so a late answer knows its dialog */
  token: symbol;
  created: { recordUrl: string; label: string } | null;
};

/** "Add", with a "Type" select when the relation has several creatable classes, and the create dialog */
export const RelationAdd = ({ relation, onSaved }: RelationAddProps) => {
  const { list, resource, foreignKey, columns } = relation;
  const [selected, setSelected] = useState(0);
  const [dialog, setDialog] = useState<AddDialog | null>(null);
  const openToken = useRef<symbol | null>(null);
  const queryClient = useQueryClient();
  useEffect(
    () => () => {
      openToken.current = null;
    },
    [],
  );
  const buttonRef = useRef<HTMLButtonElement>(null);
  const typeId = useId();
  const types = useQuery({
    queryKey: ['relation-types', list],
    queryFn: async () => (await callApi<TypeList>('GET', `${list}/types`)) ?? { items: [] },
    retry: false,
    staleTime: Infinity,
  });
  const items = types.data?.items ?? [];
  const chosen = items.at(selected) ?? items[0];
  if (!chosen) {
    return null;
  }

  const open = () => {
    openToken.current = Symbol('add dialog');
    setDialog({ token: openToken.current, created: null });
  };

  const close = () => {
    openToken.current = null;
    setDialog(null);
    buttonRef.current?.focus();
  };

  const handleCreated = (token: symbol, record: ApiRecord, edits: Record<string, unknown>) => {
    onSaved();
    // The user closed this dialog, so nothing changes on screen
    if (openToken.current !== token) {
      return;
    }
    if (Object.keys(edits).length === 0) {
      close();
      return;
    }
    const recordUrl = `${getApiUrl()}/${resource}/${record.ID}`;
    handOverEdits(queryClient, recordUrl, edits);
    setDialog({ token, created: { recordUrl, label: toRowLabel(record, columns) } });
  };

  return (
    <>
      {items.length > 1 && (
        <span className="relation-grid__type">
          <label htmlFor={typeId}>{_t('RelationGrid.TYPE', 'Type')}</label>
          <select
            id={typeId}
            value={chosen.className}
            onChange={(event) => setSelected(event.target.selectedIndex)}
          >
            {items.map((item) => (
              <option key={item.className} value={item.className}>
                {item.title}
              </option>
            ))}
          </select>
        </span>
      )}
      <button ref={buttonRef} type="button" className="btn btn-primary" onClick={open}>
        {_t('Admin.LIST_ADD', 'Add')}
      </button>
      {dialog && !dialog.created && (
        <GuardedModal
          onClosed={close}
          title={inject(_t('RelationGrid.ADD_TITLE', 'Add {title}'), { title: chosen.title })}
        >
          <ModalBody>
            <FormEditScreen
              recordUrl={null}
              createUrl={list}
              schemaUrl={`${getApiUrl()}/${resource}/new/schema`}
              className={chosen.className}
              omitFieldName={foreignKey}
              onSaved={(record, edits) => handleCreated(dialog.token, record, edits)}
            />
          </ModalBody>
        </GuardedModal>
      )}
      {dialog?.created && (
        <RelationEditDialog
          recordUrl={dialog.created.recordUrl}
          label={dialog.created.label}
          omitFieldName={foreignKey}
          onClose={close}
          onSaved={onSaved}
          onDeleted={() => {
            onSaved();
            close();
          }}
        />
      )}
    </>
  );
};
