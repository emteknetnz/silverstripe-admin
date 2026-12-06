import React from 'react';
import PropTypes from 'prop-types';

const UnsupportedField = ({ title, name, component, value, data }) => {
  const className = data && data.unsupported ? data.unsupported.className : component;
  return (
    <div className="form-group field unsupported-field">
      <label className="form__field-label">{title || name}</label>
      <div className="form__field-description">
        {`Not supported in the shell (${className}). Value: ${value === null || typeof value === 'undefined' ? '' : String(value)}`}
      </div>
    </div>
  );
};

UnsupportedField.propTypes = {
  name: PropTypes.string,
  title: PropTypes.string,
  component: PropTypes.string,
  value: PropTypes.any,
  data: PropTypes.object,
};

export default UnsupportedField;
