/* global test, expect */

test('react resolves to version 19', () => {
  // eslint-disable-next-line global-require
  expect(require('react').version).toMatch(/^19\./);
});

test('react-dom resolves to the same version 19 as react', () => {
  // eslint-disable-next-line global-require
  const reactDom = require('react-dom');
  // eslint-disable-next-line global-require
  expect(reactDom.version).toMatch(/^19\./);
  // eslint-disable-next-line global-require
  expect(reactDom.version).toBe(require('react').version);
});
