import type { FormStateProviderProps } from './context';
import { ReactHookFormAdapter } from './ReactHookFormAdapter';

export const FormStateProvider = ({
  adapter: Adapter = ReactHookFormAdapter,
  ...props
}: FormStateProviderProps) => <Adapter {...props} />;
