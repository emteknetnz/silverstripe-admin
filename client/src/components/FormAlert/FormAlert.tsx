import { useState } from 'react';
import type { ReactNode } from 'react';
import { Alert } from 'reactstrap';
import classnames from 'classnames';

export type FormAlertValue =
    string | { html: string | null } | { react: ReactNode } | { text: string };

export type FormAlertProps = {
    extraClass?: string;
    className?: string;
    type?: string;
    value?: FormAlertValue | null;
    onClosed?: () => void;
    closeLabel?: string;
    visible?: boolean;
};

// reactstrap's Alert reads Fade.defaultProps, which are empty under React 18.3, so the timeout is passed in.
const alertTransition = {
    baseClass: 'fade',
    baseClassActive: 'show',
    timeout: 150,
};

const getAlertColour = (type?: string) => {
    // See ValidationResult::TYPE_ constant definitions in PHP.
    switch (type) {
        case 'good':
        case 'success':
            return 'success';
        case 'info':
            return 'info';
        case 'warn':
        case 'warning':
            return 'warning';
        default:
            return 'danger';
    }
};

// lib/castStringToElement.js holds JSX in a .js file, which Vitest cannot parse.
// Form.js and asset-admin's Gallery.js still use it, so it stays until E4.
const renderBody = (value: FormAlertValue | null | undefined) => {
    if (value === undefined || value === null) {
        return null;
    }
    if (typeof value === 'string') {
        return <div>{value}</div>;
    }
    if ('react' in value) {
        return <div>{value.react}</div>;
    }
    if ('html' in value) {
        return value.html === null ? null : (
            // eslint-disable-next-line react/no-danger -- server-rendered HTML; admin has no ServerHtml component yet
            <div dangerouslySetInnerHTML={{ __html: value.html }} />
        );
    }
    return <div>{value.text}</div>;
};

/**
 * A wrapper for Alert messages in reactstrap.
 * Displays a given message.
 */
const FormAlert = ({
    extraClass = '',
    className = '',
    type,
    value,
    onClosed,
    closeLabel,
    visible,
}: FormAlertProps) => {
    const [isVisible, setIsVisible] = useState(true);

    const handleClosed = () => {
        if (typeof onClosed === 'function') {
            onClosed();
        } else {
            setIsVisible(false);
        }
    };

    if ((typeof visible !== 'boolean' && isVisible) || visible) {
        // needs to be inside a div because the `Alert` component does some magic with props.children
        const body = renderBody(value);
        if (body) {
            return (
                <Alert
                    className={classnames([
                        'message-box',
                        `message-box--${type || 'no-type'}`,
                        className,
                        extraClass,
                    ])}
                    color={getAlertColour(type)}
                    toggle={closeLabel ? handleClosed : undefined}
                    closeAriaLabel={closeLabel}
                    transition={alertTransition}
                    isOpen={closeLabel ? isVisible : true}
                >
                    {body}
                </Alert>
            );
        }
    }
    return null;
};

export default FormAlert;
