import React from 'react';
import PropTypes from 'prop-types';
import { Link, useSearchParams } from 'react-router-dom';
import Config from 'lib/Config';
import FormEditScreen from './FormEditScreen';

const EditScreen = ({ resource, id, sectionPath, onSaved }) => {
  const [searchParams] = useSearchParams();
  const variant = searchParams.get('variant') || '';
  const recordUrl = `${Config.get('apiUrl')}/${resource}/${id}`;
  return (
    <div className="edit-screen">
      <p><Link to={sectionPath}>Back to list</Link></p>
      <FormEditScreen key={`${recordUrl}${variant}`} recordUrl={recordUrl} variant={variant} onSaved={onSaved} />
    </div>
  );
};

EditScreen.propTypes = {
  resource: PropTypes.string.isRequired,
  id: PropTypes.string.isRequired,
  sectionPath: PropTypes.string.isRequired,
  onSaved: PropTypes.func,
};

export default EditScreen;
