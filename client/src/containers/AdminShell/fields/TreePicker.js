import React, { useState } from 'react';
import PropTypes from 'prop-types';
import fieldHolder from 'components/FieldHolder/FieldHolder';
import HeadlessTree from '../tree/HeadlessTree';

const TreePicker = ({ id, name, title, value, onChange, readOnly, disabled, data }) => {
  const picker = (data && data.picker) || {};
  const isMultiple = Boolean(picker.multiple);
  const [isOpen, setIsOpen] = useState(false);
  const selectedIds = isMultiple
    ? (Array.isArray(value) ? value.map(Number) : [])
    : [Number(value) || 0].filter(Boolean);
  const handleSelectionChange = (ids) => {
    onChange(null, { id, value: isMultiple ? ids : ids[0] });
    if (!isMultiple) {
      setIsOpen(false);
    }
  };
  const summary = selectedIds.length
    ? selectedIds.join(', ')
    : (isMultiple ? 'None' : 'Top level');
  return (
    <div id={id} className="tree-picker">
      <span>{summary}</span>
      {!readOnly && !disabled && (
        <button type="button" onClick={() => setIsOpen(!isOpen)}>Choose</button>
      )}
      {isOpen && (
        <div className="tree-picker__tree">
          {!isMultiple && (
            <button
              type="button"
              onClick={() => {
                onChange(null, { id, value: 0 });
                setIsOpen(false);
              }}
            >
              Top level
            </button>
          )}
          <HeadlessTree
            listUrl={picker.list}
            label={title || name || 'Pages'}
            queryKeyPrefix={['treepicker', picker.list]}
            selectionMode={isMultiple ? 'multiple' : 'single'}
            selectedIds={selectedIds}
            onSelectionChange={handleSelectionChange}
          />
          {isMultiple && <button type="button" onClick={() => setIsOpen(false)}>Done</button>}
        </div>
      )}
    </div>
  );
};

TreePicker.propTypes = {
  id: PropTypes.string,
  name: PropTypes.string,
  title: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number, PropTypes.array]),
  onChange: PropTypes.func,
  readOnly: PropTypes.bool,
  disabled: PropTypes.bool,
  data: PropTypes.object,
};

export default fieldHolder(TreePicker);
