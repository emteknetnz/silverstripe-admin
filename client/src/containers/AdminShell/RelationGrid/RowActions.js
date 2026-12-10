import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';

const RowActions = ({ removeVerb, onEdit, onRemove, move }) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const removeRef = useRef(null);
  const cancelRef = useRef(null);
  const pendingFocus = useRef(null);

  useEffect(() => {
    const wanted = pendingFocus.current;
    pendingFocus.current = null;
    const target = wanted === 'cancel' ? cancelRef.current : removeRef.current;
    if (wanted && target) {
      target.focus();
    }
  }, [isConfirming]);

  const ask = () => {
    pendingFocus.current = 'cancel';
    setIsConfirming(true);
  };

  const cancel = () => {
    pendingFocus.current = 'remove';
    setIsConfirming(false);
  };

  const confirm = () => {
    setIsConfirming(false);
    onRemove();
  };

  const verb = removeVerb ? removeVerb.toLowerCase() : '';

  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={onEdit}>Edit</button>
      {removeVerb && !isConfirming && (
        <button ref={removeRef} type="button" className="btn btn-secondary" onClick={ask}>{removeVerb}</button>
      )}
      {removeVerb && isConfirming && (
        <>
          <button type="button" className="btn btn-danger" onClick={confirm}>{`Confirm ${verb}`}</button>
          <button ref={cancelRef} type="button" className="btn btn-secondary" onClick={cancel}>Cancel</button>
        </>
      )}
      {move && ['up', 'down'].map((direction) => (
        <button
          key={direction}
          ref={(node) => move.register(direction, node)}
          type="button"
          className="btn btn-secondary"
          disabled={direction === 'up' ? move.isFirst : move.isLast}
          onClick={() => move.onMove(direction)}
        >
          {direction === 'up' ? 'Move up' : 'Move down'}
        </button>
      ))}
    </>
  );
};

RowActions.propTypes = {
  removeVerb: PropTypes.string,
  onEdit: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
  move: PropTypes.shape({
    isFirst: PropTypes.bool.isRequired,
    isLast: PropTypes.bool.isRequired,
    onMove: PropTypes.func.isRequired,
    register: PropTypes.func.isRequired,
  }),
};

export default RowActions;
