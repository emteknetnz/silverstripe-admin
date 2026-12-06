import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from './api';
import ListTable from './ListTable';

const PAGE_SIZE = 20;

const ListScreen = ({ resource, sectionPath }) => {
  const link = `${Config.get('apiUrl')}/${resource}`;
  const [offset, setOffset] = useState(0);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const url = `${link}?limit=${PAGE_SIZE}&offset=${offset}${query ? `&q=${encodeURIComponent(query)}` : ''}`;
  const { data, isLoading, error } = useQuery({ queryKey: ['list', link, offset, query], queryFn: () => callApi('GET', url) });

  const search = (event) => {
    event.preventDefault();
    setOffset(0);
    setQuery(text);
  };

  if (isLoading) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  return (
    <div className="list-screen">
      <form onSubmit={search}>
        <input type="search" aria-label="Search" value={text} onChange={(event) => setText(event.target.value)} />
        <button type="submit">Search</button>
      </form>
      {data.can && data.can.create && <Link to={`${sectionPath}/add`}>Add</Link>}
      <ListTable items={data.items} editPath={`${sectionPath}/edit`} />
      <p>{`${data.total} records`}</p>
      <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
        Previous
      </button>
      <button type="button" disabled={offset + PAGE_SIZE >= data.total} onClick={() => setOffset(offset + PAGE_SIZE)}>
        Next
      </button>
    </div>
  );
};

ListScreen.propTypes = {
  resource: PropTypes.string.isRequired,
  sectionPath: PropTypes.string.isRequired,
};

export default ListScreen;
