import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from '../api';

const PAGE_SIZE = 100;

const PageNodes = ({ url, queryKey, sectionPath, activeId }) => {
  const { data, isLoading, error } = useQuery({ queryKey, queryFn: () => callApi('GET', url) });
  if (isLoading) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  return (
    <ul className="page-tree__list">
      {data.items.map((page) => (
        // eslint-disable-next-line no-use-before-define
        <PageNode key={page.ID} page={page} sectionPath={sectionPath} activeId={activeId} />
      ))}
    </ul>
  );
};

const PageNode = ({ page, sectionPath, activeId }) => {
  const [isOpen, setIsOpen] = useState(false);
  const apiUrl = Config.get('apiUrl');
  return (
    <li className={`page-tree__node page-tree__node--${page.meta.status || 'unknown'}`}>
      {page.meta.hasChildren && (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${page.Title}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? '-' : '+'}
        </button>
      )}
      <Link to={`${sectionPath}/edit/${page.ID}`} aria-current={String(page.ID) === String(activeId) ? 'page' : undefined}>
        {page.Title}
      </Link>
      {isOpen && (
        <PageNodes
          url={`${apiUrl}/cms/pages/${page.ID}/children?limit=${PAGE_SIZE}`}
          queryKey={['pagetree', 'children', page.ID]}
          sectionPath={sectionPath}
          activeId={activeId}
        />
      )}
    </li>
  );
};

const PageTree = ({ sectionPath, activeId }) => (
  <nav aria-label="Page tree" className="page-tree">
    <PageNodes
      url={`${Config.get('apiUrl')}/cms/pages?filter[ParentID]=0&limit=${PAGE_SIZE}`}
      queryKey={['pagetree', 'root']}
      sectionPath={sectionPath}
      activeId={activeId}
    />
  </nav>
);

const nodeShape = {
  sectionPath: PropTypes.string.isRequired,
  activeId: PropTypes.string,
};

PageNodes.propTypes = { ...nodeShape, url: PropTypes.string.isRequired, queryKey: PropTypes.array.isRequired };
PageNode.propTypes = {
  ...nodeShape,
  page: PropTypes.shape({
    ID: PropTypes.number.isRequired,
    Title: PropTypes.string,
    meta: PropTypes.object.isRequired,
  }).isRequired,
};
PageTree.propTypes = nodeShape;

export default PageTree;
