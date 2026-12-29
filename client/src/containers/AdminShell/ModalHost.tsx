import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import Modal from '../../components/Modal/Modal';
import { registerModalHost } from './services';

type OpenEntry = {
  id: number;
  title: string;
  render: (onClose: () => void) => ReactNode;
  resolve: () => void;
};

let nextId = 0;

/** Renders the modals that openModal() opens, and registers itself while mounted */
export const ModalHost = () => {
  const [entries, setEntries] = useState<OpenEntry[]>([]);

  useEffect(() => {
    registerModalHost(
      <P extends object>(
        Component: ComponentType<P & { onClose: () => void }>,
        props: P,
        { title }: { title: string },
      ) =>
        new Promise<void>((resolve) => {
          nextId += 1;
          const entry = {
            id: nextId,
            title,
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
        <Modal key={entry.id} isOpen fade={false} title={entry.title} onClosed={() => close(entry)}>
          {entry.render(() => close(entry))}
        </Modal>
      ))}
    </>
  );
};
