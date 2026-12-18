import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getApiUrl } from '../../lib/api/api';
import { _t, inject } from '../../lib/i18n';
import { useApiRoot } from './ApiRootContext';
import { FormEditScreen } from './FormEditScreen';
import { recordQueryOptions } from './recordQueries';
import './RecordScreen.css';

export type RecordScreenProps = {
  /** The router path of the section, without slashes */
  section: string;
  resource: string;
  /** The resource's title from the menu */
  title: string;
  mode: 'edit' | 'create';
};

export const RecordScreen = ({ section, resource, title, mode }: RecordScreenProps) => {
  const root = useApiRoot();
  const navigate = useNavigate();
  const { id: idParam } = useParams();
  const id = mode === 'create' ? null : Number(idParam);
  // A menu resource has only a name and a title: its module segment is the one that serves it
  const segment = Object.keys(root.modules).find((key) => resource in root.modules[key].resources);
  const address = `${segment}/${resource}`;
  const { data: record } = useQuery({
    ...recordQueryOptions(`${getApiUrl()}/${address}/${id}`),
    enabled: segment !== undefined && id !== null && Number.isInteger(id),
  });
  if (segment === undefined || (id !== null && !Number.isInteger(id))) {
    return <p>{_t('Admin.SHELL_NOT_FOUND', 'This page could not be found.')}</p>;
  }
  const listPath = `/${section}/${resource}`;
  const recordTitle = typeof record?.Title === 'string' ? record.Title : null;
  const heading =
    id === null ? inject(_t('Admin.NEW_RECORD', 'New {type}'), { type: title }) : recordTitle;
  return (
    <div className="record-screen">
      <header className="record-screen__header">
        <Link className="record-screen__back" to={listPath}>
          {_t('Admin.BACK', 'Back')}
        </Link>
        <Link to={listPath}>{title}</Link>
        {heading === null ? null : <h2 className="record-screen__title">{heading}</h2>}
      </header>
      <FormEditScreen
        // Another record starts a form of its own
        key={id}
        address={address}
        id={id}
        onSaved={(saved) => void navigate(`${listPath}/${saved.ID}`)}
        onDeleted={() => void navigate(listPath)}
      />
    </div>
  );
};
