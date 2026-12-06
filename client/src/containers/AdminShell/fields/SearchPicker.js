import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import fieldHolder from 'components/FieldHolder/FieldHolder';
import { callApi } from '../api';

const buildSearchUrl = (picker, text) => {
  const params = new URLSearchParams({ q: text, limit: '20' });
  Object.entries(picker.context || {}).forEach(([key, contextValue]) => {
    params.set(`context[${key}]`, contextValue);
  });
  return `${picker.list}?${params.toString()}`;
};

const SearchPicker = ({ id, value, onChange, readOnly, disabled, data }) => {
  const picker = (data && data.picker) || {};
  const isMultiple = Boolean(picker.multiple);
  const selectedIds = (isMultiple ? value || [] : [value]).filter((entry) => Number(entry) > 0).map(Number);
  const [titles, setTitles] = useState(
    (picker.selected || []).reduce((map, record) => ({ ...map, [record.ID]: record.Title }), {})
  );
  const [text, setText] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (!text) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      callApi('GET', buildSearchUrl(picker, text)).then((body) => setResults(body.items || []));
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const update = (ids) => onChange(null, { id, value: isMultiple ? ids : (ids[0] || 0) });

  const add = (record) => {
    setTitles({ ...titles, [record.ID]: record.Title });
    update(isMultiple ? [...selectedIds, Number(record.ID)] : [Number(record.ID)]);
    setText('');
  };

  const create = async () => {
    const record = await callApi('POST', picker.list, { Title: text });
    add({ ID: record.ID, Title: record.Title || text });
  };

  const isEditable = !readOnly && !disabled;
  return (
    <div id={id} className="search-picker">
      <ul>
        {selectedIds.map((selectedId) => (
          <li key={selectedId}>
            {titles[selectedId] || selectedId}
            {isEditable && (
              <button type="button" onClick={() => update(selectedIds.filter((entry) => entry !== selectedId))}>
                {`Remove ${titles[selectedId] || selectedId}`}
              </button>
            )}
          </li>
        ))}
      </ul>
      {isEditable && (
        <>
          <input type="search" aria-label="Search" value={text} onChange={(event) => setText(event.target.value)} />
          <ul>
            {results.map((record) => (
              <li key={record.ID}>
                <button type="button" onClick={() => add(record)}>{record.Title}</button>
              </li>
            ))}
          </ul>
          {picker.create && text && <button type="button" onClick={create}>{`Create "${text}"`}</button>}
        </>
      )}
    </div>
  );
};

SearchPicker.propTypes = {
  id: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number, PropTypes.array]),
  onChange: PropTypes.func,
  readOnly: PropTypes.bool,
  disabled: PropTypes.bool,
  data: PropTypes.object,
};

export default fieldHolder(SearchPicker);
