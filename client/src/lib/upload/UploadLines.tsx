import { useEffect, useRef } from 'react';
import { _t } from '../i18n';
import type { UploadItem, UploadQueue } from './uploadQueue';
import './UploadLines.css';

type UploadLineList = Pick<UploadQueue, 'cancel' | 'remove'> & { items: readonly UploadItem[] };

const UploadLine = ({ item, uploads }: { item: UploadItem; uploads: UploadLineList }) => {
  const hasFailed = item.status === 'failed';
  return (
    <li className="upload-lines__line">
      <span className="upload-lines__name">{item.name}</span>
      {item.status === 'uploading' && <span>{_t('Admin.UPLOADING', 'Uploading...')}</span>}
      {hasFailed && (
        <span className="upload-lines__error" role="alert">
          {item.message}
        </span>
      )}
      <button
        type="button"
        className="btn btn-link"
        onClick={() => (hasFailed ? uploads.remove(item.key) : uploads.cancel(item.key))}
      >
        {hasFailed
          ? _t('Admin.UPLOAD_REMOVE', 'Remove')
          : _t('Admin.UPLOAD_CANCEL', 'Cancel upload')}
      </button>
    </li>
  );
};

/** One line for each upload of a queue. The live region is there before its first line */
const UploadLines = ({ uploads }: { uploads: UploadLineList }) => {
  const regionRef = useRef<HTMLDivElement>(null);
  const heldRef = useRef<Element | null>(null);

  // A line that goes takes its focused button with it. Passive, so that a host that moves the focus
  // to a control of its own, which it does in a layout effect, comes first
  useEffect(() => {
    const held = heldRef.current;
    if (held && !held.isConnected && document.activeElement === document.body) {
      heldRef.current = null;
      regionRef.current?.focus();
    }
  }, [uploads.items]);

  return (
    <div
      role="status"
      ref={regionRef}
      tabIndex={-1}
      onFocus={(event) => {
        heldRef.current = event.target === event.currentTarget ? null : event.target;
      }}
    >
      {uploads.items.length > 0 && (
        <ul className="upload-lines">
          {uploads.items.map((item) => (
            <UploadLine key={item.key} item={item} uploads={uploads} />
          ))}
        </ul>
      )}
    </div>
  );
};

export default UploadLines;
