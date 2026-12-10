/* global window */
import React, { Component } from 'react';
import { Provider } from 'react-redux';
import NotFoundComponent from 'components/NotFoundComponent/NotFoundComponent';
import provideInjector from './provideInjector';
import withInjector from './withInjector';
import Injector from './Container';
import { InjectorContext } from './injectorContext';

/**
 * Handles loading SilverStripe-centric providers
 * These options can be overridden by providing a context object
 *
 * Ensures that Injector is ready before the provided component will be rendered.
 *
 * @param targetName
 * @param context - properties include the following
 *    - store for the redux store
 *    - context for filtering/applying transformations to the obtained component
 * @param overrideInjector
 */
const loadComponent = (targetName, context = {}, overrideInjector) => {
  class LegacyLoader extends Component {
    constructor(props) {
      super(props);

      this.state = {
        target: null,
        error: false,
      };
    }

    componentDidMount() {
      Injector.ready(() => {
        if (typeof targetName === 'string') {
          let error = true;
          let target = null;
          try {
            target = this.context.injector.get(targetName, context && context.context);
            error = false;
          } catch (e) {
            this.setState({ target, error });

            // re-throw the error, as we do not want to silence it in the console
            throw e;
          }

          this.setState({ target, error });
          return;
        }

        this.setState({ target: targetName });
      });
    }

    render() {
      const Target = this.state.target;
      if (this.state.error) {
        let NotFound = NotFoundComponent;
        try {
          NotFound = this.context.injector.get('NotFoundComponent');
        } catch (e) {
          // can't throw and return... together.
        }
        return <NotFound {...this.props} itemName={targetName} />;
      }

      if (Target) {
        let rendered = <Target {...this.props} />;
        if (context) {
          // allows for submitting partial store or client
          const fullContext = { ...window.ss, ...context };
          const {
            store,
          } = fullContext;
          rendered = <Provider store={store}>{rendered}</Provider>;
        }
        if (context && context.context) {
          const value = { injector: { ...this.context.injector, context: context.context } };
          rendered = <InjectorContext.Provider value={value}>{rendered}</InjectorContext.Provider>;
        }
        return rendered;
      }
      return null;
    }
  }

  const contextInjector = overrideInjector || provideInjector;

  return contextInjector(withInjector(LegacyLoader));
};

export default loadComponent;
