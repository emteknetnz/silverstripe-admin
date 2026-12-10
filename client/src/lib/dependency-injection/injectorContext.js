import React from 'react';
import PropTypes from 'prop-types';

// The value keeps the shape of the old legacy context object: { injector: { get, validate, context } }
export const InjectorContext = React.createContext({ injector: {} });

// Kept for code that still declares the old legacy `contextTypes`
export default {
  injector: PropTypes.shape({
    get: PropTypes.func,
    context: PropTypes.string,
    validate: PropTypes.func,
  }),
};
