import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { LightItem, PagedList } from '../../../contract/types';
import { callApi } from '../../../lib/api/api';
import { _t, inject } from '../../../lib/i18n';
import type { ListToolbarItem } from './ListBulk';
import { toErrorMessages } from './listText';
import { toCellText, type Column } from './ListTable';
import { setFilterParams } from './useList';

const PRINT_PAGE_SIZE = 100;
const PRINT_ROW_LIMIT = 1000;

type PrintedList = { items: LightItem[]; total: number };

export type ListExportPrintOptions = {
  listUrl: string;
  title: string;
  columns: Column[];
  sort: string;
  q: string;
  filter?: Record<string, string>;
};

const toQuery = (sort: string, q: string): URLSearchParams => {
  const params = new URLSearchParams();
  if (sort !== '') {
    params.set('sort', sort);
  }
  if (q !== '') {
    params.set('q', q);
  }
  return params;
};

/** The file name the server gave the answer, else a plain one */
const toFileName = (response: Response): string =>
  /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ?? 'export.csv';

const saveFile = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

/** Reads the list page by page, with its current sort, search and filter, up to the print limit */
const readPrintedList = async (
  listUrl: string,
  sort: string,
  q: string,
  filter?: Record<string, string>,
): Promise<PrintedList> => {
  const items: LightItem[] = [];
  let total = 0;
  do {
    const params = toQuery(sort, q);
    setFilterParams(params, filter);
    params.set('limit', String(PRINT_PAGE_SIZE));
    params.set('offset', String(items.length));
    // Pages are read one after another, so the total is known before the next offset
    const page = await callApi<PagedList>('GET', `${listUrl}?${params.toString()}`);
    if (page === null || page.items.length === 0) {
      break;
    }
    items.push(...page.items);
    total = page.total;
  } while (items.length < Math.min(total, PRINT_ROW_LIMIT));
  return { items: items.slice(0, PRINT_ROW_LIMIT), total };
};

type PrintContainerProps = {
  title: string;
  columns: Column[];
  list: PrintedList;
  onDone: () => void;
};

/** The print container: a child of `<body>`, which a `@media print` rule shows alone */
const PrintContainer = ({ title, columns, list, onDone }: PrintContainerProps) => {
  const [host] = useState(() => {
    const element = document.createElement('div');
    element.className = 'list-print';
    return element;
  });

  useEffect(() => {
    document.body.appendChild(host);
    window.addEventListener('afterprint', onDone, { once: true });
    window.print();
    return () => {
      window.removeEventListener('afterprint', onDone);
      host.remove();
    };
  }, [host, onDone]);

  const now = new Date();
  return createPortal(
    <>
      <h1>{title}</h1>
      <p>
        {inject(_t('ListGrid.PRINTED_AT', 'Printed at {time}, {date}'), {
          time: now.toLocaleTimeString(),
          date: now.toLocaleDateString(),
        })}
      </p>
      {list.total > list.items.length && (
        <p>
          {inject(
            _t('ListGrid.PRINT_LIMIT', 'Only the first {printed} of {total} items are printed.'),
            {
              printed: String(list.items.length),
              total: String(list.total),
            },
          )}
        </p>
      )}
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.name}>{column.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.items.map((item) => (
            <tr key={item.ID}>
              {columns.map((column) => (
                <td key={column.name}>{toCellText(item[column.name])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>,
    host,
  );
};

/** The core toolbar items Export and Print of the list grid, with their errors and the print container */
export const useListExportPrint = ({
  listUrl,
  title,
  columns,
  sort,
  q,
  filter,
}: ListExportPrintOptions) => {
  const [errors, setErrors] = useState<string[]>([]);
  const [printed, setPrinted] = useState<PrintedList | null>(null);

  const closePrint = useCallback(() => setPrinted(null), []);

  const exportList = async () => {
    setErrors([]);
    try {
      const response = await callApi<Response>('POST', `${listUrl}:export`, {
        body: {
          ...Object.fromEntries(toQuery(sort, q)),
          ...(filter && Object.keys(filter).length > 0 ? { filter } : {}),
        },
        raw: true,
      });
      if (response !== null) {
        saveFile(await response.blob(), toFileName(response));
      }
    } catch (failure) {
      setErrors(failure instanceof Error ? toErrorMessages(failure) : []);
    }
  };

  const printList = async () => {
    setErrors([]);
    try {
      setPrinted(await readPrintedList(listUrl, sort, q, filter));
    } catch (failure) {
      setErrors(failure instanceof Error ? toErrorMessages(failure) : []);
    }
  };

  const items: ListToolbarItem[] = [
    {
      name: 'export',
      label: _t('SilverStripe\\Forms\\GridField\\GridField.CSVEXPORT', 'Export to CSV'),
      onClick: () => void exportList(),
    },
    {
      name: 'print',
      label: _t('SilverStripe\\Forms\\GridField\\GridField.Print', 'Print'),
      onClick: () => void printList(),
    },
  ];
  const printContainer =
    printed === null ? null : (
      <PrintContainer title={title} columns={columns} list={printed} onDone={closePrint} />
    );
  return { items, errors, printContainer };
};
