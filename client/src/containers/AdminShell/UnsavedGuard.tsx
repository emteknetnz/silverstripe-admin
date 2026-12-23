import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { ModalBody, ModalFooter } from 'reactstrap';
import Modal from '../../components/Modal/Modal';
import { useDirtyRegistry } from '../../lib/form/dirty';
import { _t } from '../../lib/i18n';

export const UnsavedGuard = () => {
  const { isDirty } = useDirtyRegistry();

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );

  useEffect(() => {
    if (!isDirty) {
      return undefined;
    }
    const confirmClose = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', confirmClose);
    return () => window.removeEventListener('beforeunload', confirmClose);
  }, [isDirty]);

  if (blocker.state !== 'blocked') {
    return null;
  }

  return (
    <Modal
      isOpen
      onClosed={() => blocker.reset()}
      title={_t('Admin.UNSAVED_CHANGES_TITLE', 'Unsaved changes')}
    >
      <ModalBody>
        {_t('Admin.UNSAVED_CHANGES', 'You have unsaved changes. Leave this page?')}
      </ModalBody>
      <ModalFooter>
        <button type="button" className="btn btn-secondary" onClick={() => blocker.proceed()}>
          {_t('Admin.LEAVE', 'Leave')}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => blocker.reset()}>
          {_t('Admin.STAY', 'Stay')}
        </button>
      </ModalFooter>
    </Modal>
  );
};
