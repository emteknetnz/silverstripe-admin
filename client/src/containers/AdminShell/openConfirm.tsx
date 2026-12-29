import { Fragment } from 'react';
import { ModalBody, ModalFooter, ModalHeader } from 'reactstrap';
import ModalCloseButton from '../../components/Modal/ModalCloseButton';
import { _t } from '../../lib/i18n';
import { openModal } from './services';

export type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel: string;
  isDangerous?: boolean;
};

type ConfirmDialogProps = ConfirmOptions & { onConfirm: () => void; onClose: () => void };

const ConfirmDialog = ({
  title,
  message,
  confirmLabel,
  isDangerous = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) => (
  <>
    <ModalHeader close={<ModalCloseButton onClosed={onClose} />}>{title}</ModalHeader>
    <ModalBody>
      {message.split('\n').map((line, index) => (
        // The key is the position, because two lines can hold the same text
        <Fragment key={index}>
          {index > 0 && <br />}
          {line}
        </Fragment>
      ))}
    </ModalBody>
    <ModalFooter>
      <button
        type="button"
        className={`btn ${isDangerous ? 'btn-danger' : 'btn-primary'}`}
        onClick={() => {
          onConfirm();
          onClose();
        }}
      >
        {confirmLabel}
      </button>
      <button type="button" className="btn btn-secondary" onClick={onClose}>
        {_t('Admin.CANCEL', 'Cancel')}
      </button>
    </ModalFooter>
  </>
);

/** Asks one question in a modal. True only when the user chooses the confirm button */
export const openConfirm = async (options: ConfirmOptions): Promise<boolean> => {
  let isConfirmed = false;
  await openModal(ConfirmDialog, {
    ...options,
    onConfirm: () => {
      isConfirmed = true;
    },
  });
  return isConfirmed;
};
