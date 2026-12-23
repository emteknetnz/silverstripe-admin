import { ModalBody, ModalFooter } from 'reactstrap';
import Modal from '../../../components/Modal/Modal';
import { _t } from '../../../lib/i18n';

export type DeleteDialogProps = { onConfirm: () => void; onCancel: () => void };

export const DeleteDialog = ({ onConfirm, onCancel }: DeleteDialogProps) => (
  <Modal isOpen onClosed={onCancel} title={_t('Admin.DELETE_RECORD', 'Delete record')}>
    <ModalBody>{_t('Admin.DELETE_CONFIRM', 'Delete this record?')}</ModalBody>
    <ModalFooter>
      <button type="button" className="btn btn-danger" onClick={onConfirm}>
        {_t('Admin.DELETE', 'Delete')}
      </button>
      <button type="button" className="btn btn-secondary" onClick={onCancel}>
        {_t('Admin.CANCEL', 'Cancel')}
      </button>
    </ModalFooter>
  </Modal>
);

export default DeleteDialog;
