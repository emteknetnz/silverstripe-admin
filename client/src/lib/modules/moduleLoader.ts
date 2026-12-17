import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { screenLoadFinished, screenLoadStarted } from '../probe';

export type LoadedModule = { default: unknown };
export type Importer = (url: string) => Promise<LoadedModule>;
export type LoadedComponent = ComponentType<Record<string, unknown>>;

export const defaultImporter: Importer = (url) =>
    import(/* @vite-ignore */ url);

const isComponent = (value: unknown): value is LoadedComponent =>
    typeof value === 'function' ||
    (typeof value === 'object' && value !== null);

const modules = new Map<string, Promise<LoadedModule>>();
const components = new Map<string, LazyExoticComponent<LoadedComponent>>();

export const loadModule = (
    url: string,
    importer: Importer = defaultImporter,
): Promise<LoadedModule> => {
    const cached = modules.get(url);
    if (cached) {
        return cached;
    }
    screenLoadStarted();
    const loading = importer(url).then(
        (loaded) => {
            screenLoadFinished();
            return loaded;
        },
        (error: unknown) => {
            screenLoadFinished();
            modules.delete(url);
            throw error;
        },
    );
    modules.set(url, loading);
    return loading;
};

export const lazyComponent = (
    url: string,
    importer: Importer = defaultImporter,
): LazyExoticComponent<LoadedComponent> => {
    const cached = components.get(url);
    if (cached) {
        return cached;
    }
    const component = lazy(() =>
        loadModule(url, importer).then((loaded) => {
            if (!isComponent(loaded.default)) {
                throw new Error(
                    `The file ${url} has no component as its default export`,
                );
            }
            return { default: loaded.default };
        }),
    );
    components.set(url, component);
    return component;
};

/** Drops the cached lazy for a file, so the next use imports it again. */
export const forgetComponent = (url: string): void => {
    components.delete(url);
};
