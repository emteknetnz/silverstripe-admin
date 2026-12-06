import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { callApi } from './api';
import RhfAdapter from './RhfAdapter';
import SchemaForm from './SchemaForm';
import { normaliseFields, buildDefaultValues } from './schemaFields';

const VersionDetail = ({ url }) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['version', url],
    queryFn: () => callApi('GET', url),
    refetchOnWindowFocus: false,
  });
  const defaultValues = useMemo(
    () => (data ? buildDefaultValues(normaliseFields(data.schema.fields, data.state && data.state.fields)) : {}),
    [data]
  );
  if (isLoading) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  return (
    <RhfAdapter defaultValues={defaultValues} onSubmit={() => ({})}>
      <SchemaForm schema={data.schema} state={data.state} />
    </RhfAdapter>
  );
};

VersionDetail.propTypes = {
  url: PropTypes.string.isRequired,
};

/**
 * Lists the versions of a record. A version opens as a read-only form, or as a diff against the version below it.
 */
const HistoryView = ({ recordUrl }) => {
  const [selected, setSelected] = useState(null);
  const listUrl = `${recordUrl}/versions`;
  const { data, isLoading, error } = useQuery({
    queryKey: ['versions', listUrl],
    queryFn: () => callApi('GET', listUrl),
    refetchOnWindowFocus: false,
  });
  if (isLoading) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  const detailUrl = selected && `${listUrl}/${selected.version}${selected.compareTo ? `?compareTo=${selected.compareTo}` : ''}`;
  return (
    <div className="history-view">
      <ul>
        {data.items.map((item, index) => {
          const previous = data.items[index + 1];
          return (
            <li key={item.version}>
              {`Version ${item.version}: ${item.title} (${item.lastEdited}${item.published ? ', published' : ''}) `}
              <button type="button" onClick={() => setSelected({ version: item.version })}>View</button>
              {previous && (
                <button type="button" onClick={() => setSelected({ version: item.version, compareTo: previous.version })}>
                  {`Compare with version ${previous.version}`}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {selected && <VersionDetail key={detailUrl} url={detailUrl} />}
    </div>
  );
};

HistoryView.propTypes = {
  recordUrl: PropTypes.string.isRequired,
};

export default HistoryView;
