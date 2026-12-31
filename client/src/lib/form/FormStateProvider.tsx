import type { FormStateProviderProps } from './context';
import { HoldsContext, useCreateHolds } from './holds';
import { ReactHookFormAdapter } from './ReactHookFormAdapter';

export const FormStateProvider = ({
  adapter: Adapter = ReactHookFormAdapter,
  ...props
}: FormStateProviderProps) => {
  const holds = useCreateHolds();
  return (
    <HoldsContext.Provider value={holds}>
      <Adapter {...props} />
    </HoldsContext.Provider>
  );
};
