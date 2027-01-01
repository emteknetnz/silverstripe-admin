import { useEffect } from 'react';
import { NavigationType, useBlocker } from 'react-router-dom';
import { ModalBody, ModalFooter } from 'reactstrap';
import Modal from '../../components/Modal/Modal';
import { useDirtyRegistry } from '../../lib/form/dirty';
import { _t } from '../../lib/i18n';

/** A screen that keeps its form, or drops a form with nothing to save to, replaces the entry with this */
const skipsGuard = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && 'skipsUnsavedGuard' in state;

export const UnsavedGuard = () => {
  const { isDirty } = useDirtyRegistry();

  const blocker = useBlocker(
    ({ currentLocation, nextLocation, historyAction }) =>
      isDirty &&
      !(historyAction === NavigationType.Replace && skipsGuard(nextLocation.state)) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        // A replaced query is the state of a list beside the form, which stays
        (historyAction !== NavigationType.Replace &&
          currentLocation.search !== nextLocation.search)),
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
