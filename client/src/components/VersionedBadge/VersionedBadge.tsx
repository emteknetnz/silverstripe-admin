import classnames from 'classnames';
import Badge from '../Badge/Badge';
import { _t } from '../../lib/i18n';

export const statuses = ['draft', 'modified', 'live', 'archived'] as const;

export type VersionedBadgeProps = {
    status: (typeof statuses)[number];
    className?: string;
};

const toTitleCase = (str: string) => str.replace(/^\w/, (c) => c.toUpperCase());

const VersionedBadge = ({ status, className }: VersionedBadgeProps) => (
    <Badge
        className={classnames(
            className,
            'versioned-badge',
            `versioned-badge--${status}`,
        )}
        message={_t(`ADMIN.${status.toUpperCase()}`, toTitleCase(status))}
        status="default"
    />
);

export default VersionedBadge;
