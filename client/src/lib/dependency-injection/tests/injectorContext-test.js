/* global jest, test, expect, beforeEach, afterEach */

import React, { Component } from 'react';
import { render, screen } from '@testing-library/react';
import inject from '../inject';
import provideInjector from '../provideInjector';
import provideContext from '../provideContext';
import withInjector from '../withInjector';
import loadComponent from '../loadComponent';

jest.mock('../Container', () => ({ ready: (callback) => { callback(); } }));

let fake;
let consoleError;

const Show = ({ TestComponent }) => <p>{TestComponent}</p>;
const ShowTesting = ({ testing }) => <p>{testing}</p>;

const hasLegacyWarning = () => consoleError.mock.calls.some(
  (args) => typeof args[0] === 'string' && args[0].includes('legacy')
);

beforeEach(() => {
  fake = {
    component: { get: jest.fn((name) => `resolved:${name}`) },
    form: { getValidation: jest.fn((id) => `validator:${id}`) },
  };
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

test('inject() resolves a named dependency through the provider', () => {
  const Provided = provideInjector(inject(['TestComponent'])(Show), fake);
  render(<Provided />);
  expect(screen.getByText('resolved:TestComponent')).not.toBeNull();
  expect(fake.component.get).toBeCalledWith('TestComponent', undefined);
  expect(hasLegacyWarning()).toBe(false);
});

test('inject() maps resolved dependencies to named props', () => {
  const Provided = provideInjector(inject(['TestComponent'], (T) => ({ testing: T }))(ShowTesting), fake);
  render(<Provided />);
  expect(screen.getByText('resolved:TestComponent')).not.toBeNull();
  expect(hasLegacyWarning()).toBe(false);
});

test('inject() lets a passed prop win over the injected one', () => {
  const Provided = provideInjector(inject(['TestComponent'], (T) => ({ testing: T }))(ShowTesting), fake);
  render(<Provided testing="Parent" />);
  expect(screen.getByText('Parent')).not.toBeNull();
  expect(hasLegacyWarning()).toBe(false);
});

test('inject() passes props and the provided context to getContext', () => {
  const getContext = jest.fn((props, current) => current);
  const Provided = provideInjector(
    provideContext('def')(inject(['TestComponent'], null, getContext)(Show)),
    fake
  );
  render(<Provided passthrough="abc" />);
  expect(getContext).toBeCalledWith(expect.objectContaining({ passthrough: 'abc' }), 'def');
  expect(fake.component.get).toBeCalledWith('TestComponent', 'def');
  expect(hasLegacyWarning()).toBe(false);
});

test('inject() context reaches the injects below it', () => {
  const Inner = inject(['Inner'], null, (props, current) => current)(Show);
  const Outer = inject(['Outer'], null, () => 'defghi')(() => <Inner />);
  const Provided = provideInjector(Outer, fake);
  render(<Provided />);
  expect(fake.component.get).toBeCalledWith('Outer', 'defghi');
  expect(fake.component.get).toBeCalledWith('Inner', 'defghi');
  expect(hasLegacyWarning()).toBe(false);
});

test('withInjector() gives a class component injector get and validate', () => {
  class Klass extends Component {
    render() {
      return <p>{this.context.injector.get('X')} {this.context.injector.validate('F')}</p>;
    }
  }
  const Provided = provideInjector(withInjector(Klass), fake);
  render(<Provided />);
  expect(screen.getByText('resolved:X validator:F')).not.toBeNull();
  expect(fake.form.getValidation).toBeCalledWith('F');
  expect(hasLegacyWarning()).toBe(false);
});

test('loadComponent() renders the component named in the injector', () => {
  fake.component.get = jest.fn((name) => (name === 'TestComponent' ? () => <span>loaded</span> : () => null));
  const Loaded = loadComponent('TestComponent', null, (Item) => provideInjector(Item, fake));
  render(<Loaded />);
  expect(screen.getByText('loaded')).not.toBeNull();
  expect(hasLegacyWarning()).toBe(false);
});
