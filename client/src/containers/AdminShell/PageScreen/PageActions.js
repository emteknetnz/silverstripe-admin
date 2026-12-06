import React, { useState } from 'react';
import PropTypes from 'prop-types';
import Config from 'lib/Config';
import { callApi } from '../api';

const PageActions = ({ record, onChanged }) => {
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

  return (
    <div className="page-actions">
      {can.publish && (
        <button type="button" className="btn btn-success" disabled={isBusy} onClick={() => run('publish')}>
          Publish
        </button>
      )}
      {can.unpublish && status !== 'draft' && (
        <button type="button" className="btn btn-outline-secondary" disabled={isBusy} onClick={() => run('unpublish')}>
          Unpublish
        </button>
      )}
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
};

export default PageActions;
