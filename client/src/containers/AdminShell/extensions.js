import { useEffect, useState } from 'react';
import { loadModule } from './moduleLoader';

export const loadExtensions = (urls, importer) => Promise.all(
  urls.map((url) => loadModule(url, importer).then((module) => module.default))
);

export const applyExtensions = (extensions, method, value, ...args) => extensions.reduce((result, extension) => {
  if (typeof extension[method] !== 'function') {
    return result;
  }
  try {
    return extension[method](result, ...args);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`Extension method ${method} threw and was skipped`, error);
    return result;
  }
}, value);

/**
 * @param {string[]|undefined} urls The record's meta.extensions, undefined while the record loads
 * @returns {object[]|null} The loaded extensions, null until all of them have loaded
 */
export const useExtensions = (urls) => {
  const key = urls ? urls.join('|') : null;
  const [loaded, setLoaded] = useState({ key: null, extensions: [] });
  useEffect(() => {
    if (key === null) {
      return;
    }
    let isCurrent = true;
    loadExtensions(urls)
      .catch((error) => {
        // eslint-disable-next-line no-console
        console.error('An extension failed to load', error);
        return [];
      })
      .then((extensions) => isCurrent && setLoaded({ key, extensions }));
    // eslint-disable-next-line consistent-return
    return () => {
      isCurrent = false;
    };
  }, [key]);
  return loaded.key === key && key !== null ? loaded.extensions : null;
};
