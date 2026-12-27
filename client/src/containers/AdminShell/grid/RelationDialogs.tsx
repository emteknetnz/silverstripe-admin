import { useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ModalBody } from 'reactstrap';
import Modal from '../../../components/Modal/Modal';
import type { Relation, TypeList } from '../../../contract/types';
import { callApi, getApiUrl } from '../../../lib/api/api';
import { _t, inject } from '../../../lib/i18n';
import { FormEditScreen } from '../FormEditScreen';

export type RelationEditDialogProps = {
  recordUrl: string;
  label: string;
  omitFieldName: string | null;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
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
  <Modal
    isOpen
    onClosed={onClose}
    title={inject(_t('RelationGrid.EDIT_TITLE', 'Edit {label}'), { label })}
  >
    <ModalBody>
      <FormEditScreen
        recordUrl={recordUrl}
        omitFieldName={omitFieldName}
        onSaved={onSaved}
        onDeleted={onDeleted}
      />
    </ModalBody>
  </Modal>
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
  <Modal
    isOpen
    onClosed={onClose}
    title={inject(_t('RelationGrid.VIEW_TITLE', 'View {label}'), { label })}
  >
    <ModalBody>
      <FormEditScreen recordUrl={recordUrl} omitFieldName={omitFieldName} isReadOnly />
    </ModalBody>
  </Modal>
);

export type RelationAddProps = {
  relation: Relation;
  onSaved: () => void;
};

/** "Add", with a "Type" select when the relation has several creatable classes, and the create dialog */
export const RelationAdd = ({ relation, onSaved }: RelationAddProps) => {
  const { list, resource, foreignKey } = relation;
  const [selected, setSelected] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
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

  const close = () => {
    setIsOpen(false);
    buttonRef.current?.focus();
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
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-primary"
        onClick={() => setIsOpen(true)}
      >
        {_t('Admin.LIST_ADD', 'Add')}
      </button>
      {isOpen && (
        <Modal
          isOpen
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
              onSaved={() => {
                onSaved();
                close();
              }}
            />
          </ModalBody>
        </Modal>
      )}
    </>
  );
};
