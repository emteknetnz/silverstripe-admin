import React from 'react';
import PropTypes from 'prop-types';
import PageTree from './PageTree';
import PageEditor from './PageEditor';
import CollectionActions from '../CollectionActions';

const PageScreen = ({ sectionPath, view, id }) => (
  <div className="page-screen">
    <div className="page-screen__tree">
      <CollectionActions module="cms" resource="pages" />
      <PageTree sectionPath={sectionPath} activeId={id} />
    </div>
    <div className="page-screen__editor">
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
