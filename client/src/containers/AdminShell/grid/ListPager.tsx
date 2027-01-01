import { useEffect, useRef } from 'react';
import { _t, inject } from '../../../lib/i18n';

type ListPagerProps = {
  offset: number;
  total: number;
  pageSize: number;
  /** The number of items on the page shown */
  itemCount: number;
  onPage: (offset: number) => void;
};

/** The "Previous" and "Next" buttons of a list, with the range that shows */
export const ListPager = ({ offset, total, pageSize, itemCount, onPage }: ListPagerProps) => {
  const pagingFocus = useRef<'previous' | 'next' | null>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // A clicked paging button that becomes disabled drops focus to the page body: hand it to the other one
  useEffect(() => {
    if (pagingFocus.current !== null) {
      (pagingFocus.current === 'next' ? nextRef : previousRef).current?.focus();
      pagingFocus.current = null;
    }
  });

  return (
    <div className="list-screen__paging">
      <button
        ref={previousRef}
        type="button"
        className="btn btn-secondary"
        disabled={offset === 0}
        onClick={() => {
          if (offset - pageSize <= 0) {
            pagingFocus.current = 'next';
          }
          onPage(Math.max(0, offset - pageSize));
        }}
      >
        {_t('SilverStripe\\Forms\\GridField\\GridFieldPaginator.Previous', 'Previous')}
      </button>
      <button
        ref={nextRef}
        type="button"
        className="btn btn-secondary"
        disabled={offset + pageSize >= total}
        onClick={() => {
          if (offset + 2 * pageSize >= total) {
            pagingFocus.current = 'previous';
          }
          onPage(offset + pageSize);
        }}
      >
        {_t('SilverStripe\\Forms\\GridField\\GridFieldPaginator.Next', 'Next')}
      </button>
      {itemCount > 0 && (
        <p className="list-screen__total">
          {inject(_t('ListGrid.SHOWING', 'Showing {from} to {to} of {total}'), {
            from: String(offset + 1),
            to: String(offset + itemCount),
            total: String(total),
          })}
        </p>
      )}
    </div>
  );
};
