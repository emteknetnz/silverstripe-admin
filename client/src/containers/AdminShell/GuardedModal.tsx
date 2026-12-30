import { useState, type ReactNode } from 'react';
import { ModalBody, ModalFooter } from 'reactstrap';
import Modal from '../../components/Modal/Modal';
import { DirtyRegistryProvider, useDirtyRegistry } from '../../lib/form/dirty';
import { _t } from '../../lib/i18n';

export type GuardedModalProps = {
  title: string;
  size?: 'sm' | 'lg' | 'xl';
  fade?: boolean;
  /** Called when the dialog may close: the user closed it, clean or after they chose to drop the edits */
  onClosed: () => void;
  children: ReactNode;
};

// The button is named "Close", and in the question it would mean "Stay"
const NoCloseButton = () => null;

const AskingModal = ({ children, onClosed, ...props }: GuardedModalProps) => {
  const { isDirty } = useDirtyRegistry();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      {/* Comes first, so that it unmounts first: else its focus trap takes the focus that the dialog gives back */}
      {isAsking && (
        <Modal
          isOpen
          fade={false}
          onClosed={() => setIsAsking(false)}
          title={_t('Admin.UNSAVED_CHANGES_TITLE', 'Unsaved changes')}
          ModalCloseButtonComponent={NoCloseButton}
        >
          <ModalBody>
            {_t('Admin.UNSAVED_CHANGES_DIALOG', 'You have unsaved changes. Close without saving?')}
          </ModalBody>
          <ModalFooter>
            <button type="button" className="btn btn-secondary" onClick={onClosed}>
              {_t('Admin.CLOSE', 'Close')}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setIsAsking(false)}>
              {_t('Admin.STAY', 'Stay')}
            </button>
          </ModalFooter>
        </Modal>
      )}
      <Modal {...props} isOpen onClosed={() => (isDirty ? setIsAsking(true) : onClosed())}>
        {children}
      </Modal>
    </>
  );
};

/** A modal that asks before the user closes it while a form in it has unsaved changes */
export const GuardedModal = (props: GuardedModalProps) => (
  <DirtyRegistryProvider>
    <AskingModal {...props} />
  </DirtyRegistryProvider>
);
