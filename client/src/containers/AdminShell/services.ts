import type { ComponentType } from 'react';

type ShowToast = (message: string) => void;
type OpenModal = <P extends object>(
  Component: ComponentType<P & { onClose: () => void }>,
  props: P,
  options: { title: string },
) => Promise<void>;

let showToast: ShowToast | null = null;
let openInHost: OpenModal | null = null;

export const registerToaster = (show: ShowToast | null): void => {
  showToast = show;
};

export const registerModalHost = (open: OpenModal | null): void => {
  openInHost = open;
};

/** Shows `message` as a plain-text notice */
export const toast = (message: string): void => {
  if (!showToast) {
    throw new Error('The admin shell is not mounted, so toast() cannot show a notice');
  }
  showToast(message);
};

/** Renders `Component` with `props` and an `onClose` in a modal headed by `title`. Resolves when the modal closes */
export const openModal = <P extends object>(
  Component: ComponentType<P & { onClose: () => void }>,
  props: P,
  options: { title: string },
): Promise<void> => {
  if (!openInHost) {
    return Promise.reject(
      new Error('The admin shell is not mounted, so openModal() cannot open a modal'),
    );
  }
  return openInHost(Component, props, options);
};
