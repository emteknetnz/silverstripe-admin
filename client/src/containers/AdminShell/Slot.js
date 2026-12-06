import React, { Suspense } from 'react';
import PropTypes from 'prop-types';
import ComponentBoundary from './ComponentBoundary';
import { lazyComponent } from './moduleLoader';

const Slot = ({ urls, slotProps }) => (
  <>
    {urls.map((url) => {
      const Component = lazyComponent(url);
      return (
        <ComponentBoundary key={url} url={url} fallback={null}>
          <Suspense fallback={null}>
            <Component {...slotProps} />
          </Suspense>
        </ComponentBoundary>
      );
    })}
  </>
);

Slot.propTypes = {
  urls: PropTypes.arrayOf(PropTypes.string).isRequired,
  slotProps: PropTypes.object.isRequired,
};

export default Slot;
