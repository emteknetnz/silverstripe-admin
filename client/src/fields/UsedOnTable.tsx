import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { UsageList } from '../contract/types';
import { callApi, getApiUrl } from '../lib/api/api';
import { _t } from '../lib/i18n';
import type { FieldProps } from './types';

const UsageTable = ({ items }: { items: UsageList['items'] }) => (
  <table className="used-on-table">
    <thead>
      <tr>
        <th scope="col">{_t('Admin.USED_ON', 'Used on')}</th>
        <th scope="col">{_t('Admin.USED_ON_TYPE', 'Type')}</th>
      </tr>
    </thead>
    <tbody>
      {items.map(({ ID, className, title, type, links }) => (
        <tr key={`${className}-${ID}`}>
          <td>{links.edit ? <a href={links.edit}>{title}</a> : title}</td>
          <td>{type}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

/** Reads the list when `element` first shows, which is not while its tab is closed */
const useHasShown = (element: Element | null): boolean => {
  const [hasShown, setHasShown] = useState(false);
  useEffect(() => {
    if (!element || hasShown) {
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setHasShown(true);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, hasShown]);
  return hasShown;
};

const Usage = ({ record }: { record: string }) => {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const hasShown = useHasShown(element);
  const { data, error } = useQuery({
    queryKey: ['usage', record],
    queryFn: () => callApi<UsageList>('GET', `${getApiUrl()}/${record}/usage`),
    enabled: hasShown,
    // Any record can change the uses, so each form reads them again
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const renderContent = () => {
    if (error) {
      return <p role="alert">{error.message}</p>;
    }
    if (!data) {
      return <p>{_t('Admin.LOADING', 'Loading...')}</p>;
    }
    return data.items.length > 0 ? (
      <UsageTable items={data.items} />
    ) : (
      <p>{_t('Admin.NOT_USED', 'This file is currently not in use.')}</p>
    );
  };

  return <div ref={setElement}>{renderContent()}</div>;
};

/** The records that use the record of the form (specs/fields.md, "The used-on table") */
const UsedOnTable = ({ record }: FieldProps) =>
  record === undefined ? null : <Usage record={record} />;

export default UsedOnTable;
