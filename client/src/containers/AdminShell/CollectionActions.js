import React, { useState } from 'react';
import PropTypes from 'prop-types';
import Config from 'lib/Config';
import { callApi } from './api';
import JobProgress from './JobProgress';

// Only actions that take an empty body are offered; a registry flag would replace this list
const ALLOWED_ACTIONS = ['export'];

const toLabel = (name) => name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' ');

const CollectionActions = ({ module, resource }) => {
  const [job, setJob] = useState(null);
  const [message, setMessage] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const root = (window.ss.shell && window.ss.shell.root) || {};
  const entry = (((root.modules || {})[module] || {}).resources || {})[resource] || {};
  const names = (entry.collectionActions || []).filter((name) => ALLOWED_ACTIONS.includes(name));

  const run = async (name) => {
    setMessage('');
    setIsBusy(true);
    try {
      const body = await callApi('POST', `${Config.get('apiUrl')}/${module}/${resource}:${name}`, {});
      setJob(body && body.id && body.links ? body : null);
    } catch (caught) {
      setMessage(caught.message);
    }
    setIsBusy(false);
  };

  return (
    <div className="collection-actions">
      {names.map((name) => (
        <button
          key={name}
          type="button"
          className="btn btn-outline-secondary"
          disabled={isBusy}
          onClick={() => run(name)}
        >
          {toLabel(name)}
        </button>
      ))}
      {message && <p role="alert">{message}</p>}
      <JobProgress job={job} />
    </div>
  );
};

CollectionActions.propTypes = {
  module: PropTypes.string.isRequired,
  resource: PropTypes.string.isRequired,
};

export default CollectionActions;
