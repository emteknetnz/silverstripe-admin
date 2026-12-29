import { useId } from 'react';
import type { ComponentType, KeyboardEventHandler, MouseEventHandler, ReactNode } from 'react';
import { Modal as ReactStrapModal, ModalHeader as ReactStrapModalHeader } from 'reactstrap';
import { _t } from '../../lib/i18n';
import ModalCloseButton from './ModalCloseButton';

export type ModalTitle = string | boolean | { html: string } | null;

export type ModalComponentProps = {
  isOpen?: boolean;
  toggle?: KeyboardEventHandler | MouseEventHandler;
  className?: string;
  modalClassName?: string;
  size?: string;
  fade?: boolean;
  backdrop?: boolean | 'static';
  labelledBy?: string;
  trapFocus?: boolean;
  returnFocusAfterClose?: boolean;
  children?: ReactNode;
};

export type ModalHeaderComponentProps = {
  toggle?: MouseEventHandler;
  title?: string;
  close?: ReactNode;
  children?: ReactNode;
};

export type ModalCloseButtonComponentProps = {
  onClosed?: () => void;
};

export type ModalProps = {
  children?: ReactNode;
  className?: string;
  fade?: boolean;
  isOpen?: boolean;
  modalClassName?: string;
  ModalComponent?: ComponentType<ModalComponentProps>;
  ModalHeaderComponent?: ComponentType<ModalHeaderComponentProps>;
  ModalCloseButtonComponent?: ComponentType<ModalCloseButtonComponentProps>;
  onClosed?: () => void;
  size?: '' | 'sm' | 'lg' | 'xl';
  showCloseButton?: boolean;
  title?: ModalTitle;
};

/**
 * The modal title can be a string or an object with an html property.
 * Returns the title as plain text.
 */
const parseTitle = (title: ModalTitle): string => {
  if (typeof title === 'string') {
    return title;
  }
  if (title !== null && typeof title === 'object') {
    // FormSchema title occasionally contains html, only render text for modal title
    const doc = new DOMParser().parseFromString(title.html, 'text/html');
    return doc.body.textContent || '';
  }
  return '';
};

type FocusTrap = { trapFocus: (event: FocusEvent) => void };

// Not in the types of reactstrap. Its constructor binds the method of the subclass
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the type is as the source of reactstrap has it
const { trapFocus } = ReactStrapModal.prototype as unknown as FocusTrap;

/** TinyMCE puts its menus and dialogs on `body`, so the focus trap must leave focus in them */
class ShellModal extends ReactStrapModal {
  trapFocus(event: FocusEvent) {
    if (event.target instanceof Element && event.target.closest('.tox-tinymce-aux')) {
      return;
    }
    trapFocus.call(this, event);
  }
}

/**
 * Component to render a modal
 */
const Modal = ({
  children,
  className,
  fade = true,
  isOpen = false,
  modalClassName,
  ModalComponent = ShellModal,
  ModalHeaderComponent = ReactStrapModalHeader,
  ModalCloseButtonComponent = ModalCloseButton,
  onClosed,
  showCloseButton,
  size,
  title = null,
}: ModalProps) => {
  const titleId = useId();
  const titleText = parseTitle(title);
  const hasTitle = title !== false;
  return (
    <ModalComponent
      isOpen={isOpen}
      toggle={onClosed}
      className={className}
      modalClassName={modalClassName}
      size={size}
      fade={fade}
      // A stray click outside must not lose what the user typed. Escape still closes it
      backdrop="static"
      labelledBy={hasTitle && titleText ? titleId : undefined}
      trapFocus
      returnFocusAfterClose
    >
      {hasTitle && (
        <ModalHeaderComponent
          toggle={onClosed}
          title={titleText}
          close={<ModalCloseButtonComponent onClosed={onClosed} />}
        >
          <span id={titleId}>{titleText}</span>
        </ModalHeaderComponent>
      )}

      {title === false && showCloseButton === true && typeof onClosed === 'function' && (
        <button
          type="button"
          className="btn-close modal__close-button"
          onClick={onClosed}
          aria-label={_t('Admin.CLOSE', 'Close')}
        />
      )}

      {children}
    </ModalComponent>
  );
};

export default Modal;
