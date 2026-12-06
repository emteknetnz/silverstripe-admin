/* global jest, test, expect */

import React from 'react';
import { render, screen } from '@testing-library/react';
import ComponentBoundary from '../ComponentBoundary';

test('ComponentBoundary renders the fallback and logs the URL when a child throws', () => {
  const url = '/_resources/app/client/dist/Broken.js?h=abc';
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  const Thrower = () => {
    throw new Error('Boom');
  };
  render(
    <ComponentBoundary url={url} fallback={<p>Fallback text</p>}>
      <Thrower />
    </ComponentBoundary>
  );
  expect(screen.getByText('Fallback text')).not.toBeNull();
  const hasLoggedUrl = spy.mock.calls.some((args) => (
    args.some((arg) => typeof arg === 'string' && arg.includes(url))
  ));
  spy.mockRestore();
  expect(hasLoggedUrl).toBe(true);
});

test('ComponentBoundary renders its children when nothing throws', () => {
  render(
    <ComponentBoundary url="/t5.js" fallback={<p>Fallback text</p>}>
      <p>Child text</p>
    </ComponentBoundary>
  );
  expect(screen.getByText('Child text')).not.toBeNull();
  expect(screen.queryByText('Fallback text')).toBeNull();
});
