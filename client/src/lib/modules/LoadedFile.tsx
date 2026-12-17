import { createElement } from 'react';
import { lazyComponent, type Importer } from './moduleLoader';

export type LoadedFileProps = {
    url: string;
    importer?: Importer;
    fileProps: Record<string, unknown>;
};

/** Renders the default export of a file. Call it inside a `Suspense` and a `ComponentBoundary`. */
export const LoadedFile = ({ url, importer, fileProps }: LoadedFileProps) =>
    // lazyComponent caches per URL, so the element type is the same on every render
    createElement(lazyComponent(url, importer), fileProps);

export default LoadedFile;
