import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { MenuResource } from '../../contract/types';
import { getApiUrl } from '../../lib/api/api';
import { _t, inject } from '../../lib/i18n';
import { FormEditScreen } from './FormEditScreen';
import { handOverEdits } from './form/handedOverEdits';
import { ResourceTabs } from './ResourceTabs';
import { recordQueryOptions } from './recordQueries';
import { useDocumentTitle } from './useDocumentTitle';
import { useToasts } from '../ToastsContainer/ToastsContainer';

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
  const { toast } = useToasts();
  const { id: idParam } = useParams();
  const { state } = useLocation() as { state: { listSearch?: string } | null };
  const id = mode === 'create' ? null : Number(idParam);
  const createUrl = `${getApiUrl()}/${module}/${resource}`;
  const queryClient = useQueryClient();
  // The address of the form on screen, null once the screen is gone
  const shownUrl = useRef<string | null>(null);
  const formUrl = id === null ? createUrl : `${createUrl}/${id}`;
  useLayoutEffect(() => {
    shownUrl.current = formUrl;
    return () => {
      shownUrl.current = null;
    };
  }, [formUrl]);
  const { data: record } = useQuery({
    ...recordQueryOptions(`${createUrl}/${id}`),
    enabled: id !== null && Number.isInteger(id),
  });
  const heading =
    id === null
      ? inject(_t('Admin.NEW_RECORD', 'New {type}'), { type: singular })
      : (record?.meta.title ?? null);
  useDocumentTitle(
    heading === null
      ? title
      : inject(_t('Admin.RECORD_TITLE', '{heading} - {resource}'), { heading, resource: title }),
  );
  if (id !== null && !Number.isInteger(id)) {
    return <p>{_t('Admin.SHELL_NOT_FOUND', 'This page could not be found.')}</p>;
  }
  const listPath = `/${section}/${resource}`;
  return (
    <div className="record-screen">
      <ResourceTabs section={section} resources={resources} current={resource} />
      <header className="record-screen__header">
        <Link className="record-screen__back" to={`${listPath}${state?.listSearch ?? ''}`}>
          {_t('Admin.BACK', 'Back')}
        </Link>
        <Link to={`${listPath}${state?.listSearch ?? ''}`}>{title}</Link>
        {heading === null ? null : <h1 className="record-screen__title">{heading}</h1>}
      </header>
      <FormEditScreen
        // Another record starts a form of its own
        key={id}
        recordUrl={id === null ? null : formUrl}
        createUrl={createUrl}
        onSaved={(saved, edits) => {
          // An edit keeps the address: a move would ask about the text typed during the save.
          // A create whose form the user left opens nothing
          if (id === null && shownUrl.current === createUrl) {
            handOverEdits(queryClient, `${createUrl}/${saved.ID}`, edits);
            void navigate(`${listPath}/${saved.ID}`);
          }
        }}
        onDeleted={() => {
          toast({
            text: inject(
              _t(
                'SilverStripe\\Forms\\GridField\\GridFieldDetailForm.Deleted',
                'Deleted {type} "{name}"',
              ),
              { type: singular, name: record?.meta.title ?? '' },
            ),
          });
          void navigate(listPath);
        }}
      />
    </div>
  );
};
