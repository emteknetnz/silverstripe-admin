import type { ReactNode } from 'react';
import { ModalFooter } from 'reactstrap';

/** The footer of a dialog, for a module, which may not import reactstrap */
const DialogFooter = ({ children }: { children: ReactNode }) => (
  <ModalFooter>{children}</ModalFooter>
);

export default DialogFooter;
