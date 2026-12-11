import React from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from './api';
import { flattenLeaves } from './schemaFields';
import { lazyComponent } from './moduleLoader';
import ComponentBoundary from './ComponentBoundary';

const SessionList = ({ memberId }) => {
  const queryClient = useQueryClient();
  const listUrl = `${Config.get('apiUrl')}/session-manager/login-sessions`;
  const queryKey = ['login-sessions', memberId];
  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: () => callApi('GET', `${listUrl}?filter[MemberID]=${encodeURIComponent(memberId)}`),
    refetchOnWindowFocus: false,
  });
  const remove = useMutation({
    mutationFn: (id) => callApi('DELETE', `${listUrl}/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  if (isLoading) {
    return <p>Loading</p>;
  }
  if (error || remove.error) {
    return <p role="alert">{(error || remove.error).message}</p>;
  }
  return (
    <ul className="shell-sessions">
      {data.items.map((session) => (
        <li key={session.ID}>
          {session.UserAgent} ({session.IPAddress}), last active {session.LastAccessed}
          {session.IsCurrent ? ' (this session)' : ''}
          {' '}
          <button type="button" className="btn btn-outline-secondary" onClick={() => remove.mutate(session.ID)}>
            Log out
          </button>
        </li>
      ))}
    </ul>
  );
};

SessionList.propTypes = {
  memberId: PropTypes.number.isRequired,
};

// Each component builds its own addresses from the resource names of its module
const ENTRY_COMPONENTS = {
  SessionManagerField: ({ field }) => <SessionList memberId={field.data.layout.member} />,
};

/**
 * Renders the layout entries of a schema (fields with data.layout) beside the record form, never inside it.
 */
const LayoutEntries = ({ fields }) => {
  const entries = flattenLeaves(fields).filter((field) => field.data && field.data.layout
    && (field.componentFile || ENTRY_COMPONENTS[field.component]));
  return entries.map((field) => {
    const key = field.id || field.name;
    if (field.componentFile) {
      const Entry = lazyComponent(field.componentFile);
      return (
        <section key={key} className="shell-layout-entry">
          <h3>{field.title}</h3>
          <ComponentBoundary url={field.componentFile} fallback={null}>
            <React.Suspense fallback={null}>
              <Entry layout={field.data.layout} field={field} />
            </React.Suspense>
          </ComponentBoundary>
        </section>
      );
    }
    const Entry = ENTRY_COMPONENTS[field.component];
    return (
      <section key={key} className="shell-layout-entry">
        <h3>{field.title}</h3>
        <Entry field={field} />
      </section>
    );
  });
};

LayoutEntries.propTypes = {
  fields: PropTypes.array.isRequired,
};

export default LayoutEntries;
