import { _t } from '../lib/i18n';
import { getRecordMeta } from '../lib/modules/recordMeta';

export type RecordStatusProps = {
    record: unknown;
    values?: unknown;
    dirty?: boolean;
};

const getStatusLabel = (status: string): string => {
    switch (status) {
        case 'draft':
            return _t('Admin.RECORD_STATUS_DRAFT', 'Draft');
        case 'modified':
            return _t('Admin.RECORD_STATUS_MODIFIED', 'Modified');
        case 'published':
            return _t('Admin.RECORD_STATUS_PUBLISHED', 'Published');
        case 'not_localised':
            return _t('Admin.RECORD_STATUS_NOT_LOCALISED', 'Not localised');
        default:
            return status;
    }
};

const RecordStatus = ({ record }: RecordStatusProps) => {
    if (!record) {
        return null;
    }
    const { className, status } = getRecordMeta(record);
    const label = status
        ? getStatusLabel(status)
        : (className?.split('\\').pop() ?? '');
    return label === '' ? null : (
        <span className="badge text-bg-secondary">{label}</span>
    );
};

export default RecordStatus;
