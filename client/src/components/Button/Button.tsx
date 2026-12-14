import type { ReactNode } from 'react';
import {
    Button as BaseButton,
    type ButtonProps as BaseButtonProps,
} from 'reactstrap';
import classnames from 'classnames';

export type ButtonProps = Omit<BaseButtonProps, 'children' | 'className'> & {
    noText?: boolean;
    icon?: string;
    className?: string;
    children?: ReactNode;
};

const Button = ({
    icon,
    className,
    noText = false,
    children,
    ...props
}: ButtonProps) => (
    <BaseButton
        className={classnames(className, { 'btn--no-text': noText })}
        aria-label={
            noText && typeof children === 'string' ? children : undefined
        }
        {...props}
    >
        {icon && (
            <span
                className={`btn__icon font-icon-${icon}`}
                aria-hidden="true"
            />
        )}
        {noText ? undefined : children}
    </BaseButton>
);

export default Button;
