import { useEffect, useId } from 'react';
import { _t } from '../../lib/i18n';
import { SudoPrompt } from '../SudoPrompt/SudoPrompt';
import './form/DeleteDialog.css';

export type SudoDialogProps = { onConfirmed: () => void; onCancel: () => void };

export const SudoDialog = ({ onConfirmed, onCancel }: SudoDialogProps) => {
  const messageId = useId();
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);
  return (
    <div className="delete-dialog">
      <div
        className="delete-dialog__box"
        role="dialog"
        aria-modal="true"
        aria-labelledby={messageId}
      >
        <p id={messageId}>
          {_t('Admin.SUDO_REQUIRED', 'Confirm your password to make this change.')}
        </p>
        <SudoPrompt onConfirmed={onConfirmed} />
        <div className="delete-dialog__actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            {_t('Admin.CANCEL', 'Cancel')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SudoDialog;
