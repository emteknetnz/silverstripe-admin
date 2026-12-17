import type { MouseEvent } from 'react';
import { Toast as BsToast, ToastBody } from 'reactstrap';
import classnames from 'classnames';
import Button from '../Button/Button';
import { _t } from '../../lib/i18n';
import { ToastActions, type ToastActionDefinition } from './ToastActions';

// reactstrap's own default; its Fade has no default timeout under React 19
const FADE_TIMEOUT_MS = 150;

export type ToastType = 'notice' | 'success' | 'warning' | 'error';

export type ToastProps = {
    text: string;
    dismissed: boolean;
    type: ToastType;
    actions?: ToastActionDefinition[];
    onDismiss?: () => void;
};

/**
 * Display an individual toast
 */
const Toast = ({
    type,
    text,
    onDismiss = () => {},
    dismissed,
    actions = [],
}: ToastProps) => {
    const toggle = (e: MouseEvent) => {
        e.preventDefault();
        onDismiss();
    };

    const className = classnames('toast', `toast--${type}`, {
        'toast--dismissing': dismissed,
    });

    return (
        <BsToast
            className={className}
            isOpen
            transition={{ timeout: FADE_TIMEOUT_MS, unmountOnExit: true }}
        >
            <ToastBody className="toast__body">
                <Button
                    className="toast__close"
                    icon="cancel"
                    noText
                    onClick={toggle}
                    color="none"
                >
                    {_t('Admin.DISMISS', 'Dismiss')}
                </Button>
                <div
                    className="toast__content"
                    role="alert"
                    aria-live="assertive"
                    aria-atomic="true"
                >
                    {text}
                </div>
            </ToastBody>
            {actions.length > 0 && (
                <ToastActions
                    actions={actions}
                    onDismiss={onDismiss}
                    dismissed={dismissed}
                />
            )}
        </BsToast>
    );
};

export default Toast;
