import { getApiUrl } from '../../lib/api/api';
import { _t } from '../../lib/i18n';
import { useApiRoot } from './ApiRootContext';
import { ListGrid } from './grid/ListGrid';
import './ListScreen.css';

export type ListScreenProps = {
  /** The router path of the section, without slashes */
  section: string;
  resource: string;
  title: string;
};

export const ListScreen = ({ section, resource, title }: ListScreenProps) => {
  const root = useApiRoot();
  // A menu resource has only a name and a title: its module segment is the one that lists it
  const segment = Object.keys(root.modules).find((key) => resource in root.modules[key].resources);
  if (segment === undefined) {
    return <p>{_t('Admin.SHELL_NOT_FOUND', 'This page could not be found.')}</p>;
  }
  const { columns } = root.modules[segment].resources[resource];
  return (
    <ListGrid
      // A new resource starts on its first page, with no search or sort
      key={`${section}/${resource}`}
      title={title}
      listUrl={`${getApiUrl()}/${segment}/${resource}`}
      columns={columns}
      editPath={`/${section}/${resource}`}
    />
  );
};
