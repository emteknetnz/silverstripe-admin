import { useEffect, useMemo, useState } from 'react';
import { logError } from '../probe';
import { isSabotaged } from '../sabotage';
import { defaultImporter, loadModule, type Importer } from './moduleLoader';

export type Extension = Record<string, unknown>;

const NO_EXTENSIONS: Extension[] = [];

const isExtension = (value: unknown): value is Extension =>
  typeof value === 'object' && value !== null;

export const useExtensions = (
  urls: string[],
  importer: Importer = defaultImporter,
): Extension[] | null => {
  // A URL holds no newline, so the joined string is a stable key for the list
  const key = urls.join('\n');
  const list = useMemo(() => (key === '' ? [] : key.split('\n')), [key]);
  const [loaded, setLoaded] = useState<{
    key: string;
    extensions: Extension[];
  } | null>(null);

  useEffect(() => {
    if (list.length === 0) {
      return undefined;
    }
    let isCancelled = false;
    void Promise.all(
      list.map((url) =>
        loadModule(url, importer).then(
          (module) => module.default,
          (error: unknown) => {
            logError(`The extension file ${url} failed to load`, error);
            return undefined;
          },
        ),
      ),
    ).then((defaults) => {
      if (!isCancelled) {
        setLoaded({ key, extensions: defaults.filter(isExtension) });
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [key, list, importer]);

  if (list.length === 0) {
    return NO_EXTENSIONS;
  }
  return loaded?.key === key ? loaded.extensions : null;
};

export const applyExtensions = <T>(
  extensions: readonly Extension[],
  method: string,
  value: T,
  args: unknown[],
  isValid?: (value: unknown) => value is T,
): T => {
  let result = value;
  for (const extension of extensions) {
    const handler = extension[method];
    if (typeof handler !== 'function') {
      continue;
    }
    try {
      // An extension method takes and returns the same type as the value it is given
      // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Reflect.apply returns any
      const next = Reflect.apply(handler, extension, [result, ...args]) as T;
      if (isValid && !isValid(next)) {
        logError(`The extension method ${method} returned a result of the wrong shape`, next);
        continue;
      }
      result = next;
    } catch (error) {
      // Jig sabotage switch, removed before the pull requests (see Sabotage)
      if (isSabotaged('apply-extensions-rethrows')) {
        throw error;
      }
      logError(`The extension method ${method} threw`, error);
    }
  }
  return result;
};
