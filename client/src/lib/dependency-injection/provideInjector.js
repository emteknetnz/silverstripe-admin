import React, { useMemo } from 'react';
import Injector from './Container';
import { InjectorContext } from './injectorContext';

const provideInjector = (Injectable, injectorContainer = Injector) => {
  const InjectorProvider = (props) => {
    const value = useMemo(() => {
      const { component, form } = injectorContainer;
      return {
        injector: {
          get: component.get.bind(component),
          validate: form.getValidation.bind(form),
        },
      };
    }, []);

    return (
      <InjectorContext.Provider value={value}>
        <Injectable {...props} />
      </InjectorContext.Provider>
    );
  };

  return InjectorProvider;
};

export default provideInjector;
