import React from 'react';
import PropTypes from 'prop-types';
import PageTree from './PageTree';
import PageEditor from './PageEditor';
import CollectionActions from '../CollectionActions';

const PageScreen = ({ sectionPath, view, id }) => (
  <div className="page-screen" style={{ display: 'flex', gap: '1rem' }}>
    <div style={{ flex: '0 0 18rem' }}>
      <CollectionActions module="cms" resource="pages" />
      <PageTree sectionPath={sectionPath} activeId={id} />
    </div>
    <div style={{ flex: '1 1 auto' }}>
      {id && (view === 'edit' || view === 'settings')
        ? <PageEditor id={id} variant={view === 'settings' ? 'settings' : ''} sectionPath={sectionPath} />
        : <p>Choose a page</p>}
    </div>
  </div>
);

PageScreen.propTypes = {
  sectionPath: PropTypes.string.isRequired,
  view: PropTypes.string,
  id: PropTypes.string,
};

export default PageScreen;
