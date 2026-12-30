import type { ReactNode } from 'react';
import { ModalBody } from 'reactstrap';

/** The body of a dialog, for a module, which may not import reactstrap */
const DialogBody = ({ children }: { children: ReactNode }) => <ModalBody>{children}</ModalBody>;

export default DialogBody;
