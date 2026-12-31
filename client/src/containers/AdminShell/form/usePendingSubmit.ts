import { useRef } from 'react';

/** The submit in flight, which `save` waits for, because a second one would send the old token */
export const usePendingSubmit = (isRefused: () => boolean) => {
  const pendingRef = useRef<Promise<boolean> | null>(null);
  // Resolves to false when `work` sent nothing, or the API refused what it sent
  const trackSubmit = (work: () => Promise<boolean>) => {
    const pending: Promise<boolean> = work()
      .then((isSent) => isSent && !isRefused())
      .finally(() => {
        if (pendingRef.current === pending) {
          pendingRef.current = null;
        }
      });
    pendingRef.current = pending;
    return pending;
  };
  const getPendingSubmit = () => pendingRef.current;
  return { trackSubmit, getPendingSubmit };
};
