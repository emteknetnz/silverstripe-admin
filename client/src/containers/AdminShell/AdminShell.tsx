import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import type { ApiRoot, Menu } from '../../contract/types';
import { callApi, configureApi } from '../../lib/api/api';
import { setSudoHandler } from '../../lib/api/sudo';
import { _t } from '../../lib/i18n';
import { onIdle } from '../../lib/probe';
import { ToastsProvider } from '../ToastsContainer/ToastsContainer';
import { ApiRootContext } from './ApiRootContext';
import { ModalHost } from './ModalHost';
import { createShellRouter } from './routes';
import { SudoDialog } from './SudoDialog';

export type AdminShellProps = {
  apiUrl: string;
  routerBase: string;
  onReady: () => void;
};

const fetchJson = async <T,>(url: string, signal: AbortSignal): Promise<T> => {
  const body = await callApi<T>('GET', url, { signal });
  if (body === null) {
    throw new Error(`The API sent no body for ${url}`);
  }
  return body;
};

const LoadFailed = () => (
  <main className="admin-shell__screen">
    <p role="alert">{_t('Admin.SHELL_LOAD_FAILED', 'The admin could not be loaded.')}</p>
  </main>
);

export const AdminShell = ({ apiUrl, routerBase, onReady }: AdminShellProps) => {
  // The root and the menu are fetched once for the session, and a failure is shown, not retried
  const rootQuery = useQuery({
    queryKey: ['admin', 'root'],
    queryFn: async ({ signal }) => {
      const root = await fetchJson<ApiRoot>(apiUrl, signal);
      configureApi({ apiUrl, csrfToken: root.csrfToken, baseUrl: root.config.baseUrl });
      return root;
    },
    retry: false,
    staleTime: Infinity,
  });
  const menuQuery = useQuery({
    queryKey: ['admin', 'menu'],
    queryFn: ({ signal }) => fetchJson<Menu>(`${apiUrl}/admin/menu`, signal),
    enabled: rootQuery.isSuccess,
    retry: false,
    staleTime: Infinity,
  });
  const router = useMemo(
    () => (menuQuery.data ? createShellRouter(menuQuery.data, routerBase) : null),
    [menuQuery.data, routerBase],
  );
  const [isAskingSudo, setIsAskingSudo] = useState(false);
  const sudoAnswer = useRef<
    | {
        promise: Promise<boolean>;
        resolve: (isConfirmed: boolean) => void;
      }
    | undefined
  >(undefined);
  const hasFailed = rootQuery.isError || menuQuery.isError;
  const isSettled = hasFailed || router !== null;

  useEffect(() => {
    // Writes refused at the same time share one prompt
    setSudoHandler(() => {
      if (!sudoAnswer.current) {
        let resolve: (isConfirmed: boolean) => void = () => undefined;
        const promise = new Promise<boolean>((done) => {
          resolve = done;
        });
        sudoAnswer.current = { promise, resolve };
        setIsAskingSudo(true);
      }
      return sudoAnswer.current.promise;
    });
    return () => setSudoHandler(null);
  }, []);

  const answerSudo = (isConfirmed: boolean) => {
    sudoAnswer.current?.resolve(isConfirmed);
    sudoAnswer.current = undefined;
    setIsAskingSudo(false);
  };

  useEffect(() => {
    if (!isSettled) {
      return undefined;
    }
    return onIdle(onReady);
  }, [isSettled, onReady]);

  if (hasFailed) {
    return <LoadFailed />;
  }
  if (!rootQuery.data || !router) {
    return null;
  }
  return (
    <ApiRootContext.Provider value={rootQuery.data}>
      <ToastsProvider>
        <RouterProvider router={router} future={{ v7_startTransition: true }} />
        <ModalHost />
        {isAskingSudo && (
          <SudoDialog onConfirmed={() => answerSudo(true)} onCancel={() => answerSudo(false)} />
        )}
      </ToastsProvider>
    </ApiRootContext.Provider>
  );
};
