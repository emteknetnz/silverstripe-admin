import { QueryClient } from '@tanstack/react-query';
import { queryClientConfig } from '../bootShell';

/** For a module that may not import `@tanstack/*` */
export { QueryClientProvider, onlineManager } from '@tanstack/react-query';

/** A client with the settings of the shell */
export const createShellClient = () => new QueryClient(queryClientConfig);
