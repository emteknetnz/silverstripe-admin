import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type DirtyRegistry = { isDirty: boolean; clear: (id: string) => void };

type DirtyActions = {
  report: (id: string, isDirty: boolean) => void;
  remove: (id: string) => void;
};

const NO_REGISTRY: DirtyRegistry = { isDirty: false, clear: () => {} };

const DirtyStateContext = createContext<boolean | null>(null);
// Kept apart from the state so that a form's reporting effect does not re-run each time any entry changes.
const DirtyActionsContext = createContext<(DirtyActions & { clear: (id: string) => void }) | null>(
  null,
);

/** A provider inside another one is a scope: it answers for its own forms and passes each change on */
export const DirtyRegistryProvider = ({ children }: { children: ReactNode }) => {
  const outer = useContext(DirtyActionsContext);
  const [entries, setEntries] = useState<Record<string, boolean>>({});

  const report = useCallback(
    (id: string, isDirty: boolean) => {
      setEntries((previous) =>
        previous[id] === isDirty ? previous : { ...previous, [id]: isDirty },
      );
      outer?.report(id, isDirty);
    },
    [outer],
  );
  const remove = useCallback(
    (id: string) => {
      setEntries((previous) => {
        if (!(id in previous)) {
          return previous;
        }
        const { [id]: removed, ...rest } = previous;
        void removed;
        return rest;
      });
      outer?.remove(id);
    },
    [outer],
  );
  const clear = useCallback((id: string) => report(id, false), [report]);

  const actions = useMemo(() => ({ report, remove, clear }), [report, remove, clear]);
  const isDirty = Object.values(entries).some(Boolean);

  return (
    <DirtyActionsContext.Provider value={actions}>
      <DirtyStateContext.Provider value={isDirty}>{children}</DirtyStateContext.Provider>
    </DirtyActionsContext.Provider>
  );
};

export const useDirtyRegistry = (): DirtyRegistry => {
  const isDirty = useContext(DirtyStateContext);
  const actions = useContext(DirtyActionsContext);
  return useMemo(
    () => (isDirty === null || actions === null ? NO_REGISTRY : { isDirty, clear: actions.clear }),
    [isDirty, actions],
  );
};

export const useReportDirty = (id: string, isDirty: boolean): void => {
  const actions = useContext(DirtyActionsContext);
  useEffect(() => {
    if (actions === null) {
      return undefined;
    }
    actions.report(id, isDirty);
    return () => actions.remove(id);
  }, [actions, id, isDirty]);
};
