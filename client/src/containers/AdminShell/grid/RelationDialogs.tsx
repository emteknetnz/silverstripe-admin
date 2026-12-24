import { useRef, useState } from 'react';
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
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
};

/** The edit screen of one child on its own record address, in a modal */
export const RelationEditDialog = ({
  recordUrl,
  label,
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
      <FormEditScreen recordUrl={recordUrl} onSaved={onSaved} onDeleted={onDeleted} />
    </ModalBody>
  </Modal>
);

export type RelationAddProps = {
  relation: Relation;
  onSaved: () => void;
};

/** "Add", with a "Type" select when the relation has several creatable classes, and the create dialog */
export const RelationAdd = ({ relation, onSaved }: RelationAddProps) => {
  const { list, resource } = relation;
  const [selected, setSelected] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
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
        <select
          aria-label={_t('RelationGrid.TYPE', 'Type')}
          value={chosen.className}
          onChange={(event) => setSelected(event.target.selectedIndex)}
        >
          {items.map((item) => (
            <option key={item.className} value={item.className}>
              {item.title}
            </option>
          ))}
        </select>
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
