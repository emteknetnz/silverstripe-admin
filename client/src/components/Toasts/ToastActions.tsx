import type { MouseEvent } from 'react';
import Button from '../Button/Button';

export type ToastActionDefinition = {
    label: string;
    href?: string | null;
    onClick?: () => void;
};

export type ToastActionProps = ToastActionDefinition & {
    dismissed: boolean;
    onDismiss: () => void;
};

export type ToastActionsProps = {
    dismissed: boolean;
    actions?: ToastActionDefinition[];
    onDismiss: () => void;
};

/**
 * Display an individual toast action. Actions can be button or links.
 * When an href prop is provided, we assume the action is meant to be a link.
 */
const ToastAction = ({
    label,
    href,
    onClick,
    dismissed,
    onDismiss,
}: ToastActionProps) => {
    const handleClick = (e: MouseEvent) => {
        e.preventDefault();

        // When the toast is in the process of being dismiss, suppress action
        if (!dismissed) {
            onClick?.();
            // Dismiss the toast after it has fired its action
            onDismiss();
        }
    };

    return href ? (
        <Button color="link" className="toast__action" href={href} tag="a">
            {label}
        </Button>
    ) : (
        <Button color="link" className="toast__action" onClick={handleClick}>
            {label}
        </Button>
    );
};

/**
 * Display a list of toast actions. Up to 2 actions can be displayed.
 */
const ToastActions = ({
    actions = [],
    dismissed,
    onDismiss,
}: ToastActionsProps) =>
    actions.length === 0 ? null : (
        <div className="toast__actions">
            {actions.slice(0, 2).map(({ label, ...props }) => (
                <ToastAction
                    key={label}
                    label={label}
                    {...props}
                    onDismiss={onDismiss}
                    dismissed={dismissed}
                />
            ))}
        </div>
    );

export { ToastAction, ToastActions };

export default ToastActions;
