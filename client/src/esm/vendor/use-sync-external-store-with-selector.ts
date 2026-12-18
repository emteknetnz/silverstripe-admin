import { useCallback, useRef, useSyncExternalStore } from 'react';

type Cached<Snapshot, Selection> = {
  snapshot: Snapshot;
  selector: (snapshot: Snapshot) => Selection;
  selection: Selection;
};

// Replaces the CommonJS shim of the same name, which requires React where the build leaves React to the page
export const useSyncExternalStoreWithSelector = <Snapshot, Selection>(
  subscribe: (onStoreChange: () => void) => () => void,
  getSnapshot: () => Snapshot,
  getServerSnapshot: (() => Snapshot) | null | undefined,
  selector: (snapshot: Snapshot) => Selection,
  isEqual?: (a: Selection, b: Selection) => boolean,
): Selection => {
  const cache = useRef<Cached<Snapshot, Selection> | null>(null);
  const select = useCallback(
    (read: () => Snapshot): Selection => {
      const snapshot = read();
      const previous = cache.current;
      if (previous !== null && previous.snapshot === snapshot && previous.selector === selector) {
        return previous.selection;
      }
      const selected = selector(snapshot);
      const selection =
        previous !== null && isEqual?.(previous.selection, selected)
          ? previous.selection
          : selected;
      cache.current = { snapshot, selector, selection };
      return selection;
    },
    [selector, isEqual],
  );
  return useSyncExternalStore(
    subscribe,
    () => select(getSnapshot),
    getServerSnapshot ? () => select(getServerSnapshot) : undefined,
  );
};
