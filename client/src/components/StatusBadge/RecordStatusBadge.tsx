import { _t } from '../../lib/i18n';
import StatusBadge from './StatusBadge';

/** The badge of a record's status, none for a published record, as in the tree */
const RecordStatusBadge = ({ status }: { status: string | undefined }) => {
  if (status === 'draft') {
    return <StatusBadge status={status} text={_t('Admin.RECORD_STATUS_DRAFT', 'Draft')} />;
  }
  if (status === 'modified') {
    return <StatusBadge status={status} text={_t('Admin.RECORD_STATUS_MODIFIED', 'Modified')} />;
  }
  if (status === 'not_localised') {
    return <StatusBadge text={_t('Admin.RECORD_STATUS_NOT_LOCALISED', 'Not localised')} />;
  }
  return null;
};

export default RecordStatusBadge;
