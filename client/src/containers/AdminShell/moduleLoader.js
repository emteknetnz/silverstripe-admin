import React from 'react';

// Webpack's babel config rewrites a literal import(url) to require(url), so the call is built at run time
const defaultImporter = new Function('url', 'return import(url)');

const modules = {};
const components = {};

export const loadModule = (url, importer = defaultImporter) => {
  if (!modules[url]) {
    modules[url] = importer(url).catch((error) => {
      delete modules[url];
      throw error;
    });
  }
  return modules[url];
};

export const lazyComponent = (url, importer = defaultImporter) => {
  if (!components[url]) {
    components[url] = React.lazy(() => loadModule(url, importer).then((module) => ({ default: module.default })));
  }
  return components[url];
};
