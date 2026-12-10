import { useContext } from 'react';
import { InjectorContext } from './injectorContext';

const getDisplayName = (Component) => `withInjector(
    ${(Component.displayName || Component.name || 'Component')}
  )`;

/**
 * Gives a component `context.injector`: through `this.context` for a class, or as the second
 * argument for a function component, as legacy context used to.
 */
const withInjector = (Component) => {
  if (Component.prototype && Component.prototype.isReactComponent) {
    // eslint-disable-next-line no-param-reassign
    Component.contextType = InjectorContext;
    // eslint-disable-next-line no-param-reassign
    Component.displayName = getDisplayName(Component);
    return Component;
  }

  // Calling the function inside the wrapper keeps its hooks on the wrapper's fibre
  const WithInjector = (props) => Component(props, useContext(InjectorContext));
  WithInjector.propTypes = Component.propTypes;
  WithInjector.displayName = getDisplayName(Component);
  return WithInjector;
};

export default withInjector;
