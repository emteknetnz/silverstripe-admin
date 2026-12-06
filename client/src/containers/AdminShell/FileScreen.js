import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from './api';
import FormEditScreen from './FormEditScreen';
import HistoryView from './HistoryView';

const FOLDER_CLASS = 'SilverStripe\\Assets\\Folder';
const RESOURCE = 'assets/files';

const FileGrid = ({ folderId, sectionPath }) => {
  const url = `${Config.get('apiUrl')}/${RESOURCE}?filter[ParentID]=${encodeURIComponent(folderId)}&limit=100`;
  const { data, isLoading, error } = useQuery({ queryKey: ['list', url], queryFn: () => callApi('GET', url) });
  if (isLoading) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  if (data.items.length === 0) {
    return <p>This folder is empty</p>;
  }
  return (
    <ul className="file-grid" style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', listStyle: 'none', padding: 0 }}>
      {data.items.map((item) => {
        const isFolder = item.meta.className === FOLDER_CLASS;
        const to = isFolder ? `${sectionPath}?folder=${item.ID}` : `${sectionPath}/edit/${item.ID}?folder=${folderId}`;
        return (
          <li key={item.ID} style={{ width: '176px' }}>
            <Link to={to}>
              <img src={item.meta.thumbnail} alt="" width="176" height="132" style={{ objectFit: 'cover' }} />
              <span style={{ display: 'block' }}>{`${isFolder ? 'Folder: ' : ''}${item.Title}`}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

const FileEdit = ({ id, backTo }) => {
  const [isHistoryShown, setIsHistoryShown] = useState(false);
  const recordUrl = `${Config.get('apiUrl')}/${RESOURCE}/${id}`;
  return (
    <div className="file-edit-screen">
      <p><Link to={backTo}>Back to folder</Link></p>
      <button type="button" onClick={() => setIsHistoryShown(!isHistoryShown)}>
        {isHistoryShown ? 'Hide history' : 'History'}
      </button>
      {isHistoryShown && <HistoryView recordUrl={recordUrl} />}
      <FormEditScreen key={id} recordUrl={recordUrl} variant="file-editor" />
    </div>
  );
};

const FileScreen = ({ sectionPath, view, id }) => {
  const [searchParams] = useSearchParams();
  const folderId = searchParams.get('folder') || '0';
  const backTo = folderId === '0' ? sectionPath : `${sectionPath}?folder=${folderId}`;
  if (view === 'edit' && id) {
    return <FileEdit key={id} id={id} backTo={backTo} />;
  }
  return (
    <div className="file-screen">
      {folderId !== '0' && <p><Link to={sectionPath}>Top level</Link></p>}
      <FileGrid key={folderId} folderId={folderId} sectionPath={sectionPath} />
    </div>
  );
};

FileGrid.propTypes = {
  folderId: PropTypes.string.isRequired,
  sectionPath: PropTypes.string.isRequired,
};

FileEdit.propTypes = {
  id: PropTypes.string.isRequired,
  backTo: PropTypes.string.isRequired,
};

FileScreen.propTypes = {
  sectionPath: PropTypes.string.isRequired,
  view: PropTypes.string,
  id: PropTypes.string,
};

export default FileScreen;
