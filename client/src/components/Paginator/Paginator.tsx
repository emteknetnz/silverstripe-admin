import type { ChangeEvent } from 'react';
import { _t, inject } from '../../lib/i18n';

export type PaginatorProps = {
    totalItems: number;
    maxItemsPerPage: number;
    /** 1-based: the first page is 1, not 0 */
    currentPage: number;
    onChangePage: (page: number) => void;
    title?: string;
};

const pageCountSeparator = '/';

const Paginator = ({
    totalItems,
    maxItemsPerPage,
    currentPage,
    onChangePage,
    title = '',
}: PaginatorProps) => {
    const totalPages = Math.ceil(totalItems / maxItemsPerPage);

    const handleSelect = (evt: ChangeEvent<HTMLSelectElement>) => {
        onChangePage(Number(evt.target.value));
    };

    const ariaLabel = inject(
        _t(
            'Admin.CURRENT_PAGE_CURRENTLY',
            'Current page, currently {current} of {total}',
        ),
        { current: currentPage, total: totalPages },
    );

    const navigationLabel = title
        ? inject(_t('Admin.PAGINATION_FOR_TITLE', 'Pagination for {title}'), {
              title,
          })
        : _t('Admin.PAGINATION', 'Pagination');

    return (
        <nav aria-label={navigationLabel} className="paginator-footer">
            <div>
                <div className="paginator-prev">
                    {currentPage !== 1 && (
                        <button
                            type="button"
                            onClick={() => onChangePage(currentPage - 1)}
                        >
                            <span
                                className="paginator-icon font-icon-angle-left"
                                aria-hidden="true"
                            />
                            <span className="visually-hidden">
                                {_t('Admin.PREVIOUS', 'Previous')}
                            </span>
                        </button>
                    )}
                </div>
                <div className="paginator-page">
                    <select
                        value={currentPage}
                        onChange={handleSelect}
                        aria-label={ariaLabel}
                    >
                        {Array.from({ length: totalPages }, (_, index) => (
                            <option key={index + 1} value={index + 1}>
                                {index + 1}
                            </option>
                        ))}
                    </select>{' '}
                    {pageCountSeparator} {totalPages}
                </div>
                <div className="paginator-next">
                    {currentPage !== totalPages && (
                        <button
                            type="button"
                            onClick={() => onChangePage(currentPage + 1)}
                        >
                            <span
                                className="paginator-icon font-icon-angle-right"
                                aria-hidden="true"
                            />
                            <span className="visually-hidden">
                                {_t('Admin.NEXT', 'Next')}
                            </span>
                        </button>
                    )}
                </div>
            </div>
        </nav>
    );
};

export { Paginator as Component };

export default Paginator;
