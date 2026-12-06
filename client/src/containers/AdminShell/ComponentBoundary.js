import React from 'react';
import PropTypes from 'prop-types';

class ComponentBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // eslint-disable-next-line no-console
    console.error(`The component file ${this.props.url} failed`, error);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

ComponentBoundary.propTypes = {
  fallback: PropTypes.node,
  url: PropTypes.string.isRequired,
  children: PropTypes.node,
};

export default ComponentBoundary;
