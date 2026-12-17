import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import type { Menu, MenuEntry } from '../../contract/types';
import { _t } from '../../lib/i18n';
import type { Importer } from '../../lib/modules/moduleLoader';
import { Layout } from './Layout';
import { ListScreen } from './ListScreen';
import { SectionComponent } from './SectionComponent';
import { toRoutePath } from './routePath';

const Message = ({ text }: { text: string }) => <p>{text}</p>;

const EditScreen = () => (
    <Message
        text={_t(
            'Admin.SHELL_SCREEN_NOT_YET',
            'This screen is not available yet.',
        )}
    />
);

const SectionPlaceholder = () => (
    <Message
        text={_t(
            'Admin.SHELL_SECTION_NOT_YET',
            'This section is not available yet.',
        )}
    />
);

const NotFound = () => (
    <Message
        text={_t('Admin.SHELL_NOT_FOUND', 'This page could not be found.')}
    />
);

const createEntryRoutes = (
    entry: MenuEntry,
    routerBase: string,
    importer?: Importer,
): RouteObject[] => {
    const section = toRoutePath(entry.url, routerBase).replace(/^\/|\/$/g, '');
    if (section === '') {
        return [];
    }
    if (entry.componentFile && entry.type !== 'link') {
        return [
            {
                path: `${section}/*`,
                element: (
                    <SectionComponent
                        key={entry.url}
                        entry={entry}
                        componentFile={entry.componentFile}
                        importer={importer}
                    />
                ),
            },
        ];
    }
    if (entry.type === 'placeholder') {
        return [{ path: `${section}/*`, element: <SectionPlaceholder /> }];
    }
    if (entry.type === 'model') {
        const resources = entry.resources ?? [];
        return [
            ...(resources.length > 0
                ? [
                      {
                          path: section,
                          element: (
                              <ListScreen
                                  section={section}
                                  resource={resources[0].name}
                              />
                          ),
                      },
                  ]
                : []),
            ...resources.flatMap(({ name }) => [
                {
                    path: `${section}/${name}`,
                    element: <ListScreen section={section} resource={name} />,
                },
                { path: `${section}/${name}/new`, element: <EditScreen /> },
                { path: `${section}/${name}/:id`, element: <EditScreen /> },
            ]),
        ];
    }
    return [];
};

export const createShellRouter = (
    menu: Menu,
    routerBase: string,
    importer?: Importer,
): ReturnType<typeof createBrowserRouter> =>
    createBrowserRouter(
        [
            {
                path: '/',
                element: <Layout menu={menu} routerBase={routerBase} />,
                children: [
                    ...menu.items.flatMap((entry) =>
                        createEntryRoutes(entry, routerBase, importer),
                    ),
                    { index: true, element: <NotFound /> },
                    { path: '*', element: <NotFound /> },
                ],
            },
        ],
        {
            basename: routerBase,
            future: {
                v7_relativeSplatPath: true,
                v7_fetcherPersist: true,
                v7_normalizeFormMethod: true,
                v7_partialHydration: true,
                v7_skipActionErrorRevalidation: true,
            },
        },
    );
