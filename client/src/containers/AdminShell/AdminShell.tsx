import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import type { ApiRoot, Menu } from '../../contract/types';
import { callApi, configureApi } from '../../lib/api/api';
import { _t } from '../../lib/i18n';
import { onIdle } from '../../lib/probe';
import { ToastsProvider } from '../ToastsContainer/ToastsContainer';
import { ApiRootContext } from './ApiRootContext';
import { createShellRouter } from './routes';
import './AdminShell.css';

export type AdminShellProps = {
    apiUrl: string;
    routerBase: string;
    onReady: () => void;
};

const fetchJson = async <T,>(url: string): Promise<T> => {
    const body = await callApi<T>('GET', url);
    if (body === null) {
        throw new Error(`The API sent no body for ${url}`);
    }
    return body;
};

const LoadFailed = () => (
    <main className="admin-shell__screen">
        <p role="alert">
            {_t('Admin.SHELL_LOAD_FAILED', 'The admin could not be loaded.')}
        </p>
    </main>
);

export const AdminShell = ({
    apiUrl,
    routerBase,
    onReady,
}: AdminShellProps) => {
    // The root and the menu are fetched once for the session, and a failure is shown, not retried
    const rootQuery = useQuery({
        queryKey: ['admin', 'root'],
        queryFn: async () => {
            const root = await fetchJson<ApiRoot>(apiUrl);
            configureApi({ apiUrl, csrfToken: root.csrfToken });
            return root;
        },
        retry: false,
        staleTime: Infinity,
    });
    const menuQuery = useQuery({
        queryKey: ['admin', 'menu'],
        queryFn: () => fetchJson<Menu>(`${apiUrl}/admin/menu`),
        enabled: rootQuery.isSuccess,
        retry: false,
        staleTime: Infinity,
    });
    const router = useMemo(
        () =>
            menuQuery.data
                ? createShellRouter(menuQuery.data, routerBase)
                : null,
        [menuQuery.data, routerBase],
    );
    const hasFailed = rootQuery.isError || menuQuery.isError;
    const isSettled = hasFailed || router !== null;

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
                <RouterProvider
                    router={router}
                    future={{ v7_startTransition: true }}
                />
            </ToastsProvider>
        </ApiRootContext.Provider>
    );
};
