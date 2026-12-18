import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { useDirtyRegistry } from '../../lib/form/dirty';
import { _t } from '../../lib/i18n';
import './UnsavedGuard.css';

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
    <div className="unsaved-guard">
      <div
        className="unsaved-guard__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-guard-message"
      >
        <p id="unsaved-guard-message">
          {_t('Admin.UNSAVED_CHANGES', 'You have unsaved changes. Leave this page?')}
        </p>
        <div className="unsaved-guard__actions">
          <button type="button" onClick={() => blocker.proceed()}>
            {_t('Admin.LEAVE', 'Leave')}
          </button>
          <button type="button" onClick={() => blocker.reset()}>
            {_t('Admin.STAY', 'Stay')}
          </button>
        </div>
      </div>
    </div>
  );
};
