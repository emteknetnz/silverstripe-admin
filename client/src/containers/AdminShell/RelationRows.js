import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { callApi } from './api';
import ErrorList from './ErrorList';

const shortName = (className) => className.split('\\').pop();

let nextKey = 0;
const createKey = () => {
  nextKey += 1;
  return `row-${nextKey}`;
};

const RelationRows = ({ listUrl }) => {
  const queryClient = useQueryClient();
  const listQuery = useQuery({ queryKey: ['relation-rows', listUrl], queryFn: () => callApi('GET', listUrl) });
  const typesQuery = useQuery({
    queryKey: ['relation-rows-types', listUrl],
    queryFn: () => callApi('GET', `${listUrl}/types`),
  });
  const [rows, setRows] = useState(null);
  const [removed, setRemoved] = useState([]);
  const [newType, setNewType] = useState('');
  const [errors, setErrors] = useState([]);
  const types = (typesQuery.data && typesQuery.data.items) || [];

  useEffect(() => {
    if (listQuery.data) {
      setRows(listQuery.data.items.map((item) => ({
        key: createKey(),
        ID: item.ID,
        className: item.meta.className,
        original: item.Title,
        Title: item.Title,
      })));
      setRemoved([]);
    }
  }, [listQuery.data]);

  if (!rows) {
    return null;
  }

  const titleOf = (className) => {
    const type = types.find((candidate) => candidate.className === className);
    return type ? type.title : shortName(className);
  };

  const updateRow = (key, changes) => {
    setRows(rows.map((row) => (row.key === key ? { ...row, ...changes } : row)));
  };

  const moveRow = (index, step) => {
    const target = index + step;
    if (target < 0 || target >= rows.length) {
      return;
    }
    const moved = [...rows];
    [moved[index], moved[target]] = [moved[target], moved[index]];
    setRows(moved);
  };

  const removeRow = (index) => {
    const [gone] = rows.slice(index, index + 1);
    if (gone.ID) {
      setRemoved([...removed, gone.ID]);
    }
    setRows(rows.filter((row) => row !== gone));
  };

  const addRow = () => {
    const className = newType || (types[0] && types[0].className);
    if (!className) {
      return;
    }
    setRows([...rows, { key: createKey(), className, Title: '' }]);
  };

  const saveRows = async () => {
    const items = rows.map((row, index) => {
      if (!row.ID) {
        return { ClassName: row.className, ...(row.Title ? { Title: row.Title } : {}), Sort: index + 1 };
      }
      return { ID: row.ID, ...(row.Title !== row.original ? { Title: row.Title } : {}), Sort: index + 1 };
    });
    setErrors([]);
    try {
      if (items.length > 0) {
        await callApi('PATCH', listUrl, { items });
      }
      await Promise.all(removed.map((id) => callApi('DELETE', `${listUrl}/${id}`)));
      await queryClient.invalidateQueries({ queryKey: ['relation-rows', listUrl] });
    } catch (error) {
      setErrors(error.errors && error.errors.length ? error.errors : [{ code: 'error', value: error.message }]);
    }
  };

  const generalErrors = errors.filter((error) => typeof error.index !== 'number');

  return (
    <div className="relation-rows">
      <ErrorList errors={generalErrors} />
      <ol className="list-unstyled">
        {rows.map((row, index) => (
          <li key={row.key} role="group" aria-label={`Row ${index + 1}`}>
            <span>{titleOf(row.className)}</span>
            {' '}
            <input
              type="text"
              aria-label="Title"
              value={row.Title || ''}
              onChange={(event) => updateRow(row.key, { Title: event.target.value })}
            />
            {' '}
            <button type="button" onClick={() => moveRow(index, -1)}>Move up</button>
            <button type="button" onClick={() => moveRow(index, 1)}>Move down</button>
            <button type="button" onClick={() => removeRow(index)}>Remove</button>
            <ErrorList errors={errors.filter((error) => error.index === index)} />
          </li>
        ))}
      </ol>
      <select aria-label="Row type" value={newType || (types[0] ? types[0].className : '')} onChange={(event) => setNewType(event.target.value)}>
        {types.map((type) => (
          <option key={type.className} value={type.className}>{type.title}</option>
        ))}
      </select>
      <button type="button" onClick={addRow}>Add</button>
      <button type="button" onClick={saveRows}>Save rows</button>
    </div>
  );
};

RelationRows.propTypes = {
  listUrl: PropTypes.string.isRequired,
};

export default RelationRows;
