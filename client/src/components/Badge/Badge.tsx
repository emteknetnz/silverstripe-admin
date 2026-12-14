import type { ReactNode } from 'react';
import { memo } from 'react';
import classnames from 'classnames';

export const statuses = [
    'default',
    'info',
    'success',
    'warning',
    'danger',
    'primary',
    'secondary',
] as const;

export type BadgeStatus = (typeof statuses)[number];

export type BadgeProps = {
    message?: ReactNode;
    status?: BadgeStatus | null | '';
    className?: string;
    inverted?: boolean;
};

const Badge = ({
    status = 'default',
    inverted = false,
    className = 'rounded-pill',
    message,
}: BadgeProps) => {
    if (!status) {
        return null;
    }

    const colourClass = inverted
        ? `text-bg-${status}--inverted`
        : `text-bg-${status}`;

    const compiledClassNames = classnames(
        className,
        'badge',
        `badge-${status}`,
        colourClass,
    );
    return <span className={compiledClassNames}>{message}</span>;
};

// Wrapping export in React.memo() because the old class component extended React.PureComponent
export default memo(Badge);
