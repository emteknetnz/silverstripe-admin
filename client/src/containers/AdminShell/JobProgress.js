import React from 'react';
import PropTypes from 'prop-types';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from './api';

const ACTIVE_STATUSES = ['queued', 'running'];

const JobProgress = ({ job, interval = 1000 }) => {
  const [searchParams] = useSearchParams();
  const id = job ? job.id : searchParams.get('job');
  const url = job ? job.links.self : `${Config.get('apiUrl')}/admin/jobs/${id}`;
  const { data, error } = useQuery({
    queryKey: ['job', String(id)],
    queryFn: () => callApi('GET', url),
    enabled: Boolean(id),
    initialData: job || undefined,
    retry: false,
    refetchInterval: (query) => {
      if (query.state.status === 'error') {
        return false;
      }
      const current = query.state.data;
      return !current || ACTIVE_STATUSES.includes(current.status) ? interval : false;
    },
  });
  if (!id) {
    return null;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  if (!data) {
    return null;
  }
  const { status, progress = {}, links = {} } = data;
  return (
    <div className="job-progress">
      <p role="status">{`${status}: ${progress.processed} / ${progress.total}`}</p>
      {status === 'complete' && links.result && <a href={links.result}>Download</a>}
      {status === 'failed' && <p role="alert">The job failed</p>}
    </div>
  );
};

JobProgress.propTypes = {
  job: PropTypes.shape({
    id: PropTypes.number.isRequired,
    status: PropTypes.string.isRequired,
    progress: PropTypes.shape({ processed: PropTypes.number, total: PropTypes.number }),
    links: PropTypes.shape({ self: PropTypes.string.isRequired, result: PropTypes.string }).isRequired,
  }),
  interval: PropTypes.number,
};

export default JobProgress;
