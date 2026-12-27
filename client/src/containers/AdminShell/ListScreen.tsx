import { getApiUrl } from '../../lib/api/api';
import type { MenuResource } from '../../contract/types';
import { _t } from '../../lib/i18n';
import { useApiRoot } from './ApiRootContext';
import { ResourceTabs } from './ResourceTabs';
import { ListGrid } from './grid/ListGrid';
import { useDocumentTitle } from './useDocumentTitle';

export type ListScreenProps = {
  /** The router path of the section, without slashes */
  section: string;
  resource: string;
  /** The resource's module segment from the menu */
  module: string;
  title: string;
  singular: string;
  /** Every resource of the menu entry */
  resources: MenuResource[];
};

export const ListScreen = ({ section, resource, module, title, resources }: ListScreenProps) => {
  const root = useApiRoot();
  useDocumentTitle(title);
  const listed = root.modules[module]?.resources[resource];
  if (listed === undefined) {
    return <p>{_t('Admin.SHELL_NOT_FOUND', 'This page could not be found.')}</p>;
  }
  return (
    <>
      <ResourceTabs section={section} resources={resources} current={resource} />
      <h1 className="list-screen__title">{title}</h1>
      <ListGrid
        // A new resource starts on its first page, with no search or sort
        key={`${section}/${resource}`}
        title={title}
        listUrl={`${getApiUrl()}/${module}/${resource}`}
        columns={listed.columns}
        editPath={`/${section}/${resource}`}
        resource={`${module}/${resource}`}
        list={listed}
      />
    </>
  );
};
