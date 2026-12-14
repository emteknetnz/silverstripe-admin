import type { ReactNode } from 'react';
import classnames from 'classnames';

export const STATUSES = ['archived', 'draft', 'modified'] as const;

export type StatusBadgeProps = {
    status?: (typeof STATUSES)[number];
    text: ReactNode;
    title?: string;
};

const StatusBadge = ({ status, text, title }: StatusBadgeProps) => (
    <span
        className={classnames(
            'status-badge',
            status && `status-badge--${status}`,
        )}
        title={title}
    >
        {text}
    </span>
);

export default StatusBadge;
