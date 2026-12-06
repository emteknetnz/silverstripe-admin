import React, { useState } from 'react';
import PropTypes from 'prop-types';
import Config from 'lib/Config';
import { callApi } from '../api';
import { applyExtensions } from '../extensions';

const PageActions = ({ record, onChanged, extensions = [] }) => {
  const [message, setMessage] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const can = (record.meta && record.meta.can) || {};
  const status = record.meta && record.meta.status;

  const run = async (action) => {
    setMessage('');
    setIsBusy(true);
    try {
      await callApi('POST', `${Config.get('apiUrl')}/cms/pages/${record.ID}:${action}`, {});
    } catch (caught) {
      setMessage(caught.message);
      setIsBusy(false);
      return;
    }
    setIsBusy(false);
    onChanged();
  };

  const coreActions = [];
  if (can.publish) {
    coreActions.push({ name: 'publish', label: 'Publish', onClick: () => run('publish') });
  }
  if (can.unpublish && status !== 'draft') {
    coreActions.push({ name: 'unpublish', label: 'Unpublish', onClick: () => run('unpublish') });
  }
  const actions = applyExtensions(extensions, 'updateRecordActions', coreActions, record);

  return (
    <div className="page-actions">
      {actions.map(({ name, label, onClick }) => (
        <button
          key={name}
          type="button"
          className={name === 'publish' ? 'btn btn-success' : 'btn btn-outline-secondary'}
          disabled={isBusy}
          onClick={onClick}
        >
          {label}
        </button>
      ))}
      {message && <p role="alert">{message}</p>}
    </div>
  );
};

PageActions.propTypes = {
  record: PropTypes.shape({
    ID: PropTypes.number.isRequired,
    meta: PropTypes.shape({
      status: PropTypes.string,
      can: PropTypes.object,
    }),
  }).isRequired,
  onChanged: PropTypes.func.isRequired,
  extensions: PropTypes.arrayOf(PropTypes.object),
};

export default PageActions;
