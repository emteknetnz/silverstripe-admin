import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import fieldHolder from 'components/FieldHolder/FieldHolder';
import { callApi } from '../api';

const TreeBranch = ({ list, parentId, selectedId, onSelect }) => {
  const url = parentId === 0 ? `${list}?filter[ParentID]=0&limit=100` : `${list}/${parentId}/children?limit=100`;
  const { data, isLoading } = useQuery({ queryKey: ['tree', list, parentId], queryFn: () => callApi('GET', url) });
  const [expanded, setExpanded] = useState({});
  if (isLoading) {
    return <p>Loading</p>;
  }
  return (
    <ul className="tree-picker__branch">
      {(data.items || []).map((item) => (
        <li key={item.ID}>
          <button
            type="button"
            aria-label={`Expand ${item.Title}`}
            onClick={() => setExpanded({ ...expanded, [item.ID]: !expanded[item.ID] })}
          >
            {expanded[item.ID] ? '-' : '+'}
          </button>
          <button
            type="button"
            className={String(item.ID) === String(selectedId) ? 'active' : ''}
            onClick={() => onSelect(item)}
          >
            {item.Title}
          </button>
          {expanded[item.ID] && (
            <TreeBranch list={list} parentId={item.ID} selectedId={selectedId} onSelect={onSelect} />
          )}
        </li>
      ))}
    </ul>
  );
};

const TreePicker = ({ id, value, onChange, readOnly, disabled, data }) => {
  const picker = (data && data.picker) || {};
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState((picker.selected && picker.selected[0] && picker.selected[0].Title) || '');
  const currentId = Number(value) || 0;
  const select = (item) => {
    setTitle(item ? item.Title : '');
    onChange(null, { id, value: item ? Number(item.ID) : 0 });
    setIsOpen(false);
  };
  return (
    <div id={id} className="tree-picker">
      <span>{currentId ? `${title || 'Page'} (${currentId})` : 'Top level'}</span>
      {!readOnly && !disabled && (
        <button type="button" onClick={() => setIsOpen(!isOpen)}>Choose</button>
      )}
      {isOpen && (
        <div className="tree-picker__tree">
          <button type="button" onClick={() => select(null)}>Top level</button>
          <TreeBranch list={picker.list} parentId={0} selectedId={currentId} onSelect={select} />
        </div>
      )}
    </div>
  );
};

TreePicker.propTypes = {
  id: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func,
  readOnly: PropTypes.bool,
  disabled: PropTypes.bool,
  data: PropTypes.object,
};

export default fieldHolder(TreePicker);
