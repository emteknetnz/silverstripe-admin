export type SudoHandler = () => Promise<boolean>;

let handler: SudoHandler | null = null;

/** Registers the function that asks the user to confirm their password, or clears it with null */
export const setSudoHandler = (next: SudoHandler | null): void => {
  handler = next;
};

export const getSudoHandler = (): SudoHandler | null => handler;
