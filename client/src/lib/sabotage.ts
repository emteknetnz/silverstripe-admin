// A switch the jig turns on to prove a test fails without its guard; Vite folds the mode test to false in production
export const isSabotaged = (name: string): boolean =>
  import.meta.env.MODE === 'test' &&
  (process.env.SS_JIG_SABOTAGE ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .includes(name);
