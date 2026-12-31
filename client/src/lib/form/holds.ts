import { createContext, useEffect, useState } from 'react';
import { isSabotaged } from '../sabotage';

/** The requests that will change a field of one form, which its submit waits for */
export type Holds = {
  hold: <T>(work: Promise<T>) => Promise<T>;
  isHeld: () => boolean;
  /**
   * Resolves when nothing is held and the form has rendered what the answers changed.
   * False when a promise that it waited for rejected.
   */
  wait: () => Promise<boolean>;
};

export const HoldsContext = createContext<Holds | null>(null);

const createHolds = (afterRender: () => Promise<void>): Holds => {
  const pending = new Set<Promise<unknown>>();
  // One list for each running wait, so a promise held during a wait is waited for, also when it settles first
  const waits = new Set<Promise<unknown>[]>();
  return {
    hold: (work) => {
      // Jig sabotage switch, removed before the pull requests (see Sabotage)
      if (isSabotaged('submit-ignores-holds')) {
        return work;
      }
      pending.add(work);
      waits.forEach((seen) => seen.push(work));
      const release = () => {
        pending.delete(work);
      };
      void work.then(release, release);
      return work;
    },
    isHeld: () => pending.size > 0,
    wait: async () => {
      const seen = [...pending];
      let next = 0;
      let isAccepted = true;
      waits.add(seen);
      while (next < seen.length) {
        while (next < seen.length) {
          await seen[next++].catch(() => {
            isAccepted = false;
          });
        }
        await afterRender();
      }
      waits.delete(seen);
      return isAccepted;
    },
  };
};

/** The holds of the form whose provider calls this */
export const useCreateHolds = (): Holds => {
  const [rendered] = useState<(() => void)[]>(() => []);
  const [, setRound] = useState(0);
  useEffect(() => {
    rendered.splice(0).forEach((resolve) => resolve());
  });
  const [holds] = useState(() =>
    createHolds(
      () =>
        new Promise((resolve) => {
          rendered.push(resolve);
          setRound((round) => round + 1);
        }),
    ),
  );
  return holds;
};
