import { getApiUrl } from '../../lib/api/api';
import { _t } from '../../lib/i18n';
import { useApiRoot } from './ApiRootContext';
import { ListGrid } from './grid/ListGrid';
import './ListScreen.css';

export type ListScreenProps = {
  /** The router path of the section, without slashes */
  section: string;
  resource: string;
  /** The resource's module segment from the menu */
  module: string;
  title: string;
};

export const ListScreen = ({ section, resource, module, title }: ListScreenProps) => {
  const root = useApiRoot();
  const listed = root.modules[module]?.resources[resource];
  if (listed === undefined) {
    return <p>{_t('Admin.SHELL_NOT_FOUND', 'This page could not be found.')}</p>;
  }
  return (
    <ListGrid
      // A new resource starts on its first page, with no search or sort
      key={`${section}/${resource}`}
      title={title}
      listUrl={`${getApiUrl()}/${module}/${resource}`}
      columns={listed.columns}
      editPath={`/${section}/${resource}`}
    />
  );
};
