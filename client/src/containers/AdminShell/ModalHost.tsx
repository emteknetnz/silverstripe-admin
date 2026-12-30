import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import DialogBody from '../../components/Modal/DialogBody';
import { _t } from '../../lib/i18n';
import { ComponentBoundary } from './ComponentBoundary';
import { GuardedModal } from './GuardedModal';
import { registerModalHost, type ModalOptions } from './services';

type OpenEntry = {
  id: number;
  title: string;
  size?: ModalOptions['size'];
  render: (onClose: () => void) => ReactNode;
  resolve: () => void;
};

let nextId = 0;

const DialogFailed = () => (
  <DialogBody>
    <div role="alert">{_t('Admin.DIALOG_FAILED', 'This dialog could not be shown.')}</div>
  </DialogBody>
);

/** Renders the modals that openModal() opens, and registers itself while mounted */
export const ModalHost = () => {
  const [entries, setEntries] = useState<OpenEntry[]>([]);

  useEffect(() => {
    registerModalHost(
      <P extends object>(
        Component: ComponentType<P & { onClose: () => void }>,
        props: P,
        { title, size }: ModalOptions,
      ) =>
        new Promise<void>((resolve) => {
          nextId += 1;
          const entry = {
            id: nextId,
            title,
            size,
            render: (onClose: () => void) => <Component {...props} onClose={onClose} />,
            resolve,
          };
          setEntries((current) => [...current, entry]);
        }),
    );
    return () => registerModalHost(null);
  }, []);

  const [closed, setClosed] = useState<(() => void)[]>([]);

  // Resolved once the modal is gone, so that its return of focus runs before the caller's own
  useEffect(() => {
    closed.forEach((resolve) => resolve());
  }, [closed]);

  const close = (entry: OpenEntry) => {
    setEntries((current) => current.filter(({ id }) => id !== entry.id));
    setClosed((current) => [...current, entry.resolve]);
  };

  return (
    <>
      {entries.map((entry) => (
        <GuardedModal
          key={entry.id}
          fade={false}
          title={entry.title}
          size={entry.size}
          onClosed={() => close(entry)}
        >
          <ComponentBoundary fallback={<DialogFailed />}>
            {entry.render(() => close(entry))}
          </ComponentBoundary>
        </GuardedModal>
      ))}
    </>
  );
};
