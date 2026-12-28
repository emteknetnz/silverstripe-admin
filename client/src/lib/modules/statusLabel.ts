import { _t } from '../i18n';

/** The label of a record's `meta.status`, or the status itself when it is not one of the contract's */
export const getStatusLabel = (status: string): string => {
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
