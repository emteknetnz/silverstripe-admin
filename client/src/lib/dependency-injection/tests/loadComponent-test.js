/* global jest, describe, beforeEach, it, pit, expect, process */
/* eslint-disable react/no-multi-comp */

import React from 'react';
import { render } from '@testing-library/react';

import loadComponent from '../loadComponent';

function TestComponent() {
  return <span className="test-component">abc</span>;
}

const mockProvider = Item => Item;

jest.mock('../provideInjector', () => function mockInjector(Injected) {
  // eslint-disable-next-line
  const React = require('react');
  // eslint-disable-next-line
  const actualProvideInjector = jest.requireActual('../provideInjector').default;

  function TestRegisteredComponent() {
    return <span>def</span>;
  }
  const Provided = actualProvideInjector(Injected, {
    component: { get: () => TestRegisteredComponent },
    form: { getValidation: item => item },
  });
  class MockedInjector extends React.Component {
    render() {
      return <Provided {...this.props} />;
    }
  }

  return MockedInjector;
});

let mockHoldReady = false;
let mockHeldCallbacks = [];

jest.mock('../Container', () => ({
  ready: (callback) => {
    if (mockHoldReady) {
      mockHeldCallbacks.push(callback);
      return;
    }
    callback();
  },
}));

describe('loadComponent', () => {
  it('should use the provided injector by default', () => {
    const component = loadComponent(TestComponent);
    expect(component.name).toBe('MockedInjector');
  });

  it('should return the injected TestComponent (TestRegisteredComponent) when loading from Injector', () => {
    const Temp = loadComponent('TestComponent', null);
    const { container } = render(<Temp />);
    expect(container.querySelector('span').textContent).toBe('def');
  });

  it('should return the Loader Component when given a pass through provider', () => {
    const Component = loadComponent(TestComponent, {}, mockProvider);
    expect(Component.name).not.toBe('MockedInjector');
  });

  it('should return null if it has not mounted yet', () => {
    const Temp = loadComponent(TestComponent, {}, mockProvider);
    mockHoldReady = true;
    mockHeldCallbacks = [];
    const { container } = render(<Temp />);
    mockHoldReady = false;
    expect(mockHeldCallbacks).toHaveLength(1);
    expect(container.innerHTML).toBe('');
  });

  it('should return a rendered TestComponent if it has mounted and context is falsey', () => {
    const Temp = loadComponent(TestComponent, null, mockProvider);
    const { container } = render(<Temp />);
    expect(container.querySelector('.test-component')).not.toBe(null);
  });
});
