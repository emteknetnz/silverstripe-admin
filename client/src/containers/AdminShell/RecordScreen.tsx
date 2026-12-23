import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { MenuResource } from '../../contract/types';
import { getApiUrl } from '../../lib/api/api';
import { _t, inject } from '../../lib/i18n';
import { FormEditScreen } from './FormEditScreen';
import { ResourceTabs } from './ResourceTabs';
import { recordQueryOptions } from './recordQueries';

export type RecordScreenProps = {
  /** The router path of the section, without slashes */
  section: string;
  resource: string;
  /** The resource's module segment from the menu */
  module: string;
  /** The resource's title from the menu */
  title: string;
  /** The resource's singular name from the menu */
  singular: string;
  /** Every resource of the menu entry */
  resources: MenuResource[];
  mode: 'edit' | 'create';
};

export const RecordScreen = ({
  section,
  resource,
  module,
  title,
  singular,
  resources,
  mode,
}: RecordScreenProps) => {
  const navigate = useNavigate();
  const { id: idParam } = useParams();
  const { state } = useLocation() as { state: { listSearch?: string } | null };
  const id = mode === 'create' ? null : Number(idParam);
  const createUrl = `${getApiUrl()}/${module}/${resource}`;
  const { data: record } = useQuery({
    ...recordQueryOptions(`${createUrl}/${id}`),
    enabled: id !== null && Number.isInteger(id),
  });
  if (id !== null && !Number.isInteger(id)) {
    return <p>{_t('Admin.SHELL_NOT_FOUND', 'This page could not be found.')}</p>;
  }
  const listPath = `/${section}/${resource}`;
  const heading =
    id === null
      ? inject(_t('Admin.NEW_RECORD', 'New {type}'), { type: singular })
      : (record?.meta.title ?? null);
  return (
    <div className="record-screen">
      <ResourceTabs section={section} resources={resources} current={resource} />
      <header className="record-screen__header">
        <Link className="record-screen__back" to={`${listPath}${state?.listSearch ?? ''}`}>
          {_t('Admin.BACK', 'Back')}
        </Link>
        <Link to={listPath}>{title}</Link>
        {heading === null ? null : <h2 className="record-screen__title">{heading}</h2>}
      </header>
      <FormEditScreen
        // Another record starts a form of its own
        key={id}
        recordUrl={id === null ? null : `${createUrl}/${id}`}
        createUrl={createUrl}
        onSaved={(saved) => void navigate(`${listPath}/${saved.ID}`)}
        onDeleted={() => void navigate(listPath)}
      />
    </div>
  );
};
