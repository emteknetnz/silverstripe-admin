import React, { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from '../api';
import ErrorList from '../ErrorList';

const LinkExisting = ({ relation, linkedIds, onLink }) => {
  const inputId = useId();
  const [term, setTerm] = useState('');
  const [q, setQ] = useState('');
  const resourceUrl = `${Config.get('apiUrl')}/${relation.resource}`;
  const { data, error } = useQuery({
    queryKey: ['link-search', resourceUrl, q],
    queryFn: () => callApi('GET', `${resourceUrl}?${new URLSearchParams({ q, limit: '20' })}`),
    enabled: q !== '',
  });
  const matches = ((data && data.items) || []).filter((item) => !linkedIds.includes(item.ID));
  const firstColumn = relation.columns[0].name;

  const submit = (event) => {
    event.preventDefault();
    setQ(term);
  };

  return (
    <div className="relation-grid__link">
      <form role="search" className="relation-grid__search" onSubmit={submit}>
        <label htmlFor={inputId}>
          Link existing
          {' '}
          <input id={inputId} type="search" value={term} onChange={(event) => setTerm(event.target.value)} />
        </label>
        <button type="submit" className="btn btn-secondary">Find</button>
      </form>
      {error && <ErrorList errors={error.errors && error.errors.length ? error.errors : [{ code: 'error', value: error.message }]} />}
      {data && matches.length === 0 && <p>No matches</p>}
      {matches.length > 0 && (
        <ul className="relation-grid__matches">
          {matches.map((item) => (
            <li key={item.ID}>
              <span id={`${inputId}-match-${item.ID}`}>{item[firstColumn] === null || item[firstColumn] === undefined ? `Item ${item.ID}` : String(item[firstColumn])}</span>
              {' '}
              <button
                type="button"
                className="btn btn-secondary"
                aria-describedby={`${inputId}-match-${item.ID}`}
                onClick={() => onLink(item)}
              >
                Link
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

LinkExisting.propTypes = {
  relation: PropTypes.shape({
    resource: PropTypes.string.isRequired,
    columns: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string.isRequired })).isRequired,
  }).isRequired,
  linkedIds: PropTypes.arrayOf(PropTypes.number).isRequired,
  onLink: PropTypes.func.isRequired,
};

export default LinkExisting;
