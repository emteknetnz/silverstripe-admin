import { QueryClient, QueryClientProvider, type QueryClientConfig } from '@tanstack/react-query';
import { createRoot, type Root } from 'react-dom/client';
import { AdminShell } from '../containers/AdminShell/AdminShell';

// `always` tries a request while the browser reports that it is offline, so it fails and says so. The
// default would hold it back, show nothing, and send it later by itself.
export const queryClientConfig: QueryClientConfig = {
  defaultOptions: {
    queries: { networkMode: 'always', refetchOnWindowFocus: false, refetchOnReconnect: false },
    mutations: { networkMode: 'always' },
  },
};

let shellRoot: Root | undefined;

const readBootPayload = (): { apiUrl: string; routerBase: string } => {
  const payload = document.getElementById('ss-boot');
  const parsed: unknown = JSON.parse(payload?.textContent ?? 'null');
  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    'apiUrl' in parsed &&
    typeof parsed.apiUrl === 'string' &&
    'routerBase' in parsed &&
    typeof parsed.routerBase === 'string'
  ) {
    return { apiUrl: parsed.apiUrl, routerBase: parsed.routerBase };
  }
  throw new Error('The shell page has no valid ss-boot payload with apiUrl and routerBase');
};

export const bootShell = (): void => {
  if (shellRoot) {
    return;
  }
  const container = document.getElementById('shell-root');
  if (!container) {
    throw new Error('The shell page has no #shell-root element to mount into');
  }
  const { apiUrl, routerBase } = readBootPayload();
  const queryClient = new QueryClient(queryClientConfig);
  const onReady = () => container.setAttribute('data-ss-ready', 'true');
  shellRoot = createRoot(container);
  shellRoot.render(
    <QueryClientProvider client={queryClient}>
      <AdminShell apiUrl={apiUrl} routerBase={routerBase} onReady={onReady} />
    </QueryClientProvider>,
  );
};
