import { useEffect } from 'react';
import { Navigate, createBrowserRouter, useRouteError, type RouteObject } from 'react-router-dom';
import type { Menu, MenuEntry } from '../../contract/types';
import { _t } from '../../lib/i18n';
import type { Importer } from '../../lib/modules/moduleLoader';
import { probe } from '../../lib/probe';
import { Layout } from './Layout';
import { ListScreen } from './ListScreen';
import { ProfileScreen } from './ProfileScreen';
import { RecordScreen } from './RecordScreen';
import { SectionComponent } from './SectionComponent';
import { toRoutePath } from './routePath';

const Message = ({ text }: { text: string }) => <p>{text}</p>;

const SectionPlaceholder = () => (
  <Message text={_t('Admin.SHELL_SECTION_NOT_YET', 'This section is not available yet.')} />
);

const NotFound = () => (
  <Message text={_t('Admin.SHELL_NOT_FOUND', 'This page could not be found.')} />
);

const ScreenError = () => {
  const error = useRouteError();
  useEffect(() => {
    probe({
      type: 'error-boundary',
      boundary: 'screen',
      message: error instanceof Error ? error.message : String(error),
    });
  }, [error]);
  return (
    <div role="alert">
      <Message text={_t('Admin.SHELL_SCREEN_ERROR', 'This screen could not be shown.')} />
    </div>
  );
};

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
                  module={resources[0].module}
                  title={resources[0].title}
                  singular={resources[0].singular}
                  resources={resources}
                />
              ),
            },
          ]
        : []),
      ...resources.flatMap(({ name, title, singular, module }) => [
        {
          path: `${section}/${name}`,
          element: (
            <ListScreen
              section={section}
              resource={name}
              module={module}
              title={title}
              singular={singular}
              resources={resources}
            />
          ),
        },
        {
          path: `${section}/${name}/new`,
          element: (
            <RecordScreen
              section={section}
              resource={name}
              module={module}
              title={title}
              singular={singular}
              resources={resources}
              mode="create"
            />
          ),
        },
        {
          path: `${section}/${name}/:id`,
          element: (
            <RecordScreen
              section={section}
              resource={name}
              module={module}
              title={title}
              singular={singular}
              resources={resources}
              mode="edit"
            />
          ),
        },
      ]),
    ];
  }
  return [];
};

export const createShellRouter = (
  menu: Menu,
  routerBase: string,
  importer?: Importer,
): ReturnType<typeof createBrowserRouter> => {
  const first = menu.items.find((entry) => entry.type !== 'link');
  return createBrowserRouter(
    [
      {
        path: '/',
        element: <Layout menu={menu} routerBase={routerBase} />,
        children: [
          {
            // A pathless route, so the error shows in the layout's outlet and the menu stays
            errorElement: <ScreenError />,
            children: [
              ...menu.items.flatMap((entry) => createEntryRoutes(entry, routerBase, importer)),
              {
                index: true,
                element:
                  first === undefined ? (
                    <NotFound />
                  ) : (
                    <Navigate replace to={toRoutePath(first.url, routerBase)} />
                  ),
              },
              { path: 'myprofile', element: <ProfileScreen /> },
              { path: '*', element: <NotFound /> },
            ],
          },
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
};
