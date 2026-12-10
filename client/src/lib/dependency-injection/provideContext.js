import React, { useContext, useMemo } from 'react';
import { InjectorContext } from './injectorContext';

const provideContext = (context) => (ContextualComponent) => {
  const ContextProvider = (props) => {
    const parent = useContext(InjectorContext);
    const value = useMemo(
      () => ({ injector: { ...parent.injector, context } }),
      [parent]
    );
    return (
      <InjectorContext.Provider value={value}>
        <ContextualComponent {...props} />
      </InjectorContext.Provider>
    );
  };

  return ContextProvider;
};

export default provideContext;
