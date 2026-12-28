import { getRecordMeta } from '../lib/modules/recordMeta';
import { getStatusLabel } from '../lib/modules/statusLabel';

export type RecordStatusProps = {
  record: unknown;
  values?: unknown;
  dirty?: boolean;
};

const RecordStatus = ({ record }: RecordStatusProps) => {
  if (!record) {
    return null;
  }
  const { className, status } = getRecordMeta(record);
  const label = status ? getStatusLabel(status) : (className?.split('\\').pop() ?? '');
  return label === '' ? null : <span className="badge text-bg-secondary">{label}</span>;
};

export default RecordStatus;
