import { ModalBody, ModalFooter } from 'reactstrap';
import Modal from '../../components/Modal/Modal';
import { _t } from '../../lib/i18n';
import { SudoPrompt } from '../SudoPrompt/SudoPrompt';

export type SudoDialogProps = { onConfirmed: () => void; onCancel: () => void };

export const SudoDialog = ({ onConfirmed, onCancel }: SudoDialogProps) => (
  <Modal isOpen onClosed={onCancel} title={_t('Admin.SUDO_TITLE', 'Confirm password')}>
    <ModalBody>
      <p>{_t('Admin.SUDO_REQUIRED', 'Confirm your password to make this change.')}</p>
      <SudoPrompt onConfirmed={onConfirmed} />
    </ModalBody>
    <ModalFooter>
      <button type="button" className="btn btn-secondary" onClick={onCancel}>
        {_t('Admin.CANCEL', 'Cancel')}
      </button>
    </ModalFooter>
  </Modal>
);

export default SudoDialog;
