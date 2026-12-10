import React, { useEffect, useId, useRef } from 'react';
import PropTypes from 'prop-types';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]';

const RelationDialog = ({ title, onClose, children }) => {
  const headingId = useId();
  const dialogRef = useRef(null);

  useEffect(() => {
    dialogRef.current.focus();
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = dialogRef.current.querySelectorAll(FOCUSABLE);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="relation-grid__backdrop">
      {/* Escape and Tab are handled on the dialog itself, as the dialog pattern asks */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        className="relation-grid__dialog"
        onKeyDown={handleKeyDown}
      >
        <div className="relation-grid__dialog-header">
          <h2 id={headingId} className="relation-grid__dialog-title">{title}</h2>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
};

RelationDialog.propTypes = {
  title: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export default RelationDialog;
