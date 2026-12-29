import { useRef, useState } from 'react';
import type { ErrorItem } from '../../../contract/types';
import { ApiError } from '../../../lib/api/api';
import { logError } from '../../../lib/probe';

/** The busy state and error reporting that every action of a form's save bar shares */
export const useBusyActions = (setErrors: (items: ErrorItem[]) => void) => {
  const [busyNames, setBusyNames] = useState<readonly string[]>([]);
  const busyRef = useRef(new Set<string>());
  // A failed action shows as the form's own error
  const reportFailure = async (work: () => unknown) => {
    try {
      await work();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.errors);
      } else {
        logError('A record action failed', error);
      }
    }
  };
  // Work that returns a promise is busy until it settles
  const run = async (name: string, work: () => unknown) => {
    if (busyRef.current.has(name)) {
      return;
    }
    const pending = work();
    if (!(pending instanceof Promise)) {
      return;
    }
    busyRef.current.add(name);
    setBusyNames([...busyRef.current]);
    try {
      await reportFailure(() => pending);
    } finally {
      busyRef.current.delete(name);
      setBusyNames([...busyRef.current]);
    }
  };
  const isBusy = (name: string) => busyNames.includes(name);
  return { run, isBusy, reportFailure };
};
