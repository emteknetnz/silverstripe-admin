import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from '../api';
import FormEditScreen from '../FormEditScreen';
import HistoryView from '../HistoryView';
import PageActions from './PageActions';
import { applyExtensions, useExtensions } from '../extensions';

const PageEditor = ({ id, variant, sectionPath }) => {
  const queryClient = useQueryClient();
  const [isHistoryShown, setIsHistoryShown] = useState(false);
  const recordUrl = `${Config.get('apiUrl')}/cms/pages/${id}`;
  const { data, isLoading, error } = useQuery({
    queryKey: ['page', recordUrl],
    queryFn: () => callApi('GET', recordUrl),
  });

  const extensions = useExtensions(data ? data.meta.extensions : undefined);

  const refetch = () => {
    queryClient.invalidateQueries({ queryKey: ['page'] });
    queryClient.invalidateQueries({ queryKey: ['pagetree'] });
  };

  if (isLoading || (data && !extensions)) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  return (
    <div className="page-editor">
      <h2>{applyExtensions(extensions, 'updateTitle', data.Title, data)}</h2>
      <p>{`${data.meta.className} - ${data.meta.status || 'unknown'}`}</p>
      <nav aria-label="Page forms">
        <Link to={`${sectionPath}/edit/${id}`}>Content</Link>
        {' '}
        <Link to={`${sectionPath}/settings/${id}`}>Settings</Link>
      </nav>
      <PageActions
        record={data}
        extensions={extensions}
        onChanged={() => {
          queryClient.invalidateQueries({ queryKey: ['schema'] });
          refetch();
        }}
      />
      <button type="button" onClick={() => setIsHistoryShown(!isHistoryShown)}>
        {isHistoryShown ? 'Hide history' : 'History'}
      </button>
      {isHistoryShown && <HistoryView key={id} recordUrl={recordUrl} />}
      <FormEditScreen key={`${id}${variant}`} recordUrl={recordUrl} variant={variant} onSaved={refetch} />
    </div>
  );
};

PageEditor.propTypes = {
  id: PropTypes.string.isRequired,
  variant: PropTypes.string,
  sectionPath: PropTypes.string.isRequired,
};

export default PageEditor;
