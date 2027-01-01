import type { ApiRecord } from '../../../contract/types';
import { formatDateTime } from '../../../lib/formatDateTime';
import { _t } from '../../../lib/i18n';

/** When the record was saved and published */
const RecordDates = ({ versioned }: { versioned: NonNullable<ApiRecord['meta']['versioned']> }) => (
  <div className="record-dates">
    <dl className="record-dates__dates">
      <dt>{_t('SilverStripe\\CMS\\Model\\SiteTree.LASTSAVED', 'Last saved')}</dt>
      <dd>{formatDateTime(versioned.lastEdited)}</dd>
      {versioned.lastPublished !== null && (
        <>
          <dt>{_t('SilverStripe\\CMS\\Model\\SiteTree.LASTPUBLISHED', 'Last published')}</dt>
          <dd>{formatDateTime(versioned.lastPublished)}</dd>
        </>
      )}
    </dl>
    {versioned.lastPublished === null && (
      <p>{_t('SilverStripe\\CMS\\Model\\SiteTree.NOTPUBLISHED', 'Not published')}</p>
    )}
  </div>
);

export default RecordDates;
