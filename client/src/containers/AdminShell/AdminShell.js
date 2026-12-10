import React, { Suspense, useState } from 'react';
import { createBrowserRouter, RouterProvider, NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from './api';
import ListScreen from './ListScreen';
import EditScreen from './EditScreen';
import FormEditScreen from './FormEditScreen';
import ComponentBoundary from './ComponentBoundary';
import { lazyComponent } from './moduleLoader';

const getSectionPath = (url) => {
  const basename = Config.get('routerBase');
  const path = url.startsWith(basename) ? url.slice(basename.length) : url;
  return `/${path.replace(/^\/+|\/+$/g, '')}`;
};

const findSection = (items, pathname) => items.find((item) => {
  const sectionPath = getSectionPath(item.url);
  return pathname === sectionPath || pathname.startsWith(`${sectionPath}/`);
});

const ModelSection = ({ section, sectionPath, view, id }) => {
  const [searchParams] = useSearchParams();
  const resources = section.resources || [];
  const resource = resources.find((entry) => entry.name === searchParams.get('resource')) || resources[0];
  if (resource.singleton) {
    return <FormEditScreen key={resource.name} recordUrl={`${Config.get('apiUrl')}/${resource.name}`} />;
  }
  if (view === 'edit' && id) {
    return <EditScreen resource={resource.name} id={id} sectionPath={sectionPath} />;
  }
  if (view === 'add') {
    return <p>Creating records is not built in this run.</p>;
  }
  return (
    <div>
      {resources.length > 1 && (
        <nav>
          {resources.map((entry) => (
            <NavLink key={entry.name} to={`${sectionPath}?resource=${entry.name}`}>{entry.title}</NavLink>
          ))}
        </nav>
      )}
      <ListScreen resource={resource.name} sectionPath={sectionPath} />
    </div>
  );
};

const renderSection = (section, pathname) => {
  const sectionPath = getSectionPath(section.url);
  const [view, id] = pathname.slice(sectionPath.length).split('/').filter(Boolean);
  if (section.componentFile) {
    const FileComponent = lazyComponent(section.componentFile);
    return (
      <ComponentBoundary
        key={section.code}
        url={section.componentFile}
        fallback={<p role="alert">{`${section.title}: the component failed to load`}</p>}
      >
        <Suspense fallback="Loading...">
          <FileComponent section={section} resources={section.resources} sectionPath={sectionPath} view={view} id={id} />
        </Suspense>
      </ComponentBoundary>
    );
  }
  const Registered = window.ss.shell.sectionComponents[section.component];
  if (section.type === 'component' && Registered) {
    return <Registered section={section} resources={section.resources} sectionPath={sectionPath} view={view} id={id} />;
  }
  if (section.type === 'model' || (section.type === 'component' && (section.resources || []).length > 0)) {
    return <ModelSection section={section} sectionPath={sectionPath} view={view} id={id} />;
  }
  if (section.type === 'link') {
    return <p><a href={section.url}>{section.title}</a></p>;
  }
  return <p>{`${section.title}: not converted in the PoC`}</p>;
};

const ShellLayout = () => {
  const { pathname } = useLocation();
  const { data, isLoading, error } = useQuery({
    queryKey: ['menu'],
    queryFn: () => callApi('GET', `${Config.get('apiUrl')}/admin/menu`),
  });
  if (isLoading) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  const section = findSection(data.items, pathname);
  return (
    <div className="admin-shell">
      <nav aria-label="Main menu" className="admin-shell__menu">
        <ul className="admin-shell__menu-list">
          {data.items.map((item) => (
            <li key={item.code}><NavLink to={getSectionPath(item.url)}>{item.title}</NavLink></li>
          ))}
        </ul>
      </nav>
      <main className="admin-shell__main">{section ? renderSection(section, pathname) : <p>Choose a section</p>}</main>
    </div>
  );
};

const AdminShell = () => {
  const [queryClient] = useState(() => new QueryClient());
  const [router] = useState(() => createBrowserRouter(
    [{ path: '*', element: <ShellLayout /> }],
    { basename: Config.get('routerBase') }
  ));
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
};

export default AdminShell;
