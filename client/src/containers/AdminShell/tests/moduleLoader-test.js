/* global jest, test, expect */

import React, { Suspense } from 'react';
import { render, screen } from '@testing-library/react';
import { loadModule, lazyComponent } from '../moduleLoader';

test('loadModule imports a URL once and shares the result', async () => {
  const module = { default: 'X' };
  const importer = jest.fn(() => Promise.resolve(module));
  const first = await loadModule('/t1.js', importer);
  const second = await loadModule('/t1.js', importer);
  expect(importer).toHaveBeenCalledTimes(1);
  expect(importer.mock.calls[0][0]).toBe('/t1.js');
  expect(first).toBe(module);
  expect(second).toBe(module);
});

test('A rejected import rejects loadModule and the next call imports again', async () => {
  const module = { default: 'Y' };
  const importer = jest.fn()
    .mockImplementationOnce(() => Promise.reject(new Error('Boom')))
    .mockImplementationOnce(() => Promise.resolve(module));
  await expect(loadModule('/t2.js', importer)).rejects.toThrow('Boom');
  const result = await loadModule('/t2.js', importer);
  expect(importer).toHaveBeenCalledTimes(2);
  expect(importer.mock.calls[0][0]).toBe('/t2.js');
  expect(importer.mock.calls[1][0]).toBe('/t2.js');
  expect(result).toBe(module);
});

test('lazyComponent renders the default export and is cached per URL', async () => {
  const Hello = ({ name }) => <p>{`Hello ${name}`}</p>;
  const importer = jest.fn(() => Promise.resolve({ default: Hello }));
  const First = lazyComponent('/t3.js', importer);
  const Second = lazyComponent('/t3.js', importer);
  render(<Suspense fallback="Loading..."><First name="World" /></Suspense>);
  expect(await screen.findByText('Hello World')).not.toBeNull();
  expect(First).toBe(Second);
  expect(importer).toHaveBeenCalledTimes(1);
});
