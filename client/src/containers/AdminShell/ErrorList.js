import React from 'react';
import PropTypes from 'prop-types';

const ErrorList = ({ errors }) => {
  if (!errors || errors.length === 0) {
    return null;
  }
  return (
    <div role="alert" className="alert alert-danger">
      <ul>
        {errors.map((error, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <li key={`${error.code}-${index}`}>{error.value}</li>
        ))}
      </ul>
    </div>
  );
};

ErrorList.propTypes = {
  errors: PropTypes.arrayOf(PropTypes.shape({
    code: PropTypes.string,
    value: PropTypes.string,
    field: PropTypes.string,
  })),
};

export default ErrorList;
