import { useId } from 'react';
import { _t } from '../../../lib/i18n';
import './DeleteDialog.css';

export type DeleteDialogProps = { onConfirm: () => void; onCancel: () => void };

export const DeleteDialog = ({ onConfirm, onCancel }: DeleteDialogProps) => {
  const messageId = useId();
  return (
    <div className="delete-dialog">
      <div
        className="delete-dialog__box"
        role="dialog"
        aria-modal="true"
        aria-labelledby={messageId}
      >
        <p id={messageId}>{_t('Admin.DELETE_CONFIRM', 'Delete this record?')}</p>
        <div className="delete-dialog__actions">
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            {_t('Admin.DELETE', 'Delete')}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            {_t('Admin.CANCEL', 'Cancel')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteDialog;
