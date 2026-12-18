import type { FormStateProviderProps } from './context';
import { ReactHookFormAdapter } from './ReactHookFormAdapter';
import { TanstackFormAdapter } from './TanstackFormAdapter';

export const FormStateProvider = ({
  adapter = 'react-hook-form',
  ...props
}: FormStateProviderProps) =>
  adapter === 'tanstack-form' ? (
    <TanstackFormAdapter {...props} />
  ) : (
    <ReactHookFormAdapter {...props} />
  );
